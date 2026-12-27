import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { accounts, budgetPlans, categories } from "@/db/schema";

/** True when every id is a row this user owns. Null and undefined ids are skipped. Use before saving a form id. */
export async function ownsAll(
  table: typeof accounts | typeof categories | typeof budgetPlans,
  userId: number,
  ids: (number | null | undefined)[],
) {
  const wanted = [...new Set(ids.filter((id): id is number => id != null))];
  if (wanted.length === 0) return true;
  const rows = await db
    .select({ id: table.id })
    .from(table)
    .where(and(inArray(table.id, wanted), eq(table.userId, userId)));
  return rows.length === wanted.length;
}
