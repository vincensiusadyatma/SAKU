"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts, bills, categories, transactions } from "@/db/schema";
import { MAX_AMOUNT } from "@/lib/limits";
import { ownsAll } from "@/lib/ownership";
import { parseTags, setTransactionTags } from "@/lib/tags";
import { requireUser } from "@/lib/session";

export type TransactionState = { error: string } | undefined;

const transactionSchema = z
  .object({
    kind: z.enum(["income", "expense", "transfer"]),
    date: z.iso.date(),
    amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
    accountId: z.coerce.number().int().positive(),
    categoryId: z.coerce.number().int().positive().optional(),
    toAccountId: z.coerce.number().int().positive().optional(),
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

const invalid: TransactionState = { error: "Periksa lagi isian transaksi." };

/** Turns validated form input into a row. Transfers have no category; income and expense have no target account. */
function toRow(v: z.infer<typeof transactionSchema>) {
  const base = { date: v.date, amount: v.amount, accountId: v.accountId, note: v.note };
  return v.kind === "transfer"
    ? { ...base, categoryId: null, toAccountId: v.toAccountId! }
    : { ...base, categoryId: v.categoryId!, toAccountId: null };
}

/** Income and expense must use a category of the same kind, owned by this user. */
async function categoryMatches(userId: number, v: z.infer<typeof transactionSchema>) {
  if (v.kind === "transfer") return true;
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, v.categoryId!), eq(categories.userId, userId), eq(categories.type, v.kind)));
  return category !== undefined;
}

function refresh() {
  revalidatePath("/transaksi");
  revalidatePath("/");
}

async function parse(userId: number, formData: FormData) {
  const parsed = transactionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return null;
  const v = parsed.data;
  const accountsOwned = await ownsAll(accounts, userId, [v.accountId, v.toAccountId]);
  if (!accountsOwned || !(await categoryMatches(userId, v))) return null;
  return { row: toRow(v), tags: v.tags };
}

export async function createTransaction(_prev: TransactionState, formData: FormData): Promise<TransactionState> {
  const user = await requireUser();
  const input = await parse(user.id, formData);
  if (!input) return invalid;

  await db.transaction(async (tx) => {
    const [{ id }] = await tx
      .insert(transactions)
      .values({ ...input.row, userId: user.id })
      .returning({ id: transactions.id });
    await setTransactionTags(tx, user.id, id, input.tags);
  });
  refresh();
  redirect("/transaksi");
}

export async function updateTransaction(id: number, _prev: TransactionState, formData: FormData): Promise<TransactionState> {
  const user = await requireUser();
  const input = await parse(user.id, formData);
  if (!input) return invalid;

  // The bill keeps its own amount and title; editing the payment here would leave them out of step.
  const [paidBill] = await db
    .select({ id: bills.id })
    .from(bills)
    .where(and(eq(bills.paymentTransactionId, id), eq(bills.userId, user.id)));
  if (paidBill) return { error: "Transaksi ini hasil pembayaran tagihan. Ubah lewat halaman Tagihan." };

  await db.transaction(async (tx) => {
    // Not updated means the id is not this user's: stop before touching its tags.
    const updated = await tx
      .update(transactions)
      .set(input.row)
      .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
      .returning({ id: transactions.id });
    if (updated.length === 0) return;
    await setTransactionTags(tx, user.id, id, input.tags);
  });
  refresh();
  redirect("/transaksi");
}

/** A bill paid with this expense becomes unpaid again, so the bill and the balance stay in step. */
export async function deleteTransaction(id: number): Promise<void> {
  const user = await requireUser();
  await db.transaction(async (tx) => {
    await tx
      .update(bills)
      .set({ paidOn: null, paymentTransactionId: null })
      .where(and(eq(bills.paymentTransactionId, id), eq(bills.userId, user.id)));
    await tx.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));
  });
  refresh();
}
