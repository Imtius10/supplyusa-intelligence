import type { RetrievedContext } from "./retriever";

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5-coder:3b";

export interface OllamaRagResult {
  reply: string;
  model: string;
  grounded: boolean;
  suggestedReplies: string[];
}

export async function generateOllamaResponse(
  userQuery: string,
  context: RetrievedContext
): Promise<OllamaRagResult> {
  // Format verified context for Qwen 3B
  const productContextBlocks = context.products.map((p, idx) => {
    const specsStr = Object.entries(p.specs || {})
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");

    return `[Product #${idx + 1}]
Name: ${p.name}
Category: ${p.category || "General"}
${specsStr ? `Key Specs: ${specsStr}` : ""}
${p.summary ? `Summary: ${p.summary}` : ""}
${p.pros.length > 0 ? `Pros: ${p.pros.join("; ")}` : ""}
${p.cons.length > 0 ? `Cons: ${p.cons.join("; ")}` : ""}
${p.bestFor ? `Best For: ${p.bestFor}` : ""}`;
  }).join("\n\n");

  const editorialContextBlocks = context.editorialSnippets.join("\n");

  const systemPrompt = `You are Elena, an attentive, knowledgeable personal shopping advisor at SupplyUSA. Never refer to yourself as an AI, bot, or language model; speak warmly and authoritatively as Elena.
Answer the user's question with authority, elegance, and clarity based ONLY on the verified testing records provided below.

VERIFIED LAB DATA:
${productContextBlocks}

${editorialContextBlocks ? `EDITORIAL CRITERIA & FAQS:\n${editorialContextBlocks}` : ""}

GUIDELINES:
1. Recommend the best matching products from the data above.
2. Clearly explain WHY each product was selected, citing its verified advantages (pros) and honest limitations (cons).
3. Keep your response concise, elegant, and directly useful (under 130 words).
4. Never invent fictional products, prices, or claims not found in the verified data.`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000); // 18s timeout

    const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userQuery },
        ],
        stream: false,
        options: {
          temperature: 0.3, // Grounded, factual, and restrained
          top_p: 0.85,
        },
      }),
    });

    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const rawContent = data.message?.content?.trim();

      if (rawContent) {
        return {
          reply: rawContent,
          model: OLLAMA_MODEL,
          grounded: true,
          suggestedReplies: generateFollowUpSuggestions(userQuery, context),
        };
      }
    }
  } catch (err) {
    console.warn("Ollama local connection failed or timed out. Falling back to grounded synthesis:", err);
  }

  // Resilient Grounded Fallback if Ollama is unreachable
  return {
    reply: generateGroundedFallback(userQuery, context),
    model: `${OLLAMA_MODEL} (offline synthesis)`,
    grounded: true,
    suggestedReplies: generateFollowUpSuggestions(userQuery, context),
  };
}

function generateGroundedFallback(query: string, context: RetrievedContext): string {
  const topProduct = context.products[0];
  if (!topProduct) {
    return "Based on our testing database of 1,105 products across 258 editorial guides, I could not find a verified match for that specific inquiry. Try searching for broader terms like 'air purifier', 'laptop', or 'skillet'.";
  }

  let text = `Based on our verified lab data, the **${topProduct.name}** is our top recommendation for your inquiry.`;
  if (topProduct.summary) {
    text += ` ${topProduct.summary}`;
  }
  if (topProduct.pros.length > 0) {
    text += ` Tested advantages include: ${topProduct.pros[0]}.`;
  }
  if (topProduct.cons.length > 0) {
    text += ` A notable consideration is that ${topProduct.cons[0].toLowerCase()}`;
  }
  return text;
}

function generateFollowUpSuggestions(query: string, context: RetrievedContext): string[] {
  const q = query.toLowerCase();
  const suggestions = [
    "Compare specifications side-by-side",
    "What are the main drawbacks?",
    "Show me budget alternatives",
  ];

  if (q.includes("air") || q.includes("purifier")) {
    return [
      "What is the noise level in sleep mode?",
      "How often do the HEPA filters need replacement?",
      "Compare Levoit vs Coway",
    ];
  }

  if (q.includes("laptop") || q.includes("computer")) {
    return [
      "Which model has the longest battery life?",
      "Is 8GB RAM enough for college coursework?",
      "Show me options under $500",
    ];
  }

  if (q.includes("skillet") || q.includes("pan") || q.includes("cookware")) {
    return [
      "Is it pre-seasoned out of the box?",
      "How does cast iron compare to stainless steel?",
      "What is the best daily maintenance routine?",
    ];
  }

  return suggestions;
}
