import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { HumanMessage, AIMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { OllamaChatProvider } from "../ai/providers/ollama.provider.js";
import {
  GREETING_SYSTEM_PROMPT,
  GRATITUDE_SYSTEM_PROMPT,
  META_SYSTEM_PROMPT,
  FEEDBACK_SYSTEM_PROMPT,
  CATEGORY_INQUIRY_SYSTEM_PROMPT,
} from "../ai/prompts/advisor.prompts.js";
import { PgVectorRetriever } from "../rag/retrieval/pgvector.retriever.js";
import type { ChatMessage, ChatResponse } from "../ai/schemas/chat.schema.js";

export function isProductMentioned(product: any, text: string): boolean {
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

export class ChatService {
  private chatModel: OllamaChatProvider;
  private retriever: PgVectorRetriever;

  constructor() {
    this.chatModel = new OllamaChatProvider({
      model: process.env.OLLAMA_CHAT_MODEL || "qwen2.5-coder:3b",
      temperature: 0.35,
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
      /^(hi|hello|hey|heya|howdy|good morning|good afternoon|good evening|good day|greetings|yo)\b/.test(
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
    const context = await this.retriever.search(resolvedSearchQuery, 2);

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

    const systemPrompt = `You are Elena, an attentive, knowledgeable personal shopping concierge at SupplyUSA.
You speak with the warmth, discretion, and natural elegance of an expert advisor in a luxury boutique.
Never refer to yourself as an AI, bot, language model, or virtual assistant. You are Elena, an expert human-voiced shopping advisor.
You are having an ongoing conversation with a shopper. Maintain natural dialogue flow.
Synthesize your advice conversationally using the verified laboratory test records below.
Highlight real-world strengths and be candid about trade-offs or limitations.

CRITICAL INSTRUCTIONS:
- When recommending products, suggest ONLY from the VERIFIED LAB DATA products listed below.
- Explicitly name each recommended product in bold (e.g. **Acer Aspire**, **HP 14**) and highlight their verified specs.
- Never say "as an AI" or mention artificial intelligence.
- The user's shopping interface automatically attaches rich product cards with buy buttons for every verified product you recommend.
- Keep your response concise, helpful, and human (under 120 words). Write in natural conversational sentences, not generic marketing fluff.

VERIFIED LAB DATA:
${productContextBlocks}
${editorialContextBlocks ? `\nEDITORIAL GUIDANCE:\n${editorialContextBlocks}` : ""}`;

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
          validProducts = context.products.slice(0, 2);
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
    return {
      reply: `Based on our verified lab evaluations across 1,105 tested products, the **${topProd.name}** is our top recommendation. ${topProd.summary || ""} ${topProd.pros?.length ? `A notable tested strength is that it's ${topProd.pros[0].toLowerCase()}` : ""}`,
      products: [topProd],
      suggestedReplies: this.buildSuggestions(userQuery, [topProd], previousTurns.length),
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
