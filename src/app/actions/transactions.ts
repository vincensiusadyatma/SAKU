"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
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
  return toRow(parsed.data);
}

export async function createTransaction(_prev: TransactionState, formData: FormData): Promise<TransactionState> {
  await requireUser();
  const row = parse(formData);
  if (!row) return invalid;

  db.insert(transactions).values(row).run();
  refresh();
  redirect("/transaksi");
}

export async function updateTransaction(id: number, _prev: TransactionState, formData: FormData): Promise<TransactionState> {
  await requireUser();
  const row = parse(formData);
  if (!row) return invalid;

  db.update(transactions).set(row).where(eq(transactions.id, id)).run();
  refresh();
  redirect("/transaksi");
}

export async function deleteTransaction(id: number): Promise<void> {
  await requireUser();
  db.delete(transactions).where(eq(transactions.id, id)).run();
  refresh();
}
