import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import http from "node:http";
import pg from "pg";

const { Pool } = pg;

const PG_HOST = process.env.PGHOST || "/tmp";
const PG_PORT = parseInt(process.env.PGPORT || "5433", 10);
const PG_USER = process.env.PGUSER || "imtus";
const PG_DATABASE = process.env.PGDATABASE || "supplyusa";
const OLLAMA_SOCKET = process.env.OLLAMA_SOCKET || "/tmp/ollama.sock";
const OLLAMA_HOST = process.env.OLLAMA_HOST || "127.0.0.1";
const OLLAMA_PORT = 11434;

const pool = new Pool({
  host: PG_HOST,
  port: PG_PORT,
  user: PG_USER,
  database: PG_DATABASE,
  max: 10,
});

async function requestEmbeddings(inputs) {
  const postData = JSON.stringify({
    model: "nomic-embed-text",
    input: inputs,
  });

  return new Promise((resolve, reject) => {
    const options = fs.existsSync(OLLAMA_SOCKET)
      ? {
          socketPath: OLLAMA_SOCKET,
          path: "/api/embed",
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(postData),
          },
        }
      : {
          host: OLLAMA_HOST,
          port: OLLAMA_PORT,
          path: "/api/embed",
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(postData),
          },
        };

    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode && res.statusCode >= 400) {
            return reject(new Error(parsed.error || `HTTP ${res.statusCode}`));
          }
          resolve(parsed.embeddings || []);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

async function readJsonlFile(filePath) {
  const records = [];
  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      records.push(JSON.parse(trimmed));
    } catch {
      // skip invalid line
    }
  }
  return records;
}

