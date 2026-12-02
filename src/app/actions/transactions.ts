"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { bills, categories, transactions } from "@/db/schema";
import { parseTags, setTransactionTags } from "@/lib/tags";
import { requireUser } from "@/lib/session";

export type TransactionState = { error: string } | undefined;

const transactionSchema = z
  .object({
    kind: z.enum(["income", "expense", "transfer"]),
    date: z.iso.date(),
    amount: z.coerce.number().int().positive(),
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

/** Income and expense must use a category of the same kind. */
function categoryMatches(v: z.infer<typeof transactionSchema>) {
  if (v.kind === "transfer") return true;
  const category = db.select({ type: categories.type }).from(categories).where(eq(categories.id, v.categoryId!)).get();
  return category?.type === v.kind;
}

function refresh() {
  revalidatePath("/transaksi");
  revalidatePath("/");
}

function parse(formData: FormData) {
  const parsed = transactionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !categoryMatches(parsed.data)) return null;
  return { row: toRow(parsed.data), tags: parsed.data.tags };
}

export async function createTransaction(_prev: TransactionState, formData: FormData): Promise<TransactionState> {
  await requireUser();
  const input = parse(formData);
  if (!input) return invalid;

  db.transaction((tx) => {
    const { id } = tx.insert(transactions).values(input.row).returning({ id: transactions.id }).get();
    setTransactionTags(tx, id, input.tags);
  });
  refresh();
  redirect("/transaksi");
}

export async function updateTransaction(id: number, _prev: TransactionState, formData: FormData): Promise<TransactionState> {
  await requireUser();
  const input = parse(formData);
  if (!input) return invalid;

  db.transaction((tx) => {
    tx.update(transactions).set(input.row).where(eq(transactions.id, id)).run();
    setTransactionTags(tx, id, input.tags);
  });
  refresh();
  redirect("/transaksi");
}

/** A bill paid with this expense becomes unpaid again, so the bill and the balance stay in step. */
export async function deleteTransaction(id: number): Promise<void> {
  await requireUser();
  db.transaction((tx) => {
    tx.update(bills).set({ paidOn: null, paymentTransactionId: null }).where(eq(bills.paymentTransactionId, id)).run();
    tx.delete(transactions).where(eq(transactions.id, id)).run();
  });
  refresh();
}
