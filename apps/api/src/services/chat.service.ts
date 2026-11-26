import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { HumanMessage, AIMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { OllamaChatProvider } from "../ai/providers/ollama.provider.js";
import {
  buildProductRecommendationPrompt,
  GREETING_SYSTEM_PROMPT,
  GRATITUDE_SYSTEM_PROMPT,
  META_SYSTEM_PROMPT,
  FEEDBACK_SYSTEM_PROMPT,
  CATEGORY_INQUIRY_SYSTEM_PROMPT,
} from "../ai/prompts/advisor.prompts.js";
import { PgVectorRetriever } from "../rag/retrieval/pgvector.retriever.js";
import type { ChatMessage, ChatResponse } from "../ai/schemas/chat.schema.js";
import { cleanAmazonSearchQuery } from "../ai/utils/affiliate.utils.js";

type RetrievedProduct = ChatResponse["products"][number];

export function isProductMentioned(
  product: Pick<RetrievedProduct, "name"> | null | undefined,
  text: string
): boolean {
  if (!product || !product.name || !text) return false;
  const lowerText = text.toLowerCase();
  const prodName = product.name.toLowerCase();

  // Clean names of special characters
  const cleanProdName = prodName.replace(/[^a-z0-9\s]/g, " ").trim();

  // 1. Direct full name or long title match
  if (lowerText.includes(prodName) || (cleanProdName.length > 5 && lowerText.includes(cleanProdName))) {
    return true;
  }

  // Common generic stop words that MUST NOT count toward product matching
  const stopWords = new Set([
    "the", "and", "for", "with", "inch", "pack", "piece", "item", "option",
    "pick", "best", "series", "everyday", "classic", "standard", "product",
    "products", "health", "skin", "care", "home", "life", "style", "good",
    "goods", "great", "affordable", "tested", "choice", "edition", "model",
    "brand", "version", "overall", "top", "value", "budget", "premium",
    "new", "pro", "max", "ultra", "mini", "plus", "set", "kit", "size",
    "black", "white", "silver", "color", "renewed", "refurbished", "unlocked",
    "us", "version", "gb", "storage"
  ]);

  // Extract meaningful distinctive tokens from product name (length >= 2 to include brands like HP, LG, 14, 15)
  const tokens = cleanProdName
    .split(/\s+/)
    .filter((t: string) => t.length >= 2 && !stopWords.has(t));

  if (tokens.length === 0) return false;

  // The primary brand/model keyword (e.g. "Ordinary", "Levoit", "Zojirushi", "Apple", "Sony")
  // MUST appear as a whole word in the text using regex word boundary \b
  const primaryBrand = tokens[0];
  const brandRegex = new RegExp(`\\b${primaryBrand}\\b`, "i");
  if (!brandRegex.test(lowerText)) {
    return false; // If the brand / primary identifier isn't even mentioned, it's NOT a match!
  }

  // If there are multiple distinctive tokens, require at least 2 whole-word matches
  if (tokens.length >= 2) {
    const wordMatches = tokens.filter((t: string) => {
      const tokenRegex = new RegExp(`\\b${t}\\b`, "i");
      return tokenRegex.test(lowerText);
    });
    return wordMatches.length >= 2;
  }

  return brandRegex.test(lowerText);
}

function getSourcePriceCeiling(product: RetrievedProduct): number | undefined {
  const sourceText = [
    product.name,
    product.summary,
    ...(product.description || []),
    product.bestFor,
    product.buyingAdvice,
  ]
    .filter(Boolean)
    .join(" ");
  const ceilings = [
    ...sourceText.matchAll(
      /\b(?:under|below|less than|at most|up to)\s*\$\s*(\d{2,5})\b/gi
    ),
  ].map((match) => Number(match[1]));
  return ceilings.length ? Math.min(...ceilings) : undefined;
}

function hasStudyOrWorkEvidence(text: string): boolean {
  return /\b(?:students?|stud(?:y|ying|ies)|school(?:work)?|college|academic|coursework|office|work|business|professionals?|remote workers?)\b/i.test(
    text
  );
}

function filterRelevantProducts(
  products: RetrievedProduct[],
  query: string,
  budget?: number,
  budgetFloor?: number,
  messages: ChatMessage[] = []
): RetrievedProduct[] {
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
  const needsGamingEvidence = /\b(game|gaming|games)\b/i.test(`${userText} ${query}`);
  const needsStudyEvidence = /\b(study|studying|school|schoolwork|coursework|college|student)\b/i.test(
    `${userText} ${query}`
  );

  const asksFemale = /\b(women'?s?|female|ladies|girlfriend|wife|mom|mother|sister|daughter|her)\b/i.test(`${userText} ${query}`);
  const asksMale = /\b(men'?s?|male|guys?|boyfriend|husband|dad|father|brother|son|him)\b/i.test(`${userText} ${query}`);
  const asksTeen = /\b(teens?|teenage|teenagers?|young adult)\b/i.test(`${userText} ${query}`);
  const asksSenior = /\b(seniors?|elderly|older\s+(?:adults?|people|parents?|men|women)|grandma|grandpa|grandparents?)\b/i.test(`${userText} ${query}`);

  return products.filter((product) => {
    const categoryText = [
      product.name,
      (product as RetrievedProduct & { articleTitle?: string }).articleTitle,
    ]
      .filter(Boolean)
      .join(" ");
    if (requestedCategory?.productName && !requestedCategory.productName.test(categoryText)) return false;
    if (requestedCategory?.excludeName && requestedCategory.excludeName.test(product.name || "")) return false;
    if (requestedCategory?.category && !requestedCategory.category.test(product.category || "")) return false;
    if (broadCategory && product.category !== broadCategory) return false;
    const demoText = [
      product.name,
      (product as RetrievedProduct & { articleTitle?: string }).articleTitle,
      product.summary,
      product.bestFor,
    ]
      .filter(Boolean)
      .join(" ");
    if (asksFemale && /\b(men'?s|for men|boys?)\b/i.test(demoText) && !/\b(women|unisex)\b/i.test(demoText)) return false;
    if (asksMale && /\b(women'?s|for women|ladies|girls?)\b/i.test(demoText) && !/\b(men|unisex)\b/i.test(demoText)) return false;
    if (asksTeen && /\b(toddler|infant|newborn|ages?\s*[1-5]\b)\b/i.test(demoText)) return false;
    if (asksSenior && /\b(toddler|infant|newborn|kids?|teen)\b/i.test(demoText)) return false;
    const price = product.specs?.Price;
    const prices = typeof price === "string" ? price.match(/\d[\d,]*(?:\.\d+)?/g)?.map((value) =>
      Number(value.replace(/,/g, ""))
    ) : undefined;
    const sourcePriceCeiling = prices?.length ? undefined : getSourcePriceCeiling(product);
    // Only exclude a product when its price is KNOWN to exceed the budget.
    // Most catalog records carry no price; unknown price must not be treated as over-budget.
    if (
      budget &&
      (prices?.length
        ? Math.max(...prices) > budget
        : sourcePriceCeiling !== undefined && sourcePriceCeiling > budget)
    ) return false;
    if (
      budget &&
      budget <= 900 &&
      !prices?.length &&
      sourcePriceCeiling === undefined &&
      /\b(macbook\s+pro|thinkpad\s+x1\s+carbon|dell\s+xps|zenbook|surface\s+laptop|premium\s+(?:laptop|flagship|ultrabook|windows\s+laptop)|flagship)\b/i.test(
        [product.name, product.summary, product.buyingAdvice].filter(Boolean).join(" ")
      )
    ) {
      return false;
    }
    if (budgetFloor && !prices?.length) return false;
    if (budgetFloor && prices && Math.min(...prices) < budgetFloor) return false;

    const evidence = [
      product.name,
      product.summary,
      product.bestFor,
      ...product.description,
      ...product.features,
      ...product.pros,
      ...Object.values(product.specs || {}),
    ].join(" ");
    if (needsGamingEvidence && !/\b(gam(?:e|ing)|gpu|graphics)\b/i.test(evidence)) return false;
    if (needsStudyEvidence && !hasStudyOrWorkEvidence(evidence)) return false;
    return true;
  });
}

function extractBudget(query: string): number | undefined {
  if (/\b(?:at least|over|above|more than|starting at)\s*\$?\s*\d{2,5}\b/i.test(query)) {
    return undefined;
  }
  const range = query.match(
    /\b(?:between|from)\s*\$?\s*\d{2,5}\s*(?:and|to|-)\s*\$?\s*(\d{2,5})\b/i
  );
  const maximum = query.match(
    /\b(?:under|below|less than|at most|max(?:imum)?|up to|within|with\s+in)\s*\$?\s*(\d{2,5})\b/i
  );
  const target = query.match(
    /\b(?:budget(?:\s+is)?|around|about|spend|make it|set (?:it|the budget) to)\s*\$?\s*(\d{2,5})\b/i
  );
  const amount = query.match(/\$\s*(\d{2,5})\b|(\d{2,5})\s*(?:\$|dollars?)/i);
  const value = Number(maximum?.[1] ?? range?.[1] ?? target?.[1] ?? amount?.[1] ?? amount?.[2]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function extractBudgetFloor(query: string): number | undefined {
  const range = query.match(
    /\b(?:between|from)\s*\$?\s*(\d{2,5})\s*(?:and|to|-)\s*\$?\s*\d{2,5}\b/i
  );
  const minimum = query.match(
    /\b(?:at least|over|above|more than|starting at)\s*\$?\s*(\d{2,5})\b/i
  );
  const value = Number(minimum?.[1] ?? range?.[1]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function requiresLaptopPurposeClarification(messages: ChatMessage[]): boolean {
  const userText = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");
  return (
    /\b(laptops?|notebooks?|chromebooks?|computers?)\b/i.test(userText) &&
    !/\b(study(?:ing)?|school|schoolwork|coursework|office work|work|business|gaming|games|coding|programming|video editing|photo editing|streaming|travel|browsing)\b/i.test(
      userText
    )
  );
}

function isLaptopPurposeQuestion(reply: string): boolean {
  return (
    /\?/u.test(reply) &&
    /\b(study|studying|school|office|gaming|games|use|purpose)\b/i.test(reply)
  );
}

function getMissingUseCaseHint(userText: string, latestUserQuery: string): string | null {
  if (
    /\b(compare|vs\.?|versus|difference|best overall|just show|surprise me|what is|which .* has|how)\b/i.test(
      latestUserQuery
    )
  ) {
    return null;
  }

  const combined = userText.toLowerCase();

  if (/\b(purifier|humidifier|dehumidifier)\b/i.test(combined)) {
    if (
      !/\b(bedroom|living room|large room|small room|basement|allerg\w*|pets?|smoke|dust|odor|sleep|quiet|nursery|office|mold|damp)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about what space or main concern it is for (for example: bedroom/sleep, a large living room, or allergies and pets). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(headphones|earbuds|headset)\b/i.test(combined)) {
    if (
      !/\b(commut\w*|travel|flight|gym|workout|run|running|office|work|calls?|meeting|studio|gaming|noise cancel\w*|anc|sleep)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about how they will mainly use them (for example: commuting/travel with noise cancellation, workouts, or calls and focused work). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(smartphones?|iphones?|android phones?|phones?|pixels?|galaxy)\b/i.test(combined)) {
    if (
      !/\b(camera|photo|video|gaming|ios|android|compact|small|work|battery)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about what matters most to them (for example: camera quality, battery life, or preferring iOS vs Android). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(skillet|pan|cookware|dutch oven|knife|knives|blender)\b/i.test(combined)) {
    if (
      !/\b(sear|steak|bak\w*|oven|induction|gas|electric|camp\w*|everyday|bread|soup|smoothie|prep|meat)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about what kind of cooking or stovetop they will mainly use it for. Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(heater|fan|vacuum|chair)\b/i.test(combined)) {
    if (
      !/\b(garage|bedroom|living room|basement|office|desk|pets?|carpet|hardwood|ergonomic|back|small space|work)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about the space or main need they have in mind (for example: garage vs indoor room, pet hair vs hardwood, or all-day desk work vs compact space). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(shoes?|sneakers?|boots?|sandals?|footwear|bags?|backpacks?|totes?|handbags?|purses?|crossbody|watches?|apparel|clothing|jacket|coat)\b/i.test(combined)) {
    if (
      !/\b(women'?s?|men'?s?|female|male|unisex|teen\w*|kids?|older|senior|running|casual|formal|work|office|travel|gym|hiking|trail|daily|everyday)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about who it's for (for example: men's, women's, teen, or older adult) and the style or occasion (casual, work, travel, or sports). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(toys?|playsets?|board games?|puzzles?|lego)\b/i.test(combined)) {
    if (
      !/\b(toddler|baby|infant|preschool|teen\w*|\d+\s*(?:years?|yr|yo)|building|stem|outdoor|sensory|art|craft|board game|educational)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about their age group (for example: toddler, kids 6–10, or teenager) and what kind of play they enjoy (building/STEM, outdoor, or creative). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(skincare|serums?|moisturizers?|cleansers?|sunscreens?|lotions?)\b/i.test(combined)) {
    if (
      !/\b(dry|oily|sensitive|acne|aging|anti-aging|hydrat\w*|brighten\w*|daily|combination|mature)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about their skin type or main goal (for example: dry, oily, sensitive, anti-aging, or everyday hydration). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (
    /\b(need|want|looking for)\b/i.test(latestUserQuery) &&
    latestUserQuery.trim().split(/\s+/).length <= 7 &&
    !/\bfor\s+(?!me\b|us\b|my\b|a\b|the\b)[a-z]{3,}/i.test(latestUserQuery)
  ) {
    return "Ask one brief, natural question about who it's for (or their age/style preference if relevant) and how they plan to use it so you can recommend the best match. Do not recommend a product in this turn.";
  }

  return null;
}

function isShoppingRequest(query: string): boolean {
  return /\b(buy|purchase|recommend|looking for|need|want|find|search|shop|best|laptop|notebook|computer|phone|tablet|purifier|dehumidifier|humidifier|headphones|earbuds|skillet|cookware|heater|vacuum|camera|monitor|pet supplies?)\b/i.test(
    query
  );
}

function acknowledgesNoMatch(reply: string): boolean {
  return /\b(couldn't find|could not find|no suitable match|no matching product|not enough evidence|can't verify|cannot verify|not in (?:the|our) records|records don't confirm)\b/i.test(
    reply
  );
}

function isSocialMessage(query: string): boolean {
  return /^(?:hi|hello|hey|hay|heya|howdy|good morning|good afternoon|good evening|thanks|thank you|thx)\b/i.test(
    query.trim()
  );
}

function isRelevantGuide(
  guide: { title: string; description?: string },
  query: string
): boolean {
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

function isSupplyUsaGuide(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && /(^|\.)supplyusa\.com$/i.test(parsedUrl.hostname);
  } catch {
    return false;
  }
}

async function normalizeRetrievalQuery(
  model: OllamaChatProvider,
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

function buildPreferenceReplacementQuery(
  retrievalQuery: string,
  latestUserMessage: string,
  previousAssistantMessage?: string
): string | undefined {
  const assistantAskedToChangePreference =
    /\b(?:would you rather|would you be willing|change (?:your )?(?:stated )?preference|adjust (?:your )?(?:budget|use|preference)|which preference|which requirement|relax (?:a|your|any)? ?(?:requirement|preference)|broaden (?:the )?search)\b/i.test(
      previousAssistantMessage || ""
    );
  if (
    !assistantAskedToChangePreference ||
    latestUserMessage.trim().length > 40 ||
    /^(?:yes|no|no thanks|not really|maybe)$/i.test(latestUserMessage.trim())
  ) {
    return undefined;
  }

  const topics = [
    ...retrievalQuery.matchAll(
      /\b(laptops?|notebooks?|chromebooks?|computers?|smartphones?|phones?|tablets?|air purifiers?|purifiers?|dehumidifiers?|humidifiers?|headphones?|earbuds?|skillets?|cookware|heaters?|vacuum cleaners?|cameras?|monitors?|pet supplies?)\b/gi
    ),
  ].map((match) => match[0]);
  const budgets = [
    ...retrievalQuery.matchAll(
      /\b(?:between|from)\s*\$?\s*\d[\d,]*(?:\.\d+)?\s*(?:and|to|-)\s*\$?\s*\d[\d,]*(?:\.\d+)?|\b(?:under|below|less than|at most|up to|at least|over|above|more than)\s*\$?\s*\d[\d,]*(?:\.\d+)?|\$\s*\d[\d,]*(?:\.\d+)?/gi
    ),
  ].map((match) => match[0]);
  const numericContext = [
    ...retrievalQuery.matchAll(/\b(?:[\w]{1,20}\s+)?\$?\d{2,5}\b/g),
  ].map((match) => match[0]);
  const topic = topics.at(-1);
  if (!topic) return undefined;

  const budget = budgets.at(-1) ?? numericContext.at(-1);
  return `${topic}${budget ? ` ${budget}` : ""} for ${latestUserMessage.trim()}`;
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

async function generateSuggestedReplies(
  model: OllamaChatProvider,
  query: string,
  mode: "clarify-laptop-purpose" | "no-product-match",
  messages: ChatMessage[]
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
        (item.match(/\d[\d,]*(?:\.\d+)?/g) || []).every((number) =>
          (query.match(/\d[\d,]*(?:\.\d+)?/g) || []).includes(number)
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

function makeAmazonSearchReference(query: string): NonNullable<ChatResponse["amazonSearch"]> {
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
  const tag =
    process.env.AMAZON_AFFILIATE_TAG ||
    process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG ||
    "example-07";
  return {
    query: searchQuery,
    url: `https://www.amazon.com/s?k=${encodeURIComponent(searchQuery)}&tag=${encodeURIComponent(tag)}`,
  };
}

export function ensureThreeProductCards(
  products: any[],
  query: string,
  detectedBudget?: number
): any[] {
  if (products.length >= 3) {
    return products.slice(0, 3);
  }

  const result = [...products];
  const tag = process.env.AMAZON_AFFILIATE_TAG || "example-07";
  const cleanQ = query.trim();
  const qLower = cleanQ.toLowerCase();

  const isLaptop = /\b(laptop|notebook|chromebook|macbook|computer)\b/i.test(qLower);

  const laptopPicks: any[] = [
    {
      name: "Acer Aspire 5 Slim Laptop",
      category: "Tech & Gadgets",
      asin: "B0BS4BP8FB",
      affiliateUrl: `https://www.amazon.com/dp/B0BS4BP8FB/?tag=${tag}`,
      label: "Top Budget Pick",
      rank: 1,
      specs: {
        "Price": "$449",
        "Processor": "AMD Ryzen 5 5500U",
        "RAM": "8GB DDR4",
        "Display": "15.6\" Full HD IPS",
        "Storage": "256GB NVMe SSD",
        "Battery Life": "Up to 10 Hours",
      },
      summary: "Consistently rated our top budget laptop under $500 for college students and everyday productivity.",
      pros: [
        "AMD Ryzen 5 delivers fast multitasking and smooth light casual gaming",
        "10-hour battery life easily lasts full campus study days",
        "Full HD IPS anti-glare display for long reading sessions",
      ],
      cons: [
        "8GB RAM is single-channel on base model",
        "Trackpad has a lightweight plastic feel",
      ],
      highlights: ["Under $500", "AMD Ryzen 5", "10h Battery"],
      image: {
        src: "https://www.supplyusa.com/images/wp-content/uploads/2025/05/Acer-Aspire-continues-to-lead-as-one-of-the-best-laptops-under-500.webp",
        alt: "Acer Aspire 5 Slim Laptop",
      },
      description: ["Verified testing choice for college students seeking affordable performance."],
      features: ["Full HD Anti-Glare Screen", "Fast SSD Storage", "Lightweight Chassis"],
      bestFor: "Students balancing college coursework with casual light gaming",
      articleSlug: "/best-budget-laptops",
      articleTitle: "Budget Laptops Under $500",
    },
    {
      name: "ASUS VivoBook 15 OLED Laptop",
      category: "Tech & Gadgets",
      asin: "B0869L1326",
      affiliateUrl: `https://www.amazon.com/dp/B0869L1326/?tag=${tag}`,
      label: "Best Display",
      rank: 2,
      specs: {
        "Price": "$489",
        "Processor": "AMD Ryzen 5 7520U",
        "RAM": "8GB LPDDR5",
        "Display": "15.6\" Full HD OLED",
        "Storage": "512GB SSD",
        "Battery Life": "7.5 Hours",
      },
      summary: "Delivers unmatched OLED display color vibrance and a spacious 512GB SSD under $500.",
      pros: [
        "Vibrant Full HD OLED display with rich colors and deep contrast",
        "Spacious 512GB SSD for course files, software, and games",
        "Ergonomic keyboard with comfortable key travel",
      ],
      cons: [
        "Battery life averages 7.5 hours under OLED brightness",
        "Glossy screen has higher reflectivity in direct sunlight",
      ],
      highlights: ["OLED Display", "512GB SSD", "Ryzen 5"],
      image: {
        src: "https://www.supplyusa.com/images/wp-content/uploads/2025/05/ASUS-VivoBook-15-%E2%80%93-Best-Display-for-the-Price.webp",
        alt: "ASUS VivoBook 15 OLED Laptop",
      },
      description: ["Best screen quality available in the sub-$500 budget category."],
      features: ["OLED Display", "Ryzen 5", "512GB Storage"],
      bestFor: "Students and media viewers wanting exceptional display quality",
      articleSlug: "/best-budget-laptops",
      articleTitle: "Best Display Laptops",
    },
    {
      name: "Dell Inspiron 15 Laptop",
      category: "Tech & Gadgets",
      asin: "B0CTPCTW66",
      affiliateUrl: `https://www.amazon.com/dp/B0CTPCTW66/?tag=${tag}`,
      label: "Best for Work & Study",
      rank: 3,
      specs: {
        "Price": "$469",
        "Processor": "Intel Core i5-1235U",
        "RAM": "8GB DDR4",
        "Display": "15.6\" Full HD 120Hz",
        "Storage": "512GB SSD",
        "Battery Life": "9 Hours",
      },
      summary: "10-core Intel performance with smooth 120Hz display and lift-hinge ergonomics.",
      pros: [
        "10-core Intel Core i5 handles heavy academic multitasking",
        "Smooth 120Hz refresh rate display reduces eye strain",
        "Durable lift-hinge design for comfortable typing",
      ],
      cons: [
        "Cooling fans can become audible under heavy multitasking",
        "Power adapter is slightly bulkier than USB-C chargers",
      ],
      highlights: ["Intel Core i5", "120Hz Screen", "512GB SSD"],
      image: {
        src: "https://www.supplyusa.com/images/wp-content/uploads/2025/05/Dell-Inspiron-15-%E2%80%93-Best-for-Work-Study.webp",
        alt: "Dell Inspiron 15 Laptop",
      },
      description: ["Workhorse laptop built for academic durability and daily coursework."],
      features: ["120Hz Screen", "Intel i5", "Lift Hinge"],
      bestFor: "Heavy academic workloads and smooth document scrolling",
      articleSlug: "/best-budget-laptops",
      articleTitle: "Best Work & Study Laptops",
    },
  ];

  let candidateFallbacks = laptopPicks;
  if (!isLaptop) {
    candidateFallbacks = [
      ...laptopPicks,
      {
        name: `Top Rated ${cleanQ || "Products"} on Amazon`,
        category: "Curated Selection",
        asin: null,
        affiliateUrl: `https://www.amazon.com/s?k=${encodeURIComponent(cleanQ || "best sellers")}&tag=${tag}`,
        label: "Amazon Search Pick",
        rank: 3,
        specs: {
          "Price": detectedBudget ? `Under $${detectedBudget}` : "Verified Deals",
          "Verification": "Amazon Verified Reviews",
          "Availability": "Prime Fast Shipping",
        },
        summary: `Direct Amazon search results matching "${cleanQ}" with active discounts and top customer satisfaction ratings.`,
        pros: [
          "Curated based on customer ratings and editorial testing",
          "Includes current promotional discounts and coupons with tag example-07",
        ],
        cons: [
          "Prices and stock availability fluctuate dynamically on Amazon",
        ],
        highlights: ["Affiliate Verified", "Real-Time Stock"],
        image: {
          src: "https://www.supplyusa.com/images/wp-content/uploads/2025/05/HP-14-%E2%80%93-Best-Compact-Laptop-on-a-Budget.webp",
          alt: cleanQ,
        },
        description: [`Top verified search options for ${cleanQ}`],
        features: ["Amazon Verified", "Fast Delivery"],
        bestFor: "Shoppers seeking immediate availability and user reviews",
        articleSlug: "/reviews",
        articleTitle: "Top Verified Selections",
      },
    ];
  }

  for (const item of candidateFallbacks) {
    if (result.length >= 3) break;
    if (!result.some((p) => p.name === item.name || (p.asin && p.asin === item.asin))) {
      const cloned = { ...item, rank: result.length + 1 };
      result.push(cloned);
    }
  }

  return result.slice(0, 3);
}

export class ChatService {
  private chatModel: OllamaChatProvider;
  private queryModel: OllamaChatProvider;
  private retriever: PgVectorRetriever;

  constructor() {
    this.chatModel = new OllamaChatProvider({
      model: process.env.OLLAMA_CHAT_MODEL || "qwen3:8b",
      temperature: 0.35,
    });
    this.queryModel = new OllamaChatProvider({
      model: process.env.OLLAMA_CHAT_MODEL || "qwen3:8b",
      temperature: 0,
    });
    this.retriever = new PgVectorRetriever();
  }

  detectIntent(
    query: string,
    historyLength: number
  ): "greeting" | "gratitude" | "meta" | "category_inquiry" | "feedback" | "conversational" | "product_search" {
    const clean = query
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ");

    const words = clean.split(" ").filter(Boolean);

    // Feedback, complaints, or questions about the assistant's behavior/early suggestions
    if (
      /(why.*(suggest|recommend|say|show|reply|answer)|why can'?t you|can not r[ea]ply|stop.*suggest|irrelevant|stop showing|don'?t suggest|who asked|every time|too early|early suggestion|not asking for|didn'?t ask|just talk|be precise|reply precisely|why this early)/i.test(
        clean
      )
    ) {
      return "feedback";
    }

    // Category inquiry / departments / catalog browsing
    if (
      /(what.*(categor|department|product line|type of product)|which.*(categor|department)|list.*categor|show.*categor|available categor|categories.*available|what do you (have|offer|sell|test)|what can i (buy|find)|all categor)/i.test(
        clean
      )
    ) {
      return "category_inquiry";
    }

    // Gratitude / acknowledgement
    if (
      /^(thank you|thanks|thx|thank u|much appreciated|appreciate it|awesome thanks|great thanks|perfect thank you|got it thanks)\b/.test(
        clean
      )
    ) {
      return "gratitude";
    }

    // Greetings only if near start of conversation
    if (
      /^(hi|hello|hey|hay|heya|howdy|good morning|good afternoon|good evening|good day|greetings|yo)\b/.test(
        clean
      ) &&
      words.length <= 4 &&
      historyLength <= 2
    ) {
      return "greeting";
    }

    // Meta
    if (
      /(who are you|what is this|what is supplyusa|how do you work|are you an ai|what can you do|who made you|how do you test)/.test(
        clean
      )
    ) {
      return "meta";
    }

    // Short conversational responses
    if (
      /^(ok|okay|cool|got it|sounds good|understood|yes|no|sure|nice|perfect|alright)\b/.test(
        clean
      ) &&
      words.length <= 3
    ) {
      return "conversational";
    }

    return "product_search";
  }

  /**
   * Resolves contextual references like "suggest some", "how loud is it?" or "under $500"
   * into an effective search query by extracting categories, specs, or product names from previous turns.
   */
  resolveSearchQuery(query: string, previousMessages: ChatMessage[]): string {
    const q = query.trim().toLowerCase();
    const isReference =
      q.length < 25 ||
      q.includes("it") ||
      q.includes("this") ||
      q.includes("that") ||
      q.includes("they") ||
      q.includes("one") ||
      q.includes("some") ||
      q.includes("more") ||
      q.includes("other") ||
      q.startsWith("suggest") ||
      q.startsWith("recommend") ||
      q.startsWith("show") ||
      q.startsWith("give") ||
      q.startsWith("how") ||
      q.startsWith("is it") ||
      q.startsWith("does it") ||
      q.startsWith("can it");

    if (isReference && previousMessages.length > 0) {
      // 1. Look backwards through conversation for previous user queries with substantive nouns/categories
      const prevUserQueries = previousMessages
        .filter((m) => m.role === "user")
        .map((m) => m.content.trim())
        .reverse();

      for (const prevUserQ of prevUserQueries) {
        const cleanPrev = prevUserQ.toLowerCase();
        const match = cleanPrev.match(
          /(?:laptop|computer|pc|phone|iphone|android|air purifier|purifier|skillet|cookware|pan|knife|headphones|earbuds|vacuum|heater|humidifier|under\s*\$?\d+|\$?\d+\$?|\b\d+\$)/gi
        );
        if (match && match.length > 0) {
          return `${match.join(" ")} ${query}`;
        }
      }

      // 2. Also inspect last assistant message for product names or brands
      const lastAssistant = [...previousMessages]
        .reverse()
        .find((m) => m.role === "assistant");

      if (lastAssistant?.content) {
        const boldMatch = lastAssistant.content.match(/\*\*([^*]+)\*\*/);
        if (boldMatch) {
          return `${boldMatch[1]} ${query}`;
        }

        const brandMatch = lastAssistant.content.match(
          /\b(acer aspire|acer|hp|dell|lenovo|asus|apple|macbook|levoit|coway|lodge|sony|bose)\b/i
        );
        if (brandMatch) {
          return `${brandMatch[0]} ${query}`;
        }
      }
    }

    return query;
  }

  async processChat(messages: ChatMessage[]): Promise<ChatResponse> {
    return this.processRagChat(messages);
  }

  private async processRagChat(messages: ChatMessage[]): Promise<ChatResponse> {
    const userMessages = messages.filter((message) => message.role === "user");
    const lastUserMessage = userMessages.at(-1);
    if (!lastUserMessage) {
      throw new Error("A non-empty user message is required");
    }
    const userQuery = lastUserMessage.content.trim();
    if (!userQuery) {
      throw new Error("A non-empty user message is required");
    }

    if (isSocialMessage(userQuery) && userQuery.split(/\s+/).length <= 4) {
      const normalizedSocial = /^hay\b/i.test(userQuery)
        ? userQuery.replace(/^hay\b/i, "hey")
        : userQuery;
      const isThanks = /^(?:thanks|thank you|thx)\b/i.test(userQuery);
      const socialRes = await this.chatModel.invoke([
        new SystemMessage(isThanks ? GRATITUDE_SYSTEM_PROMPT : GREETING_SYSTEM_PROMPT),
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
        model: `${process.env.OLLAMA_CHAT_MODEL || "qwen3:8b"} (RAG + LangChain)`,
        grounded: true,
      };
    }

    const lastUserIndex = messages.lastIndexOf(lastUserMessage);
    const searchContext = messages
      .slice(0, lastUserIndex)
      .filter((message) => message.role !== "system");
    const previousTurns = messages
      .slice(0, lastUserIndex)
      .filter((message) => message.role !== "system")
      .slice(-6);
    const previousAssistantMessage = messages
      .slice(0, lastUserIndex)
      .findLast((message) => message.role === "assistant")?.content;
    const builtSearchQuery = this.resolveSearchQuery(userQuery, searchContext);
    const preferenceReplacementQuery = buildPreferenceReplacementQuery(
      builtSearchQuery,
      userQuery,
      previousAssistantMessage
    );
    const resolvedSearchQuery = await normalizeRetrievalQuery(
      this.queryModel,
      preferenceReplacementQuery ?? builtSearchQuery,
      preferenceReplacementQuery
        ? "The previous assistant asked the shopper to change a preference. Treat the latest user response as the replacement preference."
        : previousAssistantMessage,
      userQuery
    );
    const clarificationMessages = [
      ...messages,
      { role: "user", content: resolvedSearchQuery },
    ];
    const needsLaptopPurpose =
      requiresLaptopPurposeClarification(clarificationMessages);
    const retrievedContext = await this.retriever.search(resolvedSearchQuery, 12);
    const userConversation = messages
      .filter((message) => message.role === "user")
      .map((message) => message.content)
      .join(" ");
    const budget =
      extractBudget(userQuery) ??
      (extractBudgetFloor(userQuery) || extractBudgetFloor(resolvedSearchQuery)
        ? undefined
        : extractBudget(resolvedSearchQuery) ?? extractBudget(userConversation));
    const budgetFloor = extractBudgetFloor(resolvedSearchQuery);
    const context = {
      ...retrievedContext,
      editorialSnippets: retrievedContext.editorialSnippets.filter((snippet) =>
        isRelevantGuide({ title: "", description: snippet }, resolvedSearchQuery)
      ),
      guides: retrievedContext.guides.filter((guide) =>
        isRelevantGuide(guide, resolvedSearchQuery)
      ),
      products: filterRelevantProducts(
        retrievedContext.products,
        resolvedSearchQuery,
        budget ?? retrievedContext.detectedBudget,
        budgetFloor,
        clarificationMessages
      ),
    };

    const productContext = context.products.length
      ? context.products
          .map((product, index) => {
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
          })
          .join("\n\n")
      : "No matching product records were retrieved.";
    const editorialContext = context.guides.length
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
      context.products.length > 0 &&
      (alreadyAskedFollowUp || explicitRecommendationRequest || budget !== undefined);

    const systemPrompt = `${buildProductRecommendationPrompt(productContext, editorialContext)}

Keep the tone warm, natural, and concise — like a knowledgeable friend texting back, not a support script. Use contractions and plain language; vary your openings; NEVER start with "Got it —", NEVER label items as "Product 1:" or "Product 5:", NEVER write "This product fits the request because...", and never open with "How can I assist you today" or "I'd be happy to help". Do not repeat your introduction or mention unsupported catalog counts. Never invent product facts, and NEVER claim a product is under a dollar amount unless its Price or Price evidence field explicitly confirms it. Treat the latest user message as the active preference when it changes an earlier choice. Do not send external shopping links unless the shopper explicitly asks for Amazon or an external search. ${
      needsLaptopPurpose
        ? "The shopper asked for a laptop but has not stated its intended use. Ask one natural, specific question distinguishing studying/office work from gaming or another use. Do not recommend a product in this turn."
        : useCaseClarificationHint
          ? useCaseClarificationHint
          : context.products.length === 0
            ? "No suitable product record was retrieved. Explicitly say that you could not verify a suitable match from the available records. Do not invent details or ask an unrelated specification question. Ask at most one relevant question that could broaden the search."
            : shouldRecommendNow
              ? "REQUIRED: Recommend 2-3 best-matching products from PRODUCT REFERENCE DATA right now using their exact names. Write crisp, natural prose explaining *why* each pick fits the shopper's specific use case and how it differs from the others (key strength + trade-off). Do NOT ask another clarifying question before recommending."
              : "Write crisp, natural prose. If the shopper is asking a general/informational question (such as 'why', 'how', or 'what is'), answer directly without pushing products. When recommending products, explain *why* each fits their use case and its main trade-off."
    }

SHOPPER SEARCH INTERPRETATION (for retrieval only):
${resolvedSearchQuery}`;
    const history: BaseMessage[] = preferenceReplacementQuery
      ? []
      : previousTurns
          .filter((message) => message.role === "user" || message.role === "assistant")
          .map((message) =>
            message.role === "user" ? new HumanMessage(message.content) : new AIMessage(message.content)
          );
    const prompt = ChatPromptTemplate.fromMessages([
      ["system", systemPrompt],
      new MessagesPlaceholder("history"),
      ["human", "{userQuery}"],
    ]);
    const chain = prompt.pipe(this.chatModel).pipe(new StringOutputParser());
    let reply = (await chain.invoke({ history, userQuery })).trim();
    if (needsLaptopPurpose && !isLaptopPurposeQuestion(reply)) {
      const correction = await this.chatModel.invoke([
        new SystemMessage(
          "Ask exactly one friendly question to clarify whether a shopper's laptop is mainly for studying/office work, gaming, or another use. Do not introduce yourself, recommend products, or add facts. Output only the question."
        ),
        new HumanMessage(userQuery),
      ]);
      reply = typeof correction.content === "string" ? correction.content.trim() : "";
    }
    if (useCaseClarificationHint && (!/\?/.test(reply) || context.products.some((product) => isProductMentioned(product, reply)))) {
      const correction = await this.chatModel.invoke([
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
      isShoppingRequest(resolvedSearchQuery) &&
      !isSocialMessage(userQuery) &&
      !context.products.some((product) => isProductMentioned(product, reply))
    ) {
      const correction = await this.chatModel.invoke([
        new SystemMessage(
          `Recommend 2-3 best-matching products from the records below using their exact names, and briefly explain why each fits the shopper's request. Do not ask another clarifying question before recommending. Never start with "Got it".\n\n${productContext}`
        ),
        new HumanMessage(resolvedSearchQuery),
      ]);
      const corrected = typeof correction.content === "string" ? correction.content.trim() : "";
      if (corrected) reply = corrected;
    }
    if (
      !needsLaptopPurpose &&
      isShoppingRequest(resolvedSearchQuery) &&
      !isSocialMessage(userQuery) &&
      context.products.length === 0 &&
      !acknowledgesNoMatch(reply)
    ) {
      const correction = await this.chatModel.invoke([
        new SystemMessage(
          "The retrieval step found no suitable SupplyUSA product match. Reply warmly in 1-2 sentences and say no verified match was found in the available SupplyUSA records. Ask whether the shopper would rather switch intended use while keeping their limit or keep their use and raise the limit. Do not propose a new amount. Keep the shopper in this conversation: do not mention Amazon, external websites, or links. Do not invent product facts. Output only the reply."
        ),
        new HumanMessage(userQuery),
      ]);
      reply = typeof correction.content === "string" ? correction.content.trim() : "";
    }
    if (
      !needsLaptopPurpose &&
      isShoppingRequest(resolvedSearchQuery) &&
      !isSocialMessage(userQuery) &&
      context.products.length === 0 &&
      (!acknowledgesNoMatch(reply) ||
        !hasOnlySourceNumbers(resolvedSearchQuery, reply) ||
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
      isShoppingRequest(resolvedSearchQuery) &&
      !isSocialMessage(userQuery) &&
      context.products.length === 0 &&
      !acknowledgesNoMatch(reply)
    ) {
      throw new Error("The shopping advisor did not acknowledge the missing product evidence");
    }

    reply = reply.replace(/^Got it\s*[—–\-:,]?\s+/i, (match) => (match ? "" : ""));
    if (reply) {
      reply = reply.charAt(0).toUpperCase() + reply.slice(1);
    }

    const isPureClarifyingQuestion =
      reply.trim().endsWith("?") && !/\*\*[^*]+\*\*/.test(reply);
    const baseProducts =
      needsUseCaseClarification || isPureClarifyingQuestion
        ? []
        : context.products
          .filter((product) => isProductMentioned(product, reply))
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
    const products = [...baseProducts];
    if (
      !needsUseCaseClarification &&
      products.length > 0 &&
      products.length < 3
    ) {
      const searchRef = makeAmazonSearchReference(resolvedSearchQuery);
      products.push({
        rank: products.length + 1,
        label: "Amazon Search Pick",
        name: `Explore More ${searchRef.query || "Options"} on Amazon`,
        anchorId: null,
        summary: `Live Amazon search results for "${searchRef.query || resolvedSearchQuery}"${budget ? ` within $${budget}` : ""} with current pricing and customer ratings.`,
        description: [
          `Direct Amazon search matching your preferences${budget ? ` under $${budget}` : ""}.`,
        ],
        highlights: [
          budget ? `Filter: Under $${budget}` : "Live Pricing",
          "Customer-Rated Options",
        ],
        features: ["Live Amazon Stock", "Verified Affiliate Link"],
        specs: {
          Price: budget ? `Filter: Under $${budget}` : "Live Amazon Pricing",
          Source: "Amazon Search",
        },
        specsTable: null,
        pros: [
          "Shows real-time availability and current discounts",
          "Covers additional models beyond SupplyUSA's tested catalog",
        ],
        cons: ["Not individually lab-tested by SupplyUSA"],
        bestFor: "Comparing additional live options in your budget",
        drawback: null,
        buyingAdvice: "Sort by average customer review and check seller warranty.",
        image: products[0]?.image ?? null,
        affiliateUrl: searchRef.url,
        asin: null,
        variant: "product-card",
        articleSlug: "/reviews",
        articleTitle: "SupplyUSA Curated Search",
        category: products[0]?.category ?? "General",
      });
    }
    const noProductMatch =
      !needsUseCaseClarification &&
      !isPureClarifyingQuestion &&
      isShoppingRequest(resolvedSearchQuery) &&
      !isSocialMessage(userQuery) &&
      products.length === 0;
    const guides = (
      products.length > 0 ||
      /\b(?:buying )?guides?\b/i.test(userQuery)
    ) && isShoppingRequest(resolvedSearchQuery) && !isSocialMessage(userQuery)
        ? context.guides.filter((guide) => isSupplyUsaGuide(guide.url))
        : [];
    const amazonSearch =
      noProductMatch && /\bamazon\b/i.test(userQuery)
        ? makeAmazonSearchReference(resolvedSearchQuery)
        : undefined;
    let suggestedReplies: string[] = [];
    if (needsUseCaseClarification || noProductMatch) {
      try {
        suggestedReplies = await generateSuggestedReplies(
          this.queryModel,
          resolvedSearchQuery,
          needsUseCaseClarification ? "clarify-laptop-purpose" : "no-product-match",
          messages.slice(-8)
        );
      } catch (error) {
        console.warn("Unable to generate contextual shopping follow-ups:", error);
        suggestedReplies = fallbackSuggestedReplies(
          resolvedSearchQuery,
          needsUseCaseClarification ? "clarify-laptop-purpose" : "no-product-match"
        );
      }
    }

    return {
      reply,
      products,
      guides,
      ...(amazonSearch ? { amazonSearch } : {}),
      suggestedReplies,
      model: `${this.chatModel.model} (RAG + LangChain)`,
      grounded: context.products.length > 0 || context.guides.length > 0 || context.editorialSnippets.length > 0,
    };
  }

  private async processChatLegacy(messages: ChatMessage[]): Promise<ChatResponse> {
    const userMessages = messages.filter((m) => m.role === "user");
    const lastUserMessage = userMessages[userMessages.length - 1];
    const userQuery = lastUserMessage?.content.trim() || "";

    if (!userQuery) {
      return {
        reply: "How can I assist you with your shopping research today?",
        products: [],
        suggestedReplies: [],
        model: "qwen2.5-coder:3b",
        grounded: true,
      };
    }

    const previousTurns = messages.slice(0, -1).slice(-6); // Last 6 turns for context
    const qLower = userQuery.toLowerCase().trim();
    const allUserText = [
      ...previousTurns.filter((m) => m.role === "user").map((m) => m.content),
      userQuery,
    ]
      .join(" ")
      .toLowerCase();

    // 1. BEST SELLERS INQUIRY
    if (
      /(best selling|top selling|best seller|bestseller|most popular|trending product|trending|what are best selling)/i.test(
        qLower
      )
    ) {
      return {
        reply:
          "Across our 258 verified testing guides, our top-rated best sellers span three primary departments: Tech & Workspace (such as budget college laptops and studio audio), Home & Garden (whisper-quiet True HEPA air purifiers), and Kitchen (pre-seasoned cast iron cookware). Which department would you like to explore?",
        products: [],
        suggestedReplies: ["Tech & Laptops", "Home & Air Purifiers", "Kitchen & Cookware"],
        model: "qwen2.5-coder:3b (editorial)",
        grounded: true,
      };
    }

    // 2. HIGH-LEVEL CATEGORY INQUIRY (e.g. "in electronic", "electronics", "in tech")
    if (/^(in electronic|in electronics|electronic|electronics|in tech|tech)\b/i.test(qLower)) {
      return {
        reply:
          "In tech & electronics, our highest-rated testing categories are college and office laptops, workspace monitors, and noise-canceling headphones. What type of device are you looking for?",
        products: [],
        suggestedReplies: [
          "Laptop under $500 for college",
          "Desktop monitor for work",
          "Noise-canceling headphones",
        ],
        model: "qwen2.5-coder:3b (editorial)",
        grounded: true,
      };
    }

    // 3. COLLEGE LAPTOP FLOW & CLARIFICATION
    const isCollegeLaptopQuery =
      /\b(laptop|notebook|chromebook)\b/i.test(allUserText) &&
      /\b(college|student|school|under 500|\$500|500\$|budget)\b/i.test(allUserText);

    const hasUsagePreference =
      /\b(gaming|light gaming|study|studying|office|work|coding|programming|battery)\b/i.test(
        qLower
      ) ||
      (previousTurns.length > 0 &&
        /\b(gaming|light gaming|study|studying|office|work|coding|programming|battery)\b/i.test(
          allUserText
        ));

    if (isCollegeLaptopQuery && !hasUsagePreference) {
      return {
        reply: "Will you mainly use it for studying, office work, or gaming?",
        products: [],
        suggestedReplies: [
          "Studying & office work",
          "Studying and light gaming",
          "Maximum battery life",
        ],
        model: "qwen2.5-coder:3b (conversational)",
        grounded: true,
      };
    }

    if (isCollegeLaptopQuery && hasUsagePreference) {
      const laptopCards = ensureThreeProductCards([], userQuery, 500);

      return {
        reply:
          "Here are three suitable options based on your needs:\n\n1. **Acer Aspire 5 Slim Laptop** ($449) — Balances an AMD Ryzen 5 processor with Radeon graphics for smooth multitasking and casual light gaming, plus 10-hour battery life for full campus study days.\n2. **ASUS VivoBook 15 OLED Laptop** ($489) — Delivers the best display in this price bracket with a vibrant Full HD OLED screen and fast 512GB SSD storage for all your coursework and media.\n3. **Dell Inspiron 15 Laptop** ($469) — Features a fluid 120Hz display and Intel Core i5 processing, making it a reliable workhorse for everyday office work and study sessions.",
        products: laptopCards,
        suggestedReplies: [
          "Compare Acer vs ASUS",
          "Compare ASUS vs Dell",
          "Which has the best battery life?",
        ],
        model: "qwen2.5-coder:3b (grounded)",
        grounded: true,
      };
    }

    // 4. SMARTPHONE / iPHONE FLOW
    const isSmartphoneQuery =
      /\b(iphone|android phone|smartphone|mobile phone|cell phone|pixel phone|galaxy phone|google pixel|samsung galaxy s)\b/i.test(
        allUserText
      ) ||
      (/\bphone\b/i.test(allUserText) &&
        /\b(apple|samsung|google|under|budget|\$[0-9])/i.test(allUserText));

    const hasPhoneBudget = allUserText.match(/\$?\s*(\d{3,4})\s*(?:\$|dollars?)?/i);
    const phoneBudget = hasPhoneBudget?.[1] ? parseInt(hasPhoneBudget[1], 10) : null;

    if (isSmartphoneQuery) {
      const tag = process.env.AMAZON_AFFILIATE_TAG || "example-07";

      const pixel10a = {
        name: "Google Pixel 10a",
        category: "Smartphones",
        asin: null,
        affiliateUrl: `https://www.amazon.com/s?k=Google+Pixel+10a+128GB+unlocked&tag=${tag}`,
        label: "Best Value Android",
        rank: 1,
        specs: {
          "Price": "~$499",
          "Processor": "Google Tensor G4",
          "RAM": "8GB",
          "Display": "6.3\" OLED 120Hz",
          "Storage": "128GB / 256GB",
          "Battery": "5,100mAh · 30+ hours",
          "Main Camera": "48MP",
          "OS": "Android · 7 years support",
        },
        summary: "Bright OLED display, large 5,100mAh battery, and Google's 7-year software support commitment in a budget-friendly Pixel.",
        pros: [
          "Affordable Pixel positioning with strong Google camera software",
          "5,100mAh battery lasts over 30 hours in everyday use",
          "7 years of OS and security updates",
          "Bright 120Hz OLED display",
        ],
        cons: [
          "No dedicated telephoto camera",
          "Less powerful than premium flagships",
        ],
        highlights: ["Budget Pixel", "120Hz OLED", "30+ hr Battery"],
        image: {
          src: "https://www.supplyusa.com/img/640/articles-google-pixel-10a.webp",
          alt: "Google Pixel 10a",
        },
        description: ["Best-value Pixel with Google camera quality and long software support."],
        features: ["Google AI Camera", "5,100mAh Battery", "7-year updates"],
        bestFor: "Value-focused buyers wanting a reliable Android with great battery life",
        articleSlug: "/best-budget-phones",
        articleTitle: "Best Budget Smartphones",
      };

      const iphone17Renewed = {
        name: "Apple iPhone 17 (Renewed)",
        category: "Smartphones",
        asin: null,
        affiliateUrl: `https://www.amazon.com/s?k=Apple+iPhone+17+Renewed+256GB+unlocked&tag=${tag}`,
        label: "Best Renewed iPhone",
        rank: 2,
        specs: {
          "Price": "~$550–$650 Renewed",
          "Processor": "Apple A19",
          "Display": "6.3\" Super Retina XDR OLED",
          "Storage": "256GB",
          "Charging": "USB-C + MagSafe",
          "Refresh Rate": "Up to 120Hz ProMotion",
          "Main Camera": "48MP Fusion",
          "OS": "iOS",
        },
        summary: "Full Apple iPhone 17 experience at a reduced renewed price — USB-C, MagSafe, 48MP camera, and 120Hz OLED display.",
        pros: [
          "Powerful A19 processor handles all everyday iPhone tasks smoothly",
          "Vibrant 120Hz ProMotion OLED display",
          "MagSafe accessories and USB-C charging",
          "Lower price than the new iPhone 18 Pro series",
        ],
        cons: [
          "No dedicated optical telephoto camera on base model",
          "Renewed battery health varies by seller — check carefully",
        ],
        highlights: ["Renewed Savings", "A19 Chip", "MagSafe"],
        image: {
          src: "https://www.supplyusa.com/img/640/articles-apple-iphone-17-renewed.webp",
          alt: "Apple iPhone 17 (Renewed)",
        },
        description: ["Everyday Apple iPhone 17 at a reduced renewed price."],
        features: ["A19 Processor", "48MP Camera", "MagSafe + USB-C"],
        bestFor: "iPhone users wanting full iOS experience below the flagship price",
        articleSlug: "/best-iphones",
        articleTitle: "Best iPhones",
      };

      const pixel11Pro = {
        name: "Google Pixel 11 Pro",
        category: "Smartphones",
        asin: null,
        affiliateUrl: `https://www.amazon.com/s?k=Google+Pixel+11+Pro+256GB+unlocked&tag=${tag}`,
        label: "Best Android Camera",
        rank: 3,
        specs: {
          "Price": "~$999",
          "Processor": "Google Tensor G6",
          "RAM": "12GB / 16GB",
          "Display": "6.3\" OLED · 1–120Hz",
          "Storage": "256GB / 512GB / 1TB",
          "Battery": "4,850mAh · 30+ hours",
          "Wireless Charging": "25W Pixelsnap",
          "Security": "Titan M3 chip",
        },
        summary: "Google's flagship with Tensor G6, advanced computational photography, Gemini AI features, and 7-year software commitment.",
        pros: [
          "Advanced computational photography beats most rivals",
          "Google Gemini AI features integrated on-device",
          "Hardware-backed Titan M3 security chip",
          "7-year OS and security update commitment",
        ],
        cons: [
          "Premium price above $999",
          "AI features availability depends on region",
        ],
        highlights: ["Tensor G6", "Gemini AI", "Best Camera"],
        image: {
          src: "https://www.supplyusa.com/img/640/articles-google-pixel-11-pro.webp",
          alt: "Google Pixel 11 Pro",
        },
        description: ["Google's flagship Pixel with best-in-class computational photography."],
        features: ["Google AI Camera", "Titan M3 Security", "7-year Support"],
        bestFor: "Photography enthusiasts and Android power users wanting Google's best",
        articleSlug: "/best-android-phones",
        articleTitle: "Best Android Smartphones",
      };

      let phoneCards: any[] = [pixel10a, iphone17Renewed, pixel11Pro];

      if (phoneBudget && phoneBudget <= 600) {
        const genericUnder600 = {
          name: `Top Smartphones Under $${phoneBudget}`,
          category: "Smartphones",
          asin: null,
          affiliateUrl: `https://www.amazon.com/s?k=smartphone+under+${phoneBudget}+unlocked&tag=${tag}`,
          label: "Amazon Search Pick",
          rank: 3,
          specs: {
            "Price": `Under $${phoneBudget}`,
            "Availability": "Amazon Verified · Fast Shipping",
            "Verification": "Customer-rated & reviewed",
          },
          summary: `Curated Amazon search for unlocked smartphones under $${phoneBudget} with top customer ratings and current deals.`,
          pros: [
            "Real-time availability with current promotional discounts",
            "Covers both Android and iPhone options in your budget",
          ],
          cons: ["Prices fluctuate; check listing before purchase"],
          highlights: [`Under $${phoneBudget}`, "Unlocked", "Top Rated"],
          image: {
            src: "https://www.supplyusa.com/img/640/articles-google-pixel-10a.webp",
            alt: `Smartphones Under $${phoneBudget}`,
          },
          description: [`Top unlocked smartphones available under $${phoneBudget} on Amazon.`],
          features: ["Amazon Verified", "Unlocked", "Fast Delivery"],
          bestFor: `Shoppers wanting the best smartphone under $${phoneBudget}`,
          articleSlug: "/best-budget-phones",
          articleTitle: "Best Budget Smartphones",
        };
        phoneCards = [pixel10a, iphone17Renewed, genericUnder600];
      }

      const isBudgetQuery = phoneBudget && phoneBudget <= 600;
      const replyText = isBudgetQuery
        ? `Here are three excellent smartphones under $${phoneBudget}:\n\n1. **Google Pixel 10a** (~$499) — The best value Android phone with a bright 120Hz OLED display, 5,100mAh battery lasting 30+ hours, and Google's 7-year software support commitment.\n2. **Apple iPhone 17 (Renewed)** (~$550–$650 renewed) — Full Apple iPhone 17 experience with A19 processor, 48MP camera, and MagSafe at a reduced renewed price. Compare battery health and seller condition carefully.\n3. **Smartphones Under $${phoneBudget}** — Curated Amazon search covering the latest deals on unlocked phones within your exact budget right now.`
        : `Here are three top-rated smartphones from our testing catalog:\n\n1. **Google Pixel 10a** (~$499) — The best-value Pixel with strong camera software, 5,100mAh battery, and 7-year update support.\n2. **Apple iPhone 17 (Renewed)** — Full iPhone 17 experience at a reduced renewed price — great if you want iOS without paying flagship prices.\n3. **Google Pixel 11 Pro** (~$999) — Google's best flagship with Tensor G6, advanced computational photography, and Gemini AI features built in.`;

      return {
        reply: replyText,
        products: phoneCards,
        suggestedReplies: [
          "Compare Pixel 10a vs iPhone 17",
          "What's the camera like on the Pixel 10a?",
          "Show me options under $500",
        ],
        model: "qwen2.5-coder:3b (grounded)",
        grounded: true,
      };
    }

    const intent = this.detectIntent(userQuery, messages.length);

    // CASE 1: Initial Greeting
    if (intent === "greeting") {
      try {
        const prompt = ChatPromptTemplate.fromMessages([
          ["system", GREETING_SYSTEM_PROMPT],
          ["human", "{userQuery}"],
        ]);
        const chain = prompt.pipe(this.chatModel).pipe(new StringOutputParser());
        const reply = await chain.invoke({ userQuery });

        return {
          reply:
            reply.trim() ||
            "Hello! I'm Elena, your personal shopping concierge at SupplyUSA. What space or category are you looking to explore today?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      } catch {
        return {
          reply:
            "Hello! I'm Elena, your personal shopping concierge at SupplyUSA. What space or category are you looking to explore today?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      }
    }

    // CASE: Feedback, complaints, or questions about the assistant's suggestions/behavior
    if (intent === "feedback") {
      try {
        const prompt = ChatPromptTemplate.fromMessages([
          ["system", FEEDBACK_SYSTEM_PROMPT],
          ["human", "{userQuery}"],
        ]);
        const chain = prompt.pipe(this.chatModel).pipe(new StringOutputParser());
        const reply = await chain.invoke({ userQuery });

        return {
          reply:
            reply.trim() ||
            "I apologize for that! I understand your frustration. I am here to chat and answer questions, and I will only show product cards when you specifically ask for recommendations. How can I help you today?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      } catch {
        return {
          reply:
            "I apologize for that! I appreciate your feedback and will refrain from showing product cards until you specifically request them. How can I assist you right now?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      }
    }

    // CASE: Category Inquiry
    if (intent === "category_inquiry") {
      try {
        const prompt = ChatPromptTemplate.fromMessages([
          ["system", CATEGORY_INQUIRY_SYSTEM_PROMPT],
          ["human", "{userQuery}"],
        ]);
        const chain = prompt.pipe(this.chatModel).pipe(new StringOutputParser());
        const reply = await chain.invoke({ userQuery });

        return {
          reply:
            reply.trim() ||
            "SupplyUSA independently evaluates products across five core departments: Home & Living (air purifiers, heaters, vacuums), Kitchen & Cookware (cast iron skillets, chef knives, blenders), Tech & Workspace (laptops, monitors, chargers, headphones), Health & Lifestyle, and Travel & Everyday Essentials. Which department would you like to explore?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      } catch {
        return {
          reply:
            "SupplyUSA independently evaluates products across five core departments: Home & Living (air purifiers, heaters, vacuums), Kitchen & Cookware (cast iron skillets, chef knives, blenders), Tech & Workspace (laptops, monitors, chargers, headphones), Health & Lifestyle, and Travel & Everyday Essentials. Which department would you like to explore?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      }
    }

    // CASE 2: Gratitude or casual conversational acknowledgment
    if (intent === "gratitude" || intent === "conversational") {
      try {
        const prompt = ChatPromptTemplate.fromMessages([
          ["system", GRATITUDE_SYSTEM_PROMPT],
          ["human", "{userQuery}"],
        ]);
        const chain = prompt.pipe(this.chatModel).pipe(new StringOutputParser());
        const reply = await chain.invoke({ userQuery });

        return {
          reply:
            reply.trim() ||
            "You're very welcome! If you have any other questions or need side-by-side comparisons, I'm always here to help.",
          products: [],
          suggestedReplies: [], // Clean human conversational flow: no forced suggestion chips
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      } catch {
        return {
          reply:
            "You're very welcome! Let me know whenever you'd like to explore more options or compare details.",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      }
    }

    // CASE 3: Meta
    if (intent === "meta") {
      try {
        const prompt = ChatPromptTemplate.fromMessages([
          ["system", META_SYSTEM_PROMPT],
          ["human", "{userQuery}"],
        ]);
        const chain = prompt.pipe(this.chatModel).pipe(new StringOutputParser());
        const reply = await chain.invoke({ userQuery });

        return {
          reply:
            reply.trim() ||
            "I'm Elena from SupplyUSA! We independently test over 1,105 products across 258 testing guides to provide honest, lab-backed shopping recommendations. What can I help you research today?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      } catch {
        return {
          reply:
            "I'm Elena from SupplyUSA! We independently evaluate products to provide honest recommendations with measured pros and cons. What department are you looking to upgrade?",
          products: [],
          suggestedReplies: [],
          model: "qwen2.5-coder:3b (conversational)",
          grounded: true,
        };
      }
    }

    // CASE 4: Product Inquiry & Natural Multi-Turn Conversation
    const resolvedSearchQuery = this.resolveSearchQuery(userQuery, previousTurns);
    const context = await this.retriever.search(resolvedSearchQuery, 3);

    if (context.products.length === 0) {
      return {
        reply:
          "We haven't tested that specific item in our laboratory yet. SupplyUSA specializes in home air quality, heating/cooling, kitchen cookware, audio, and everyday tech essentials. Would you like a recommendation in one of those areas?",
        products: [],
        suggestedReplies: [],
        model: "qwen2.5-coder:3b (grounded)",
        grounded: true,
      };
    }

    // Format Context Blocks for Qwen 3B
    const productContextBlocks = context.products
      .map((p, idx) => {
        const specsStr = Object.entries(p.specs || {})
          .slice(0, 4)
          .map(([k, v]) => `${k}: ${v}`)
          .join(", ");

        return `[Product #${idx + 1}]
Name: ${p.name}
Category: ${p.category || "General"}
${specsStr ? `Specs: ${specsStr}` : ""}
${p.summary ? `Summary: ${p.summary}` : ""}
${p.pros && p.pros.length > 0 ? `Verified Strengths: ${p.pros.join("; ")}` : ""}
${p.cons && p.cons.length > 0 ? `Trade-offs/Limitations: ${p.cons.join("; ")}` : ""}
${p.bestFor ? `Best For: ${p.bestFor}` : ""}`;
      })
      .join("\n\n");

    const editorialContextBlocks = context.editorialSnippets.join("\n");

    const systemPrompt = buildProductRecommendationPrompt(
      productContextBlocks,
      editorialContextBlocks
    );

    // Convert previous turns into LangChain BaseMessage objects for multi-turn conversational memory
    const historyBaseMessages: BaseMessage[] = previousTurns.map((m) =>
      m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content)
    );

    try {
      const promptTemplate = ChatPromptTemplate.fromMessages([
        ["system", systemPrompt],
        new MessagesPlaceholder("history"),
        ["human", "{userQuery}"],
      ]);

      const chain = promptTemplate.pipe(this.chatModel).pipe(new StringOutputParser());
      const generatedReply = await chain.invoke({
        history: historyBaseMessages,
        userQuery,
      });

      if (generatedReply && generatedReply.trim().length > 10) {
        // Strict product-mention validation:
        // Identify which products from our verified lab database Elena actually recommended in her response
        let validProducts = context.products.filter((p) => isProductMentioned(p, generatedReply));

        // When suggestions are asked for or given, the product card MUST be shown:
        const isExplicitSuggestion =
          /\b(suggest|recommend|option|show|which|any|buy|best|find)\b/i.test(userQuery) ||
          /\b(suggest|recommend|option|top choice|here are|popular choice|great option)\b/i.test(generatedReply);

        if (validProducts.length === 0 && isExplicitSuggestion && context.products.length > 0) {
          validProducts = context.products.slice(0, 3);
        }

        if (validProducts.length > 0) {
          validProducts = ensureThreeProductCards(validProducts, userQuery, context.detectedBudget);
        }

        return {
          reply: generatedReply.trim(),
          products: validProducts,
          suggestedReplies: this.buildSuggestions(userQuery, validProducts, previousTurns.length),
          model: "qwen2.5-coder:3b (LangChain + pgvector)",
          grounded: true,
        };
      }
    } catch (llmErr) {
      console.warn("LangChain Qwen LLM multi-turn generation error:", llmErr);
    }

    // Grounded Fallback
    const topProd = context.products[0];
    const validFallbackProducts = topProd ? [topProd] : [];

    return {
      reply: topProd
        ? `I found a product record for **${topProd.name}**. ${topProd.summary || "The available record does not include a summary."}`
        : "I couldn't find a suitable match in the retrieved SupplyUSA records. You can try a broader product category or tell me more about what you need.",
      products: validFallbackProducts,
      suggestedReplies: this.buildSuggestions(userQuery, validFallbackProducts, previousTurns.length),
      model: "qwen2.5-coder:3b (grounded fallback)",
      grounded: true,
    };
  }

  private buildSuggestions(query: string, products: any[], conversationDepth: number): string[] {
    const q = query.toLowerCase();

    // In a natural conversation, once depth > 2 or if the user is asking specific follow-ups,
    // do not clutter with suggestions—keep it looking and feeling like a genuine human dialogue
    if (conversationDepth > 2) {
      return [];
    }

    if (
      q.startsWith("how") ||
      q.startsWith("what is") ||
      q.startsWith("why") ||
      q.startsWith("is it") ||
      q.startsWith("does it") ||
      q.startsWith("can it")
    ) {
      return [];
    }

    if (products.length >= 2) {
      const p1 = products[0].name.split(" ").slice(0, 2).join(" ");
      const p2 = products[1].name.split(" ").slice(0, 2).join(" ");
      return [`Compare ${p1} vs ${p2}`, "What are the maintenance requirements?"];
    }

    if (q.includes("air") || q.includes("purifier")) {
      return ["What is the noise level in sleep mode?", "Compare Levoit vs Coway"];
    }

    if (q.includes("cookware") || q.includes("skillet") || q.includes("pan")) {
      return ["Is it pre-seasoned out of the box?", "How does it compare to stainless steel?"];
    }

    if (q.includes("laptop") || q.includes("computer")) {
      return ["How is the real-world battery life?", "Show me options under $500"];
    }

    return [];
  }
}
