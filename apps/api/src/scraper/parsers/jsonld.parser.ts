/**
 * JSON-LD extraction.
 *
 * Every article ships one @graph with Article, BreadcrumbList and — on
 * pick-style guides — ItemList + FAQPage. FAQPage alone saves us parsing
 * 24 question/answer pairs out of the DOM.
 */
import { load, type CheerioAPI } from "cheerio";

export interface JsonLdArticle {
  headline?: string;
  description?: string;
  keywords?: string;
  dateModified?: string;
  datePublished?: string;
  articleSection?: string;
  author?: { name?: string };
  image?: string | { url?: string };
  citation?: string[];
}

export interface JsonLdData {
  article: JsonLdArticle | null;
  breadcrumbs: { name: string; item: string }[];
  faqs: { question: string; answer: string }[];
  itemList: { position: number; name: string; url: string }[];
}

function parseBlocks(html: string): unknown[] {
  const $ = load(html);
  const out: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const txt = $(el).text();
    if (!txt.trim()) return;
    try {
      out.push(JSON.parse(txt));
    } catch {
      // A malformed block must not sink the whole article.
    }
  });
  return out;
}

function asGraph(node: unknown): Record<string, unknown>[] {
  if (!node || typeof node !== "object") return [];
  const rec = node as Record<string, unknown>;
  if (Array.isArray(rec["@graph"])) {
    return rec["@graph"].filter((x): x is Record<string, unknown> => !!x && typeof x === "object");
  }
  return [rec];
}

function typeOf(n: Record<string, unknown>): string {
  const t = n["@type"];
  return Array.isArray(t) ? String(t[0]) : String(t ?? "");
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

export function parseJsonLd(html: string): JsonLdData {
  const data: JsonLdData = { article: null, breadcrumbs: [], faqs: [], itemList: [] };

  for (const block of parseBlocks(html)) {
    for (const node of asGraph(block)) {
      switch (typeOf(node)) {
        case "Article":
        case "NewsArticle":
        case "BlogPosting":
          data.article = node as unknown as JsonLdArticle;
          break;

        case "BreadcrumbList": {
          const items = node["itemListElement"];
          if (Array.isArray(items)) {
            for (const it of items) {
              const o = it as Record<string, unknown>;
              const name = str(o?.["name"]);
              const item = str(o?.["item"]);
              if (name) data.breadcrumbs.push({ name, item: item ?? "" });
            }
          }
          break;
        }

        case "FAQPage": {
          const entities = node["mainEntity"];
          if (Array.isArray(entities)) {
            for (const e of entities) {
              const q = e as Record<string, unknown>;
              const question = str(q?.["name"]);
              const answer = str((q?.["acceptedAnswer"] as Record<string, unknown> | undefined)?.["text"]);
              if (question && answer) data.faqs.push({ question, answer });
            }
          }
          break;
        }

        case "ItemList": {
          const list = node["itemListElement"];
          if (Array.isArray(list)) {
            for (const e of list) {
              const o = e as Record<string, unknown>;
              const name = str(o?.["name"]);
              const url = str(o?.["url"]);
              const position = Number(o?.["position"]) || 0;
              if (name && url) data.itemList.push({ position, name, url });
            }
          }
          break;
        }
      }
    }
  }

  return data;
}

/** Pull meta tags without a second full DOM parse where possible. */
export function parseMeta($: CheerioAPI): {
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogType: string;
} {
  const attr = (sel: string): string =>
    $(sel).first().attr("content")?.trim() ?? "";

  return {
    canonical: $('link[rel="canonical"]').first().attr("href")?.trim() ?? "",
    ogTitle: attr('meta[property="og:title"]'),
    ogDescription: attr('meta[property="og:description"]'),
    ogImage: attr('meta[property="og:image"]'),
    ogType: attr('meta[property="og:type"]'),
  };
}

/**
 * `ItemList.name` is formatted "Best for X: Product Name".
 * Split on the first ": " that is not inside a model number.
 */
export function splitLabelAndName(combined: string): { label: string | null; name: string } {
  const idx = combined.indexOf(": ");
  if (idx <= 0) return { label: null, name: combined };
  const label = combined.slice(0, idx).trim();
  const name = combined.slice(idx + 2).trim();
  // Labels are short descriptive phrases; a very long "label" means we split wrong.
  if (!label || label.length > 70 || name.length < 2) return { label: null, name: combined };
  return { label, name };
}
