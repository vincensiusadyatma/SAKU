// Adds the starter categories for one user. Usage: npm run db:seed-categories -- <username>  (default: superadmin)
// Safe to run again: existing (user, name, type) pairs are skipped, missing ones are added.
import postgres from "postgres";

process.loadEnvFile(".env");

const username = process.argv[2] ?? "superadmin";

const CATEGORIES = [
  ...["Gaji", "Lainnya"].map((name) => ({ name, type: "income" })),
  ...["Makanan", "Tagihan", "Transportasi", "Hiburan", "Lainnya"].map((name) => ({ name, type: "expense" })),
];

const sql = postgres(process.env.DATABASE_URL, { prepare: false });

// The migration must already be applied (npm run db:migrate).
const [user] = await sql`select id from users where username = ${username}`;
if (!user) {
  console.log(`User "${username}" tidak ditemukan.`);
} else {
  const rows = CATEGORIES.map((c) => ({ ...c, user_id: user.id }));
  const inserted = await sql`
    insert into categories ${sql(rows)}
    on conflict (user_id, name, type) do nothing
    returning id
  `;
  console.log(`Kategori baru untuk "${username}": ${inserted.length} dari ${CATEGORIES.length}.`);
}
await sql.end();
