import { eq, getTableColumns } from "drizzle-orm";
import { db } from "@/db";
import { accounts, bills, budgetPlans, budgets, categories, recurring, tags, transactions, transactionTags } from "@/db/schema";
import { csvCell } from "@/lib/csv";

// In dependency order, so the SQL dump restores top to bottom. users and sessions are left out on purpose:
// they hold the login hash and session tokens.
export const BACKUP_TABLES = [
  "accounts",
  "categories",
  "tags",
  "recurring",
  "budget_plans",
  "transactions",
  "transaction_tags",
  "budgets",
  "bills",
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

// transaction_tags has no user_id, so it is read through transactions (see tableRows).
const TABLES = { accounts, categories, tags, recurring, budget_plans: budgetPlans, transactions, budgets, bills } as const;

const sqlValue = (value: unknown) => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value instanceof Date) return `'${value.toISOString()}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
};

/** Only this user's rows. */
async function tableRows(userId: number, table: BackupTable) {
  // Keys in the rows are the schema keys; the column names are what the database uses.
  if (table === "transaction_tags") {
    const columns = Object.entries(getTableColumns(transactionTags));
    const rows = (await db
      .select({ transactionId: transactionTags.transactionId, tagId: transactionTags.tagId })
      .from(transactionTags)
      .innerJoin(transactions, eq(transactionTags.transactionId, transactions.id))
      .where(eq(transactions.userId, userId))) as Record<string, unknown>[];
    return { columns, rows };
  }
  const columns = Object.entries(getTableColumns(TABLES[table]));
  const rows = (await db
    .select()
    .from(TABLES[table])
    .where(eq(TABLES[table].userId, userId))) as Record<string, unknown>[];
  return { columns, rows };
}

/**
 * SQL dump of one user's data: one INSERT per row, then the id sequence is moved past the restored ids.
 * Restore into an empty database that already has the schema (npm run db:migrate) and the same user.
 */
export async function sqlDump(userId: number): Promise<string> {
  const lines = [`-- SAKU backup ${new Date().toISOString()}`, "BEGIN;"];

  // Table names come from the BACKUP_TABLES constant, never from the request.
  for (const table of BACKUP_TABLES) {
    const { columns, rows } = await tableRows(userId, table);
    const cols = columns.map(([, c]) => c.name);
    for (const row of rows) {
      const values = columns.map(([key]) => sqlValue(row[key]));
      lines.push(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${values.join(", ")});`);
    }
    // transaction_tags has no id column, so there is no sequence to move.
    if (table !== "transaction_tags") {
      lines.push(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), coalesce(max(id), 1), max(id) is not null) FROM ${table};`);
    }
  }

  lines.push("COMMIT;");
  return `${lines.join("\n")}\n`;
}

/** One table as CSV with a header row, only this user's rows. The table must be one of BACKUP_TABLES. */
export async function csvDump(userId: number, table: BackupTable): Promise<string> {
  const { columns, rows } = await tableRows(userId, table);
  const header = columns.map(([, c]) => csvCell(c.name));
  const lines = [header.join(","), ...rows.map((r) => columns.map(([key]) => csvCell(r[key])).join(","))];
  return `﻿${lines.join("\r\n")}\r\n`;
}
