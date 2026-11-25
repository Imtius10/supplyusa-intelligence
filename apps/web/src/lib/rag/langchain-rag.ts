import fs from "node:fs";
import http from "node:http";
import pg from "pg";
import { Embeddings } from "@langchain/core/embeddings";
import { SimpleChatModel } from "@langchain/core/language_models/chat_models";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { HumanMessage, AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { Product, Article } from "../types";
import { resolveProductAffiliate } from "../affiliate";

const { Pool } = pg;

// 1. Configurations
const PG_HOST = process.env.PGHOST || "/tmp";
const PG_PORT = parseInt(process.env.PGPORT || "5433", 10);
const PG_USER = process.env.PGUSER || "imtus";
const PG_DATABASE = process.env.PGDATABASE || "supplyusa";

const OLLAMA_SOCKET = process.env.OLLAMA_SOCKET || "/tmp/ollama.sock";
const OLLAMA_HOST = process.env.OLLAMA_HOST || "127.0.0.1";
const OLLAMA_PORT = parseInt(process.env.OLLAMA_PORT || "11434", 10);
const OLLAMA_CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "qwen2.5-coder:3b";
const OLLAMA_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";

// Singleton Database Pool
let pgPoolInstance: pg.Pool | null = null;
export function getPgPool(): pg.Pool {
  if (!pgPoolInstance) {
    pgPoolInstance = new Pool({
      host: PG_HOST,
      port: PG_PORT,
      user: PG_USER,
      database: PG_DATABASE,
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return pgPoolInstance;
}

// 2. Ollama LangChain Embeddings
export class OllamaLangChainEmbeddings extends Embeddings {
  model: string;
  socketPath: string;

  constructor(fields: { model?: string; socketPath?: string } = {}) {
    super(fields as any);
    this.model = fields.model || OLLAMA_EMBED_MODEL;
    this.socketPath = fields.socketPath || OLLAMA_SOCKET;
  }

  private async _sendRequest(path: string, payload: unknown): Promise<any> {
    const postData = JSON.stringify(payload);

    return new Promise((resolve, reject) => {
      const isSocket = fs.existsSync(this.socketPath);
      const options: http.RequestOptions = isSocket
        ? {
            socketPath: this.socketPath,
            path,
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          }
        : {
            host: OLLAMA_HOST,
            port: OLLAMA_PORT,
            path,
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          };

      const req = http.request(options, (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(body);
            if (res.statusCode && res.statusCode >= 400) {
              return reject(new Error(parsed.error || `HTTP ${res.statusCode}`));
            }
            resolve(parsed);
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on("error", reject);
      req.setTimeout(12000, () => {
        req.destroy(new Error("Ollama request timed out after 12s"));
      });
      req.write(postData);
      req.end();
    });
  }

  async embedDocuments(documents: string[]): Promise<number[][]> {
    if (!documents.length) return [];
    const res = await this._sendRequest("/api/embed", {
      model: this.model,
      input: documents,
    });
    return res.embeddings || [];
  }

  async embedQuery(document: string): Promise<number[]> {
    const res = await this._sendRequest("/api/embeddings", {
      model: this.model,
      prompt: document,
    });
    return res.embedding || [];
  }
}

// 3. Ollama LangChain SimpleChatModel Implementation for Qwen 3B
export class OllamaLangChainChat extends SimpleChatModel {
  _llmType(): string {
    return "ollama_qwen";
  }

  model: string;
  socketPath: string;
  temperature: number;

  constructor(fields: { model?: string; socketPath?: string; temperature?: number } = {}) {
    super(fields as any);
    this.model = fields.model || OLLAMA_CHAT_MODEL;
    this.socketPath = fields.socketPath || OLLAMA_SOCKET;
    this.temperature = fields.temperature ?? 0.35;
  }

  async _call(messages: BaseMessage[]): Promise<string> {
    const formatted = messages.map((m) => {
      let role = "user";
      const type = m._getType();
      if (type === "system") role = "system";
      else if (type === "ai") role = "assistant";
      return {
        role,
        content: typeof m.content === "string" ? m.content : JSON.stringify(m.content),
      };
    });

    const postData = JSON.stringify({
      model: this.model,
      messages: formatted,
      stream: false,
      options: {
        temperature: this.temperature,
        top_p: 0.85,
      },
    });

    return new Promise((resolve, reject) => {
      const isSocket = fs.existsSync(this.socketPath);
      const options: http.RequestOptions = isSocket
        ? {
            socketPath: this.socketPath,
            path: "/api/chat",
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          }
        : {
            host: OLLAMA_HOST,
            port: OLLAMA_PORT,
            path: "/api/chat",
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          };

      const req = http.request(options, (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            const data = JSON.parse(body);
            if (res.statusCode && res.statusCode >= 400) {
              return reject(new Error(data.error || `HTTP ${res.statusCode}`));
            }
            resolve(data.message?.content || "");
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on("error", reject);
      req.setTimeout(25000, () => {
        req.destroy(new Error("Ollama chat timed out after 25s"));
      });
      req.write(postData);
      req.end();
    });
  }
}

// 4. Intent Classification Helper
export type QueryIntent =
  | "greeting"
  | "gratitude"
  | "meta"
  | "category_inquiry"
  | "feedback"
  | "conversational"
  | "product_search";

export function isProductMentioned(product: Product, text: string): boolean {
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
    .filter((t) => t.length >= 2 && !stopWords.has(t));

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
    const wordMatches = tokens.filter((t) => {
      const tokenRegex = new RegExp(`\\b${t}\\b`, "i");
      return tokenRegex.test(lowerText);
    });
    return wordMatches.length >= 2;
  }

  return brandRegex.test(lowerText);
}

export function detectQueryIntent(query: string): QueryIntent {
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

  // Greetings
  if (
    /^(hi|hello|hey|heya|howdy|good morning|good afternoon|good evening|good day|greetings|yo)\b/.test(
      clean
    ) &&
    words.length <= 4
  ) {
    return "greeting";
  }

  // Meta / advisor identity
  if (
    /(who are you|what is this|what is supplyusa|how do you work|are you an ai|what can you do|who made you|how do you test)/.test(
      clean
    )
  ) {
    return "meta";
  }

  // Simple conversational affirmatives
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

// 5. PostgreSQL + pgvector Hybrid Search
export interface HybridSearchResult {
  products: Product[];
  editorialSnippets: string[];
  detectedBudget?: number;
}

export async function hybridPgVectorSearch(
  query: string,
  maxResults = 2
): Promise<HybridSearchResult> {
  const pool = getPgPool();
  const embeddings = new OllamaLangChainEmbeddings();

  // Detect budget in query (e.g. under 500, $500, 500$, in 500$)
  let detectedBudget: number | undefined;
  const budgetMatch =
    query.match(/(?:under|below|less than|max|in|\$)\s*(\d{2,5})/i) ||
    query.match(/(\d{2,5})\s*(?:\$|dollars?)/i);
  if (budgetMatch) {
    const val = parseInt(budgetMatch[1], 10);
    if (!isNaN(val) && val > 0) detectedBudget = val;
  }

  // Generate query embedding with nomic-embed-text
  let queryVector: number[] = [];
  try {
    queryVector = await embeddings.embedQuery(query);
  } catch (err) {
    console.warn("Failed to generate vector query embedding via Ollama:", err);
  }

  const products: Product[] = [];
  const editorialSnippets: string[] = [];

  try {
    if (queryVector.length === 768) {
      const vectorStr = `[${queryVector.join(",")}]`;

      // 1. Query Top Products using hybrid vector + lexical scoring
      const productQuerySql = `
        SELECT
          id,
          title,
          category,
          metadata,
          (1 - (embedding <=> $1::vector)) AS vector_sim,
          ts_rank_cd(tsv, plainto_tsquery('english', $2)) AS text_rank,
          ((0.70 * (1 - (embedding <=> $1::vector))) + (0.30 * COALESCE(ts_rank_cd(tsv, plainto_tsquery('english', $2)), 0))) AS hybrid_score
        FROM documents
        WHERE doc_type = 'product'
        ORDER BY hybrid_score DESC
        LIMIT 6;
      `;

      const prodRes = await pool.query(productQuerySql, [vectorStr, query]);

      for (const row of prodRes.rows) {
        const prod = row.metadata as Product;
        if (!prod || !prod.name) continue;

        // Strict relevance gate: require true semantic relevance or direct lexical match
        const sim = parseFloat(row.vector_sim || "0");
        const textRank = parseFloat(row.text_rank || "0");
        if (sim < 0.50 && textRank < 0.05) continue;

        // Check budget constraint if detected
        if (detectedBudget && prod.specs?.["Price"]) {
          const priceNum = parseFloat(prod.specs["Price"].replace(/[^0-9.]/g, ""));
          if (!isNaN(priceNum) && priceNum > detectedBudget * 1.15) {
            continue;
          }
        }

        const aff = resolveProductAffiliate(prod);
        prod.affiliateUrl = aff.url;
        products.push(prod);
        if (products.length >= maxResults) break;
      }

      // 2. Query Top Editorial Guide
      const articleQuerySql = `
        SELECT
          id,
          title,
          category,
          metadata,
          (1 - (embedding <=> $1::vector)) AS vector_sim
        FROM documents
        WHERE doc_type = 'article'
        ORDER BY embedding <=> $1::vector ASC
        LIMIT 1;
      `;

      const artRes = await pool.query(articleQuerySql, [vectorStr]);
      if (artRes.rows.length > 0) {
        const row = artRes.rows[0];
        const art = row.metadata as Article;
        if (art.description) {
          editorialSnippets.push(`Editorial Context: "${art.title}" — ${art.description}`);
        }
        if (art.faqs && art.faqs.length > 0) {
          const faq = art.faqs[0];
          editorialSnippets.push(`Lab FAQ: Q: ${faq.question} | A: ${faq.answer}`);
        }
      }
    }
  } catch (dbErr) {
    console.error("PostgreSQL pgvector query error:", dbErr);
  }

  return {
    products,
    editorialSnippets,
    detectedBudget,
  };
}

// 6. Complete LangChain RAG Execution
export interface LangChainRagResponse {
  reply: string;
  products: Product[];
  suggestedReplies: string[];
  model: string;
  grounded: boolean;
}

function resolveContextualQuery(query: string, previousMessages: Array<{ role: string; content: string }>): string {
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

export async function executeLangChainRag(
  input: string | Array<{ role: string; content: string }>
): Promise<LangChainRagResponse> {
  const messages: Array<{ role: string; content: string }> =
    typeof input === "string" ? [{ role: "user", content: input }] : input;
  const userMessages = messages.filter((m) => m.role === "user");
  const userQuery = userMessages[userMessages.length - 1]?.content.trim() || "";

  if (!userQuery) {
    return {
      reply: "How can I assist you with your shopping research today?",
      products: [],
      suggestedReplies: [],
      model: `${OLLAMA_CHAT_MODEL}`,
      grounded: true,
    };
  }

  const previousTurns = messages.slice(0, -1).slice(-6);
  const intent = detectQueryIntent(userQuery);
  const chatModel = new OllamaLangChainChat({
    model: OLLAMA_CHAT_MODEL,
    temperature: 0.35,
  });

  // CASE 1: Greeting
  if (intent === "greeting") {
    try {
      const prompt = ChatPromptTemplate.fromMessages([
        [
          "system",
          `You are Elena, a refined, attentive personal shopping concierge at SupplyUSA.
Speak with genuine warmth, elegance, and human tone—like an advisor in a high-end boutique.
SupplyUSA independently tests and evaluates over 1,105 products across home comfort, kitchen, workspace, audio, and outdoor living.
Welcome the customer warmly and ask what room, project, or category they would like to explore today.
Keep it concise (1-2 sentences), conversational, and welcoming. Never use robotic templates, markdown lists, or product pitches.`,
        ],
        ["human", "{userQuery}"],
      ]);
      const chain = prompt.pipe(chatModel).pipe(new StringOutputParser());
      const reply = await chain.invoke({ userQuery });

      return {
        reply:
          reply.trim() ||
          "Hello! I'm Elena, your personal shopping advisor at SupplyUSA. What space or category are you looking to explore today?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    } catch {
      return {
        reply:
          "Hello! I'm Elena, your personal shopping advisor at SupplyUSA. What space or project are you looking to explore today?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    }
  }

  // CASE: Feedback, complaints, or questions about why products are suggested
  if (intent === "feedback") {
    try {
      const prompt = ChatPromptTemplate.fromMessages([
        [
          "system",
          `You are Elena, a thoughtful, polite, and attentive shopping concierge at SupplyUSA.
The shopper is asking why you are suggesting products so early, why suggestions appear before being asked, or asking you to reply precisely.
Acknowledge their feedback directly with sincere warmth and humility:
1. Apologize for jumping ahead with product cards prematurely and for not being precise.
2. Reassure them: "I will not show or suggest any product cards until you specifically ask for recommendations."
3. Ask how you can answer their questions directly, whether about our testing categories, lab methodology, or specific areas.
Keep it concise (2-3 sentences), genuinely human, and humble. Do NOT recommend any products. Do NOT attach product cards.`,
        ],
        ["human", "{userQuery}"],
      ]);
      const chain = prompt.pipe(chatModel).pipe(new StringOutputParser());
      const reply = await chain.invoke({ userQuery });

      return {
        reply:
          reply.trim() ||
          "I apologize for jumping ahead! I hear your frustration and will refrain from showing any product cards until you specifically ask for recommendations. How can I assist you with your research today?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    } catch {
      return {
        reply:
          "I apologize for that! I appreciate your feedback and will refrain from showing product cards until you specifically request them. How can I assist you right now?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    }
  }

  // CASE: Category Inquiry / Departments
  if (intent === "category_inquiry") {
    try {
      const prompt = ChatPromptTemplate.fromMessages([
        [
          "system",
          `You are Elena, Senior Shopping Concierge at SupplyUSA.
The shopper is asking what categories or departments of products we test and have available.
SupplyUSA independently evaluates products across these core tested departments:
- Home & Living (Air purifiers, heaters, humidifiers, dehumidifiers, vacuums, fans)
- Kitchen & Cookware (Cast iron skillets, chef knives, blenders, Dutch ovens, appliances)
- Tech & Workspace (Laptops, monitors, chargers, power banks, noise-canceling headphones)
- Health & Lifestyle (Air quality, ergonomic seating, sleep essentials)
- Everyday Essentials (Pet supplies, baby gear, travel & luggage, automotive tools)

Answer precisely and conversationally in 2-3 natural sentences. Clearly name our verified testing departments (Home, Kitchen, Tech, Health, Everyday/Travel).
Do NOT mention categories we do NOT test (such as makeup, cosmetics, or fashion apparel).
Ask which department or room they would like to explore.
NEVER recommend any individual product or brand in this answer. Keep it purely informative and concierge-level.`,
        ],
        ["human", "{userQuery}"],
      ]);
      const chain = prompt.pipe(chatModel).pipe(new StringOutputParser());
      const reply = await chain.invoke({ userQuery });

      return {
        reply:
          reply.trim() ||
          "SupplyUSA independently evaluates products across five core departments: Home & Living (air purifiers, heaters, vacuums), Kitchen & Cookware (cast iron skillets, chef knives, blenders), Tech & Workspace (laptops, monitors, chargers, headphones), Health & Lifestyle, and Travel & Everyday Essentials. Which department would you like to explore?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    } catch {
      return {
        reply:
          "SupplyUSA independently evaluates products across five core departments: Home & Living (air purifiers, heaters, vacuums), Kitchen & Cookware (cast iron skillets, chef knives, blenders), Tech & Workspace (laptops, monitors, chargers, headphones), Health & Lifestyle, and Travel & Everyday Essentials. Which department would you like to explore?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    }
  }

  // CASE 2: Gratitude or casual conversational follow-up
  if (intent === "gratitude" || intent === "conversational") {
    try {
      const prompt = ChatPromptTemplate.fromMessages([
        [
          "system",
          `You are Elena, an attentive and polite shopping advisor at SupplyUSA.
The shopper is acknowledging your advice or saying thank you.
Respond warmly and conversationally in 1-2 brief, friendly sentences, letting them know you are always here if they want to compare another model or check care advice.
Do not recommend products unless asked. Do not sound robotic.`,
        ],
        ["human", "{userQuery}"],
      ]);
      const chain = prompt.pipe(chatModel).pipe(new StringOutputParser());
      const reply = await chain.invoke({ userQuery });

      return {
        reply:
          reply.trim() ||
          "You're very welcome! If you have any other questions or need side-by-side comparisons, I'm always here to help.",
        products: [],
        suggestedReplies: [], // NO SUGGESTIONS: talking to a person naturally!
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    } catch {
      return {
        reply:
          "You're very welcome! Let me know whenever you'd like to explore more options or compare details.",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    }
  }

  // CASE 3: Meta (Who are you / What is SupplyUSA)
  if (intent === "meta") {
    try {
      const prompt = ChatPromptTemplate.fromMessages([
        [
          "system",
          `You are Elena, Senior Shopping Concierge at SupplyUSA.
Explain in 2-3 warm, clear sentences how SupplyUSA works: our editorial team conducts hands-on laboratory and home testing on over 1,105 curated products across 258 guides to provide unbiased, measured recommendations with honest pros and cons. Ask what category they would like to look into today.`,
        ],
        ["human", "{userQuery}"],
      ]);
      const chain = prompt.pipe(chatModel).pipe(new StringOutputParser());
      const reply = await chain.invoke({ userQuery });

      return {
        reply:
          reply.trim() ||
          "I'm Elena from SupplyUSA! We independently test and evaluate over 1,105 products across 258 testing guides—covering home air quality, kitchen cookware, workspace tech, and audio. What department are you looking to upgrade?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    } catch {
      return {
        reply:
          "I'm Elena from SupplyUSA! We independently test over 1,105 products across 258 testing guides to provide honest, lab-backed shopping recommendations. What can I help you research today?",
        products: [],
        suggestedReplies: [],
        model: `${OLLAMA_CHAT_MODEL} (conversational)`,
        grounded: true,
      };
    }
  }

  // CASE 4: Product Inquiry & Natural Multi-Turn Conversation
  const resolvedSearchQuery = resolveContextualQuery(userQuery, previousTurns);
  let context = await hybridPgVectorSearch(resolvedSearchQuery, 2);

  // Fallback if PostgreSQL vector returns nothing
  if (context.products.length === 0) {
    const { retrieveShoppingContext } = await import("./retriever");
    const fallback = retrieveShoppingContext(resolvedSearchQuery, 2);
    context = {
      products: fallback.products,
      editorialSnippets: fallback.editorialSnippets,
      detectedBudget: fallback.detectedBudget,
    };
  }

  // If no relevant products are found in our tested catalog
  if (context.products.length === 0) {
    return {
      reply:
        "We haven't tested that specific item in our laboratory yet. SupplyUSA specializes in home air quality, heating/cooling, kitchen cookware, audio, and everyday tech essentials. Would you like a recommendation in one of those areas?",
      products: [],
      suggestedReplies: [],
      model: `${OLLAMA_CHAT_MODEL} (grounded)`,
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

  const historyBaseMessages: BaseMessage[] = previousTurns.map((m) =>
    m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content)
  );

  try {
    const promptTemplate = ChatPromptTemplate.fromMessages([
      ["system", systemPrompt],
      new MessagesPlaceholder("history"),
      ["human", "{userQuery}"],
    ]);

    const chain = promptTemplate.pipe(chatModel).pipe(new StringOutputParser());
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
        suggestedReplies: buildContextualSuggestions(userQuery, validProducts, previousTurns.length),
        model: `${OLLAMA_CHAT_MODEL} (LangChain + pgvector)`,
        grounded: true,
      };
    }
  } catch (llmErr) {
    console.warn("LangChain Ollama execution failed, using grounded fallback:", llmErr);
  }

  // Grounded Fallback if LLM times out
  const topProduct = context.products[0];
  const fallbackReply = topProduct
    ? `Based on our verified lab evaluations across 1,105 tested products, the **${topProduct.name}** is our top recommendation for your needs. ${topProduct.summary || ""} ${topProduct.pros?.length ? `A major tested strength is that it's ${topProduct.pros[0].toLowerCase()}` : ""}`
    : "I couldn't find an exact match in our lab database for that inquiry. Try asking for broader terms like 'air purifier', 'cast iron skillet', or 'laptop'.";

  const validFallbackProducts =
    topProduct && isProductMentioned(topProduct, fallbackReply) ? [topProduct] : [];

  return {
    reply: fallbackReply,
    products: validFallbackProducts,
    suggestedReplies: buildContextualSuggestions(userQuery, validFallbackProducts, previousTurns.length),
    model: `${OLLAMA_CHAT_MODEL} (grounded fallback)`,
    grounded: true,
  };
}

// Helper to generate suggestions ONLY when genuinely useful
function buildContextualSuggestions(
  query: string,
  products: Product[],
  conversationDepth: number
): string[] {
  const q = query.toLowerCase();

  // If conversation is already flowing or user is asking follow-up questions, don't show suggestions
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

  // If we have 2 distinct products, offer a direct comparison
  if (products.length >= 2) {
    const p1Short = products[0].name.split(" ").slice(0, 2).join(" ");
    const p2Short = products[1].name.split(" ").slice(0, 2).join(" ");
    return [`Compare ${p1Short} vs ${p2Short}`, "What are the maintenance requirements?"];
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
