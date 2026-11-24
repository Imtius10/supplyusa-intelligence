/**
 * Article parser for SupplyUSA.
 *
 * The corpus is NOT homogeneous — see docs/site-study.md §4. Three shapes:
 *
 *   Family A1 "new"    h2.pick-heading + div.article-products > a.product-card
 *   Family A2 "new"    h2.pick-heading + a.article-shopping-card
 *   Family B  "legacy" h2/h3 with a leading rank + wp image + a.amazon-button
 *   "plain"            no products at all (e.g. fashion/how-we-choose)
 *
 * Rather than hard-coding one shape, we walk the article body as a flat
 * sequence of blocks and *segment* it: a heading opens a product when it is
 * either a `.pick-heading`, or carries a rank prefix AND its segment contains
 * an affiliate link. That single rule covers all three families and rejects
 * false positives like the "1. Set Your Budget" step headings.
 */
import { load, type CheerioAPI, type Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";

import { SITE_FALLBACK } from "./site.js";
import { parseJsonLd, parseMeta, splitLabelAndName } from "./jsonld.parser.js";
import { resolveProductAffiliate } from "../../ai/utils/affiliate.utils.js";
import type {
  ScrapeArticle,
  ScrapeComparison,
  ScrapeFaq,
  ScrapeImage,
  ScrapeProduct,
  ScrapeSection,
} from "../scraper.types.js";

const SITE = SITE_FALLBACK;

/* ------------------------------------------------------------------ blocks */

type BlockKind =
  | "heading"
  | "para"
  | "list"
  | "table"
  | "productCard"
  | "prosCons"
  | "other";

interface Block {
  kind: BlockKind;
  /** 2/3/4 for headings, 0 otherwise. */
  level: number;
  id: string | null;
  classes: string;
  text: string;
  links: { text: string; href: string }[];
  images: ScrapeImage[];
  /** li items for `list` blocks. */
  items: string[];
  table: ScrapeComparison | null;
  card: {
    name: string | null;
    description: string | null;
    features: string[];
    href: string | null;
    /** From `data-product="B00002N8Z3"` — the ASIN, when published. */
    asin: string | null;
    /** `.product-note` disclaimer, e.g. "no store price was checked". */
    note: string | null;
    /** `.product-image-empty span` brand name when no photo exists. */
    placeholder: string | null;
  } | null;
  prosCons: { pros: string[]; cons: string[] } | null;
}

/** Elements that are containers we descend into (not blocks themselves). */
const DESCEND = new Set([
  "article",
  "main",
  "div",
  "section",
  "header",
  "body",
  "ul",
  "ol",
  "figure",
  "a",
  "p",
  "strong",
  "em",
  "span",
  "table",
  "tbody",
  "thead",
  "tr",
  "td",
  "th",
]);

/** Never enter: page chrome that also appears inside <main>. */
const SKIP_RE =
  /(^|\s)(picks-summary|article-sidebar|sidebar-related|toc-mobile|toc-links|related|reading-progress|site-header|site-footer|breadcrumbs|article-header|article-byline|disclosure|article-disclosure|pagefind-ignore|department|mega-|eyebrow|back-to-top|search)(\s|$)/i;

function shouldSkip(classes: string): boolean {
  return SKIP_RE.test(` ${classes} `);
}

function abs(url: string | undefined | null): string {
  if (!url) return "";
  try {
    return new URL(url, SITE).toString();
  } catch {
    return url ?? "";
  }
}

/** Prefer the 640w WebP for cards; fall back to whatever src we have. */
function toImage($: CheerioAPI, el: Cheerio<AnyNode>): ScrapeImage | null {
  const src = el.attr("src");
  const srcset = el.attr("srcset") ?? "";
  if (!src && !srcset) return null;

  const entries: { url: string; width: number }[] = [];
  for (const part of srcset.split(",")) {
    const bits = part.trim().split(/\s+/);
    const u = bits[0];
    if (!u) continue;
    entries.push({ url: abs(u), width: parseInt(String(bits[1] ?? "0"), 10) || 0 });
  }

  const best = entries.find((e) => e.width === 640) ?? entries.find((e) => e.width >= 320) ?? entries[0];
  const original = src ? abs(src) : null;

  return {
    src: best?.url ?? original ?? "",
    alt: el.attr("alt")?.trim() ?? "",
    srcset: entries.map((e) => e.url),
    original: original && original !== best?.url ? original : null,
  };
}

function collectLinks($: CheerioAPI, el: Cheerio<AnyNode>): { text: string; href: string }[] {
  const out: { text: string; href: string }[] = [];
  el.find("a[href]").each((_, a) => {
    const href = $(a).attr("href");
    if (!href) return;
    out.push({ text: $(a).text().replace(/\s+/g, " ").trim(), href: abs(href) });
  });
  return out;
}

function tableOf($: CheerioAPI, el: Cheerio<AnyNode>): ScrapeComparison | null {
  const t = el.find("table").first();
  if (!t.length) return null;
  const caption = t.find("caption").first().text().replace(/\s+/g, " ").trim() || null;
  const columns = t
    .find("thead th")
    .map((_, th) => $(th).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean);
  const rows: string[][] = [];
  t.find("tbody tr").each((_, tr) => {
    const cells = $(tr)
      .find("th, td")
      .map((__, c) => $(c).text().replace(/\s+/g, " ").trim())
      .get()
      .filter(Boolean);
    if (cells.length) rows.push(cells);
  });
  return columns.length || rows.length ? { caption, columns, rows } : null;
}

/** Flatten a DOM subtree into ordered blocks without double-counting. */
function walkBlocks($: CheerioAPI, root: Cheerio<AnyNode>): Block[] {
  const out: Block[] = [];

  const push = (el: Cheerio<AnyNode>, kind: BlockKind, level = 0): void => {
    const classes = el.attr("class") ?? "";
    const images: ScrapeImage[] = [];
    el.find("img").each((_, img) => {
      const im = toImage($, $(img));
      if (im) images.push(im);
    });
    if (el.is("img")) {
      const im = toImage($, el);
      if (im) images.push(im);
    }

    out.push({
      kind,
      level,
      id: el.attr("id") ?? null,
      classes,
      text: el.text().replace(/\s+/g, " ").trim(),
      links: collectLinks($, el),
      images,
      items: [],
      table: null,
      card: null,
      prosCons: null,
    });
  };

  const visit = (node: AnyNode): void => {
    const el = $(node);
    if (node.type !== "tag") return;

    const tag = (node as unknown as { name?: string }).name?.toLowerCase() ?? "";
    const classes = el.attr("class") ?? "";
    if (shouldSkip(classes)) return;
    if (/^(script|style|noscript|svg|nav|aside|form|iframe|button)$/.test(tag)) return;

    // --- special containers: capture whole, do not descend ---
    if (/^(h2|h3|h4)$/.test(tag)) {
      push(el, "heading", Number(tag[1]));
      return;
    }
    if (el.is("div.pros-cons")) {
      const pros: string[] = [];
      const cons: string[] = [];
      el.find("section.pros li, .pros li").each((_, li) => {
        const t = $(li).text().replace(/\s+/g, " ").trim();
        if (t) pros.push(t);
      });
      el.find("section.cons li, .cons li").each((_, li) => {
        const t = $(li).text().replace(/\s+/g, " ").trim();
        if (t) cons.push(t);
      });
      const b = { kind: "prosCons" as const, level: 0, id: null, classes, text: el.text().replace(/\s+/g, " ").trim(), links: [], images: [], items: [], table: null, card: null, prosCons: { pros, cons } };
      out.push(b);
      return;
    }
    if (el.is("div.article-products, div.product-block, div.pick-detail, div.product-card, a.product-card, a.article-shopping-card, div.article-shopping-card")) {
      const cardEl = el.is("a.product-card, a.article-shopping-card") ? el : el.find("a.product-card, .product-card").first();
      // ASIN is often published directly as data-product="B00002N8Z3".
      const dataAsin =
        el.attr("data-product") ??
        el.find("[data-product]").first().attr("data-product") ??
        null;
      const href =
        cardEl.attr("href") ??
        el.find("a.product-cta, a.product-primary, a[href*='amazon']").first().attr("href") ??
        null;
      const features = el
        .find(".product-features li, ul li")
        .map((__, li) => $(li).text().replace(/\s+/g, " ").trim())
        .get()
        .filter(Boolean);
      const imgEl = el.find("img").first();
      const im = toImage($, imgEl);
      // `.product-image-empty` is a brand-name placeholder, not a photo.
      const placeholder = el.find(".product-image-empty span").first().text().trim();

      out.push({
        kind: "productCard",
        level: 0,
        id: el.attr("id") ?? null,
        classes,
        text: el.text().replace(/\s+/g, " ").trim(),
        links: collectLinks($, el),
        images: im ? [im] : [],
        items: [],
        table: null,
        card: {
          name:
            el.find("h3").first().text().replace(/\s+/g, " ").trim() ||
            el.find(".product-primary").first().text().replace(/\s+/g, " ").trim() ||
            null,
          description: el.find(".product-description").first().text().replace(/\s+/g, " ").trim() || null,
          features,
          href: href ? abs(href) : null,
          asin: dataAsin ? dataAsin.toUpperCase() : null,
          note: el.find(".product-note").first().text().replace(/\s+/g, " ").trim() || null,
          placeholder: placeholder || null,
        },
        prosCons: null,
      });
      return;
    }
    if (el.is("div.table-scroll") || (tag === "table" && !el.closest("div.table-scroll").length)) {
      const b = tableOf($, el);
      out.push({
        kind: "table", level: 0, id: el.attr("id") ?? null, classes,
        text: el.text().replace(/\s+/g, " ").trim(),
        links: [], images: [], items: [], table: b, card: null, prosCons: null,
      });
      return;
    }
    if (tag === "div" && /wp-caption|attachment_/.test(classes + " " + (el.attr("id") ?? ""))) {
      push(el, "other");
      return;
    }
    if (tag === "p") {
      push(el, "para");
      return;
    }
    if (tag === "ul" || tag === "ol") {
      // Nested inside a handled container never reaches here.
      const items = el
        .find("> li")
        .map((_, li) => $(li).text().replace(/\s+/g, " ").trim())
        .get()
        .filter(Boolean);
      const classes2 = el.attr("class") ?? "";
      out.push({
        kind: "list", level: 0, id: el.attr("id") ?? null, classes: classes2,
        text: el.text().replace(/\s+/g, " ").trim(),
        links: [], images: [], items, table: null, card: null, prosCons: null,
      });
      return;
    }

    if (DESCEND.has(tag)) {
      el.children().each((_, child) => visit(child));
    }
  };

  root.children().each((_, child) => visit(child));
  return out;
}

/* ------------------------------------------------------------- segmentation */

/** Sub-headings that belong to the product above them, not a new section. */
const SUB_LABELS = new Set([
  "product description", "description", "key features", "important features",
  "features", "product specifications", "specifications", "specs",
  "specifications for the supplied listing", "pros", "cons",
  "cons and limitations", "drawbacks", "advantages", "disadvantages",
  "best for", "best fit", "who this is for", "who it's for", "consider it for",
  "potential drawback", "who should skip it", "watch out for", "trade-off",
  "why we like it", "why it stands out", "buying advice", "our recommendation",
  "why we picked it", "frequently asked questions", "faqs", "short faqs",
]);

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function isSubLabel(text: string): boolean {
  return SUB_LABELS.has(norm(text));
}

/** Affiliate link? (Amazon dp/search with tag, or other retailers we saw.) */
function hasAffiliate(b: Block): boolean {
  for (const l of b.links) {
    if (/amazon\.[a-z.]+\/(dp|gp|s)\b/i.test(l.href)) return true;
    if (/amazon\.[a-z.]+.*[?&]tag=/i.test(l.href)) return true;
    if (/(homedepot|walmart|bestbuy|belkin|awaytravel|masterlock|sentrysafe)\./i.test(l.href)) return true;
  }
  if (/\b(on amazon|view on amazon|check price|find on amazon|shop now)\b/i.test(b.text)) return true;
  return false;
}

/** "1. Name" / "1Name" / "1. Name – subtitle" → rank + name. */
function splitRank(text: string): { rank: number | null; rest: string } | null {
  const m = text.match(/^(\d{1,2})\s*[.):]?\s*(.+)$/);
  if (!m) {
    // "1Best Overall Baking SheetNordic Ware…" (digit glued to capital)
    const g = text.match(/^(\d{1,2})([A-Z].+)$/);
    if (!g) return null;
    return { rank: Number(g[1]), rest: g[2]! };
  }
  return { rank: Number(m[1]), rest: m[2]! };
}

