/**
 * Browse what the scraper produced.
 *
 *   pnpm browse                 # overview: what was scraped
 *   pnpm browse list            # one line per article
 *   pnpm browse fields          # field fill rates across all products
 *   pnpm browse article bakeware         # full article (slug or search term)
 *   pnpm browse product "LEVOIT"         # products matching a name
 *   pnpm browse product --asin B08CDN2TZ1
 *   pnpm browse faq laptop               # FAQ pairs matching a term
 *
 * Reads data/articles.jsonl + data/products.jsonl written by run.ts.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const DATA = new URL("../../data/", import.meta.url).pathname;

/* ------------------------------------------------------------------ load */

function readJsonl<T>(file: string): T[] {
  const path = join(DATA, file);
  if (!existsSync(path)) {
    console.error(`No ${file}. Run \`pnpm scrape\` first.`);
    process.exit(1);
  }
  return readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as T);
}

interface Product {
  name: string;
  rank: number | null;
  variant: string;
  asin: string | null;
  label: string | null;
  summary: string | null;
  features: string[];
  specs: Record<string, string>;
  specsTable: unknown;
  pros: string[];
  cons: string[];
  bestFor: string | null;
  drawback: string | null;
  buyingAdvice: string | null;
  image: { src: string } | null;
  affiliateUrl: string | null;
  articleSlug: string;
  articleTitle: string;
  category: string | null;
  [k: string]: unknown;
}

interface Article {
  slug: string;
  title: string;
  url: string;
  family: string;
  category: string | null;
  categorySlug: string | null;
  breadcrumbs: string[];
  author: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  readMinutes: number | null;
  heroImage: string | null;
  keywords: string[];
  text: string;
  sections: { level: number; heading: string; blocks: string[] }[];
  faqs: { question: string; answer: string }[];
  summaryPicks: { rank: number; label: string | null; name: string }[];
  products: Product[];
  related: { title: string; url: string }[];
  comparison: { caption: string | null; columns: string[]; rows: string[][] } | null;
  [k: string]: unknown;
}

function shapeArticle(a: unknown): Article {
  return a as Article;
}

const articles = () => readJsonl<Record<string, unknown>>("articles.jsonl").map(shapeArticle);
const products = () => readJsonl<Product>("products.jsonl");

/* --------------------------------------------------------------- helpers */

const hr = (ch = "─", n = 78): string => ch.repeat(n);

function pad(s: string, n: number): string {
  s = s ?? "";
  return s.length >= n ? s.slice(0, n - 1) + "…" : s.padEnd(n);
}

function cut(s: string | null | undefined, n: number): string {
  if (!s) return "";
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}

function fill(p: Product, field: keyof Product): boolean {
  const v = p[field];
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === "object") return Object.keys(v as object).length > 0;
  return !!v;
}

/* ---------------------------------------------------------------- commands */

function cmdStats(): void {
  const arts = articles();
  const prods = products();

  const fam: Record<string, number> = { new: 0, legacy: 0, plain: 0 };
  for (const a of arts) fam[a.family] = (fam[a.family] ?? 0) + 1;

  const byCat: Record<string, number> = {};
  for (const a of arts) {
    const c = (a.category as string) ?? "(none)";
    byCat[c] = (byCat[c] ?? 0) + 1;
  }

  const totalChars = arts.reduce((n, a) => n + String(a.text ?? "").length, 0);

  console.log(hr("═"));
  console.log("  SUPPLYUSA SCRAPE — WHAT WAS SCRAPPED");
  console.log(hr("═"));
  console.log(`  data dir           ${DATA}`);
  console.log(`  articles           ${arts.length}`);
  console.log(`  products           ${prods.length}`);
  console.log(`  sections (RAG)     ${arts.reduce((n, a) => n + (a.sections as unknown[]).length, 0)}`);
  console.log(`  FAQ pairs          ${arts.reduce((n, a) => n + (a.faqs as unknown[]).length, 0)}`);
  console.log(`  comparison tables  ${arts.filter((a) => a.comparison).length}`);
  console.log(`  total text         ${(totalChars / 1024 / 1024).toFixed(1)} MB`);

  console.log(`\n  families`);
  for (const [k, v] of Object.entries(fam)) {
    console.log(`    ${pad(k, 8)} ${String(v).padStart(4)}  ${((v / arts.length) * 100).toFixed(1)}%`);
  }

  console.log(`\n  by category`);
  for (const [k, v] of Object.entries(byCat).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${pad(k, 24)} ${String(v).padStart(4)}`);
  }

  console.log(`\n  products by variant`);
  const byVar: Record<string, number> = {};
  for (const p of prods) byVar[p.variant] = (byVar[p.variant] ?? 0) + 1;
  for (const [k, v] of Object.entries(byVar).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${pad(k, 24)} ${String(v).padStart(4)}`);
  }

  console.log(`\n  articles with ≥1 product  ${arts.filter((a) => (a.products as unknown[]).length).length}`);
  console.log(hr("═"));
}

