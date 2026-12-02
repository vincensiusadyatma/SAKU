"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { bills, categories, transactions } from "@/db/schema";
import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/lib/session";

const billSchema = z.object({
  title: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive(),
  dueDate: z.iso.date(),
});

const paySchema = z.object({
  date: z.iso.date(),
  accountId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
});

const invalid: FormState = { error: "Periksa lagi isian tagihan." };

function refresh() {
  revalidatePath("/", "layout");
}

export async function createBill(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = billSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  db.insert(bills).values({ ...parsed.data, paidOn: null }).run();
  refresh();
  redirect("/tagihan");
}

/** Editing does not touch paidOn or the payment: use payBill and unpayBill. */
export async function updateBill(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = billSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  db.update(bills).set(parsed.data).where(eq(bills.id, id)).run();
  refresh();
  redirect("/tagihan");
}

/** Marks the bill paid and records the expense in one transaction, so the balance and the bill always agree. */
export async function payBill(id: number, formData: FormData): Promise<void> {
  await requireUser();
  const bill = db.select().from(bills).where(eq(bills.id, id)).get();
  if (!bill) redirect("/tagihan?error=isian");
  if (bill.paidOn !== null) redirect("/tagihan?error=lunas");

  const parsed = paySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/tagihan?error=isian");

  const category = db
    .select({ type: categories.type })
    .from(categories)
    .where(eq(categories.id, parsed.data.categoryId))
    .get();
  if (category?.type !== "expense") redirect("/tagihan?error=kategori");

  db.transaction((tx) => {
    const row = tx
      .insert(transactions)
      .values({
        date: parsed.data.date,
        amount: bill.amount,
        accountId: parsed.data.accountId,
        categoryId: parsed.data.categoryId,
        toAccountId: null,
        note: bill.title,
      })
      .returning({ id: transactions.id })
      .get();
    tx.update(bills).set({ paidOn: parsed.data.date, paymentTransactionId: row.id }).where(eq(bills.id, id)).run();
  });
  refresh();
}

/** Undoes a payment: unlinks the bill first, then removes the expense it created. */
export async function unpayBill(id: number): Promise<void> {
  await requireUser();
  db.transaction((tx) => {
    const bill = tx.select({ paymentTransactionId: bills.paymentTransactionId }).from(bills).where(eq(bills.id, id)).get();
    tx.update(bills).set({ paidOn: null, paymentTransactionId: null }).where(eq(bills.id, id)).run();
    if (bill?.paymentTransactionId) {
      tx.delete(transactions).where(eq(transactions.id, bill.paymentTransactionId)).run();
    }
  });
  refresh();
}

export async function deleteBill(id: number): Promise<void> {
  await requireUser();
  db.delete(bills).where(eq(bills.id, id)).run();
  refresh();
}
