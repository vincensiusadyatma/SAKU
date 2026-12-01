import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import * as schema from "./schema";

// data/ is gitignored, so a fresh clone does not have it.
mkdirSync("./data", { recursive: true });

const sqlite = new Database("./data/saku.db");
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
