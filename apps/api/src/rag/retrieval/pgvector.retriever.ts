import fs from "node:fs";
import path from "node:path";
import { getDbPool } from "../../config/db.js";
import { OllamaEmbeddingsProvider } from "../embeddings/ollama.embeddings.js";
import { resolveProductAffiliate } from "../../ai/utils/affiliate.utils.js";
import type { ScrapeArticle, ScrapeProduct } from "../../scraper/scraper.types.js";

export interface RetrievedKnowledge {
  products: (ScrapeProduct & { category?: string | null })[];
  editorialSnippets: string[];
  guides: { title: string; url: string; description?: string }[];
  detectedBudget?: number;
}

let cachedSourceProducts: ScrapeProduct[] | null = null;

function getSourceProducts(): ScrapeProduct[] {
  if (cachedSourceProducts) return cachedSourceProducts;

  const filePath = path.resolve(process.cwd(), "data/products.jsonl");
  if (!fs.existsSync(filePath)) {
    console.warn(`Product source file not found at ${filePath}`);
    cachedSourceProducts = [];
    return cachedSourceProducts;
  }

  try {
    cachedSourceProducts = fs
      .readFileSync(filePath, "utf8")
      .split("\n")
      .filter(Boolean)
      .flatMap((line) => {
        const product = JSON.parse(line) as ScrapeProduct;
        return product && typeof product.name === "string" ? [product] : [];
      });
    return cachedSourceProducts;
  } catch (error) {
    console.error("Failed to load canonical product source records:", error);
    cachedSourceProducts = [];
    return cachedSourceProducts;
  }
}

