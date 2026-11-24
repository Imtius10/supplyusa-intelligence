export interface ChunkDocument {
  id: string;
  doc_type: "product" | "article";
  title: string;
  category: string;
  content: string;
  metadata: Record<string, any>;
}

export function chunkProduct(product: any, index: number): ChunkDocument {
  const asin = product.asin || product.anchorId || `prod_${index}`;

  const specsText =
    product.specs && typeof product.specs === "object"
      ? Object.entries(product.specs)
          .map(([k, v]) => `${k}: ${v}`)
          .join(", ")
      : "";

  const highlightsText = Array.isArray(product.highlights)
    ? product.highlights.join("; ")
    : "";
  const prosText = Array.isArray(product.pros) ? product.pros.join("; ") : "";
  const consText = Array.isArray(product.cons) ? product.cons.join("; ") : "";

  const content = [
    product.name,
    product.category ? `Category: ${product.category}` : "",
    product.summary ? `Summary: ${product.summary}` : "",
    product.bestFor ? `Best For: ${product.bestFor}` : "",
    highlightsText ? `Key Highlights: ${highlightsText}` : "",
    prosText ? `Verified Advantages: ${prosText}` : "",
    consText ? `Considerations: ${consText}` : "",
    specsText ? `Specifications: ${specsText}` : "",
    product.articleTitle ? `Featured in Guide: ${product.articleTitle}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    id: `prod_${asin}`,
    doc_type: "product",
    title: product.name || `Product ${asin}`,
    category: product.category || "General",
    content,
    metadata: product,
  };
}

export function chunkArticle(article: any, index: number): ChunkDocument {
  const slug = article.slug || `art_${index}`;

  const faqsText = Array.isArray(article.faqs)
    ? article.faqs
        .slice(0, 4)
        .map((f: any) => `Q: ${f.question} | A: ${f.answer}`)
        .join("\n")
    : "";

  const content = [
    article.title,
    article.category ? `Category: ${article.category}` : "",
    article.description ? `Editorial Scope: ${article.description}` : "",
    faqsText ? `Testing FAQs:\n${faqsText}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    id: `art_${slug.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    doc_type: "article",
    title: article.title || "Editorial Guide",
    category: article.category || "Guides",
    content,
    metadata: article,
  };
}
