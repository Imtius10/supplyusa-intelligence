import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pg = require("../apps/api/node_modules/pg");

const { Pool } = pg;

const pool = new Pool({
  host: process.env.PGHOST || "/tmp",
  port: parseInt(process.env.PGPORT || "5433", 10),
  user: process.env.PGUSER || "imtus",
  database: process.env.PGDATABASE || "supplyusa",
});

async function main() {
  console.log("==================================================");
  console.log("  SUPPLYUSA POSTGRESQL & PGVECTOR INSPECTION TOOL ");
  console.log("==================================================");

  try {
    // 1. Overall counts
    const countRes = await pool.query(
      "SELECT doc_type, count(*)::int AS count FROM documents GROUP BY doc_type ORDER BY count DESC"
    );
    console.log("\n📊 [Table: public.documents] Document Breakdown:");
    console.table(countRes.rows);

    const totalCount = countRes.rows.reduce((acc, r) => acc + r.count, 0);
    console.log(`Total Indexed Records in PostgreSQL: ${totalCount}`);

    // 2. Department category breakdown
    const catRes = await pool.query(
      "SELECT category, count(*)::int AS products FROM documents WHERE doc_type = 'product' GROUP BY category ORDER BY products DESC LIMIT 8"
    );
    console.log("\n🏷️  Top Product Departments in PostgreSQL:");
    console.table(catRes.rows);

    // 3. Sample Products
    const prodRes = await pool.query(
      `SELECT 
         id, 
         title, 
         category, 
         metadata->>'asin' AS asin,
         metadata->'specs'->>'Price' AS price,
         metadata->>'affiliateUrl' AS affiliate_url
       FROM documents 
       WHERE doc_type = 'product' 
       ORDER BY id 
       LIMIT 4`
    );
    console.log("\n🛍️  Sample Product Records in PostgreSQL:");
    console.table(prodRes.rows);

    // 4. Sample Articles
    const artRes = await pool.query(
      `SELECT 
         id, 
         title, 
         category, 
         jsonb_array_length(metadata->'faqs') AS faqs_count,
         jsonb_array_length(metadata->'products') AS products_count
       FROM documents 
       WHERE doc_type = 'article' 
       ORDER BY id 
       LIMIT 3`
    );
    console.log("\n📖 Sample Editorial Articles in PostgreSQL:");
    console.table(artRes.rows);

    // 5. Schema verification
    const extRes = await pool.query(
      "SELECT extname, extversion FROM pg_extension WHERE extname = 'vector'"
    );
    console.log("\n⚡ pgvector Extension Status:");
    console.table(extRes.rows);

  } catch (err) {
    console.error("Database connection error:", err.message);
  } finally {
    await pool.end();
  }
}

main();
