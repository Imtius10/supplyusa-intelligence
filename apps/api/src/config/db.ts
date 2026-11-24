import pg from "pg";

const { Pool } = pg;

export const PG_HOST = process.env.PGHOST || "/tmp";
export const PG_PORT = parseInt(process.env.PGPORT || "5433", 10);
export const PG_USER = process.env.PGUSER || "imtus";
export const PG_DATABASE = process.env.PGDATABASE || "supplyusa";

let poolInstance: pg.Pool | null = null;

export function getDbPool(): pg.Pool {
  if (!poolInstance) {
    const poolConfig = process.env.DATABASE_URL && !process.env.PGHOST?.startsWith("/")
      ? { connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 30000 }
      : {
          host: PG_HOST,
          port: PG_PORT,
          user: PG_USER,
          database: PG_DATABASE,
          max: 10,
          idleTimeoutMillis: 30000,
        };

    poolInstance = new Pool(poolConfig);

    poolInstance.on("error", (err: any) => {
      console.error("Unexpected database pool error:", err);
    });
  }

  return poolInstance;
}
