import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL belum diisi di .env (connection string Supabase).");

// pg, not postgres.js: the Supabase pooler (transaction mode, port 6543) does not support prepared statements,
// and without them postgres.js needs two round trips per query. pg needs one.
const pool = new Pool({
  connectionString: url,
  max: 15, // The dashboard and the report send up to 13 queries at once.
  idleTimeoutMillis: 300_000, // Opening a connection takes about a second, so keep idle ones for 5 minutes.
  keepAlive: true,
  keepAliveInitialDelayMillis: 60_000,
  connectionTimeoutMillis: 10_000, // Show the error page instead of hanging when the database is unreachable.
});
// Without a listener, an idle connection that drops would crash the server. The pool replaces it by itself.
pool.on("error", (err) => console.error("Koneksi database terputus:", err.message));

export const db = drizzle(pool, { schema });
