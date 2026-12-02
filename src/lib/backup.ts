import { db } from "@/db";
import { csvCell } from "@/lib/csv";

// In dependency order, so the SQL dump restores top to bottom. users and sessions are left out on purpose:
// they hold the login hash and session tokens.
export const BACKUP_TABLES = ["accounts", "categories", "transactions", "budgets", "bills"] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

const sqlValue = (value: unknown) => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
};

/** Full SQL dump: table definitions, rows as INSERTs, then indexes. Restore into an empty database. */
export function sqlDump(): string {
  const client = db.$client;
  const names = BACKUP_TABLES.map((t) => `'${t}'`).join(",");
  const lines = [`-- SAKU backup ${new Date().toISOString()}`, "BEGIN TRANSACTION;"];

  for (const table of BACKUP_TABLES) {
    const ddl = client.prepare("select sql from sqlite_master where type = 'table' and name = ?").get(table) as
      | { sql: string }
      | undefined;
    if (ddl) lines.push(`${ddl.sql};`);
  }

  // Table names come from the BACKUP_TABLES constant, never from the request.
  for (const table of BACKUP_TABLES) {
    const stmt = client.prepare(`select * from ${table}`);
    const cols = stmt.columns().map((c) => c.name);
    for (const row of stmt.all() as Record<string, unknown>[]) {
      lines.push(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((c) => sqlValue(row[c])).join(", ")});`);
    }
  }

  const indexes = client
    .prepare(`select sql from sqlite_master where type = 'index' and sql is not null and tbl_name in (${names})`)
    .all() as { sql: string }[];
  for (const idx of indexes) lines.push(`${idx.sql};`);

  lines.push("COMMIT;");
  return `${lines.join("\n")}\n`;
}

/** One table as CSV with a header row. The table must be one of BACKUP_TABLES. */
export function csvDump(table: BackupTable): string {
  const stmt = db.$client.prepare(`select * from ${table}`);
  const cols = stmt.columns().map((c) => c.name);
  const rows = stmt.all() as Record<string, unknown>[];
  const lines = [cols.map(csvCell).join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))];
  return `﻿${lines.join("\r\n")}\r\n`;
}
