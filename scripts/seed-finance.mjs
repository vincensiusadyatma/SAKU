// Adds starter accounts and categories. Safe to run again: it only fills empty tables.
import { mkdirSync } from "node:fs";
import Database from "better-sqlite3";

mkdirSync("./data", { recursive: true });
const sqlite = new Database("./data/saku.db");
sqlite.pragma("foreign_keys = ON");

// The migration must already be applied (npm run db:migrate).
const accountCount = sqlite.prepare("select count(*) as n from accounts").get().n;
if (accountCount === 0) {
  const insert = sqlite.prepare("insert into accounts (name, initial_balance) values (?, 0)");
  for (const name of ["Dompet", "Bank"]) insert.run(name);
  console.log("Rekening awal dibuat.");
} else {
  console.log("Rekening sudah ada, tidak diubah.");
}

const categoryCount = sqlite.prepare("select count(*) as n from categories").get().n;
if (categoryCount === 0) {
  const insert = sqlite.prepare("insert into categories (name, type) values (?, ?)");
  for (const name of ["Gaji", "Lainnya"]) insert.run(name, "income");
  for (const name of ["Makanan", "Tagihan", "Transportasi", "Hiburan", "Lainnya"]) insert.run(name, "expense");
  console.log("Kategori awal dibuat.");
} else {
  console.log("Kategori sudah ada, tidak diubah.");
}
sqlite.close();
