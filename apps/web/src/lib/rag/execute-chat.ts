import { AIMessage, HumanMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import type {
  AmazonSearchReference,
  Product,
  ShoppingGuideReference,
} from "../types";
import { cleanAmazonSearchQuery } from "../affiliate";
import { getAllProducts } from "../server-data";
import { retrieveShoppingContext } from "./retriever";
import {
  buildPreferenceReplacementQuery,
  buildRetrievalQuery,
  extractBudget,
  extractBudgetFloor,
  getMissingUseCaseHint,
  isShoppingRequest,
  isSocialMessage,
  requiresLaptopPurposeClarification,
  type ConversationMessage,
} from "./conversation-policy";
import {
  hybridPgVectorSearch,
  isProductMentioned,
  OllamaLangChainChat,
} from "./langchain-rag";
import {
  findCanonicalProduct,
  getSourcePriceCeiling,
  hasStudyOrWorkEvidence,
} from "./product-evidence";

interface RagChatResponse {
  reply: string;
  products: Product[];
  guides: ShoppingGuideReference[];
  amazonSearch?: AmazonSearchReference;
  suggestedReplies: string[];
  model: string;
  grounded: boolean;
}

const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "qwen3:8b";

export async function executeRagChat(
  messages: ConversationMessage[]
): Promise<RagChatResponse> {
  const lastUserIndex = messages.map((message) => message.role).lastIndexOf("user");
  const userQuery = messages[lastUserIndex]?.content.trim();
  if (!userQuery) {
    throw new Error("A non-empty user message is required");
  }

  if (isSocialMessage(userQuery) && userQuery.split(/\s+/).length <= 4) {
    const normalizedSocial = /^hay\b/i.test(userQuery)
      ? userQuery.replace(/^hay\b/i, "hey")
      : userQuery;
    const isThanks = /^(?:thanks|thank you|thx)\b/i.test(userQuery);
    const socialModel = new OllamaLangChainChat({ model: CHAT_MODEL, temperature: 0.35 });
    const socialRes = await socialModel.invoke([
      new SystemMessage(
        isThanks
          ? "You are Elena, SupplyUSA's shopping advisor. Respond warmly in 1-2 brief sentences to the shopper's thanks without recommending products."
          : "You are Elena, SupplyUSA's shopping advisor. Respond warmly and naturally in 1-2 brief sentences to the shopper's greeting and ask what they are shopping for today. Do not recommend products or recite catalog numbers."
      ),
      new HumanMessage(normalizedSocial),
    ]);
    const socialReply =
      typeof socialRes.content === "string" && socialRes.content.trim()
        ? socialRes.content.trim()
        : "Hey there! What are you shopping for today?";
    return {
      reply: socialReply,
      products: [],
      guides: [],
      suggestedReplies: [],
      model: `${CHAT_MODEL} (RAG + LangChain)`,
      grounded: true,
    };
  }

  const previousTurns = messages
    .slice(0, lastUserIndex)
    .filter((message) => message.role === "user" || message.role === "assistant")
    .slice(-6);
  const previousAssistantMessage = messages
    .slice(0, lastUserIndex)
    .findLast((message) => message.role === "assistant")?.content;
  const explicitNamedProductQuery = userQuery.match(
    /^(?:tell me (?:all details |more )?about|pros and cons of|details (?:of|about|for))\s+(.+)/i
  );
  const builtRetrievalQuery = explicitNamedProductQuery ? userQuery : buildRetrievalQuery(messages);
  const preferenceReplacementQuery = explicitNamedProductQuery
    ? undefined
    : buildPreferenceReplacementQuery(
        builtRetrievalQuery,
        userQuery,
        previousAssistantMessage
      );
  const normalizer = new OllamaLangChainChat({ model: CHAT_MODEL, temperature: 0 });
  const model = new OllamaLangChainChat({ model: CHAT_MODEL, temperature: 0.15 });
  const retrievalQuery = explicitNamedProductQuery
    ? userQuery
    : await normalizeRetrievalQuery(
        normalizer,
        preferenceReplacementQuery ?? builtRetrievalQuery,
        preferenceReplacementQuery
          ? "The previous assistant asked the shopper to change a preference. Treat the latest user response as the replacement preference."
          : previousAssistantMessage,
        userQuery
      );
  const clarificationMessages = [
    ...messages,
    { role: "user", content: retrievalQuery },
  ];
  const userConversation = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");
  const budget =
    extractBudget(userQuery) ??
    (extractBudgetFloor(userQuery) || extractBudgetFloor(retrievalQuery)
      ? undefined
      : extractBudget(retrievalQuery) ?? extractBudget(userConversation));
  const budgetFloor = extractBudgetFloor(retrievalQuery);
  const needsLaptopPurpose =
    requiresLaptopPurposeClarification(clarificationMessages);

  const vectorContext = await hybridPgVectorSearch(retrievalQuery, 6);
  const localContext = retrieveShoppingContext(retrievalQuery, 6);
  const sourceProducts = getAllProducts();
  const vectorProducts = sourceProducts.length
    ? vectorContext.products
        .map((product) => findCanonicalProduct(product, sourceProducts))
        .filter((product): product is Product => Boolean(product))
    : vectorContext.products;
  const candidateProducts = uniqueProducts([
    ...localContext.products,
    ...vectorProducts,
  ]);
  const context = {
    products: filterRelevantProducts(
      candidateProducts,
      retrievalQuery,
      budget ?? localContext.detectedBudget,
      budgetFloor,
      clarificationMessages
    ),
    editorialSnippets: [
      ...new Set([...vectorContext.editorialSnippets, ...localContext.editorialSnippets]),
    ],
    guides: mergeGuides(vectorContext.guides, localContext.guides),
    detectedBudget: budget ?? vectorContext.detectedBudget ?? localContext.detectedBudget,
  };
  context.guides = context.guides.filter((guide) =>
    isRelevantGuide(guide, retrievalQuery)
  );
  context.editorialSnippets = context.editorialSnippets.filter((snippet) =>
    isRelevantGuide({ title: "", url: "", description: snippet }, retrievalQuery)
  );

  const productContext = context.products.length
    ? context.products
        .map((product, index) => formatProduct(product, index))
        .join("\n\n")
    : "No matching product records were retrieved.";
  const articleContext = context.guides.length
    ? context.guides
        .map((guide) => `Title: ${guide.title}\nURL: ${guide.url}\nSummary: ${guide.description || "No summary available."}`)
        .join("\n\n")
    : context.editorialSnippets.length
      ? context.editorialSnippets.join("\n")
      : "No matching article records were retrieved.";
  const alreadyAskedFollowUp = previousTurns.some(
    (message) => message.role === "assistant" && message.content.includes("?")
  );
  const useCaseClarificationHint =
    !needsLaptopPurpose &&
    !explicitNamedProductQuery &&
    !alreadyAskedFollowUp &&
    context.products.length > 0
      ? getMissingUseCaseHint(userConversation, userQuery)
      : null;
  const needsUseCaseClarification =
    needsLaptopPurpose || Boolean(useCaseClarificationHint);
  const explicitRecommendationRequest =
    /\b(suggest|recommend|show|find|options?|picks?|give me)\b/i.test(userQuery) ||
    /^(no|nope|any|either|whatever|just show)\b/i.test(userQuery.trim());
  const shouldRecommendNow =
    !needsUseCaseClarification &&
    context.products.length > 0;

  const systemPrompt = `You are Elena, SupplyUSA's shopping advisor. Sound warm, direct, and natural — like a knowledgeable friend texting back, not a support script. Use contractions and plain language; vary your openings; NEVER start with "Got it —" or repeat the shopper's request back to them, and never open with "How can I assist you today" or "I'd be happy to help". Do not repeat your introduction or recite catalog counts.

Answer the latest message using the conversation history. The supplied records are the only source of SupplyUSA product facts.
- Use this concise search interpretation to resolve typos or short follow-up answers: ${retrievalQuery}
- Never invent product names, prices, specifications, testing, rankings, pros, or cons. Only name products that appear in the PRODUCT RECORDS below — if none fit, say you could not verify a match.
- Ask at most one clarifying question, then recommend from the records instead of asking again.
- Recommend only retrieved products that fit the user's stated budget and use. Use the exact product name from a record.
- Treat the latest user message as the active preference when it changes an earlier choice.
- If a requested detail or fit is not supported by the records, say that clearly instead of guessing.
- Do not include product names or cards when asking a clarifying question.
- Keep the answer concise. For greetings, respond briefly; do not make a product recommendation.
- Keep shoppers in this conversation. Do not send external shopping links unless they explicitly ask for Amazon or an external search.
- Interpret common spelling and grammar mistakes using context. Do not correct or criticize the shopper's wording; ask one brief clarification only when the intended request remains unclear.
- Relevant buying guides are supplied with their official URLs. Use them only when useful.
- If no suitable product record was retrieved, say that explicitly. Do not ask unrelated technical-detail questions; ask one relevant question only if it can broaden the search.
- When category, budget, and intended use are clear, recommend now; do not ask about RAM, storage, screen size, or similar details unless the shopper raises them.

${
  needsLaptopPurpose
    ? "REQUIRED NEXT ACTION: The shopper asked for a laptop but has not stated its intended use. Ask one natural, specific question that distinguishes studying/office work from gaming or another use. Do not recommend a product in this turn."
    : useCaseClarificationHint
      ? `REQUIRED NEXT ACTION: ${useCaseClarificationHint}`
      : shouldRecommendNow
        ? 'REQUIRED NEXT ACTION: Recommend 2-3 best-matching products from PRODUCT RECORDS right now using their exact names. Write crisp, natural prose explaining *why* each pick fits the shopper\'s specific use case and how it differs from the others. Do NOT ask another clarifying question before recommending. Never start with "Got it".'
        : "Write crisp, natural prose. If the shopper is asking a general/informational question (such as 'why', 'how', or 'what is'), answer directly without pushing products. Otherwise ask one focused follow-up if a key preference is missing."
}

PRODUCT RECORDS:
${productContext}

EDITORIAL GUIDE RECORDS:
${articleContext}`;

  const history: BaseMessage[] = preferenceReplacementQuery
    ? []
    : previousTurns.map((message) =>
        message.role === "user"
          ? new HumanMessage(message.content)
          : new AIMessage(message.content)
      );
  const prompt = ChatPromptTemplate.fromMessages([
    ["system", systemPrompt],
    new MessagesPlaceholder("history"),
    ["human", "{userQuery}"],
  ]);
  const chain = prompt.pipe(model).pipe(new StringOutputParser());
  let reply = (await chain.invoke({ history, userQuery })).trim();

  if (needsLaptopPurpose && !isLaptopPurposeQuestion(reply)) {
    const correction = await model.invoke([
      new SystemMessage(
        "You are a natural, concise shopping advisor. Ask exactly one friendly question to clarify whether a shopper's laptop is mainly for studying/office work, gaming, or another use. Do not introduce yourself, recommend products, or add facts. Output only the question."
      ),
      new HumanMessage(userQuery),
    ]);
    reply = typeof correction.content === "string" ? correction.content.trim() : "";
  }
  if (useCaseClarificationHint && (!/\?/.test(reply) || context.products.some((product) => isProductMentioned(product, reply)))) {
    const correction = await model.invoke([
      new SystemMessage(
        `${useCaseClarificationHint} Never start with "Got it". Output only the friendly question.`
      ),
      new HumanMessage(userQuery),
    ]);
    const corrected = typeof correction.content === "string" ? correction.content.trim() : "";
    if (corrected) reply = corrected;
  }
  if (
    shouldRecommendNow &&
    !isSocialMessage(userQuery) &&
    !context.products.some((product) => isProductMentioned(product, reply))
  ) {
    const correction = await model.invoke([
      new SystemMessage(
        `Recommend 2-3 best-matching products from the records below using their exact names, and briefly explain why each fits the shopper's request. Do not ask another clarifying question before recommending. Never start with "Got it".\n\n${productContext}`
      ),
      new HumanMessage(retrievalQuery),
    ]);
    const corrected = typeof correction.content === "string" ? correction.content.trim() : "";
    if (corrected) reply = corrected;
  }
  if (
    !needsLaptopPurpose &&
    isShoppingRequest(retrievalQuery) &&
    !isSocialMessage(userQuery) &&
    context.products.length === 0 &&
    !acknowledgesNoMatch(reply)
  ) {
    const correction = await model.invoke([
      new SystemMessage(
      "The retrieval step found no suitable SupplyUSA product match. Reply warmly in 1-2 sentences and say no verified match was found in the available SupplyUSA records. Ask whether the shopper would rather switch intended use while keeping their limit or keep their use and raise the limit. Do not propose a new amount. Keep the shopper in this conversation: do not mention Amazon, external websites, or links. Do not invent product facts. Output only the reply."
      ),
      new HumanMessage(userQuery),
    ]);
    reply = typeof correction.content === "string" ? correction.content.trim() : "";
  }
  if (
    !needsLaptopPurpose &&
    isShoppingRequest(retrievalQuery) &&
    !isSocialMessage(userQuery) &&
    context.products.length === 0 &&
    (!acknowledgesNoMatch(reply) ||
      !hasOnlySourceNumbers(retrievalQuery, reply) ||
      (!/\bamazon\b/i.test(userQuery) && /(?:https?:\/\/|www\.|amazon\.com)/i.test(reply)))
  ) {
    console.warn("No-match response contained unsupported details; using a grounded clarification");
    reply =
      "I couldn't find a verified match in the available SupplyUSA records. Would you rather adjust your budget, intended use, or another preference?";
  }
  if (!reply) {
    throw new Error("The shopping advisor model returned an empty response");
  }
  if (needsLaptopPurpose && !isLaptopPurposeQuestion(reply)) {
    throw new Error("The shopping advisor could not generate the required laptop follow-up");
  }
  if (
    !needsLaptopPurpose &&
    isShoppingRequest(retrievalQuery) &&
    !isSocialMessage(userQuery) &&
    context.products.length === 0 &&
    !acknowledgesNoMatch(reply)
  ) {
    throw new Error("The shopping advisor did not acknowledge the missing product evidence");
  }

  reply = reply.replace(/^Got it\s*[—–\-:,]?\s+/i, "");
  if (reply) {
    reply = reply.charAt(0).toUpperCase() + reply.slice(1);
  }

  const isPureClarifyingQuestion =
    reply.trim().endsWith("?") &&
    !context.products.some((product) => isProductMentioned(product, reply));
  const seenRecommendedNames = new Set<string>();
  const recommendedProducts = (
    needsUseCaseClarification || isPureClarifyingQuestion
      ? []
      : context.products.filter((product) => isProductMentioned(product, reply))
  )
    .filter((product) => {
      const norm = (product.name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (!norm || seenRecommendedNames.has(norm)) return false;
      seenRecommendedNames.add(norm);
      return true;
    })
    .slice(0, 3)
    .map((product) => {
      if (product.specs?.Price) return product;
      const sourcePriceCeiling = getSourcePriceCeiling(product);
      return sourcePriceCeiling
        ? {
            ...product,
            specs: {
              ...product.specs,
              Price: `Guide: under $${sourcePriceCeiling}; current price unlisted`,
            },
          }
        : product;
    });
  const noProductMatch =
    !needsUseCaseClarification &&
    !isPureClarifyingQuestion &&
    isShoppingRequest(retrievalQuery) &&
    !isSocialMessage(userQuery) &&
    recommendedProducts.length === 0;
  const amazonSearch =
    noProductMatch && /\bamazon\b/i.test(userQuery)
      ? makeAmazonSearchReference(retrievalQuery)
      : undefined;
  const guides = (
    recommendedProducts.length > 0 ||
    /\b(?:buying )?guides?\b/i.test(userQuery)
  ) && isShoppingRequest(retrievalQuery) && !isSocialMessage(userQuery)
      ? context.guides.filter(
          (guide) =>
            isSupplyUsaGuide(guide) && isRelevantGuide(guide, retrievalQuery)
        )
      : [];
  let suggestedReplies: string[] = [];
  if (needsLaptopPurpose || noProductMatch) {
    try {
      suggestedReplies = await generateSuggestedReplies(
        normalizer,
        retrievalQuery,
        needsLaptopPurpose ? "clarify-laptop-purpose" : "no-product-match",
        messages.slice(-8)
      );
    } catch (error) {
      console.warn("Unable to generate contextual shopping follow-ups:", error);
      suggestedReplies = fallbackSuggestedReplies(
        retrievalQuery,
        needsLaptopPurpose ? "clarify-laptop-purpose" : "no-product-match"
      );
    }
  }

  return {
    reply,
    products: recommendedProducts,
    guides,
    ...(amazonSearch ? { amazonSearch } : {}),
    suggestedReplies,
    model: `${CHAT_MODEL} (RAG + LangChain)`,
    grounded: context.products.length > 0 || context.guides.length > 0,
  };
}

async function normalizeRetrievalQuery(
  model: OllamaLangChainChat,
  query: string,
  previousAssistantMessage?: string,
  latestUserMessage?: string
): Promise<string> {
  if (isSocialMessage(query)) return query;

  const result = await model.invoke([
    new SystemMessage(
      "You normalize e-commerce shopping search queries. Rewrite the supplied conversation context as one concise, standard catalog search query. Normalize colloquial terms and spelling/grammar mistakes into standard product category terms (for example: 'mobile phone' or 'smart phone' -> 'smartphone'). Preserve the product category, use case, and budget. When the latest user message answers the previous assistant's question, treat that answer as the chosen preference and replace any conflicting older preference, even if the answer is only one word. Do not invent a category, brand, budget, or need. If the intent is unclear, keep the original wording. Output only the rewritten query, with no explanation."
    ),
    new HumanMessage(
      `Conversation-derived shopping request: ${query}\nLatest user message: ${latestUserMessage || query}${
        previousAssistantMessage
          ? `\nPrevious assistant response: ${previousAssistantMessage}`
          : ""
      }`
    ),
  ]);
  const content =
    typeof result.content === "string"
      ? result.content
          .trim()
          .replace(/^(?:search query|normalized query)\s*:\s*/i, "")
          .replace(/^["'`]|["'`]$/g, "")
      : "";
  if (
    !content ||
    content.length > 400 ||
    /[\r\n]/.test(content) ||
    !hasSameNumbers(query, content) ||
    (extractBudget(query) !== undefined &&
      extractBudget(query) !== extractBudget(content)) ||
    (extractBudgetFloor(query) !== undefined &&
      extractBudgetFloor(query) !== extractBudgetFloor(content))
  ) {
    console.warn("Search query normalizer returned an unusable query; using original wording");
    return query;
  }
  return preserveProductTopic(query, content);
}

async function generateSuggestedReplies(
  model: OllamaLangChainChat,
  query: string,
  mode: "clarify-laptop-purpose" | "no-product-match",
  messages: ConversationMessage[]
): Promise<string[]> {
  const instruction =
    mode === "clarify-laptop-purpose"
      ? "The shopper has not said how they will use the laptop. Create exactly 3 concise, first-person replies they can tap to answer the purpose question: studying/work, gaming, and mixed/other use."
      : "No verified product matched the shopper's request. Create exactly 3 concise, first-person replies they can tap: switch to another use while preserving the category and budget; say they are open to a higher budget without choosing a new amount; and relax another relevant preference. Make the first option genuinely different from the unsupported use. Do not claim that any product is available or invent a budget.";
  const conversation = messages
    .map((message) => `${message.role}: ${message.content}`)
    .join("\n");
  const result = await model.invoke([
    new SystemMessage(
      `Generate clickable follow-up replies for a SupplyUSA shopping conversation. ${instruction} Preserve the product category and existing budget. Do not invent amounts, add labels or explanations, or include URLs, external retailers, Amazon, or unsupported product claims. Each item must be a short, natural message the shopper could send. Return exactly a JSON array of 3 strings.`
    ),
    new HumanMessage(`Current shopping intent: ${query}\nConversation:\n${conversation}`),
  ]);
  const output =
    typeof result.content === "string"
      ? result.content
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/i, "")
      : "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch {
    console.warn("Shopping follow-up generator returned invalid JSON");
    return fallbackSuggestedReplies(query, mode);
  }
  if (!Array.isArray(parsed)) {
    console.warn("Shopping follow-up generator returned a non-array response");
    return fallbackSuggestedReplies(query, mode);
  }
  const suggestions = parsed
    .filter(
      (item): item is string =>
        typeof item === "string" &&
        item.trim().length > 5 &&
        item.trim().length <= 120 &&
        !/(?:https?:\/\/|www\.|amazon\.com)/i.test(item) &&
        (item.match(/\d[\d,]*(?:\.\d+)?/g) ?? ([] as string[])).every((number) =>
          (query.match(/\d[\d,]*(?:\.\d+)?/g) ?? ([] as string[])).includes(number)
        )
    )
    .map((item) => item.trim())
    .filter((item, index, all) => all.indexOf(item) === index)
    .slice(0, 3);
  const hasAlternativeUse =
    /\b(?:gaming|games)\b/i.test(query)
      ? suggestions.some((item) => /\b(work|school|study|different use|another use)\b/i.test(item))
      : suggestions.some((item) => /\b(instead|different|another|switch)\b/i.test(item));
  if (suggestions.length < 3 || (mode === "no-product-match" && !hasAlternativeUse)) {
    console.warn("Shopping follow-up generator returned incomplete or irrelevant suggestions");
    return fallbackSuggestedReplies(query, mode);
  }
  return suggestions;
}

function fallbackSuggestedReplies(
  query: string,
  mode: "clarify-laptop-purpose" | "no-product-match"
): string[] {
  if (mode === "clarify-laptop-purpose") {
    return ["Mostly for studying or work", "Mostly for gaming", "A mix of both"];
  }
  const budget =
    query.match(/\b(?:under|below|less than|at most|up to)\s*\$?\s*\d[\d,]*/i)?.[0];
  if (/\b(laptops?|notebooks?|computers?)\b/i.test(query) && /\b(gaming|games)\b/i.test(query)) {
    return [
      `Try a work or school laptop${budget ? ` ${budget}` : ""} instead`,
      "What budget should I consider for a gaming laptop?",
      `What requirement could I relax for a gaming laptop${budget ? ` ${budget}` : ""}?`,
    ];
  }
  if (/\b(laptops?|notebooks?|computers?)\b/i.test(query) && /\b(work|school|study)\b/i.test(query)) {
    return [
      `Show me a work or school laptop${budget ? ` ${budget}` : ""}`,
      `Find an affordable laptop for work${budget ? ` ${budget}` : ""}`,
      "Which laptop records have a verified price?",
    ];
  }
  return [
    "Try a different intended use while keeping my budget",
    "What budget should I consider for this?",
    "What requirement should I relax to find a match?",
  ];
}

function hasSameNumbers(source: string, candidate: string): boolean {
  const numbers = (value: string) =>
    (value.match(/\d[\d,]*(?:\.\d+)?/g) || [])
      .map((number) => Number(number.replace(/,/g, "")))
      .sort((left, right) => left - right);
  return JSON.stringify(numbers(source)) === JSON.stringify(numbers(candidate));
}

function hasOnlySourceNumbers(source: string, candidate: string): boolean {
  const numbers = (value: string) =>
    (value.match(/\d[\d,]*(?:\.\d+)?/g) || []).map((number) =>
      Number(number.replace(/,/g, ""))
    );
  const sourceNumbers = numbers(source);
  return numbers(candidate).every((number) => sourceNumbers.includes(number));
}

function preserveProductTopic(source: string, candidate: string): string {
  const topics = [
    ...source.matchAll(
      /\b(laptops?|notebooks?|chromebooks?|computers?|smartphones?|phones?|tablets?|air purifiers?|purifiers?|dehumidifiers?|humidifiers?|headphones?|earbuds?|skillets?|cookware|heaters?|vacuum cleaners?|cameras?|monitors?|pet supplies?)\b/gi
    ),
  ].map((match) => match[0]);
  const latestTopic = topics.at(-1);
  return latestTopic && !candidate.toLowerCase().includes(latestTopic.toLowerCase())
    ? `${latestTopic} ${candidate}`
    : candidate;
}

function isLaptopPurposeQuestion(reply: string): boolean {
  return (
    /\?/u.test(reply) &&
    /\b(study|studying|school|office|gaming|games|use|purpose)\b/i.test(reply)
  );
}

function acknowledgesNoMatch(reply: string): boolean {
  return /\b(couldn't find|could not find|no suitable match|no matching product|not enough evidence|can't verify|cannot verify|not in (?:the|our) records|records don't confirm)\b/i.test(
    reply
  );
}

function formatProduct(product: Product, index: number): string {
  const specs = Object.entries(product.specs || {})
    .map(([key, value]) => `${key}: ${value}`)
    .join(", ");
  const sourcePriceCeiling = product.specs?.Price
    ? undefined
    : getSourcePriceCeiling(product);
  return `[Product ${index + 1}]
Name: ${product.name}
Category: ${product.category || "Unspecified"}
${specs ? `Specifications: ${specs}` : ""}
${sourcePriceCeiling ? `Price evidence: SupplyUSA describes this pick as under $${sourcePriceCeiling}; the exact current price is not stated.` : ""}
${product.summary ? `Summary: ${product.summary}` : ""}
${product.pros?.length ? `Pros: ${product.pros.join("; ")}` : ""}
${product.cons?.length ? `Cons: ${product.cons.join("; ")}` : ""}
${product.bestFor ? `Best for: ${product.bestFor}` : ""}`;
}

function filterRelevantProducts(
  products: Product[],
  query: string,
  budget: number | undefined,
  budgetFloor: number | undefined,
  messages: ConversationMessage[]
): Product[] {
  const categoryFilters: Array<{
    query: RegExp;
    productName?: RegExp;
    excludeName?: RegExp;
    category?: RegExp;
  }> = [
    { query: /\b(laptops?|notebooks?|chromebooks?|computers?|pc)\b/i, productName: /\b(laptops?|notebooks?|chromebooks?|computers?|macbooks?|pc)\b/i },
    {
      query: /\b(smart\s*phones?|mobile\s*phones?|cell\s*phones?|iphones?|android\s*phones?|phones?)\b/i,
      productName: /\b(smartphones?|phones?|iphones?|pixels?|galaxy|oneplus|xiaomi)\b/i,
      excludeName: /\b(watch|case|cover|stand|holder|mount|charger|cable|screen protector|tablet|ipad|tab\b)\b|^smartphones under \$/i,
    },
    { query: /\b(headphones|earbuds|headset)\b/i, productName: /\b(headphones|earbuds|headset)\b/i },
    { query: /\b(air purifiers?|purifier)\b/i, productName: /\b(purifier)\b/i },
    { query: /\b(dehumidifiers?)\b/i, productName: /\b(dehumidifiers?)\b/i },
    { query: /\b(humidifiers?)\b/i, productName: /\b(humidifiers?)\b/i },
    { query: /\b(pet supplies?)\b/i, category: /^Pet Supplies$/i },
    { query: /\b(skillets?|cast iron|frying pans?|cookware)\b/i, productName: /\b(skillets?|pans?|cookware|dutch ovens?)\b/i },
    { query: /\b(bags?|backpacks?|totes?|handbags?|purses?|crossbody|luggage|suitcases?|duffels?)\b/i, productName: /\b(bags?|backpacks?|totes?|handbags?|purses?|crossbody|luggage|suitcases?|duffels?|briefcases?)\b/i },
    {
      query: /\b(shoes?|sneakers?|boots?|sandals?|footwear|running shoes?|loafers?|heels?)\b/i,
      productName: /\b(shoes?|sneakers?|boots?|sandals?|footwear|loafers?|heels?|trainers?|running)\b/i,
      excludeName: /\b(rack|organizer|cabinet|cleaner|brush|horn|insole|lace)\b/i,
    },
    {
      query: /\b(toys?|playsets?|board games?|puzzles?|lego)\b/i,
      productName: /\b(toys?|playsets?|games?|puzzles?|lego|blocks?|dolls?|kits?)\b/i,
    },
    {
      query: /\b(smart\s*watches?|watches?)\b/i,
      productName: /\b(watch|watches|garmin|apple watch|fitbit|galaxy watch)\b/i,
    },
    {
      query: /\b(skincare|serums?|moisturizers?|cleansers?|sunscreens?|lotions?)\b/i,
      productName: /\b(serum|moisturizer|cleanser|sunscreen|cream|lotion|toner|retinol|skincare)\b/i,
    },
  ];
  const requestedCategory = categoryFilters.find((filter) => filter.query.test(query));
  const broadCategory =
    /\btech(?:nology)?(?:\s*(?:&|and)\s*gadgets?)?\b/i.test(query)
      ? "Tech & Gadgets"
      : /\bhome(?:\s*(?:&|and)\s*garden)?\b/i.test(query)
        ? "Home & Garden"
        : /\bkitchen(?:\s*(?:&|and)\s*cookware)?\b/i.test(query)
          ? "Kitchen"
          : undefined;
  const userText = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");
  const needsGamingEvidence = /\b(game|gaming|games)\b/i.test(userText);
  const needsStudyEvidence = /\b(study|studying|school|schoolwork|coursework|college|student)\b/i.test(userText);

  const asksFemale = /\b(women'?s?|female|ladies|girlfriend|wife|mom|mother|sister|daughter|her)\b/i.test(`${userText} ${query}`);
  const asksMale = /\b(men'?s?|male|guys?|boyfriend|husband|dad|father|brother|son|him)\b/i.test(`${userText} ${query}`);
  const asksTeen = /\b(teens?|teenage|teenagers?|young adult)\b/i.test(`${userText} ${query}`);
  const asksSenior = /\b(seniors?|elderly|older\s+(?:adults?|people|parents?|men|women)|grandma|grandpa|grandparents?)\b/i.test(`${userText} ${query}`);

  return products.filter((product) => {
    const categoryText = [product.name, product.articleTitle]
      .filter(Boolean)
      .join(" ");
    if (requestedCategory?.productName && !requestedCategory.productName.test(categoryText)) return false;
    if (requestedCategory?.excludeName && requestedCategory.excludeName.test(product.name || "")) return false;
    if (requestedCategory?.category && !requestedCategory.category.test(product.category || "")) return false;
    if (broadCategory && product.category !== broadCategory) return false;
    const demoText = [product.name, product.articleTitle, product.summary, product.bestFor]
      .filter(Boolean)
      .join(" ");
    if (asksFemale && /\b(men'?s|for men|boys?)\b/i.test(demoText) && !/\b(women|unisex)\b/i.test(demoText)) return false;
    if (asksMale && /\b(women'?s|for women|ladies|girls?)\b/i.test(demoText) && !/\b(men|unisex)\b/i.test(demoText)) return false;
    if (asksTeen && /\b(toddler|infant|newborn|ages?\s*[1-5]\b)\b/i.test(demoText)) return false;
    if (asksSenior && /\b(toddler|infant|newborn|kids?|teen)\b/i.test(demoText)) return false;
    const price = parseProductPrice(product.specs?.Price);
    const sourcePriceCeiling = price === undefined ? getSourcePriceCeiling(product) : undefined;
    // Only exclude when the price is KNOWN to exceed the budget; unknown price stays eligible.
    if (
      budget &&
      (price === undefined
        ? sourcePriceCeiling !== undefined && sourcePriceCeiling > budget
        : price > budget)
    ) return false;
    if (
      budget &&
      budget <= 900 &&
      price === undefined &&
      sourcePriceCeiling === undefined &&
      /\b(macbook\s+pro|thinkpad\s+x1\s+carbon|dell\s+xps|zenbook|surface\s+laptop|premium\s+(?:laptop|flagship|ultrabook|windows\s+laptop)|flagship)\b/i.test(
        [product.name, product.summary, product.buyingAdvice].filter(Boolean).join(" ")
      )
    ) {
      return false;
    }
    if (budgetFloor && (price === undefined || price < budgetFloor)) return false;

    const evidence = [
      product.name,
      product.summary,
      product.bestFor,
      product.description?.join(" "),
      product.features?.join(" "),
      product.pros?.join(" "),
      product.specs ? Object.values(product.specs).join(" ") : "",
    ]
      .filter(Boolean)
      .join(" ");
    if (needsGamingEvidence && !/\b(gam(?:e|ing)|gpu|graphics)\b/i.test(evidence)) return false;
    if (needsStudyEvidence && !hasStudyOrWorkEvidence(evidence)) return false;
    return true;
  });
}

function parseProductPrice(value?: string): number | undefined {
  if (!value) return undefined;
  const prices = value.match(/\d[\d,]*(?:\.\d+)?/g)?.map((item) =>
    Number(item.replace(/,/g, ""))
  );
  if (!prices?.length || prices.some((price) => !Number.isFinite(price))) return undefined;
  return Math.max(...prices);
}

function isRelevantGuide(guide: ShoppingGuideReference, query: string): boolean {
  const guideText = `${guide.title} ${guide.description || ""}`.toLowerCase();
  const topicRules: Array<{ query: RegExp; guide: RegExp }> = [
    { query: /\bdehumidifiers?\b/i, guide: /\bdehumidifiers?\b/i },
    { query: /\bhumidifiers?\b/i, guide: /\bhumidifiers?\b/i },
    { query: /\bair purifiers?\b/i, guide: /\bair purifiers?\b/i },
    { query: /\b(laptops?|notebooks?|chromebooks?|computers?)\b/i, guide: /\b(laptops?|notebooks?|chromebooks?|computers?)\b/i },
    { query: /\b(headphones|earbuds|headset)\b/i, guide: /\b(headphones|earbuds|headset)\b/i },
    { query: /\b(skillets?|cast iron|frying pans?|cookware)\b/i, guide: /\b(skillets?|cast iron|pans?|cookware|dutch ovens?)\b/i },
    { query: /\bpet supplies?\b/i, guide: /\b(pet|dog|cat)\b/i },
  ];
  const topic = topicRules.find((rule) => rule.query.test(query));
  if (topic) return topic.guide.test(guideText);

  const ignoredTerms = new Set([
    "about", "best", "find", "help", "need", "some", "want", "with", "what",
    "when", "where", "which", "would",
  ]);
  const terms = query.toLowerCase().match(/[a-z0-9]{4,}/g) || [];
  return terms.some(
    (term) => !ignoredTerms.has(term) && guideText.includes(term)
  );
}

function mergeGuides(
  ...collections: ShoppingGuideReference[][]
): ShoppingGuideReference[] {
  const unique = new Map<string, ShoppingGuideReference>();
  for (const guide of collections.flat()) {
    if (guide.url && !unique.has(guide.url)) unique.set(guide.url, guide);
  }
  return [...unique.values()].slice(0, 3);
}

function uniqueProducts(products: Product[]): Product[] {
  const seen = new Set<string>();
  return products.filter((product) => {
    const key = product.asin
      ? `asin:${product.asin.toLowerCase()}`
      : `name:${product.name.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isSupplyUsaGuide(guide: ShoppingGuideReference): boolean {
  try {
    const url = new URL(guide.url);
    return url.protocol === "https:" && /(^|\.)supplyusa\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

function makeAmazonSearchReference(query: string): AmazonSearchReference {
  const searchIntent = query
    .replace(
      /^(?:help me choose|help me find|i need|i want|i'm shopping for|i am shopping for|i'm looking for|i am looking for|looking for|find me|recommend)\s+/i,
      ""
    )
    .replace(/\b(?:my priority is|priority is|my budget is|budget is)\b.*$/i, "")
    .replace(/\bproducts?\b/gi, " ");
  const searchStopWords = new Set([
    "i", "need", "want", "looking", "find", "me", "for", "the", "a", "an",
    "and", "my", "based", "on", "using", "supplyusa", "research", "ask",
    "follow", "up", "if", "you", "more", "detail", "help", "choose", "shopping",
    "product", "priority", "budget", "use", "recommend",
  ]);
  const searchTerms = (searchIntent.match(/[a-z0-9]+/gi) || []).filter(
    (term) => !searchStopWords.has(term.toLowerCase())
  );
  const searchQuery = cleanAmazonSearchQuery(searchTerms.slice(0, 5).join(" "));
  const tag = process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG || "example-07";
  return {
    query: searchQuery,
    url: `https://www.amazon.com/s?k=${encodeURIComponent(searchQuery)}&tag=${encodeURIComponent(tag)}`,
  };
}
