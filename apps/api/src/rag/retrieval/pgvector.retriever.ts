import { getDbPool } from "../../config/db.js";
import { OllamaEmbeddingsProvider } from "../embeddings/ollama.embeddings.js";
import { resolveProductAffiliate } from "../../ai/utils/affiliate.utils.js";

export interface RetrievedKnowledge {
  products: any[];
  editorialSnippets: string[];
  detectedBudget?: number;
}

export class PgVectorRetriever {
  private embeddings: OllamaEmbeddingsProvider;

  constructor() {
    this.embeddings = new OllamaEmbeddingsProvider();
  }

  async search(query: string, maxResults = 2): Promise<RetrievedKnowledge> {
    const pool = getDbPool();

    // 1. Detect budget constraint if present (e.g. under 500, $500, 500$, in 500$)
    let detectedBudget: number | undefined;
    const budgetMatch =
      query.match(/(?:under|below|less than|max|in|\$)\s*(\d{2,5})/i) ||
      query.match(/(\d{2,5})\s*(?:\$|dollars?)/i);
    if (budgetMatch && budgetMatch[1]) {
      const val = parseInt(budgetMatch[1], 10);
      if (!isNaN(val) && val > 0) detectedBudget = val;
    }

    // 2. Generate embedding for query
    let queryVector: number[] = [];
    try {
      queryVector = await this.embeddings.embedQuery(query);
    } catch (err) {
      console.warn("Failed to generate embedding vector:", err);
    }

    const products: any[] = [];
    const editorialSnippets: string[] = [];

    if (queryVector.length !== 768) {
      return { products, editorialSnippets, detectedBudget };
    }

    const vectorStr = `[${queryVector.join(",")}]`;

    try {
      // 3. Query Top Products using hybrid vector + lexical scoring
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
        const prod = row.metadata;
        if (!prod || !prod.name) continue;

        // Strict relevance gate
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

      // 4. Query Top Editorial Guide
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
        const art = row.metadata;
        if (art.description) {
          editorialSnippets.push(`Editorial Context: "${art.title}" — ${art.description}`);
        }
        if (art.faqs && art.faqs.length > 0) {
          editorialSnippets.push(`Lab FAQ: Q: ${art.faqs[0].question} | A: ${art.faqs[0].answer}`);
        }
      }
    } catch (err) {
      console.error("PgVectorRetriever query error:", err);
    }

    return {
      products,
      editorialSnippets,
      detectedBudget,
    };
  }
}
