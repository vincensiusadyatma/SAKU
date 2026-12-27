// Empties every app table: all users, all data, all sessions. The schema stays. Irreversible.
// Run: npm run db:reset -- --yes   Then: npm run db:seed (creates the superadmin again).
import postgres from "postgres";

process.loadEnvFile(".env");

if (!process.argv.includes("--yes")) {
  console.log("Ini menghapus SEMUA data dan SEMUA user. Jalankan dengan --yes untuk melanjutkan.");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { prepare: false });

// Every app table. __drizzle_migrations is kept, so the schema stays migrated.
await sql`truncate table
  login_attempts, audit_log, transaction_tags, tags, bills, budgets, transactions, budget_plans, recurring,
  categories, accounts, sessions, users
  restart identity cascade`;

await sql.end();
console.log("Database kosong. Jalankan npm run db:seed untuk membuat superadmin lagi.");
