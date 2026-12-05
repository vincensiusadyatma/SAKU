import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { tags, transactionTags } from "@/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const MAX_TAGS = 10;
const MAX_LENGTH = 24;

/** "Liburan, Makan " → ["liburan", "makan"]. Lowercase, trimmed, no duplicates, at most 10 tags of 24 characters. */
export function parseTags(raw: string): string[] {
  const names = raw
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, " "))
    .filter((t) => t.length > 0 && t.length <= MAX_LENGTH);
  return [...new Set(names)].slice(0, MAX_TAGS);
}

/** Replaces the tags of one transaction. Call inside a db.transaction so the change is all or nothing. */
export async function setTransactionTags(tx: Tx, userId: number, transactionId: number, names: string[]) {
  await tx.delete(transactionTags).where(eq(transactionTags.transactionId, transactionId));
  if (names.length === 0) return;

  await tx.insert(tags).values(names.map((name) => ({ userId, name }))).onConflictDoNothing();
  const ids = await tx
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.userId, userId), inArray(tags.name, names)));
  await tx.insert(transactionTags).values(ids.map((t) => ({ transactionId, tagId: t.id })));
}

/** Tags for many transactions in one query, keyed by transaction id. */
export async function tagsByTransaction(userId: number, transactionIds: number[]) {
  const map = new Map<number, string[]>();
  if (transactionIds.length === 0) return map;

  const rows = await db
    .select({ transactionId: transactionTags.transactionId, name: tags.name })
    .from(transactionTags)
    .innerJoin(tags, eq(transactionTags.tagId, tags.id))
    .where(and(eq(tags.userId, userId), inArray(transactionTags.transactionId, transactionIds)));
  for (const r of rows) map.set(r.transactionId, [...(map.get(r.transactionId) ?? []), r.name]);
  return map;
}
