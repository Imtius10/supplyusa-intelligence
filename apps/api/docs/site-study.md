# SupplyUSA Site Study

Recon only — no extraction code written yet. This document is the contract the scraper is built against.

---

## 1. Platform & rendering

| Property | Value |
|---|---|
| Host | Cloudflare + LiteSpeed (`x-turbo-charged-by: LiteSpeed`) |
| Generator | **Astro** static output (old content migrated from WordPress) |
| Rendering | **Fully server-rendered.** All article/product content is in the initial HTML. |
| JS on article | 4 inline `type="module"` snippets (sticky nav, "show all picks" toggle, reading progress, back-to-top) + 1 layout bundle |
| Framework hydration | None — no `__NEXT_DATA__`, no `self.__next_f`, no `#app` mount |
| Content in raw HTML | `product-card` ×7, `Specifications…` ×7 confirmed present pre-JS |

**Implication: `curl` + Cheerio is sufficient. No headless browser needed.**

Only 2 scripts on an article are behaviourally relevant, both cosmetic. Product data is never fetched at runtime.

## 2. Compliance

```
robots.txt → User-agent: * / Allow: / / Sitemap: https://www.supplyusa.com/sitemap-index.xml
```

- `/robots.txt` — everything allowed, **no crawl-delay**.
- `/terms-and-conditions/` — no scraping or automated-access restriction. Terms only cover user conduct and affiliate disclosure. Site is a review/referral site: *"We do not sell products. Purchases are made on third-party sites like Amazon or Walmart."*
- We are the site owner's own project, scraping first-party content.

**Politeness policy adopted anyway:** 4 concurrent max, 150–300 ms delay, identifiable UA, conditional caching.

### Status-code semantics (important gotcha)

`403` means **page does not exist**, not "blocked":

```
/guides/1/        → 403   ← pagination starts at /guides/2/
/products/        → 403   ← no such route
/does-not-exist…  → 403
/guides/2/        → 200
```

**Never treat 403 as "retry/back off".** Treat 403 as *not found*. The only real 4xx/5xx worth retrying is 429 and 5xx.

Rate test: 15 sequential requests → all 200 after the first (first was the non-existent `/guides/1/`). 6 concurrent → all 200. **No rate limiting observed.**

## 3. URL inventory (`sitemap-0.xml`, 513 URLs)

| Path group | Count | Notes |
|---|---|---|
| **Root-level articles** | **269** | the target corpus |
| `/category/…` | 192 | 12 departments + subcategories + pagination |
| `/topics/{dept}/{sub}/` | 31 | curated sub-topic landing pages |
| `/guides/{n}/` | 21 | paginated index, **12 cards/page** (page 21 has 8) |
| static pages | ~20 | about, terms, privacy, disclosure, how-we-choose… |

- **248 of the 269 root-level pages are real articles** (matched 1:1 against `/api/search-context.json` and RSS).
- Remaining ~21 are static/info pages — filter them out by allow-list, not by guessing slugs.
- Canonicals are correct and self-referential on every page type, incl. pagination:
  `<link rel="canonical" href="https://www.supplyusa.com/guides/2/">`
- `og:url` matches canonical. `og:type=article` on articles, `website` elsewhere.

**Discovery order of preference:** `sitemap-0.xml` (complete, has `lastmod`) → `/guides/{2..21}/` (has `article-card` markup w/ read-time + updated date) → `/categories/` + `/category/{slug}/{n}/`.

## 4. The two article families ⚠️

This is the single most important finding. The corpus is **not homogeneous**.

### Family A — new Astro guides (88 articles)

Have structured pick markup. Sampled 12/12 matched.

```
picks-summary > ol.picks-list > li.pick-row        ← ranked summary
h2.pick-heading                                     ← one per product
  span.pick-kicker > span.pick-rank + label
  span.pick-name                                    ← product name
div.article-products > a.product-card               ← image + desc + features + CTA
div.pros-cons > section.pros / section.cons
div.table-scroll > table                            ← specs
```

Confirmed stable: `pick-heading` count == `product-card` == `pros-cons` (8/8, 6/6, 5/5, 7/7…).
Exception `w8`: `pick-heading=0, product-card=3` → **never infer one from the other; parse each independently.**

Product counts per article: mostly 5–7 (max 12 on `/best-travel-essentials-2027/`).

### Family B — legacy WordPress guides (160 articles)

**No `pick-heading`, no `product-card`, no `pros-cons`.** Completely different DOM. If your parser only handles Family A, you silently lose 65% of the corpus.

```
h2 id="section-N"            ← "1. <strong>Product Name</strong>"
img class="wp-image-*"        ← under /images/wp-content/uploads/
a.amazon-button href="https://www.amazon.com/dp/{ASIN}/?tag=supplyusa0b-20"
p > strong "Key Features:"   → following <ul>
p > strong "Who This Is For:" / "Who it's for"
p > strong "Why We Like It:"  / "Why we like it" / "Why it stands out"
ul > li "Processor: …"  RAM: …  Storage: …      ← spec pairs, label:value
```

