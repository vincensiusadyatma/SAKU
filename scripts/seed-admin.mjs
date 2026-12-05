// Creates the superadmin account. Safe to run again: it does nothing if a user already exists.
// The hash format must match src/lib/password.ts: "<salt hex>:<scrypt key hex>", 64-byte key, default scrypt params.
import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import postgres from "postgres";

process.loadEnvFile(".env");

const scryptAsync = promisify(scrypt);
const username = "superadmin";
// Default for local use. Set SEED_ADMIN_PASSWORD to override it.
const password = process.env.SEED_ADMIN_PASSWORD || "12345678";

const sql = postgres(process.env.DATABASE_URL, { prepare: false });

// The migration must already be applied (npm run db:migrate).
const [exists] = await sql`select id from users where username = ${username}`;
if (exists) {
  console.log(`User "${username}" sudah ada, tidak diubah.`);
} else {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  await sql`insert into users (username, password_hash, role) values (${username}, ${`${salt.toString("hex")}:${key.toString("hex")}`}, 'superadmin')`;
  console.log(`User "${username}" dibuat.`);
}
await sql.end();
