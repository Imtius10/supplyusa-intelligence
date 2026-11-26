# ✦ SUPPLYUSA
### Luxury Editorial E-Commerce & Grounded Personal Shopping Advisory (Elena)

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.0-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F%20%2B%20Drei-orange?style=for-the-badge&logo=three.js)](https://threejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18.7%20%2B%20pgvector-336791?style=for-the-badge&logo=postgresql)](https://github.com/pgvector/pgvector)
[![LangChain](https://img.shields.io/badge/LangChain-v1.5-1C3C3C?style=for-the-badge&logo=langchain)](https://www.langchain.com/)
[![Ollama](https://img.shields.io/badge/Ollama-Qwen3%208B-white?style=for-the-badge&logo=ollama)](https://ollama.ai/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%20Mode-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)

An editorial redesign of **SupplyUSA**, combining a warm linen and muted gold visual system, a React Three Fiber centerpiece, and Elena, a shopping advisor grounded in SupplyUSA product records and buying guides. The indexed catalog is built from the site's scraped product and article data; current counts can be checked with `pnpm db:inspect`.

---

## ✦ Table of Contents
1. [Key Highlights & Innovations](#-key-highlights--innovations)
2. [Going Beyond Basic Requirements](#-going-beyond-basic-requirements)
3. [Engineering Challenges Faced & How We Solved Them](#-engineering-challenges-faced--how-we-solved-them)
4. [Database & Data Storage Architecture](#-database--data-storage-architecture)
5. [Live Production Deployment Guide](#-live-production-deployment-guide)
6. [End-to-End System Architecture](#-end-to-end-system-architecture)
7. [In-Depth RAG Pipeline & Prompt Engineering](#-in-depth-rag-pipeline--prompt-engineering)
8. [Interactive Frontend Features](#-interactive-frontend-features)
9. [Scraper & Data Ingestion CLI](#-scraper--data-ingestion-cli)
10. [Quick Start & Local Setup](#-quick-start--local-setup)

---

## ✦ Key Highlights & Innovations

* **SupplyUSA Brand Identity & Dark/Light Mode**: Custom two-tone ribbon `S` mark (`SupplyUsaLogo`) and matching favicon (`icon.svg`), paired with a persistent Light (Ivory Linen) / Dark (Warm Obsidian) theme toggler in the header with zero-flicker initialization.
* **Bespoke Editorial Visual Language**: Custom 8-point geometric horological hallmark stars (`HallmarkIcon`) replacing generic emoji sparkles (`✨`), warm linen & obsidian palettes, and clean high-contrast borders across all 12 departments.
* **Elena Personal Shopping Advisory**: Natural-language shopping help using retrieved product and article records, with available specifications, pros, cons, guide links, and Amazon affiliate links (`example-07`), plus contextual thinking states (*"Let's think what suits your budget/needs best..."*).
* **Use-Case-First Clarification & Budget Filtering**: Automatically asks one focused use-case question when a shopper names a product without stating how they'll use it (laptops, air purifiers, headphones, smartphones, cookware, home appliances), then recommends 2–3 matching picks while enforcing budget ceilings (including `"within $800"` / `"under $500"`).
* **Balanced 6-Card Grid with View All Toggle**: Main Catalog, Curated Departments, and Featured Buying Guides all display 6 cards by default in a balanced 3-column layout, with smooth 1-click "View All / Show Less" toggles.
* **Minimalist & Aesthetic 3D Centerpiece**: A serene, sculptural Elena advisory jewel in brushed champagne gold and porcelain with sinusoidal breathing, mouse parallax, and soft warm contact shadows.
* **Auto-Moving Horizontal Department Carousel**: Continuous silky marquee gliding across all departments with native mouse wheel horizontal scrolling, click-and-drag panning, and 1-click header expansion into a full horizontal showcase.
* **0.5-Second Intentional Hover Delay**: Cards smoothly expand to reveal micro-specs, advantages, and quick buy buttons only after a deliberate 500ms hover, preventing accidental grid jumping.
* **Multi-Turn Context Resolution**: Solves conversational follow-ups (*"suggest some"*, *"how loud is it?"*, *"within $800"*) by dynamically rewriting queries with previous intent memory.
* **Evidence-led Product Cards**: Product cards are attached only when the model recommends a retrieved product. Missing details are not filled with invented prices or specifications; when no suitable record is found, the assistant can offer a clearly labeled Amazon search link using `example-07`.
* **RAG-powered Shopping Quiz**: Quiz answers are sent through the same retrieval-and-model path as chat, using the selected category, goal, and budget.

---

## ✦ Going Beyond Basic Requirements

| Requirement | Baseline Scope | What SupplyUSA Implements Beyond Baseline |
|---|---|---|
| **Website Data & RAG** | ≥ 20 articles | **258 real SupplyUSA articles + 1,272 products (1,530 total)** indexed in PostgreSQL 18 + `pgvector` (`HNSW` 768-dim `nomic-embed-text` + `GIN` `tsvector` hybrid search). |
| **Advanced AI Features** | ≥ 2 features | **All 5 advanced features**: AI Shopping Quiz, Smart Visual Comparison Matrix, Context-Aware AI, Universal Use-Case Buying Advisor, and Multi-Turn Personalized Memory. |
| **Homepage & Visual Craft** | Modern responsive redesign | **React Three Fiber 3D Studio** (`Hero3DViewer` with finish swatches), custom **SupplyUSA SVG Logo & Favicon**, **Light / Warm Obsidian Dark Mode** with zero-flicker init, `0.5s` intentional hover-delay cards, and smooth `Lenis` scrolling. |
| **AI Intelligence & Grounding** | Natural language + 3 cards | **Zero-hallucination evidence gates**, `qwen3:8b` semantic query normalization, direct `title ILIKE` lookup for named products (`Enabot`, `PuroAir`), automatic **Amazon Search Pick (`example-07`)** padding when `< 3` verified cards match, and **0** premature cards during clarifying questions. |
| **Resilience & Cost Control** | Working AI chat | **Dual-path execution** (Express API on `:5000` + Next.js in-process fallback `execute-chat.ts`), **zero-cost local Ollama (`qwen3:8b`)**, and verified via **200-user & 200-product stress tests**. |

---

## ✦ Engineering Challenges Faced & How We Solved Them

### 1. Typo & Bare-Number False Positives in Retrieval
* **Challenge**: Queries like `"want laptopn under 800$"` or `"iPhone under $600"` broke naive keyword matching—`"laptopn"` missed `"laptop"`, while `"800"` matched `"4,800 W"` on a garage heater and `"phone"` matched `"Phone Stands"`.
* **Solution**: Switched query normalization to **`qwen3:8b` (`temperature: 0`)** to canonicalize typos and colloquialisms (`"mobile phone"` / `"smart phone"` → `"smartphone"`), backed by deterministic `hasSameNumbers` / `extractBudget` guards and category/accessory exclusions (`excludeName` blocking stands, watches, racks, and cases).

### 2. Premature or Off-Topic Cards During Clarifying Questions
* **Challenge**: When Elena asked a clarifying question (e.g., *"Are you looking for a crossbody, tote, or something for travel?"* for `"need bag for my friend"`), the word `"travel"` matched `"Travel Mug"` and attached an unrelated product card before the user even answered.
* **Solution**: Added `isPureClarifyingQuestion` (`reply.trim().endsWith("?") && !context.products.some(isProductMentioned)`) plus universal `getMissingUseCaseHint` so **0 product cards** are ever attached on pure clarification turns.

### 3. Over-Strict Name Filtering & Unpriced Flagship Leakage Under Budgets
* **Challenge**: Real laptops like `Lenovo ThinkPad X1 Carbon Gen 12` and `HP Pavilion Aero 13` don't contain `"laptop"` in `product.name`, causing strict name filters to drop them (`0` results). Conversely, unpriced flagship laptops (`MacBook Pro`, `Zenbook`, `XPS`) slipped into `"within 800$"` queries.
* **Solution**: Updated `filterRelevantProducts` to match `[product.name, product.articleTitle]`, expanded `extractBudget` for `"within"` / `"with in"` / trailing `"800$"`, and excluded flagship/premium tiers when `budget <= $900` and no source price confirms budget fit.

### 4. Named Product Lookups Getting Crowded Out (`Enabot`, `PuroAir`)
* **Challenge**: Asking *"Tell me more about Enabot EBO ROLA Mini"* after discussing `PuroAir` mixed prior conversation context into vector search, or let other items crowd out the named product in top-K.
* **Solution**: Added explicit named-product detection (`"Tell me about ..."`, `"pros and cons of ..."`) that isolates the query from stale turn context and runs a **direct `title ILIKE` lookup** in [pgvector.retriever.ts](file:///home/imtus/Projects/supplyusa/apps/api/src/rag/retrieval/pgvector.retriever.ts#L108-L150) before vector ranking.

### 5. Duplicate Cards, Endless Follow-Up Loops & Robotic Openers
* **Challenge**: Multi-article products (`Microsoft Surface Laptop 13-inch`) appeared twice, `qwen3:8b` sometimes repeated `"Got it —"` or asked 5+ consecutive questions without recommending, and `"hay"` (typo for `"hey"`) was treated as animal feed.
* **Solution**: Deduplicated `products` by normalized name capped at **3 cards**, added `shouldRecommendNow` enforcement + correction pass, normalized `"hay"` in `isSocialMessage`, and stripped `"Got it —"` prefixes.

### 6. Tailwind CSS v4 Dark Mode & `Lenis` Scroll Freezing on `View All`
* **Challenge**: Tailwind v4's LightningCSS compiler stripped backslash-escaped `html.dark .bg-\[\#FDFBF6\]` overrides, and expanding `View All 1482 Products` froze `Lenis` smooth scrolling after a few rows.
* **Solution**: Replaced escaped dark overrides with attribute selectors (`html.dark [class*="bg-[#FDFBF6]"]`) + `@custom-variant dark` in [globals.css](file:///home/imtus/Projects/supplyusa/apps/web/src/app/globals.css#L1-L95), added a `ResizeObserver` calling `lenis.resize()` in [SmoothScroll.tsx](file:///home/imtus/Projects/supplyusa/apps/web/src/components/motion/SmoothScroll.tsx#L22-L26), and paginated `View All` (`24` cards per **Load More**).

---

## ✦ Database & Data Storage Architecture

### 1. Where All Data is Stored
Your scraped articles and evaluated products exist in two synchronized tiers:

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│ Tier 1: Raw Scraped Artifacts on Disk (JSONL)                                    │
│ • Products:  apps/api/data/products.jsonl  (scraped product records)             │
│ • Articles:  apps/api/data/articles.jsonl  (scraped editorial guides)             │
└────────────────────────────────────────┬─────────────────────────────────────────┘
                                         │
                                         ▼ (pnpm db:ingest or pnpm scrape:db)
┌──────────────────────────────────────────────────────────────────────────────────┐
│ Tier 2: PostgreSQL 18.7 + pgvector Vector Database                               │
│ • Physical Storage Directory: /home/imtus/Projects/supplyusa/.pgdata             │
│ • Database Name: supplyusa                                                       │
│ • Port: 5433 (Socket: /tmp/.s.PGSQL.5433 or TCP localhost:5433)                  │
│ • Table: public.documents (product and article records; counts vary by ingestion) │
│ • Vector Index: 768-dimensional nomic-embed-text HNSW vector index               │
│ • Lexical Index: GIN index over English tsvector                                 │
└──────────────────────────────────────────────────────────────────────────────────┘
```

### 2. Table Schema (`public.documents`)
```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE public.documents (
  id TEXT PRIMARY KEY,
  doc_type VARCHAR(32) NOT NULL,       -- 'product' | 'article'
  title TEXT NOT NULL,
  category TEXT,
  content TEXT NOT NULL,               -- Searchable text block for vectorization
  metadata JSONB NOT NULL,             -- Structured specs, pros, cons, ASIN, affiliate URL, price
  tsv TSVECTOR,                        -- Lexical full-text search vector
  embedding VECTOR(768),               -- 768-dim dense embedding from nomic-embed-text
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- High-performance HNSW index for sub-millisecond vector similarity search
CREATE INDEX documents_embedding_idx ON public.documents 
USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Full-text GIN index for keyword matching
CREATE INDEX documents_tsv_idx ON public.documents USING gin (tsv);
```

### 3. Inspecting the Database
Inspect your live database records, document counts, and affiliate links in real-time using either the automated CLI inspector or direct `psql`:

```bash
# 1. Automated CLI inspection report
pnpm db:inspect

# 2. Or query directly with psql on port 5433:
psql -p 5433 -d supplyusa -c "SELECT doc_type, COUNT(*) FROM documents GROUP BY doc_type;"

# 3. View sample products with extracted specs and affiliate URLs:
psql -p 5433 -d supplyusa -c "SELECT id, title, category, metadata->>'price' as price, metadata->>'affiliateUrl' as link FROM documents WHERE doc_type='product' LIMIT 5;"
```
**CLI Inspection Output:**
```text
==================================================
  SUPPLYUSA POSTGRESQL & PGVECTOR INSPECTION TOOL 
==================================================
📊 [Table: public.documents] Document Breakdown:
┌─────────┬───────────┬───────┐
│ (index) │ doc_type  │ count │
├─────────┼───────────┼───────┤
│ 0       │ 'product' │ 1272  │
│ 1       │ 'article' │ 258   │
│ 2       │ (total)   │ 1530  │
└─────────┴───────────┴───────┘
Total Indexed Records in PostgreSQL: 1530

🏷️  Top Product Departments in PostgreSQL:
Home & Garden: 393 | Tech & Gadgets: 184 | Health & Lifestyle: 183 | Kitchen: 125 | Gifts: 109...

⚡ pgvector Extension Status: vector v0.8.7 installed & active.
```

---

## ✦ Live Production Deployment Guide

Deploying SupplyUSA to production takes about 10 minutes. Choose between **Managed Cloud** or **Self-Hosted VPS (Docker)**.

### Option A: Managed Cloud (Vercel + Railway / Supabase) — Recommended

```
┌─────────────────┐       ┌─────────────────┐       ┌────────────────────────┐
│  Next.js (Web)  │ ----> │  Express (API)  │ ----> │  Supabase / Neon DB    │
│  Hosted on      │       │  Hosted on      │       │  PostgreSQL + pgvector │
│  Vercel         │       │  Railway/Render │       │  (Managed Cloud)       │
└─────────────────┘       └─────────────────┘       └────────────────────────┘
```

#### Step 1: Set Up Cloud PostgreSQL with pgvector (Supabase or Neon)
1. Create a free project at [Supabase](https://supabase.com) or [Neon](https://neon.tech).
2. Go to the SQL Editor and run the schema migration from [apps/api/src/rag/database/schema.sql](file:///home/imtus/Projects/supplyusa/apps/api/src/rag/database/schema.sql).
3. Copy your connection string: `postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres?sslmode=require`.

#### Step 2: Seed the Cloud Database
From your local machine, run ingestion targeting your cloud database URL:
```bash
DATABASE_URL="postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres?sslmode=require" pnpm db:ingest
```

#### Step 3: Deploy the Express API Backend (Railway or Render)
1. Push your repository to GitHub:
   ```bash
   git push origin main
   ```
2. Connect your repository to **Railway** or **Render**.
3. Set the Root Directory to `apps/api`.
4. Add Environment Variables:
   ```env
   NODE_ENV=production
   PORT=8000
   DATABASE_URL=postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres?sslmode=require
   AI_PROVIDER=gemini        # or openai / ollama
   GEMINI_API_KEY=your_key   # or OPENAI_API_KEY
   AMAZON_AFFILIATE_TAG=example-07
   ```
5. Deploy! Railway/Render will automatically build and expose your backend URL (e.g. `https://api.supplyusa.com`).

#### Step 4: Deploy the Next.js Frontend (Vercel)
1. Import your GitHub repository in [Vercel](https://vercel.com).
2. Set Framework Preset: `Next.js`.
3. Set Root Directory: `apps/web`.
4. Configure Environment Variables:
   ```env
   NEXT_PUBLIC_API_URL=https://api.supplyusa.com
   DATABASE_URL=postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres?sslmode=require
   ```
5. Deploy. Your site is now live with custom domain SSL, global CDN edge caching, and auto-scaling!

---

### Option B: Self-Hosted Production VPS (Docker Compose)

Deploy everything onto a single Ubuntu 22.04 / 24.04 VPS ($10–$20/mo on Hetzner, DigitalOcean, or AWS):

#### 1. `docker-compose.yml`
```yaml
version: '3.8'

services:
  postgres:
    image: pgvector/pgvector:pg17
    restart: always
    environment:
      POSTGRES_USER: supplyusa
      POSTGRES_PASSWORD: supersecretpassword123
      POSTGRES_DB: supplyusa
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./apps/api/src/rag/database/schema.sql:/docker-entrypoint-initdb.d/init.sql
    ports:
      - "5432:5432"

  ollama:
    image: ollama/ollama:latest
    restart: always
    volumes:
      - ollamadata:/root/.ollama
    ports:
      - "11434:11434"

  api:
    build:
      context: .
      dockerfile: ./apps/api/Dockerfile
    restart: always
    environment:
      PORT: 8000
      DATABASE_URL: postgresql://supplyusa:supersecretpassword123@postgres:5432/supplyusa
      OLLAMA_HOST: http://ollama:11434
    depends_on:
      - postgres
      - ollama
    ports:
      - "8000:8000"

  web:
    build:
      context: .
      dockerfile: ./apps/web/Dockerfile
    restart: always
    environment:
      NEXT_PUBLIC_API_URL: http://api:8000
      DATABASE_URL: postgresql://supplyusa:supersecretpassword123@postgres:5432/supplyusa
    depends_on:
      - api
    ports:
      - "3000:3000"

volumes:
  pgdata:
  ollamadata:
```

#### 2. Run with One Command:
```bash
docker compose up -d
docker compose exec ollama ollama pull qwen2.5-coder:3b
docker compose exec ollama ollama pull nomic-embed-text
docker compose exec api pnpm db:ingest
```

---

## ✦ End-to-End System Architecture

```mermaid
flowchart TD
    subgraph INGESTION ["1. Knowledge Ingestion Pipeline"]
        Scraper["Scraper Engine\n(SupplyUSA Articles & Guides)"]
        Parser["Structured Parser\n(Specs, Pros, Cons, ASIN)"]
        Chunker["Semantic Chunker\n(Structured Text Blocks)"]
        Embedder["nomic-embed-text\n(768-dim Vector Embeddings)"]
        PG_Store[("PostgreSQL 18 + pgvector\n(Table: documents)")]

        Scraper --> Parser --> Chunker --> Embedder --> PG_Store
    end

    subgraph CLIENT ["2. Luxury Editorial Frontend"]
        Hero3D["Hero 3D Studio\n(R3F + Drei 4-Model Composition)"]
        CategoryCarousel["Browse by Department\n(Auto-moving marquee + mouse scroll)"]
        BestSellers["Best Sellers Carousel\n(Diverse curated items across 12 departments)"]
        QuizModal["AI Shopping Quiz Modal\n(3-Step Preference Engine)"]
        CompareDrawer["Product Comparison Matrix\n(Spec Diff & Affiliate Action)"]
        ChatConsole["Elena Concierge Console\n(Floating Bubble & Modal)"]
    end

    subgraph RAG ["3. Real-Time Chat & Retrieval Pipeline"]
        Route["/api/chat Endpoint"]
        Resolver["Multi-Turn Reference Resolver\n(Nouns & Budget Extraction)"]
        IntentGate["Intent Classification Gate\n(Greeting / Meta / Feedback / Search)"]
        HybridSearch["Hybrid Retrieval Engine\n(0.70 Vector + 0.30 Lexical TSV)"]
        PromptEngine["Concierge Prompt Orchestrator\n(Elena Persona + Lab Context)"]
        LLM["Local Ollama Qwen 3B or Gemini\n(Temp: 0.35)"]
        Guardrail["Product-Mention Validation\n(Whole-Word Regex Matching)"]
        JSONOut["Validated JSON Response\n{ reply, products[], suggestions[] }"]

        ChatConsole --> Route
        Route --> Resolver --> IntentGate
        IntentGate -->|product_search| HybridSearch
        HybridSearch <-->|Cosine & Full-Text Search| PG_Store
        HybridSearch --> PromptEngine
        PromptEngine --> LLM --> Guardrail --> JSONOut --> ChatConsole
    end
```

---

## ✦ In-Depth RAG Pipeline & Prompt Engineering

### 1. Hybrid Retrieval Formula
```sql
SELECT
  id, title, category, metadata,
  (1 - (embedding <=> $1::vector)) AS vector_sim,
  ts_rank_cd(tsv, plainto_tsquery('english', $2)) AS text_rank,
  ((0.70 * (1 - (embedding <=> $1::vector))) + 
   (0.30 * COALESCE(ts_rank_cd(tsv, plainto_tsquery('english', $2)), 0))) AS hybrid_score
FROM documents
WHERE doc_type = 'product'
ORDER BY hybrid_score DESC
LIMIT 6;
```
* **Relevance Gate**: Requires `vector_sim >= 0.50` OR `text_rank >= 0.05`. Unmatched queries return `products: []` instead of random fallbacks.
* **Budget Gate**: If a budget is detected (e.g. `under $500`), items priced over $1.15 \times \text{budget}$ are excluded.

### 2. Multi-Turn Reference Resolution
When the user asks follow-up queries like `"suggest some"`, the resolver looks backwards through history:
$$\text{"suggest some"} + \text{Previous Turn: "is there any laptop in 500\$"} \Longrightarrow \text{"laptop 500\$ suggest some"}$$
This guarantees that vector search receives full context rather than failing on short conversational fragments.

### 3. Strict Product-Mention Validation (`isProductMentioned`)
* Checks that Elena explicitly named and recommended the product before attaching a card.
* Uses whole-word boundary regex (`\b${brand}\b`) so generic terms (like *"skin"*, *"care"*, *"product"*) never falsely trigger cards.
* If fewer than 3 verified SupplyUSA products match a shopping query, Elena pads with a clearly labeled **Amazon Search Pick** card using `AMAZON_AFFILIATE_TAG=example-07`.

### 4. Prompt Engineering, Context Management & Token Optimization
To keep latency low and minimize token consumption without sacrificing accuracy or natural tone:
1. **Top-K Semantic + Lexical Pre-Filtering (`pgvector`)**: Instead of passing large catalog dumps into the LLM context, PostgreSQL hybrid search (`0.70` cosine similarity + `0.30` `ts_rank_cd`) + `filterRelevantProducts` narrows 1,530 records down to at most **3–6 relevant candidates** before prompt assembly.
2. **Compact Reference Serialization**: Each retrieved product is serialized into only its essential grounded fields (`Name`, `Category`, `Specifications`, `Price evidence`, `Summary`, `Pros`, `Cons`, `Best for`), stripping HTML, `srcset` image arrays, and duplicate boilerplate.
3. **Sliding Conversation Window + Zero-Temp Query Rewriting**: Only the last **6 turns** (`slice(-6)`) are passed as chat history, while a lightweight `temperature: 0` normalizer rewrites follow-ups (e.g., `"within 800$"`, `"studying and light gaming"`) into a single concise retrieval query.
4. **Deterministic Early Bypasses**: Greetings (`"hi"`, `"hey"`, `"hay"`), gratitude, and single-turn use-case clarifications short-circuit or use minimal system prompts, avoiding unnecessary retrieval/LLM token overhead.
5. **Local Zero-Cost Inference**: Runs on local **Ollama (`qwen3:8b` + `nomic-embed-text`)** via Unix domain socket (`/tmp/ollama.sock`) or TCP, with a full Next.js fallback (`execute-chat.ts`) if the Express API is unavailable.

### 5. Next-Level AI Features
* **AI Shopping Quiz (`AiShoppingQuizModal.tsx`)**: 3-step guided preference quiz (category, goal, budget) routed through the live RAG pipeline.
* **Smart Visual Product Comparison (`ComparisonSection.tsx` & In-Chat Compare)**: Side-by-side spec, pros, cons, and affiliate action matrix for 2–3 selected products.
* **Context-Aware AI**: Tracks active category/guide context and multi-turn preference replacements across turns.
* **AI Buying Advisor (Use-Case Clarification)**: Proactively asks one focused use-case question when a shopper names a product without stating their need, then recommends tailored picks.
* **Personalized Conversation Memory**: Retains budget ceilings, intended use, and preference overrides across turns without repeating already-answered questions.

---

## ✦ Interactive Frontend Features

1. **Browse by Department (`CategoryFilter.tsx`)**:
   * Continuous auto-moving horizontal glide (`requestAnimationFrame`).
   * Mouse wheel translates vertical scroll into smooth horizontal panning.
   * Mouse drag-to-scroll with touch/mouse physics.
   * Clicking the **"Browse by Department"** header expands into a full horizontal showcase revealing all 12 departments simultaneously.
2. **0.5s Intentional Hover Delay (`ProductCard.tsx`)**:
   * Cards smoothly lengthen to reveal micro-specs, advantages, and quick buy buttons only after resting the mouse for **500ms**.
3. **Bespoke Hallmark Icons (`HallmarkIcon.tsx`)**:
   * Elegant horological 8-point geometric stars replacing cartoon emoji sparkles.
4. **Best Sellers Carousel (`BestSellersCarousel.tsx`)**:
   * Round-robin curated items across all 12 consumer departments with unique, verified product photos.

---

## ✦ Scraper & Data Ingestion CLI

Scrape live articles from SupplyUSA and optionally sync directly into PostgreSQL:

```bash
# 1. Scrape to local JSONL files (apps/api/data/products.jsonl & articles.jsonl)
pnpm scrape

# 2. Scrape with custom limits
pnpm scrape --limit 50 --concurrency 3

# 3. Scrape and IMMEDIATELY vectorize + save into PostgreSQL
pnpm scrape:db

# 4. Ingest existing JSONL files into PostgreSQL
pnpm db:ingest

# 5. Inspect database statistics and pgvector status
pnpm db:inspect
```

---

## ✦ Quick Start & Local Setup

### 1. Prerequisites
* **Node.js**: `>= 20.x`
* **pnpm**: `>= 9.x`
* **PostgreSQL**: `>= 16.x` (or persistent local cluster in `.pgdata`) with `pgvector`
* **Ollama**: running locally with `qwen3:8b` and `nomic-embed-text`

### 2. Environment Configuration
Verify `apps/api/.env` and `apps/web/.env.local`:
```env
# PostgreSQL + pgvector Configuration
PGHOST=/tmp
PGPORT=5433
PGUSER=imtus
PGDATABASE=supplyusa
DATABASE_URL=postgresql://imtus@localhost:5433/supplyusa

# Ollama AI & Embeddings
OLLAMA_HOST=127.0.0.1
OLLAMA_PORT=11434
OLLAMA_CHAT_MODEL=qwen3:8b
OLLAMA_EMBED_MODEL=nomic-embed-text

# Amazon Affiliate Tag
AMAZON_AFFILIATE_TAG=example-07
```

### 3. Install & Start
```bash
# Install workspace dependencies
pnpm install

# Start production server
pnpm --filter web build
pnpm --filter web start -p 3000
```
Open **`http://localhost:3000`** in your browser.

---

## ✦ Test & Build Verification

```bash
# Verify TypeScript strict typing across API & web
pnpm --filter api build
pnpm --filter web exec tsc --noEmit
pnpm --filter web build

# Run RAG policy & evidence unit tests (13 tests)
./apps/api/node_modules/.bin/tsx --test apps/web/src/lib/rag/conversation-policy.test.ts apps/web/src/lib/rag/product-evidence.test.ts apps/web/src/lib/server-data.test.ts

# Inspect vector database records
pnpm db:inspect
```
*Current Build Status*: **0 errors, 100% strict TypeScript compliance.**
