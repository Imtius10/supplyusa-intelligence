import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { getDbPool } from "../../config/db.js";
import { OllamaEmbeddingsProvider } from "../embeddings/ollama.embeddings.js";
import { chunkProduct, chunkArticle, type ChunkDocument } from "../chunking/chunker.js";

async function readJsonlFile(filePath: string): Promise<any[]> {
  const records: any[] = [];
  if (!fs.existsSync(filePath)) return records;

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
      // ignore malformed lines
    }
  }
  return records;
}

export async function runIngestion(): Promise<{ indexedCount: number; durationSeconds: number }> {
  console.log("=== Starting SupplyUSA Ingestion Pipeline ===");
  const startTime = Date.now();
  const pool = getDbPool();
  const embeddingsProvider = new OllamaEmbeddingsProvider();

  // Ensure documents table and indexes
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

  const pPath = path.resolve(process.cwd(), "data/products.jsonl");
  const aPath = path.resolve(process.cwd(), "data/articles.jsonl");

  const rawProducts = await readJsonlFile(pPath);
  const rawArticles = await readJsonlFile(aPath);

  const items: ChunkDocument[] = [];
  const seenAsins = new Set<string>();

  for (let i = 0; i < rawProducts.length; i++) {
    const p = rawProducts[i];
    const asin = p.asin || p.anchorId || `prod_${i}`;
    if (seenAsins.has(asin)) continue;
    seenAsins.add(asin);
    items.push(chunkProduct(p, i));
  }

  for (let i = 0; i < rawArticles.length; i++) {
    items.push(chunkArticle(rawArticles[i], i));
  }

  console.log(`Ingesting ${items.length} items with pgvector...`);
  const BATCH_SIZE = 35;
  let indexedCount = 0;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const chunk = items.slice(i, i + BATCH_SIZE);
    const textInputs = chunk.map((c) => `${c.title}\n${c.content}`.slice(0, 2000));

    try {
      const embeddings = await embeddingsProvider.embedDocuments(textInputs);

      for (let j = 0; j < chunk.length; j++) {
        const item = chunk[j];
        const emb = embeddings[j];
        if (!item || !emb || emb.length !== 768) continue;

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
    } catch (err: any) {
      console.error(`Batch ${i} ingestion error:`, err?.message);
    }
  }

  const durationSeconds = (Date.now() - startTime) / 1000;
  console.log(`Ingested ${indexedCount} items in ${durationSeconds.toFixed(1)}s`);
  return { indexedCount, durationSeconds };
}

if (process.argv[1]?.endsWith("ingest.ts") || process.argv[1]?.endsWith("ingest.js")) {
  runIngestion()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Ingestion failed:", err);
      process.exit(1);
    });
}