Labels vary in casing/punctuation (`Why We Like It:` vs `Why we like it` vs `Why it stands out:`). Match case-insensitively on a label list.

**Family B gives real ASINs** (`/dp/B0BS4BP8FB/`). Family A mostly uses Amazon *search* URLs (`/s?k=…`) — 33 products, no ASIN.

A third shape exists (`w8`: cards but no pick headings) — parse blocks, don't assume a fixed nesting depth.

## 5. Selectors by element

| Element | Selector | Notes |
|---|---|---|
| Article root | `div.prose-content.article-body` | inside `article[data-pagefind-body]`; exists on 100% of sampled pages |
| Title | `h1[data-pagefind-meta="title"]` | fallback `meta[property=og:title]` |
| Byline | `.article-byline` → `time[datetime]`, `span` = "28 min read" | |
| Breadcrumbs | `nav.breadcrumbs a` → `Home / Dept / Subcategory` | category is here, not in meta |
| Category (alt) | JSON-LD `Article.articleSection` | |
| Picks summary | `section.picks-summary li.pick-row` | `.pick-label`, `h3`, `.pick-jump[href^=#]`, `.pick-thumb img` |
| Product detail | `h2.pick-heading` + siblings until next `h2` | |
| Product card | `div.article-products > a.product-card` | `h3`, `p.product-description`, `ul.product-features li`, `img` |
| Spec table | `div.table-scroll > table` | `caption`, `thead th`, `tbody tr > th[scope=row]` + `td` |
| Pros/cons | `div.pros-cons > section.pros > ul`, `section.cons > ul` | |
| Related (sidebar) | `aside.article-sidebar section.sidebar-related a.sidebar-post` | |
| Related (footer) | `section.related > div.article-grid > article.article-card` | |
| TOC | `details.toc-mobile nav a[href^=#]` | good source of section order |
| Card (listings) | `article.article-card` → `.card-image`, `.card-meta span` ×2, `h3 a`, `time[datetime]` | |

`data-pagefind-ignore` marks chrome to exclude: `picks-summary`, `article-sidebar`, `toc-mobile`, `aside`.

## 6. Images

Two independent schemes:

**New (`/images/articles/…`)** — served with a WebP resize pipeline:
```
/img/320/articles-{slug}.webp    2,356 B
/img/640/articles-{slug}.webp    5,320 B   ← use this for cards
/img/1280/articles-{slug}.webp   9,974 B   ← use this for lightbox
/images/articles/{slug}.jpg     45,385 B   ← original
```
All 4 return 200. `srcset` is present on every `<img>` — prefer `/img/640/`.

**Legacy (`/images/wp-content/uploads/YYYY/MM/…`)** — WordPress resizes `-300x295.webp`, `-1024x1008.webp`, etc. Full-size is just the unsuffixed filename. Serve as-is.

Image availability in `/api/search-context.json`: only **107 of 483** products carry an `image` field, and one value is a leftover staging URL (`https://test.supplyusa.com/...`). **Derive images from article HTML, not from the JSON.**

## 7. Structured data (JSON-LD)

Present on **every** article, in one `@graph`:

| Type | Value | Use |
|---|---|---|
| `Article` | headline, description, keywords, `dateModified`, `citation[]` | metadata + **sources** |
| `BreadcrumbList` | 3 levels | category resolution |
| `ItemList` | position + `"Label: Product Name"` + anchor URL | ranked pick list, **only on Family A** |
| `FAQPage` | `mainEntity[]` → Q/A pairs (24 on one article) | **free FAQ dataset — no HTML parsing needed** |

Absent on `n10`–`n12` (Family B, no picks). So: JSON-LD is a *bonus* source, not a sole source.

`ItemList` name format is `"Best for X: Product Name"` — split on the first `": "` to recover label vs name.

## 8. The existing dataset — `/api/search-context.json` ⭐

**4.9 MB, 731 items, public, no auth.** The site's own search/AI context.

```jsonc
{
  "items": [ /* 483 products, 248 articles */ ],
  "systemInstruction": { "parts": [{ "text": "…" }] },   // 965 chars
  "generationConfig": { "temperature": 0.1, "maxOutputTokens": 4096,
                        "responseMimeType": "application/json",
                        "responseSchema": {…} }
}
```

**Product** (483): `id` (`product:B00002N8YZ`), `title`, `description`, `features[]`, `specifications{}`, `image`, `imageAlt`, `searchText`, `url`, `category`, `articles[{title,url}]`

**Article** (248): `id`, `title`, `description`, `searchText`, `url` (relative), `category`

