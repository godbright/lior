import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

// Reused across hot reloads so development does not leak connections.
const globals = globalThis as unknown as { liorPool?: pg.Pool };

function pool() {
  if (!globals.liorPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    // Idle connections are closed so a serverless database can sleep.
    globals.liorPool = new pg.Pool({ connectionString, idleTimeoutMillis: 10_000 });
    globals.liorPool.on("error", (error) => console.error("database:", error.message));
  }
  return globals.liorPool;
}

export const db = () => drizzle(pool());
