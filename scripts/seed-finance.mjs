// Adds starter accounts (Dompet, Bank) for one user. Usage: npm run db:seed-finance -- <username>  (default: superadmin)
// Only fills a user who has no accounts yet, so it does not change existing ones.
import postgres from "postgres";

process.loadEnvFile(".env");

const username = process.argv[2] ?? "superadmin";
const sql = postgres(process.env.DATABASE_URL, { prepare: false });

// The migration must already be applied (npm run db:migrate).
const [user] = await sql`select id from users where username = ${username}`;
if (!user) {
  console.log(`User "${username}" tidak ditemukan.`);
} else {
  const [{ n: accountCount }] = await sql`select count(*)::int as n from accounts where user_id = ${user.id}`;
  if (accountCount === 0) {
    const accounts = [
      { name: "Dompet", type: "cash" },
      { name: "Bank", type: "bank" },
    ];
    for (const a of accounts) {
      await sql`insert into accounts (user_id, name, type, initial_balance) values (${user.id}, ${a.name}, ${a.type}, 0)`;
    }
    console.log(`Rekening awal dibuat untuk "${username}".`);
  } else {
    console.log(`Rekening "${username}" sudah ada, tidak diubah.`);
  }
}
await sql.end();
