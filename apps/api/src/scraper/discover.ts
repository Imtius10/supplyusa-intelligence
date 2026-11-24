/**
 * URL discovery: sitemap first (complete + lastmod), then the site's own
 * catalog JSON for titles/descriptions/categories.
 */
import { fetchJson, fetchText } from "./http.js";
import type { Catalog, CatalogArticle, CatalogProduct } from "./scraper.types.js";

const SITE = "https://www.supplyusa.com";

/** Static/info pages that are not articles — excluded by allow-list, not guesswork. */
const NON_ARTICLE_SLUGS = new Set([
  "about-us",
  "accessibility-statement",
  "advertising-partnerships",
  "affiliate-disclosure",
  "contact-us",
  "how-we-choose",
  "privacy-policy",
  "terms-and-conditions",
  "categories",
  "guides",
  "search",
  "rss",
  "sitemap",
  "robots",
  "default-og",
  "supplyusa-logo",
]);

export interface DiscoveredUrl {
  url: string;
  slug: string;
  lastmod: string | null;
}

/** All root-level article URLs from sitemap-0.xml. */
export async function discoverArticleUrls(): Promise<DiscoveredUrl[]> {
  const { body } = await fetchText(`${SITE}/sitemap-index.xml`, { delay: 0 });
  const child = body.match(/<loc>([^<]+)<\/loc>/)?.[1];
  if (!child) throw new Error("sitemap-index.xml had no child sitemap");

  const { body: sm } = await fetchText(child, { delay: 0 });
  const out: DiscoveredUrl[] = [];

  for (const m of sm.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const block = m[1] ?? "";
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!loc) continue;
    const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? null;

    // Root-level pages only: https://www.supplyusa.com/{slug}/
    const path = loc.replace(SITE, "");
    const seg = path.split("/").filter(Boolean);
    if (seg.length !== 1) continue;

    const slug = seg[0]!;
    if (NON_ARTICLE_SLUGS.has(slug)) continue;
    if (slug.startsWith("page-") || slug.endsWith(".xml")) continue;

    out.push({ url: `${SITE}/${slug}/`, slug, lastmod });
  }

  // sitemap is alphabetical; keep it deterministic
  return out.sort((a, b) => a.slug.localeCompare(b.slug));
}

export interface CatalogData {
  products: CatalogProduct[];
  articles: CatalogArticle[];
  byPath: Map<string, CatalogArticle>;
  raw: Catalog;
}

/** The site's pre-joined product↔article catalog (4.9 MB, public). */
export async function loadCatalog(): Promise<CatalogData> {
  const raw = await fetchJson<Catalog>(`${SITE}/api/search-context.json`, { delay: 0 });
  const products: CatalogProduct[] = [];
  const articles: CatalogArticle[] = [];

  for (const item of raw.items) {
    if (item.type === "product") products.push(item as CatalogProduct);
    else if (item.type === "article") articles.push(item as CatalogArticle);
  }

  const byPath = new Map<string, CatalogArticle>();
  for (const a of articles) byPath.set(a.url.replace(/\/$/, ""), a);

  return { products, articles, byPath, raw };
}

/** Normalize any internal URL to a trailing-slash-free path key. */
export function pathKey(url: string): string {
  return url.replace(SITE, "").replace(/\/$/, "");
}
