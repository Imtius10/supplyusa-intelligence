import { getAllProducts, getAllArticles } from "../server-data";
import type { Product, ShoppingGuideReference } from "../types";

export interface RetrievedContext {
  products: Product[];
  editorialSnippets: string[];
  guides: ShoppingGuideReference[];
  detectedCategory?: string;
  detectedBudget?: number;
}

export function retrieveShoppingContext(query: string, maxProducts = 3): RetrievedContext {
  const allProducts = getAllProducts();
  const allArticles = getAllArticles();
  const cleanQuery = query.toLowerCase();

  // 1. Detect budget constraints (e.g. "under $500", "< 150", "below $100")
  let detectedBudget: number | undefined;
  const budgetMatch = cleanQuery.match(/(?:under|below|less than|max|\$)\s*(\d{2,5})/i);
  if (budgetMatch) {
    const val = parseInt(budgetMatch[1], 10);
    if (!isNaN(val) && val > 0) {
      detectedBudget = val;
    }
  }

  // 2. Tokenize search terms (filter stop words)
  const stopWords = new Set([
    "the", "and", "for", "with", "that", "this", "what", "which", "how",
    "need", "want", "looking", "best", "top", "good", "can", "you", "tell",
    "please", "give", "show", "some", "any", "are", "about"
  ]);

  const terms = cleanQuery
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !stopWords.has(t));

  // 3. Multi-field weighted scoring for products
  const scoredProducts = allProducts.map((p) => {
    let score = 0;
    const name = (p.name || "").toLowerCase();
    const cat = (p.category || "").toLowerCase();
    const summary = (p.summary || "").toLowerCase();
    const bestFor = (p.bestFor || "").toLowerCase();
    const highlights = (p.highlights || []).join(" ").toLowerCase();
    const pros = (p.pros || []).join(" ").toLowerCase();
    const cons = (p.cons || []).join(" ").toLowerCase();
    const specs = Object.entries(p.specs || {})
      .map(([k, v]) => `${k} ${v}`)
      .join(" ")
      .toLowerCase();

    // Exact query matching boost
    if (name.includes(cleanQuery)) score += 30;
    if (summary.includes(cleanQuery)) score += 15;

    for (const term of terms) {
      if (name.includes(term)) score += 14;
      if (cat.includes(term)) score += 10;
      if (bestFor.includes(term)) score += 8;
      if (highlights.includes(term)) score += 7;
      if (specs.includes(term)) score += 6;
      if (pros.includes(term)) score += 6;
      if (cons.includes(term)) score += 4;
      if (summary.includes(term)) score += 4;
    }

    // Quality bonus for rich verified data
    if (p.image?.src) score += 3;
    if (p.pros?.length > 0) score += 2;
    if (p.specs && Object.keys(p.specs).length > 0) score += 2;

    // Budget filtering check if detected
    if (detectedBudget && p.specs?.["Price"]) {
      const priceVal = parseFloat(p.specs["Price"].replace(/[^0-9.]/g, ""));
      if (!isNaN(priceVal)) {
        if (priceVal <= detectedBudget) {
          score += 8; // fits budget
        } else {
          score -= 15; // exceeds budget
        }
      }
    }

    return { product: p, score };
  });

  const matchedProducts = scoredProducts
    .filter((item) => item.score > 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxProducts)
    .map((item) => item.product);

  // Only return products if there is an actual relevant match (no random fallbacks)
  const finalProducts = matchedProducts;

  // 4. Retrieve matching editorial guidance snippets and FAQs from articles
  const editorialSnippets: string[] = [];
  const guides: ShoppingGuideReference[] = [];
  for (const art of allArticles) {
    const artText = (art.title + " " + (art.description || "")).toLowerCase();
    const hasMatch = terms.some((t) => artText.includes(t));

    if (hasMatch) {
      if (art.url) {
        guides.push({
          title: art.title,
          url: art.url,
          ...(art.description ? { description: art.description } : {}),
        });
      }
      if (art.description) {
        editorialSnippets.push(`Editorial Guide: "${art.title}" — ${art.description}`);
      }
      if (art.faqs && art.faqs.length > 0) {
        for (const faq of art.faqs.slice(0, 2)) {
          editorialSnippets.push(`Testing FAQ: Q: ${faq.question} | A: ${faq.answer}`);
        }
      }
      if (guides.length >= 3 || editorialSnippets.length >= 3) break;
    }
  }

  return {
    products: finalProducts,
    editorialSnippets,
    guides,
    detectedBudget,
  };
}