async function initSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      doc_type VARCHAR(32) NOT NULL,
      title TEXT NOT NULL,
      category TEXT,
      content TEXT NOT NULL,
      metadata JSONB NOT NULL,
      embedding vector(768) NOT NULL,
      tsv tsvector GENERATED ALWAYS AS (
        to_tsvector('english', title || ' ' || COALESCE(category, '') || ' ' || content)
      ) STORED
    );

    CREATE INDEX IF NOT EXISTS idx_documents_embedding ON documents USING hnsw (embedding vector_cosine_ops);
    CREATE INDEX IF NOT EXISTS idx_documents_tsv ON documents USING gin (tsv);
    CREATE INDEX IF NOT EXISTS idx_documents_type ON documents (doc_type);
  `);
}

async function indexAll() {
  console.log("=== SupplyUSA RAG Knowledge Base Ingestion ===");
  const startTime = Date.now();

  await initSchema();

  const productsPath = path.resolve(process.cwd(), "../../apps/api/data/products.jsonl");
  const fallbackProductsPath = path.resolve(process.cwd(), "apps/api/data/products.jsonl");
  const pPath = fs.existsSync(productsPath) ? productsPath : fallbackProductsPath;

  const articlesPath = path.resolve(process.cwd(), "../../apps/api/data/articles.jsonl");
  const fallbackArticlesPath = path.resolve(process.cwd(), "apps/api/data/articles.jsonl");
  const aPath = fs.existsSync(articlesPath) ? articlesPath : fallbackArticlesPath;

  console.log(`Loading products from: ${pPath}`);
  const rawProducts = await readJsonlFile(pPath);
  console.log(`Loaded ${rawProducts.length} raw products`);

  console.log(`Loading articles from: ${aPath}`);
  const rawArticles = await readJsonlFile(aPath);
  console.log(`Loaded ${rawArticles.length} raw articles`);

  // Check how many are already indexed
  const existingCountRes = await pool.query("SELECT COUNT(*) FROM documents");
  const existingCount = parseInt(existingCountRes.rows[0].count, 10);
  console.log(`Current indexed documents in PostgreSQL: ${existingCount}`);

  // Prepare items for embedding
  const items = [];

  // 1. Process Products
  const seenAsins = new Set();
  for (let i = 0; i < rawProducts.length; i++) {
    const p = rawProducts[i];
    const asin = p.asin || p.anchorId || `prod_${i}`;
    if (seenAsins.has(asin)) continue;
    seenAsins.add(asin);

    const specsText = p.specs && typeof p.specs === "object"
      ? Object.entries(p.specs).map(([k, v]) => `${k}: ${v}`).join(", ")
      : "";

    const highlightsText = Array.isArray(p.highlights) ? p.highlights.join("; ") : "";
    const prosText = Array.isArray(p.pros) ? p.pros.join("; ") : "";
    const consText = Array.isArray(p.cons) ? p.cons.join("; ") : "";

    const content = [
      p.name,
      p.category ? `Category: ${p.category}` : "",
      p.summary ? `Summary: ${p.summary}` : "",
      p.bestFor ? `Best For: ${p.bestFor}` : "",
      highlightsText ? `Key Highlights: ${highlightsText}` : "",
      prosText ? `Verified Advantages: ${prosText}` : "",
      consText ? `Considerations: ${consText}` : "",
      specsText ? `Specifications: ${specsText}` : "",
      p.articleTitle ? `Featured in Guide: ${p.articleTitle}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    items.push({
      id: `prod_${asin}`,
      doc_type: "product",
      title: p.name || `Product ${asin}`,
      category: p.category || "General",
      content,
      metadata: p,
    });
  }

  // 2. Process Editorial Articles
  for (let i = 0; i < rawArticles.length; i++) {
    const a = rawArticles[i];
    const slug = a.slug || `art_${i}`;

    const faqsText = Array.isArray(a.faqs)
      ? a.faqs.slice(0, 4).map((f) => `Q: ${f.question} | A: ${f.answer}`).join("\n")
      : "";

    const content = [
      a.title,
      a.category ? `Category: ${a.category}` : "",
      a.description ? `Editorial Scope: ${a.description}` : "",
      faqsText ? `Testing FAQs:\n${faqsText}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    items.push({
      id: `art_${slug.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
      doc_type: "article",
      title: a.title || "Editorial Guide",
      category: a.category || "Guides",
      content,
      metadata: a,
    });
  }

  console.log(`Total unique items prepared for vectorization: ${items.length}`);

  // Batch embed and upsert
  const BATCH_SIZE = 35;
  let indexedCount = 0;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const chunk = items.slice(i, i + BATCH_SIZE);
    const textInputs = chunk.map((c) => `${c.title}\n${c.content}`.slice(0, 2000));

    try {
      const embeddings = await requestEmbeddings(textInputs);

      // Upsert batch into postgres
      for (let j = 0; j < chunk.length; j++) {
        const item = chunk[j];
        const emb = embeddings[j];
        if (!emb || emb.length !== 768) continue;

        const vecStr = `[${emb.join(",")}]`;

        await pool.query(
          `INSERT INTO documents (id, doc_type, title, category, content, metadata, embedding)
           VALUES ($1, $2, $3, $4, $5, $6, $7::vector)
           ON CONFLICT (id) DO UPDATE SET
             title = EXCLUDED.title,
             category = EXCLUDED.category,
             content = EXCLUDED.content,
             metadata = EXCLUDED.metadata,
             embedding = EXCLUDED.embedding;`,
          [
            item.id,
            item.doc_type,
            item.title,
            item.category,
            item.content,
            JSON.stringify(item.metadata),
            vecStr,
          ]
        );
        indexedCount++;
      }

      const percent = Math.min(100, Math.round(((i + chunk.length) / items.length) * 100));
      process.stdout.write(`\rProgress: ${indexedCount}/${items.length} (${percent}%) indexed in PostgreSQL...`);
    } catch (err) {
      console.error(`\nBatch ${i} - ${i + chunk.length} failed:`, err.message);
    }
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n Successfully indexed ${indexedCount} items in PostgreSQL with pgvector in ${durationSec}s!`);

  // Verify search
  const testRes = await pool.query(
    `SELECT title, doc_type, 1 - (embedding <=> $1::vector) AS similarity
     FROM documents
     ORDER BY embedding <=> $1::vector
     LIMIT 3`,
    [`[${(await requestEmbeddings(["clean air bedroom"]))[0].join(",")}]`]
  );

  console.log("\n--- Verification Query: 'clean air bedroom' ---");
  for (const r of testRes.rows) {
    console.log(`- [${r.doc_type}] ${r.title} (similarity: ${parseFloat(r.similarity).toFixed(3)})`);
  }

  await pool.end();
}

indexAll().catch((err) => {
  console.error("Fatal ingestion error:", err);
  process.exit(1);
});
