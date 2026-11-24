/**
 * Scrape SupplyUSA → JSONL artifacts in data/.
 *
 *   pnpm exec tsx src/scraper/run.ts                 # all articles (cached)
 *   pnpm exec tsx src/scraper/run.ts --limit 20      # first 20
 *   pnpm exec tsx src/scraper/run.ts --only paint-brushes
 *   pnpm exec tsx src/scraper/run.ts --refresh       # ignore HTTP cache
 *   pnpm exec tsx src/scraper/run.ts --pretty        # print one full article
 *
 * Outputs:
 *   data/articles.jsonl   one full ScrapeArticle per line
 *   data/products.jsonl   one ScrapeProduct per line (denormalized w/ article)
 *   data/catalog.json     the site's own product/article catalog (spine)
 *   data/report.md        coverage report — families, field fill rates
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { discoverArticleUrls, loadCatalog, pathKey, type CatalogData } from "./discover.js";
import { fetchText, NotFoundError } from "./http.js";
import { parseArticle } from "./parsers/article.parser.js";
import type { ScrapeArticle, ScrapeProduct } from "./scraper.types.js";

/** `src/scraper/run.ts` → `apps/api/data/` */
const OUT = new URL("../../data/", import.meta.url).pathname;

/* --------------------------------------------------------------- CLI args */

interface Args {
  limit?: number;
  only?: string;
  refresh: boolean;
  pretty: boolean;
  concurrency: number;
  saveDb: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { refresh: false, pretty: false, concurrency: 4, saveDb: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--limit") args.limit = Number(argv[++i]);
    else if (a === "--only") args.only = argv[++i];
    else if (a === "--refresh") args.refresh = true;
    else if (a === "--pretty") args.pretty = true;
    else if (a === "--db" || a === "--save-db") args.saveDb = true;
    else if (a === "--concurrency") args.concurrency = Number(argv[++i]);
    else if (a === "--help" || a === "-h") {
      console.log(
        "Usage: tsx src/scraper/run.ts [--limit N] [--only SLUG] [--refresh] [--pretty] [--db]",
      );
      process.exit(0);
    }
  }
  return args;
}

/* ----------------------------------------------------------- name resolver */

/**
 * Legacy headings are sentences ("Acer Aspire continues to lead as one of…").
 * When we have an ASIN, the catalog gives the canonical product title instead.
 */
function makeResolver(catalog: CatalogData): (asin: string | null, candidate: string) => string | null {
  const byAsin = new Map<string, string>();
  for (const p of catalog.products) {
    const m = p.url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    if (m) byAsin.set(m[1]!.toUpperCase(), p.title);
  }

  // Token index for when there is no ASIN (Amazon *search* URLs).
  const tokens = catalog.products.map((p) => ({ title: p.title, toks: tokenize(p.title) }));

  return (asin, candidate) => {
    if (asin) {
      const hit = byAsin.get(asin.toUpperCase());
      if (hit) return hit;
    }
    const cand = tokenize(candidate);
    if (cand.length < 2) return null;
    // Require the candidate's leading tokens to match a catalog title.
    const lead = cand.slice(0, Math.min(4, cand.length));
    let best: { title: string; score: number } | null = null;
    for (const t of tokens) {
      if (t.toks.length < 2) continue;
      let hit = 0;
      for (const tok of lead) if (t.toks.includes(tok)) hit++;
      const score = hit / lead.length;
      if (score >= 0.75 && (!best || score > best.score)) best = { title: t.title, score };
    }
    return best?.title ?? null;
  };
}

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t.length > 1 && !/^\d+$/.test(t));
}

/**
 * Fill gaps the HTML cannot answer.
 *
 * Family A publishes Amazon *search* URLs, so no ASIN is recoverable from the
 * page — but the catalog has 390 direct `/dp/` links. The catalog also carries
 * product photos for 107 items where an article renders a brand placeholder.
 */
function enrichFromCatalog(article: ScrapeArticle, catalog: CatalogData): void {
  const byAsin = new Map<string, (typeof catalog.products)[number]>();
  const byTitle = new Map<string, (typeof catalog.products)[number]>();
  for (const p of catalog.products) {
    const m = p.url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    if (m) byAsin.set(m[1]!.toUpperCase(), p);
    byTitle.set(normKey(p.title), p);
  }

  for (const prod of article.products) {
    let hit: (typeof catalog.products)[number] | undefined;

    if (prod.asin) hit = byAsin.get(prod.asin);

    if (!hit) {
      const key = normKey(prod.name);
      hit = byTitle.get(key);
      if (!hit && key.length > 12) {
        // Prefix match: catalog titles often carry a model suffix the heading drops.
        for (const [k, v] of byTitle) {
          if (k.startsWith(key) || key.startsWith(k)) {
            if (k.length >= 8 && Math.abs(k.length - key.length) <= 24) {
              hit = v;
              break;
            }
          }
        }
      }
    }

    if (!hit) continue;

    if (!prod.asin) {
      const m = hit.url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (m) prod.asin = m[1]!.toUpperCase();
    }
    if (!prod.image?.src && hit.image) {
      // Site has one leaked staging URL in this field.
      const img = hit.image.replace("test.supplyusa.com", "www.supplyusa.com");
      prod.image = {
        src: img.startsWith("http") ? img : `https://www.supplyusa.com${img}`,
        alt: hit.imageAlt ?? prod.name,
        srcset: [],
        original: null,
      };
    }
    if (!prod.specsTable && hit.specifications && Object.keys(hit.specifications).length) {
      for (const [k, v] of Object.entries(hit.specifications)) {
        if (!prod.specs[k]) prod.specs[k] = v;
      }
    }
    if (!prod.features.length && hit.features?.length) {
      prod.features.push(...hit.features);
    }
  }
}

function normKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/* ------------------------------------------------------------------ main */

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  await mkdir(OUT, { recursive: true });

  console.log("1/4  discovering URLs from sitemap…");
  let urls = await discoverArticleUrls();
  const discovered = urls.length;
  if (args.only) urls = urls.filter((u) => u.slug.includes(args.only!));
  if (args.limit) urls = urls.slice(0, args.limit);
  console.log(`     ${discovered} article URLs → ${urls.length} selected`);

  console.log("2/4  loading product catalog…");
  const catalog = await loadCatalog();
  console.log(
    `     ${catalog.products.length} products, ${catalog.articles.length} articles`,
  );
  const resolveName = makeResolver(catalog);

  console.log("3/4  scraping articles…");
  const articles: ScrapeArticle[] = [];
  const failures: { slug: string; error: string }[] = [];
  let done = 0;

  const worker = async (): Promise<void> => {
    for (;;) {
      const next = urls.pop();
      if (!next) return;
      try {
        const { body } = await fetchText(next.url, { useCache: !args.refresh, delay: 200 });
        const article = parseArticle(body, next.url, { resolveName });
        enrichFromCatalog(article, catalog);
        articles.push(article);
      } catch (err) {
        if (err instanceof NotFoundError) failures.push({ slug: next.slug, error: "404/403 not found" });
        else failures.push({ slug: next.slug, error: err instanceof Error ? err.message : String(err) });
      }
      done++;
      if (done % 25 === 0 || done === urls.length) {
        process.stdout.write(`\r     ${done}/${urls.length}`);
      }
    }
  };

  await Promise.all(Array.from({ length: args.concurrency }, worker));
  process.stdout.write("\n");

  articles.sort((a, b) => a.slug.localeCompare(b.slug));

  /* --- write artifacts --- */
  console.log("4/4  writing artifacts →", OUT);

  await writeFile(
    join(OUT, "articles.jsonl"),
    articles.map((a) => JSON.stringify(a)).join("\n") + "\n",
    "utf8",
  );

  const flat: (ScrapeProduct & { articleSlug: string; articleUrl: string; articleTitle: string; category: string | null })[] = [];
  for (const a of articles) {
    for (const p of a.products) {
      flat.push({ ...p, articleSlug: a.slug, articleUrl: a.url, articleTitle: a.title, category: a.category });
    }
  }
  await writeFile(join(OUT, "products.jsonl"), flat.map((p) => JSON.stringify(p)).join("\n") + "\n", "utf8");

  await writeFile(join(OUT, "catalog.json"), JSON.stringify(catalog.raw), "utf8");

  /* --- report --- */
  const report = buildReport(articles, failures, discovered, catalog);
  await writeFile(join(OUT, "report.md"), report, "utf8");

  console.log(report);

  if (args.pretty) {
    const pick = articles.find((a) => a.products.length >= 4) ?? articles[0];
    if (pick) {
      console.log("\n================ SAMPLE ARTICLE ================");
      console.log(JSON.stringify(pick, null, 2));
    }
  }

  if (failures.length) {
    console.log(`\n${failures.length} failures:`);
    for (const f of failures.slice(0, 20)) console.log(`  - ${f.slug}: ${f.error}`);
  }

  /* --- Optional Database Ingestion --- */
  if (args.saveDb) {
    console.log("\n================ SYNC TO DATABASE ================");
    console.log("Ingesting scraped articles and products directly into PostgreSQL...");
    const { runIngestion } = await import("../rag/ingestion/ingest.js");
    const res = await runIngestion();
    console.log(` Successfully indexed ${res.indexedCount} items in PostgreSQL with pgvector in ${res.durationSeconds.toFixed(1)}s!`);
  }
}

/* --------------------------------------------------------------- reporting */

function pct(n: number, d: number): string {
  return d ? `${((n / d) * 100).toFixed(1)}%` : "n/a";
}