/** Reduce a heading sentence to a product name when no catalog match exists. */
function crudeName(rest: string): string {
  let s = rest.trim();
  const dash = s.search(/\s[–—-]\s/);
  if (dash > 3 && dash < 60) s = s.slice(0, dash);
  const colon = s.indexOf(":");
  if (colon > 3 && colon < 60) s = s.slice(0, colon);
  if (!/\b(is|are|the best|our|we |to |for |that |with )\b/i.test(s) && s.length > 70) {
    s = s.slice(0, 70);
  }
  return s.replace(/[.,;]$/, "").replace(/\s+/g, " ").trim();
}

/* ------------------------------------------------------------------ labels */

/** Bold / heading lead-ins that map onto product fields. */
const FIELD_LABELS: { re: RegExp; field: keyof ScrapeProduct }[] = [
  { re: /^key features$|^important features$|^features$/i, field: "features" },
  { re: /^pros$|^advantages$/i, field: "pros" },
  { re: /^cons$|^disadvantages$|^cons and limitations$|^drawbacks$/i, field: "cons" },
  { re: /^best for$|^best fit$|^who this is for$|^who it.s for$|^consider it for$/i, field: "bestFor" },
  { re: /^potential drawback$|^who should skip it$|^watch out for$|^trade-?off$/i, field: "drawback" },
  { re: /^why we like it$|^why it stands out$|^why we picked it$|^buying advice$|^our recommendation$/i, field: "buyingAdvice" },
  { re: /^product description$|^description$/i, field: "description" },
];