function cmdList(term?: string): void {
  let arts = articles();
  if (term) {
    const t = term.toLowerCase();
    arts = arts.filter(
      (a) =>
        String(a.slug).toLowerCase().includes(t) ||
        String(a.title).toLowerCase().includes(t) ||
        String(a.category ?? "").toLowerCase().includes(t),
    );
  }

  console.log(hr());
  console.log(
    `  ${pad("#", 4)}${pad("family", 8)}${pad("prods", 6)}${pad("secs", 6)}${pad("faq", 5)}${pad("category", 16)}title`,
  );
  console.log(hr());
  arts.forEach((a, i) => {
    console.log(
      `  ${pad(String(i + 1), 4)}` +
        `${pad(String(a.family), 8)}` +
        `${pad(String((a.products as unknown[]).length), 6)}` +
        `${pad(String((a.sections as unknown[]).length), 6)}` +
        `${pad(String((a.faqs as unknown[]).length), 5)}` +
        `${pad(String(a.category ?? "—"), 16)}` +
        cut(String(a.title), 46),
    );
  });
  console.log(hr());
  console.log(`  ${arts.length} article(s)`);
}

function cmdFields(): void {
  const prods = products();
  const fields: (keyof Product)[] = [
    "name", "label", "summary", "features", "specs", "specsTable",
    "pros", "cons", "bestFor", "drawback", "buyingAdvice",
    "image", "affiliateUrl", "asin",
  ];

  console.log(hr());
  console.log(`  FIELD FILL RATES — ${prods.length} products`);
  console.log(hr());
  console.log(`  ${pad("field", 18)}${pad("filled", 9)}${pad("rate", 8)}bar`);
  console.log(hr());
  for (const f of fields) {
    const n = prods.filter((p) => fill(p, f)).length;
    const r = (n / prods.length) * 100;
    console.log(
      `  ${pad(f as string, 18)}${pad(String(n), 9)}${pad(r.toFixed(1) + "%", 8)}${"█".repeat(Math.round(r / 2))}`,
    );
  }
  console.log(hr());
}

