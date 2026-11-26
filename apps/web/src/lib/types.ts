export interface ScrapeImage {
  src: string;
  alt?: string;
  srcset?: string[];
  original?: string | null;
}

export interface Product {
  rank: number | null;
  label: string | null;
  name: string;
  anchorId: string | null;
  summary: string | null;
  description: string[];
  highlights: string[];
  features: string[];
  specs: Record<string, string>;
  specsTable: { caption: string | null; columns: string[]; rows: string[][] } | null;
  pros: string[];
  cons: string[];
  bestFor: string | null;
  drawback: string | null;
  buyingAdvice: string | null;
  image: ScrapeImage | null;
  affiliateUrl: string | null;
  asin: string | null;
  variant: "product-card" | "shopping-card" | "legacy" | "summary";
  articleSlug: string;
  articleUrl?: string;
  articleTitle: string;
  category: string | null;
}

export interface Article {
  slug: string;
  title: string;
  url: string;
  canonical?: string | null;
  family: "new" | "legacy" | "plain";
  category: string | null;
  categorySlug: string | null;
  breadcrumbs: string[];
  author: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  readMinutes: number | null;
  heroImage: string | null;
  keywords: string[];
  description?: string;
  text?: string;
  summaryPicks?: {
    rank: number;
    label: string | null;
    name: string;
    anchorId: string | null;
    affiliateUrl: string | null;
    image: ScrapeImage | null;
  }[];
  products?: Product[];
  faqs?: { question: string; answer: string }[];
  comparison?: { caption: string | null; columns: string[]; rows: string[][] } | null;
}

export interface ShoppingGuideReference {
  title: string;
  url: string;
  description?: string;
}

export interface AmazonSearchReference {
  query: string;
  url: string;
}

export interface CategorySummary {
  name: string;
  count: number;
  icon?: string;
}