type FieldKey = "features" | "pros" | "cons" | "bestFor" | "drawback" | "buyingAdvice" | "description" | "none";

function fieldFor(label: string): FieldKey {
  const hit = FIELD_LABELS.find((f) => f.re.test(label.trim()));
  return (hit?.field as FieldKey | undefined) ?? "none";
}

/** "Processor: AMD Ryzen 5 5500u" style spec pairs. */
function asSpecPair(item: string): { k: string; v: string } | null {
  const m = item.match(/^([^:：]{2,45})\s*[:：]\s*(.+)$/);
  if (!m) return null;
  const k = m[1]!.trim();
  if (k.length > 45 || !/[a-z0-9]/i.test(k)) return null;
  return { k, v: m[2]!.trim() };
}

/* ------------------------------------------------------------------- main */

export interface ParseOptions {
  /** ASIN → canonical catalog product, used to fix legacy heading names. */
  resolveName?: (asin: string | null, candidate: string) => string | null;
}

export function parseArticle(html: string, url: string, opts: ParseOptions = {}): ScrapeArticle {
  const $ = load(html);
  const meta = parseMeta($);
  const jsonld = parseJsonLd(html);

  const slug = url.replace(SITE, "").replace(/\/$/, "") || "home";

  /* --- header metadata --- */
  const h1 = $("article h1, main h1, h1").first().text().replace(/\s+/g, " ").trim();
  const title = jsonld.article?.headline || meta.ogTitle || h1;
  const description =
    jsonld.article?.description ||
    meta.ogDescription ||
    $('meta[name="description"]').attr("content")?.trim() ||
    "";

  const breadcrumbs: string[] = [];
  $("nav.breadcrumbs a").each((_, a) => {
    const t = $(a).text().replace(/\s+/g, " ").trim();
    if (t && t !== "Home") breadcrumbs.push(t);
  });

  const byline = $(".article-byline").first();
  const readMinutes =
    byline.find("span").last().text().match(/(\d+)\s*min/i)?.[1] != null
      ? Number(byline.find("span").last().text().match(/(\d+)\s*min/i)![1])
      : null;
  const author =
    byline.find("[rel='author']").first().text().replace(/\s+/g, " ").trim() ||
    (jsonld.article?.author?.name ?? null);
  const updatedAt =
    byline.find("time").attr("datetime") ??
    jsonld.article?.dateModified ??
    null;
  const publishedAt = jsonld.article?.datePublished ?? null;

  const heroImage = meta.ogImage
    ? abs(meta.ogImage)
    : typeof jsonld.article?.image === "string"
      ? abs(jsonld.article.image)
      : abs(jsonld.article?.image?.url ?? "");

  const category = breadcrumbs[0] ?? jsonld.article?.articleSection ?? null;
  const categorySlug =
    $("nav.breadcrumbs a").first().attr("href")?.match(/\/category\/([^/]+)\//)?.[1] ??
    $("nav.breadcrumbs a").eq(1).attr("href")?.match(/\/category\/([^/]+)\//)?.[1] ??
    null;

  const keywords = (jsonld.article?.keywords ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  /* --- summary picks (Family A only; lives outside the body) --- */
  const summaryPicks: ScrapeArticle["summaryPicks"] = [];
  $("section.picks-summary li.pick-row").each((i, li) => {
    const row = $(li);
    const jump = row.find(".pick-jump").attr("href") ?? "";
    const cta = row.find(".pick-cta").attr("href") ?? row.find("a[href*='amazon']").attr("href") ?? "";
    const label = row.find(".pick-label").first().text().replace(/\s+/g, " ").trim();
    const name = row.find("h3").first().text().replace(/\s+/g, " ").trim();
    if (!name) return;
    summaryPicks.push({
      rank: i + 1,
      label: label || null,
      name,
      anchorId: jump.startsWith("#") ? jump.slice(1) : null,
      affiliateUrl: cta ? abs(cta) : null,
      image: (() => {
        const im = toImage($, row.find("img").first());
        return im;
      })(),
    });
  });

  /* --- body --- */
  const body = $("div.prose-content.article-body").first();
  const root = body.length ? body : $("article").first().length ? $("article").first() : $("main").first();

  const blocks = walkBlocks($, root);
  const hasPickHeading = blocks.some(
    (b) => b.kind === "heading" && /pick-heading/.test(b.classes),
  );

  const products: ScrapeProduct[] = [];
  const sections: ScrapeSection[] = [];
  const faqs: ScrapeFaq[] = [];
  let comparison: ScrapeComparison | null = null;

  let current: ScrapeProduct | null = null;
  let currentHeadingLevel = 0;
  // Held in an object so TypeScript does not narrow it to `null` — it is
  // assigned inside closures, which control-flow analysis cannot see.
  const state: { section: ScrapeSection | null } = { section: null };
  let mode: FieldKey = "none";
  let pendingQuestion: string | null = null;

  const emptyProduct = (): ScrapeProduct => ({
    rank: null, label: null, name: "", anchorId: null, summary: null,
    description: [], highlights: [], features: [], specs: {},
    specsTable: null, pros: [], cons: [], bestFor: null, drawback: null,
    buyingAdvice: null, image: null, affiliateUrl: null, asin: null,
    variant: "legacy",
  });

  const flushProduct = (): void => {
    if (!current) return;
    if (!current.name) {
      // A segment with no recoverable name is not a product.
      current = null;
      return;
    }
    products.push(current);
    current = null;
    mode = "none";
  };

  const ensureSection = (heading: string, level: number): void => {
    state.section = { id: null, heading, level, blocks: [] };
    sections.push(state.section);
  };

  /** Heading of the section currently being filled ("" before the first one). */
  const sectionHeading = (): string => state.section?.heading ?? "";

  const addText = (t: string): void => {
    if (!t) return;
    if (!state.section) ensureSection("", 2);
    state.section!.blocks.push(t);
  };

  const asinOf = (b: Block): string | null => {
    for (const l of b.links) {
      const m = l.href.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (m) return m[1]!.toUpperCase();
    }
    return null;
  };

  /** Look ahead: does this heading's segment contain an affiliate link? */
  const segmentHasAffiliate = (i: number): boolean => {
    const level = blocks[i]!.level;
    for (let j = i + 1; j < blocks.length; j++) {
      const b = blocks[j]!;
      if (b.kind === "heading" && b.level <= level) return false;
      if (hasAffiliate(b)) return true;
    }
    return false;
  };

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]!;

    /* ---------------- headings ---------------- */
    if (b.kind === "heading") {
      const isPick = /pick-heading/.test(b.classes);
      const ranked = !isPick ? splitRank(b.text) : null;
      const isNonProductHeading = (text: string): boolean => {
        const trimmed = text.trim();
        if (trimmed.endsWith("?")) return true;
        if (/^(what|why|how|who|when|where|do|does|can|is|are|will|should)\b/i.test(trimmed)) return true;
        if (/^(set|choose|consider|determine|check|step|factor|guide|tip|look for|things to|how to|conclusion|summary|buying decision|buying advice|frequently asked)\b/i.test(trimmed)) return true;
        return false;
      };

      const isCandidate =
        isPick ||
        (ranked !== null &&
          b.level <= 3 &&
          !isNonProductHeading(ranked.rest) &&
          (segmentHasAffiliate(i) || ranked.rank !== null));

      if (isCandidate) {
        flushProduct();
        const raw = isPick ? pickParts($, b) : ranked!;
        current = emptyProduct();
        currentHeadingLevel = b.level;
        current.anchorId = b.id;
        current.rank = raw.rank;
        current.name = raw.rest;
        if (isPick) {
          current.label = (raw as { label?: string | null }).label ?? null;
          current.variant = /shopping-card/.test(
            blocks.slice(i + 1, i + 3).map((x) => x.classes).join(" "),
          )
            ? "shopping-card"
            : "product-card";
        } else {
          current.variant = "legacy";
          current.label = isPick ? null : guessLabel(raw.rest);
        }
        // A pick heading's label lives in the kicker, not the name.
        if (isPick) {
          const parts = pickParts($, b);
          current.rank = parts.rank;
          current.label = parts.label;
          current.name = parts.name;
        }
        mode = "none";
        continue;
      }

      const text = b.text.trim();

      // FAQ heading → start capturing Q/A
      if (/faq|frequently asked|short faqs/i.test(text) && b.level >= 2) {
        flushProduct();
        ensureSection(text, b.level);
        mode = "none";
        pendingQuestion = null;
        continue;
      }

      if (isSubLabel(text) && current && b.level >= currentHeadingLevel) {
        mode = fieldFor(text);
        if (!state.section) ensureSection(current.name, currentHeadingLevel);
        continue;
      }

      // A same-or-higher-level heading that isn't a sub-label closes the product.
      if (current && b.level <= currentHeadingLevel) flushProduct();

      if (/^our picks at a glance$|^quick comparison|^comparison/i.test(text)) {
        ensureSection(text, b.level);
        mode = "none";
        continue;
      }

      // h4 under a "Key Features" heading = named feature
      if (b.level === 4 && current && mode === "features") {
        current.features.push(text);
        continue;
      }

      if (current && b.level > currentHeadingLevel) {
        // stray sub-heading inside a product
        mode = fieldFor(text) === "none" ? mode : fieldFor(text);
        continue;
      }

      ensureSection(text, b.level);
      mode = "none";
      pendingQuestion = null;
      continue;
    }

    /* ---------------- product card ---------------- */
    if (b.kind === "productCard") {
      if (!current) {
        flushProduct();
        current = emptyProduct();
        currentHeadingLevel = 0;
      }
      const c = b.card;
      const href = c?.href ?? b.links.find((l) => /amazon/i.test(l.href))?.href ?? null;
      if (c?.name && (!current.name || current.name.length > c.name.length)) current.name = c.name;
      if (c?.description) current.summary = current.summary ?? c.description;
      if (c?.features?.length) {
        // Card bullets are the headline features; also mirror into highlights
        // so either field can be used for display.
        current.features.push(...c.features);
        current.highlights.push(...c.features);
      }
      if (c?.note) current.buyingAdvice = current.buyingAdvice ?? c.note;
      if (href) {
        current.affiliateUrl = current.affiliateUrl ?? href;
        current.asin = current.asin ?? c?.asin ?? asinOf(b);
      }
      if (b.images[0]) current.image = current.image ?? b.images[0];
      current.variant = /shopping-card/.test(b.classes)
        ? "shopping-card"
        : /product-card|article-products/.test(b.classes)
          ? "product-card"
          : "product-card";
      mode = "none";
      continue;
    }

    /* ---------------- pros / cons ---------------- */
    if (b.kind === "prosCons" && b.prosCons) {
      if (!current) continue;
      current.pros.push(...b.prosCons.pros);
      current.cons.push(...b.prosCons.cons);
      continue;
    }

    /* ---------------- tables ---------------- */
    if (b.kind === "table" && b.table) {
      if (current) {
        current.specsTable = current.specsTable ?? b.table;
        for (const row of b.table.rows) {
          const [k, ...rest] = row;
          if (k && rest.length === 1 && rest[0]) current.specs[k] = rest[0];
        }
      } else {
        const headingish = /comparison|compare/i.test(sectionHeading()) || /comparison/i.test(b.table.caption ?? "");
        if (!comparison && (headingish || b.table.rows.length > 2)) comparison = b.table;
        addText(b.text);
      }
      continue;
    }

    /* ---------------- lists ---------------- */
    if (b.kind === "list") {
      if (!b.items.length) continue;

      if (current) {
        // Spec pairs (label: value) vs plain feature bullets.
        const pairs = b.items.map(asSpecPair).filter(Boolean) as { k: string; v: string }[];
        const inSpecMode = /spec/i.test(mode as string) || /spec/i.test(sectionHeading());

        if (pairs.length >= 2 && pairs.length >= b.items.length - 2) {
          for (const p of pairs) current.specs[p.k] = p.v;
        } else if (mode === "features" || mode === "none") {
          const target = mode === "features" ? current.features : current.highlights;
          for (const it of b.items) {
            const p = asSpecPair(it);
            if (p && inSpecMode) current.specs[p.k] = p.v;
            else target.push(it);
          }
        } else {
          for (const it of b.items) appendField(current, mode, it);
        }
      } else {
        for (const it of b.items) addText(`- ${it}`);
      }
      continue;
    }

    /* ---------------- paragraphs & misc ---------------- */
    if (b.kind === "para" || b.kind === "other") {
      const raw = b.text;
      if (!raw) continue;

      // Bold lead-in: "Key Features: …" / "Who it's for: …"
      const lead = leadLabel($, b);
      if (lead) {
        const f = fieldFor(lead.label);
        const rest = lead.rest;
        if (f !== "none" && current) {
          if (rest) {
            // Label and content in the same paragraph: consume and reset, so
            // the label does not swallow the paragraphs that follow it.
            appendField(current, f, rest);
            mode = "none";
          } else {
            // Bare label ("Key Features:") → the next block carries the content.
            mode = f;
          }
          continue;
        }
      }

      // Legacy FAQ: h3 question then paragraph answer.
      if (pendingQuestion && /faq/i.test(sectionHeading())) {
        faqs.push({ question: pendingQuestion, answer: raw });
        pendingQuestion = null;
        continue;
      }
      if (current && /faq/i.test(sectionHeading()) && /\?$/.test(raw) && raw.length < 200) {
        pendingQuestion = raw;
        continue;
      }

      if (current) {
        if (b.images[0]) current.image = current.image ?? b.images[0];
        const href = b.links.find((l) => /amazon.*\/(dp|s\?|gp)/i.test(l.href))?.href;
        if (href && !current.affiliateUrl) {
          current.affiliateUrl = href;
          current.asin = current.asin ?? asinOf(b);
        }
        if (mode === "none" && !current.summary && raw.length > 40 && raw.length < 600) {
          current.summary = raw;
        } else if (mode === "description" || mode === "none") {
          if (raw.length > 30) current.description.push(raw);
          else if (mode === "none") addText(raw);
        } else {
          appendField(current, mode, raw);
        }
        if (b.images[0] && !current.image) current.image = b.images[0];
      } else {
        addText(raw);
        if (b.images[0]?.alt) addText(`[image] ${b.images[0].alt}`);
      }
      continue;
    }
  }

  flushProduct();

  /* --- FAQs: prefer JSON-LD (exact), fall back to DOM capture --- */
  const faqList = jsonld.faqs.length ? jsonld.faqs.map((f) => ({ question: f.question, answer: f.answer })) : faqs;

  /* --- name resolution through the catalog (fixes legacy headings) --- */
  for (const p of products) {
    p.asin = p.asin ?? null;
    if (p.affiliateUrl) {
      const m = p.affiliateUrl.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (m) p.asin = m[1]!.toUpperCase();
    }
    const resolved = opts.resolveName?.(p.asin, p.name) ?? null;
    if (resolved) p.name = resolved;
    p.name = crudeNameFallback(p.name);
    if (!p.affiliateUrl) {
      p.affiliateUrl = resolveProductAffiliate(p).url;
    }
    // Legacy images: prefer the largest wp size.
    if (p.image?.original) p.image.src = p.image.src || p.image.original;
  }

  /* --- backfill images & labels from the picks-summary rows ---
     Family A renders a photo in `section.picks-summary` even when the detail
     card uses an `.product-image-empty` brand placeholder. Match by rank, then
     by name. */
  if (summaryPicks.length && products.length) {
    for (const p of products) {
      if (p.image) continue;
      const byRank = p.rank != null ? summaryPicks.find((s) => s.rank === p.rank) : undefined;
      const byName = summaryPicks.find(
        (s) => s.name && p.name && (s.name.includes(p.name) || p.name.includes(s.name)),
      );
      const src = byRank?.image ?? byName?.image;
      if (src) p.image = src;
      if (!p.affiliateUrl) {
        const link = byRank?.affiliateUrl ?? byName?.affiliateUrl;
        if (link) p.affiliateUrl = link;
      }
      if (!p.label) {
        const lab = byRank?.label ?? byName?.label;
        if (lab) p.label = lab;
      }
      if (!p.anchorId) {
        const id = byRank?.anchorId ?? byName?.anchorId;
        if (id) p.anchorId = id;
      }
    }
  }

  /* --- related --- */
  const related: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  $("section.related article.article-card h3 a, aside .sidebar-post").each((_, a) => {
    const href = $(a).attr("href");
    const t = $(a).text().replace(/\s+/g, " ").trim();
    if (!href || !t) return;
    const u = abs(href);
    if (seen.has(u) || u === url) return;
    seen.add(u);
    related.push({ title: t, url: u });
  });

  const text = blocks.map((b) => b.text).filter(Boolean).join("\n");

  const family: ScrapeArticle["family"] = hasPickHeading
    ? "new"
    : products.length
      ? "legacy"
      : "plain";

  return {
    url,
    canonical: meta.canonical || url,
    slug,
    title,
    description,
    keywords,
    category,
    categorySlug,
    breadcrumbs,
    author,
    publishedAt,
    updatedAt,
    readMinutes,
    heroImage,
    family,
    products,
    summaryPicks,
    sections,
    faqs: faqList,
    comparison,
    citations: jsonld.article?.citation ?? [],
    related,
    text,
    scrapedAt: new Date().toISOString(),
  };
}

/* ---------------------------------------------------------------- helpers */

/** `h2.pick-heading` → { rank, label, name } from its span children. */
function pickParts(
  $: CheerioAPI,
  b: Block,
): { rank: number | null; label: string | null; name: string; rest: string } {
  // Re-read from the DOM using the id when available.
  const scoped = b.id ? $(`[id="${b.id}"]`) : $();
  if (scoped.length) {
    const rank = Number(scoped.find(".pick-rank").first().text().trim()) || null;
    const kicker = scoped.find(".pick-kicker").first().text().replace(/\s+/g, " ").trim();
    const name =
      scoped.find(".pick-name").first().text().replace(/\s+/g, " ").trim() ||
      scoped.find("h3").first().text().replace(/\s+/g, " ").trim();
    const label = rank !== null ? kicker.replace(new RegExp(`^${rank}`), "").trim() : kicker || null;
    if (name) return { rank, label: label || null, name, rest: name };
  }
  // Fallback: parse the concatenated heading text.
  const s = splitRank(b.text);
  if (s) {
    const { label, name } = splitLabelAndName(s.rest);
    return { rank: s.rank, label, name, rest: name };
  }
  const { label, name } = splitLabelAndName(b.text);
  return { rank: null, label, name, rest: name };
}

/** Guess "Best Overall Baking Sheet" from a concatenated rank heading. */
function guessLabel(rest: string): string | null {
  const { label } = splitLabelAndName(rest);
  return label;
}

/** Apply text to the right product field. */
function appendField(p: ScrapeProduct, field: FieldKey, value: string): void {
  const v = value.trim();
  if (!v) return;
  switch (field) {
    case "features": p.features.push(v); break;
    case "pros": p.pros.push(v); break;
    case "cons": p.cons.push(v); break;
    case "description": p.description.push(v); break;
    case "bestFor": p.bestFor = p.bestFor ? `${p.bestFor} ${v}` : v; break;
    case "drawback": p.drawback = p.drawback ? `${p.drawback} ${v}` : v; break;
    case "buyingAdvice": p.buyingAdvice = p.buyingAdvice ? `${p.buyingAdvice} ${v}` : v; break;
    default:
      if (v.length > 30) p.description.push(v);
  }
}

/** Extract a bolded lead-in like `<p><strong>Key Features:</strong> …`. */
function leadLabel(
  $: CheerioAPI,
  b: Block,
): { label: string; rest: string } | null {
  // Rebuild a cheap query from text is unreliable; use the block text instead.
  const m = b.text.match(/^([A-Za-z][A-Za-z ',/&-]{1,45}?)\s*[:：]\s*([\s\S]+)$/);
  if (!m) return null;
  const label = m[1]!.trim();
  if (!FIELD_LABELS.some((f) => f.re.test(label))) return null;
  return { label, rest: m[2]!.trim() };
}

/** Only apply the "shrink a sentence" heuristic when the name looks prose-like. */
function crudeNameFallback(name: string): string {
  if (!name) return name;
  if (name.length < 60) return name;
  if (/\d+\s*(gb|tb|inch|in\b|w|wh|ah|hz|mp|oz|lb|gal|psi)/i.test(name)) return name;
  return crudeName(name);
}