function cmdArticle(term: string): void {
  const arts = articles();
  const t = term.toLowerCase().replace(/^\//, "");
  const hits = arts.filter(
    (a) => String(a.slug).toLowerCase().includes(t) || String(a.title).toLowerCase().includes(t),
  );

  if (!hits.length) {
    console.log(`No article matching "${term}". Try \`pnpm browse list\`.`);
    return;
  }
  if (hits.length > 1) {
    console.log(`${hits.length} matches — be more specific:\n`);
    for (const a of hits.slice(0, 15)) console.log(`  ${pad(String(a.slug), 46)} ${cut(String(a.title), 40)}`);
    return;
  }

  const a = hits[0]!;
  const prods = (a.products as Product[]) ?? [];

  console.log(hr("═"));
  console.log(`  ${a.title}`);
  console.log(hr("═"));
  console.log(`  url          ${a.url}`);
  console.log(`  family       ${a.family}`);
  console.log(`  category     ${a.category} / ${a.categorySlug}`);
  console.log(`  breadcrumbs  ${(a.breadcrumbs as string[]).join(" › ")}`);
  console.log(`  author       ${a.author}`);
  console.log(`  published    ${a.publishedAt ?? "—"}`);
  console.log(`  updated      ${a.updatedAt ?? "—"}`);
  console.log(`  read time    ${a.readMinutes ?? "—"} min`);
  console.log(`  keywords     ${(a.keywords as string[]).slice(0, 8).join(", ")}`);
  console.log(`  hero         ${a.heroImage ?? "—"}`);
  console.log(`  sections     ${(a.sections as unknown[]).length}`);
  console.log(`  FAQs         ${(a.faqs as unknown[]).length}`);
  console.log(`  comparison   ${a.comparison ? "yes" : "no"}`);
  console.log(`  related      ${(a.related as unknown[]).length}`);
  console.log(`  text         ${String(a.text ?? "").length} chars`);

  if ((a.summaryPicks as unknown[]).length) {
    console.log(`\n  ── AT A GLANCE ──`);
    for (const p of a.summaryPicks as { rank: number; label: string | null; name: string }[]) {
      console.log(`   ${p.rank}. ${pad(cut(p.label, 26), 28)} ${cut(p.name, 44)}`);
    }
  }

  for (const p of prods) printProduct(p);

  const faqs = (a.faqs as { question: string; answer: string }[]) ?? [];
  if (faqs.length) {
    console.log(`\n  ── FAQ (${faqs.length}) ──`);
    for (const f of faqs.slice(0, 6)) {
      console.log(`   Q: ${f.question}`);
      console.log(`   A: ${cut(f.answer, 150)}`);
      console.log();
    }
    if (faqs.length > 6) console.log(`   … ${faqs.length - 6} more`);
  }

  const secs = (a.sections as { level: number; heading: string; blocks: string[] }[]) ?? [];
  if (secs.length) {
    console.log(`\n  ── SECTIONS (${secs.length}) ──`);
    for (const s of secs) {
      const chars = s.blocks.join(" ").length;
      console.log(`   h${s.level} ${pad(cut(s.heading, 58), 60)} ${String(chars).padStart(6)} chars`);
    }
  }

  const cmp = a.comparison as { caption: string | null; columns: string[]; rows: string[][] } | null;
  if (cmp) {
    console.log(`\n  ── COMPARISON TABLE ──`);
    console.log(`   ${cmp.caption ?? ""}`);
    console.log(`   cols: ${cmp.columns.join(" | ")}`);
    for (const row of cmp.rows.slice(0, 5)) console.log(`   ${row.join(" | ")}`);
    if (cmp.rows.length > 5) console.log(`   … ${cmp.rows.length - 5} more rows`);
  }
}

function printProduct(p: Product): void {
  console.log(`\n  ── PICK ${p.rank ?? "?"} · ${p.name} ──`);
  console.log(`   variant      ${p.variant}`);
  console.log(`   label        ${p.label ?? "—"}`);
  if (p.asin) console.log(`   ASIN         ${p.asin}`);
  if (p.image?.src) console.log(`   image        ${p.image.src}`);
  if (p.affiliateUrl) console.log(`   affiliate    ${p.affiliateUrl}`);
  if (p.summary) console.log(`   summary      ${cut(p.summary, 400)}`);
  if (p.features.length) {
    console.log(`   features (${p.features.length})`);
    for (const f of p.features.slice(0, 8)) console.log(`      • ${cut(f, 110)}`);
    if (p.features.length > 8) console.log(`      … ${p.features.length - 8} more`);
  }
  if (Object.keys(p.specs).length) {
    console.log(`   specs (${Object.keys(p.specs).length})`);
    for (const [k, v] of Object.entries(p.specs).slice(0, 10)) console.log(`      ${pad(k, 30)} ${cut(v, 60)}`);
  }
  if (p.specsTable) console.log(`   specsTable   ${cut(JSON.stringify(p.specsTable), 260)}`);
  if (p.pros.length) {
    console.log(`   pros (${p.pros.length})`);
    for (const x of p.pros.slice(0, 6)) console.log(`      + ${cut(x, 110)}`);
  }
  if (p.cons.length) {
    console.log(`   cons (${p.cons.length})`);
    for (const x of p.cons.slice(0, 6)) console.log(`      − ${cut(x, 110)}`);
  }
  if (p.bestFor) console.log(`   best for     ${cut(p.bestFor, 300)}`);
  if (p.drawback) console.log(`   drawback     ${cut(p.drawback, 300)}`);
  if (p.buyingAdvice) console.log(`   advice       ${cut(p.buyingAdvice, 300)}`);
}

function cmdProduct(term?: string, asin?: string): void {
  let prods = products();

  if (asin) prods = prods.filter((p) => p.asin?.toUpperCase() === asin.toUpperCase());
  else if (term) {
    const t = term.toLowerCase();
    prods = prods.filter(
      (p) =>
        p.name.toLowerCase().includes(t) ||
        (p.label ?? "").toLowerCase().includes(t) ||
        p.articleSlug.toLowerCase().includes(t),
    );
  }

  if (!prods.length) {
    console.log(`No product matching ${asin ?? `"${term}"`}. Try \`pnpm browse fields\` or \`pnpm browse list\`.`);
    return;
  }

  console.log(`${prods.length} product(s)\n`);
  const show = asin || term ? prods.slice(0, 5) : prods.slice(0, 20);
  for (const p of show) printProduct(p);
  if (prods.length > show.length) console.log(`\n… ${prods.length - show.length} more (narrow with a search term or --asin)`);
}

function cmdFaq(term?: string): void {
  const arts = articles();
  let pairs: { q: string; a: string; slug: string }[] = [];
  for (const a of arts) {
    for (const f of a.faqs as { question: string; answer: string }[]) {
      pairs.push({ q: f.question, a: f.answer, slug: String(a.slug) });
    }
  }
  if (term) {
    const t = term.toLowerCase();
    pairs = pairs.filter((f) => f.q.toLowerCase().includes(t) || f.a.toLowerCase().includes(t));
  }

  console.log(`${pairs.length} FAQ pair(s)\n`);
  for (const f of pairs.slice(0, 20)) {
    console.log(`  Q: ${f.q}`);
    console.log(`  A: ${cut(f.a, 220)}`);
    console.log(`  (${f.slug})\n`);
  }
  if (pairs.length > 20) console.log(`… ${pairs.length - 20} more`);
}

function cmdHelp(): void {
  console.log(`
Browse scraped SupplyUSA data

  pnpm browse                    overview of everything scraped
  pnpm browse list [term]        one line per article
  pnpm browse fields             field fill rates across all products
  pnpm browse article <term>     full article (slug or title fragment)
  pnpm browse product [term]     products matching a name
  pnpm browse product --asin X   one product by ASIN
  pnpm browse faq [term]         FAQ question/answer pairs
`);
}

/* ------------------------------------------------------------------- main */

const argv = process.argv.slice(2);
const cmd = argv[0] ?? "stats";

switch (cmd) {
  case "stats":
  case "overview":
    cmdStats();
    break;
  case "list":
    cmdList(argv[1]);
    break;
  case "fields":
    cmdFields();
    break;
  case "article":
  case "a":
    if (!argv[1]) { cmdHelp(); process.exit(1); }
    cmdArticle(argv[1]);
    break;
  case "product":
  case "p": {
    const asinIdx = argv.indexOf("--asin");
    cmdProduct(asinIdx === -1 ? argv[1] : undefined, asinIdx === -1 ? undefined : argv[asinIdx + 1]);
    break;
  }
  case "faq":
    cmdFaq(argv[1]);
    break;
  case "help":
  case "--help":
  case "-h":
    cmdHelp();
    break;
  default:
    console.log(`Unknown command "${cmd}"\n`);
    cmdHelp();
}
