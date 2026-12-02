// Creates the admin account. Safe to run again: it does nothing if a user already exists.
// The hash format must match src/lib/password.ts: "<salt hex>:<scrypt key hex>", 64-byte key, default scrypt params.
import { randomBytes, scrypt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { promisify } from "node:util";
import Database from "better-sqlite3";

const scryptAsync = promisify(scrypt);
const username = "admin";
// No default password: set SEED_ADMIN_PASSWORD, or a random one is generated and printed once.
const password = process.env.SEED_ADMIN_PASSWORD || randomBytes(12).toString("base64url");
const generated = !process.env.SEED_ADMIN_PASSWORD;

mkdirSync("./data", { recursive: true });
const sqlite = new Database("./data/saku.db");
sqlite.pragma("foreign_keys = ON");

// The migration must already be applied (npm run db:migrate).
const exists = sqlite.prepare("select id from users where username = ?").get(username);
if (exists) {
  console.log(`User "${username}" sudah ada, tidak diubah.`);
} else {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  sqlite
    .prepare("insert into users (username, password_hash) values (?, ?)")
    .run(username, `${salt.toString("hex")}:${key.toString("hex")}`);
  console.log(`User "${username}" dibuat.`);
  if (generated) console.log(`Password acak: ${password}`);
}
sqlite.close();