Coverage:
- ASIN direct links: **390** / 483 · Amazon search: 33 · Home Depot: 47 · others: ~13
- `specifications` populated on only **70** products; top keys: `Configuration`, `Item model number`, `Manufacturer`, `Product Dimensions`, `Color`
- `image` on **107**; `articles[]` on 476 (avg 1.0 article each)
- Categories: Home & Garden 73, Tech 38, Health 31, Kitchen 25, Gifts 16, Baby 12, Pet 11…

**This is a gift:** it's a pre-joined product↔article graph with specs, features and descriptions — i.e. the exact RAG corpus we need, already assembled by the site. Use it as the **spine**, and fill gaps (images, pros/cons, ASINs on Family A) by scraping.

Its `systemInstruction` is a ready-made prompt-engineering reference: catalogue-grounded matching, explicit anti-hallucination rules ("Do not invent prices, availability, testing, health claims, specifications or sources"), `temperature: 0.1`, 4096 max output tokens. We should borrow its stance but build a richer one.

### Live AI endpoint

`POST /api/ai-search.php` → **502** (their backend is down). `GET` → `405 {"error":"Use POST to search."}`.
Not usable — another reason to build our own assistant.

## 9. What we can rely on vs. must scrape

| Data | Source | Confidence |
|---|---|---|
| Article list + lastmod | `sitemap-0.xml` | ✅ complete |
| Article metadata | JSON-LD + byline + breadcrumbs | ✅ |
| FAQ Q/A | JSON-LD `FAQPage` | ✅ (absent on Family B) |
| Pick ranking / labels | JSON-LD `ItemList` (A) + `.pick-row` | ✅ Family A only |
| Product title/desc/features | `search-context.json` | ✅ 483 |
| Product specs | `search-context.json` (70) + spec tables (A) + `li label:value` (B) | ⚠️ partial — 3 sources, must merge |
| **Pros / cons** | **scrape only** (A: `.pros-cons`; B: "Why we like it"/"Who it's for") | ⚠️ |
| Product images | **scrape only** — JSON has 107/483 | ⚠️ |
| ASIN | B: `/dp/` links; A: search URL only → **use the JSON's 390 ASINs** | ⚠️ |
| Prices | ❌ never available | 🚫 do not invent |
| Affiliate tag | `supplyusa0b-20` (uniform, in every link) | ✅ |

## 10. Risks / open questions

1. **Two DOM families** — biggest correctness risk. Detect per-article and branch; report counts of each so we can see coverage.
2. **`specifications` sparse (70/483)** — needs merge across 3 sources with field-name normalization (`Configuration` vs `Supplied configuration`).
3. **No prices anywhere** — the assistant must never state a price. Say "check current price at Amazon".
4. **Family A has no ASIN** — search URLs, not `/dp/`. For the "fall back to generic search tag" requirement, build `https://www.amazon.com/s?k={query}&tag=supplyusa0b-20`.
5. **`search-context.json` goes stale** — it has its own `lastmod`. Version it; re-fetch on a schedule to support "future article updates".
6. **Staging URL leak** (`test.supplyusa.com`) in image field — sanitize to `www`.
7. **Only 107 images** in JSON; Family B images live under `wp-content/uploads` with resize suffixes.
8. **`/api/ai-search.php` 502** — don't build on it.
9. **Corpus drift** — 248 articles today; `lastmod` 2026-11-23 (yesterday). Must be re-scrapable incrementally.
10. **Wordpress legacy pages have `_fadeIn_m1hgl_8` span wrappers** around some text — spans split sentences, so normalize whitespace and merge adjacent text nodes before emitting chunks.

## 11. Recommended extraction strategy (for next task)

1. **Fetch** `sitemap-0.xml` → 269 root URLs → exclude ~21 static pages by allow-list.
2. **Fetch** `search-context.json` once → product/article spine (483 + 248).
3. **Fetch** each article HTML (4 concurrent, 150–300 ms, cache to disk, retry only 429/5xx — **403 = missing**).
4. **Per article, detect family** by presence of `h2.pick-heading` / `div.product-card`:
   - **A** → structured pick parser (summary + detail + spec table + pros/cons)
   - **B** → block parser keyed on `h2[id^=section-]`, `.amazon-button`, and bold label paragraphs
   - **neither** → plain prose chunker
5. **Enrich** from JSON-LD (`FAQPage`, `ItemList`, `citation`) and `search-context.json`.
6. **Merge products** on `ASIN` first, then normalized title — union specs/features, keep pros/cons and image from HTML.
7. **Emit** `articles.jsonl` + `products.jsonl` + `chunks.jsonl` (for RAG) + downloaded images.
8. **Verify** with assertions: pick-heading count == product-card count (A); every Family A article has ≥1 product; report family distribution.

**Deliberately not doing yet:** writing the parser. Next step is to confirm the field-merge rules and chunking granularity with you, then implement.
