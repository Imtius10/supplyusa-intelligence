/** Shared types for the SupplyUSA scraper. */

/** A responsive image found in an article. */
export interface ScrapeImage {
  /** Best card-sized URL (prefers /img/640/). */
  src: string;
  alt: string;
  /** All srcset entries, absolute. */
  srcset: string[];
  /** Original full-size URL if different from src. */
  original: string | null;
}

/** A single product extracted from an article body. */
export interface ScrapeProduct {
  /** 1-based position in the article, when the markup declares one. */
  rank: number | null;
  /** "Best Overall Baking Sheet" — who this pick is for. */
  label: string | null;
  name: string;
  /** HTML id anchor (e.g. `macbook-pro-16-m5-pro-college`). */
  anchorId: string | null;
  /** Short one/two sentence summary. */
  summary: string | null;
  /** Long-form description paragraphs. */
  description: string[];
  /** Short bullet highlights from the card. */
  highlights: string[];
  /** "Key features" bullets. */
  features: string[];
  /** Flat spec map, e.g. { Processor: "Apple M5 Pro" }. */
  specs: Record<string, string>;
  /** Full spec table when the article publishes one. */
  specsTable: { caption: string | null; columns: string[]; rows: string[][] } | null;
  pros: string[];
  cons: string[];
  bestFor: string | null;
  /** "Potential Drawback" / "Who should skip it". */
  drawback: string | null;
  buyingAdvice: string | null;
  image: ScrapeImage | null;
  affiliateUrl: string | null;
  asin: string | null;
  /** Which markup variant produced this product. */
  variant: ProductVariant;
}

export type ProductVariant =
  | "product-card" /* Family A1: div.article-products > a.product-card */
  | "shopping-card" /* Family A2: a.article-shopping-card */
  | "legacy" /* Family B: heading + wp image + .amazon-button */
  | "summary"; /* fallback: only the picks-summary row */

/** A non-product section of the article (kept for RAG). */
export interface ScrapeSection {
  id: string | null;
  heading: string;
  level: number;
  /** Paragraph/list text, in document order. */
  blocks: string[];
}

export interface ScrapeFaq {
  question: string;
  answer: string;
}

export interface ScrapeComparison {
  caption: string | null;
  columns: string[];
  rows: string[][];
}

export interface ScrapeArticle {
  url: string;
  canonical: string;
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  category: string | null;
  categorySlug: string | null;
  breadcrumbs: string[];
  author: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  readMinutes: number | null;
  heroImage: string | null;
  /** "new" | "legacy" — which DOM family the page uses. */
  family: "new" | "legacy" | "plain";
  products: ScrapeProduct[];
  /** Ranked summary rows from `section.picks-summary`, when present. */
  summaryPicks: {
    rank: number;
    label: string | null;
    name: string;
    anchorId: string | null;
    affiliateUrl: string | null;
    image: ScrapeImage | null;
  }[];
  sections: ScrapeSection[];
  faqs: ScrapeFaq[];
  comparison: ScrapeComparison | null;
  /** Manufacturer/source citations from JSON-LD. */
  citations: string[];
  related: { title: string; url: string }[];
  /** Plain text of the whole body — RAG fallback. */
  text: string;
  scrapedAt: string;
}

/** One row of the site's own /api/search-context.json catalog. */
export interface CatalogProduct {
  id: string;
  type: "product";
  title: string;
  description: string;
  features?: string[];
  specifications?: Record<string, string>;
  image?: string;
  imageAlt?: string;
  searchText: string;
  url: string;
  category: string;
  articles?: { title: string; url: string }[];
}

export interface CatalogArticle {
  id: string;
  type: "article";
  title: string;
  description: string;
  searchText: string;
  url: string;
  category: string;
}

export interface Catalog {
  items: (CatalogProduct | CatalogArticle)[];
  systemInstruction?: { parts: { text: string }[] };
  generationConfig?: Record<string, unknown>;
}
