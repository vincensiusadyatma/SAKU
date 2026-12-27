import "server-only";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { accounts, bills, budgetPlans, categories, transactions } from "@/db/schema";
import { MAX_AMOUNT } from "@/lib/limits";
import { ownsAll } from "@/lib/ownership";
import { parseTags, setTransactionTags } from "@/lib/tags";

// Dipakai server action web (src/app/actions/transactions.ts) dan API mobile. Satu aturan untuk keduanya.

const transactionSchema = z
  .object({
    kind: z.enum(["income", "expense", "transfer"]),
    date: z.iso.date(),
    amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
    accountId: z.coerce.number().int().positive(),
    categoryId: z.coerce.number().int().positive().optional(),
    toAccountId: z.coerce.number().int().positive().optional(),
    // "" or null: non-budget. Absent: an update keeps the current budget, so older mobile apps do not unlink it.
    planId: z.union([z.literal("").transform(() => null), z.coerce.number().int().positive()]).nullable().optional(),
    note: z.string().trim().max(200).optional().transform((v) => v || null),
    tags: z.string().max(300).optional().transform((v) => parseTags(v ?? "")),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "transfer") {
      if (v.toAccountId === undefined || v.toAccountId === v.accountId) {
        ctx.addIssue({ code: "custom", path: ["toAccountId"], message: "Rekening tujuan tidak valid." });
      }
    } else if (v.categoryId === undefined) {
      ctx.addIssue({ code: "custom", path: ["categoryId"], message: "Kategori wajib dipilih." });
    }
  });

type Parsed = z.infer<typeof transactionSchema>;

/** Turns validated input into a row. Transfers have no category; income and expense have no target account. Only expenses use a budget. */
function toRow(v: Parsed) {
  const base = {
    date: v.date,
    amount: v.amount,
    accountId: v.accountId,
    note: v.note,
    budgetPlanId: v.kind === "expense" ? v.planId : null,
  };
  return v.kind === "transfer"
    ? { ...base, categoryId: null, toAccountId: v.toAccountId! }
    : { ...base, categoryId: v.categoryId!, toAccountId: null };
}

/** Income and expense must use a category of the same kind, owned by this user. */
async function categoryMatches(userId: number, v: Parsed) {
  if (v.kind === "transfer") return true;
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, v.categoryId!), eq(categories.userId, userId), eq(categories.type, v.kind)));
  return category !== undefined;
}

export type TransactionInput = { row: ReturnType<typeof toRow>; tags: string[] };

/** Null when the input is invalid or points at an account, category or budget that is not this user's. */
export async function parseTransaction(userId: number, raw: unknown): Promise<TransactionInput | null> {
  const parsed = transactionSchema.safeParse(raw);
  if (!parsed.success) return null;
  const v = parsed.data;
  const accountsOwned = await ownsAll(accounts, userId, [v.accountId, v.toAccountId]);
  if (!accountsOwned || !(await categoryMatches(userId, v))) return null;
  const row = toRow(v);
  if (!(await ownsAll(budgetPlans, userId, [row.budgetPlanId]))) return null;
  return { row, tags: v.tags };
}

export async function insertTransaction(userId: number, input: TransactionInput) {
  return db.transaction(async (tx) => {
    const [{ id }] = await tx
      .insert(transactions)
      .values({ ...input.row, userId })
      .returning({ id: transactions.id });
    await setTransactionTags(tx, userId, id, input.tags);
    return id;
  });
}

/** "paid-bill": the bill keeps its own amount and title, so editing its payment here would leave them out of step. */
export async function changeTransaction(userId: number, id: number, input: TransactionInput): Promise<"ok" | "paid-bill"> {
  const [paidBill] = await db
    .select({ id: bills.id })
    .from(bills)
    .where(and(eq(bills.paymentTransactionId, id), eq(bills.userId, userId)));
  if (paidBill) return "paid-bill";

  await db.transaction(async (tx) => {
    // Not updated means the id is not this user's: stop before touching its tags.
    const updated = await tx
      .update(transactions)
      .set(input.row)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .returning({ id: transactions.id });
    if (updated.length === 0) return;
    await setTransactionTags(tx, userId, id, input.tags);
  });
  return "ok";
}

/** A bill paid with this expense becomes unpaid again, so the bill and the balance stay in step. */
export async function removeTransaction(userId: number, id: number) {
  await db.transaction(async (tx) => {
    await tx
      .update(bills)
      .set({ paidOn: null, paymentTransactionId: null })
      .where(and(eq(bills.paymentTransactionId, id), eq(bills.userId, userId)));
    await tx.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, userId)));
  });
}