function buildReport(
  articles: ScrapeArticle[],
  failures: { slug: string; error: string }[],
  discovered: number,
  catalog: CatalogData,
): string {
  const products = articles.flatMap((a) => a.products);
  const fam = { new: 0, legacy: 0, plain: 0 };
  for (const a of articles) fam[a.family]++;

  const fill = (f: (p: ScrapeProduct) => unknown): number =>
    products.filter((p) => {
      const v = f(p);
      return Array.isArray(v) ? v.length > 0 : typeof v === "object" && v ? Object.keys(v).length > 0 : !!v;
    }).length;

  const withAsin = products.filter((p) => p.asin).length;
  const withImage = products.filter((p) => p.image?.src).length;
  const withAff = products.filter((p) => p.affiliateUrl).length;

  const lines = [
    `# Scrape report`,
    ``,
    `Generated ${new Date().toISOString()}`,
    ``,
    `## Coverage`,
    ``,
    `| metric | value |`,
    `|---|---|`,
    `| URLs discovered (sitemap) | ${discovered} |`,
    `| articles scraped | ${articles.length} |`,
    `| failures | ${failures.length} |`,
    `| catalog products available | ${catalog.products.length} |`,
    ``,
    `## Article families`,
    ``,
    `| family | articles | share |`,
    `|---|---|---|`,
    `| new (pick-heading) | ${fam.new} | ${pct(fam.new, articles.length)} |`,
    `| legacy (rank heading + amazon button) | ${fam.legacy} | ${pct(fam.legacy, articles.length)} |`,
    `| plain (no products) | ${fam.plain} | ${pct(fam.plain, articles.length)} |`,
    ``,
    `## Products extracted: ${products.length}`,
    ``,
    `Avg ${articles.filter((a) => a.products.length).length ? (products.length / articles.filter((a) => a.products.length).length).toFixed(1) : 0} per product-bearing article.`,
    ``,
    `| field | filled | of ${products.length} |`,
    `|---|---|---|`,
    `| name | ${fill((p) => p.name)} | ${pct(fill((p) => p.name), products.length)} |`,
    `| label (best-for) | ${fill((p) => p.label)} | ${pct(fill((p) => p.label), products.length)} |`,
    `| summary | ${fill((p) => p.summary)} | ${pct(fill((p) => p.summary), products.length)} |`,
    `| description | ${fill((p) => p.description)} | ${pct(fill((p) => p.description), products.length)} |`,
    `| features | ${fill((p) => p.features)} | ${pct(fill((p) => p.features), products.length)} |`,
    `| specs (flat) | ${fill((p) => p.specs)} | ${pct(fill((p) => p.specs), products.length)} |`,
    `| specs (table) | ${fill((p) => p.specsTable)} | ${pct(fill((p) => p.specsTable), products.length)} |`,
    `| pros | ${fill((p) => p.pros)} | ${pct(fill((p) => p.pros), products.length)} |`,
    `| cons | ${fill((p) => p.cons)} | ${pct(fill((p) => p.cons), products.length)} |`,
    `| bestFor | ${fill((p) => p.bestFor)} | ${pct(fill((p) => p.bestFor), products.length)} |`,
    `| drawback | ${fill((p) => p.drawback)} | ${pct(fill((p) => p.drawback), products.length)} |`,
    `| buyingAdvice | ${fill((p) => p.buyingAdvice)} | ${pct(fill((p) => p.buyingAdvice), products.length)} |`,
    `| image | ${withImage} | ${pct(withImage, products.length)} |`,
    `| affiliateUrl | ${withAff} | ${pct(withAff, products.length)} |`,
    `| ASIN | ${withAsin} | ${pct(withAsin, products.length)} |`,
    ``,
    `## By variant`,
    ``,
    ...(() => {
      const by: Record<string, number> = {};
      for (const p of products) by[p.variant] = (by[p.variant] ?? 0) + 1;
      return Object.entries(by).map(([k, v]) => `- ${k}: ${v}`);
    })(),
    ``,
    `## Article-level`,
    ``,
    `| metric | value |`,
    `|---|---|`,
    `| articles with ≥1 product | ${articles.filter((a) => a.products.length).length} |`,
    `| articles with FAQ | ${articles.filter((a) => a.faqs.length).length} (${articles.reduce((n, a) => n + a.faqs.length, 0)} Q/As) |`,
    `| articles with comparison table | ${articles.filter((a) => a.comparison).length} |`,
    `| articles with citations | ${articles.filter((a) => a.citations.length).length} |`,
    `| articles with related links | ${articles.filter((a) => a.related.length).length} |`,
    `| total sections (RAG) | ${articles.reduce((n, a) => n + a.sections.length, 0)} |`,
    ``,
  ];
  return lines.join("\n");
}

main().catch((err) => {
  console.error("Scrape failed:", err instanceof Error ? err.stack : err);
  process.exitCode = 1;
});