function findSourceProduct(
  candidate: ScrapeProduct,
  sourceProducts: ScrapeProduct[]
): ScrapeProduct | undefined {
  const asin = candidate.asin?.trim().toLowerCase();
  if (asin) {
    const sameAsin = sourceProducts.find(
      (product) => product.asin?.trim().toLowerCase() === asin
    );
    if (sameAsin) return sameAsin;
  }

  const normalizedName = (candidate.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return normalizedName
    ? sourceProducts.find(
        (product) =>
          product.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() ===
          normalizedName
      )
    : undefined;
}

export class PgVectorRetriever {
  private embeddings: OllamaEmbeddingsProvider;

  constructor() {
    this.embeddings = new OllamaEmbeddingsProvider();
  }

  async search(query: string, maxResults = 2): Promise<RetrievedKnowledge> {
    const pool = getDbPool();

    const maxBudget = query.match(
      /\b(?:under|below|less than|at most|max(?:imum)?|up to)\s*\$?\s*(\d{2,5})\b/i
    );
    const budgetRange = query.match(
      /\b(?:between|from)\s*\$?\s*\d{2,5}\s*(?:and|to|-)\s*\$?\s*(\d{2,5})\b/i
    );
    const hasBudgetFloor =
      /\b(?:at least|over|above|more than|starting at)\s*\$?\s*\d{2,5}\b/i.test(query);
    const targetBudget = query.match(
      /\b(?:budget(?:\s+is)?|around|about|spend|make it|set (?:it|the budget) to)\s*\$?\s*(\d{2,5})\b/i
    );
    const plainAmount = hasBudgetFloor ? undefined : query.match(/\$\s*(\d{2,5})\b/);
    const detectedBudget =
      Number(maxBudget?.[1] ?? budgetRange?.[1] ?? targetBudget?.[1] ?? plainAmount?.[1]) ||
      undefined;

    // 2. Generate embedding for query
    let queryVector: number[] = [];
    try {
      queryVector = await this.embeddings.embedQuery(query);
    } catch (err) {
      console.warn("Failed to generate embedding vector:", err);
    }

    const products: RetrievedKnowledge["products"] = [];
    const editorialSnippets: string[] = [];
    const guides: RetrievedKnowledge["guides"] = [];
    const sourceProducts = getSourceProducts();

    // Direct title lookup when user names a specific product (e.g. "Enabot EBO ROLA Mini", "PuroAir HEPA 14")
    const namedPhraseMatch = query.match(
      /(?:tell me (?:all details |more )?about|pros and cons of|details (?:of|about|for))\s+(.+)/i
    );
    const directSearchText = (namedPhraseMatch?.[1] || query)
      .replace(/[–—|()]/g, " ")
      .replace(/[^a-zA-Z0-9\s.-]/g, " ")
      .trim();
    const directTokens = directSearchText
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !/^(the|and|for|with|about|more|all|pros|cons|tell|details)$/i.test(t));

    if (namedPhraseMatch && directTokens.length > 0) {
      try {
        const anchorTerm = directTokens[0];
        const secondTerm = directTokens[1] || anchorTerm;
        const directSql = `
          SELECT id, title, category, metadata
          FROM documents
          WHERE doc_type = 'product'
            AND title ILIKE '%' || $1 || '%'
          ORDER BY (title ILIKE '%' || $2 || '%') DESC, length(title) ASC
          LIMIT 4;
        `;
        const directRes = await pool.query(directSql, [anchorTerm, secondTerm]);
        for (const row of directRes.rows) {
          const candidate = row.metadata as ScrapeProduct | undefined;
          if (!candidate?.name) continue;
          const sourceProduct = sourceProducts.length
            ? findSourceProduct(candidate, sourceProducts)
            : candidate;
          if (!sourceProduct) continue;
          const prod = {
            ...sourceProduct,
            category:
              (sourceProduct as ScrapeProduct & { category?: string | null }).category ||
              row.category ||
              null,
          };
          const aff = resolveProductAffiliate(prod);
          prod.affiliateUrl = aff.url;
          products.push(prod);
        }
      } catch (err) {
        console.warn("Direct named product lookup failed:", err);
      }
    }

    if (queryVector.length !== 768) {
      return { products, editorialSnippets, guides, detectedBudget };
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
        LIMIT 15;
      `;

      const prodRes = await pool.query(productQuerySql, [vectorStr, query]);

      for (const row of prodRes.rows) {
        const candidate = row.metadata as ScrapeProduct | undefined;
        if (!candidate?.name) continue;
        const sourceProduct = sourceProducts.length
          ? findSourceProduct(candidate, sourceProducts)
          : candidate;
        if (!sourceProduct) continue;
        const prod = {
          ...sourceProduct,
          category: (sourceProduct as ScrapeProduct & { category?: string | null }).category || row.category || null,
        };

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

      if (products.length === 0) {
        const stopTerms = new Set([
          "a", "an", "and", "are", "for", "from", "hi", "hello", "hey", "i",
          "in", "is", "it", "me", "my", "of", "on", "or", "the", "to", "with",
          "need", "want", "looking", "under", "below", "less", "than", "within",
        ]);
        const keyTerm =
          query
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .split(/\s+/)
            .find((t) => t.length >= 3 && !stopTerms.has(t) && !/^\d+$/.test(t)) || "";
        if (keyTerm) {
          const lexicalSql = `
            SELECT id, title, category, metadata
            FROM documents
            WHERE doc_type = 'product'
              AND (title ILIKE '%' || $1 || '%' OR tsv @@ plainto_tsquery('english', $2))
            ORDER BY ts_rank_cd(tsv, plainto_tsquery('english', $2)) DESC
            LIMIT 6;
          `;
          const lexRes = await pool.query(lexicalSql, [keyTerm, query]);
          for (const row of lexRes.rows) {
            const candidate = row.metadata as ScrapeProduct | undefined;
            if (!candidate?.name) continue;
            const sourceProduct = sourceProducts.length
              ? findSourceProduct(candidate, sourceProducts)
              : candidate;
            if (!sourceProduct) continue;
            const prod = {
              ...sourceProduct,
              category: (sourceProduct as ScrapeProduct & { category?: string | null }).category || row.category || null,
            };
            if (detectedBudget && prod.specs?.["Price"]) {
              const priceNum = parseFloat(prod.specs["Price"].replace(/[^0-9.]/g, ""));
              if (!isNaN(priceNum) && priceNum > detectedBudget * 1.15) continue;
            }
            const aff = resolveProductAffiliate(prod);
            prod.affiliateUrl = aff.url;
            products.push(prod);
            if (products.length >= maxResults) break;
          }
        }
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
        LIMIT 3;
      `;

      const artRes = await pool.query(articleQuerySql, [vectorStr]);
      for (const row of artRes.rows) {
        const similarity = Number(row.vector_sim || 0);
        if (similarity < 0.35) continue;
        const art = row.metadata as ScrapeArticle | undefined;
        if (art?.title && art.url) {
          guides.push({
            title: art.title,
            url: art.url,
            ...(art.description ? { description: art.description } : {}),
          });
        }
        if (art?.description) {
          editorialSnippets.push(`Editorial Context: "${art.title}" — ${art.description}`);
        }
        const firstFaq = art?.faqs?.[0];
        if (firstFaq) {
          editorialSnippets.push(`Lab FAQ: Q: ${firstFaq.question} | A: ${firstFaq.answer}`);
        }
      }
    } catch (err) {
      console.error("PgVectorRetriever query error:", err);
    }

    return {
      products,
      editorialSnippets,
      guides,
      detectedBudget,
    };
  }
}
