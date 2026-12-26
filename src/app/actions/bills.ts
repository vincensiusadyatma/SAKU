"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { accounts, bills, categories, transactions } from "@/db/schema";
import { billSchema, paySchema } from "@/lib/bill-input";
import { recordBillPayment } from "@/lib/bill-pay";
import type { FormState } from "@/lib/form-state";
import { ownsAll } from "@/lib/ownership";
import { requireUser } from "@/lib/session";

// The checkbox sends "on" when ticked and nothing when not, so an unticked box saves false.
const billFields = (formData: FormData) => ({
  ...Object.fromEntries(formData),
  repeatMonthly: formData.get("repeatMonthly") === "on",
});

const invalid: FormState = { error: "Periksa lagi isian tagihan." };

function refresh() {
  revalidatePath("/", "layout");
}

export async function createBill(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = billSchema.safeParse(billFields(formData));
  if (!parsed.success) return invalid;

  await db.insert(bills).values({ ...parsed.data, userId: user.id, paidOn: null });
  refresh();
  redirect("/tagihan");
}

/** Editing does not touch paidOn or the payment: use payBill and unpayBill. A paid bill's expense follows the new title and amount. */
export async function updateBill(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = billSchema.safeParse(billFields(formData));
  if (!parsed.success) return invalid;

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ paymentTransactionId: bills.paymentTransactionId })
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    await tx.update(bills).set(parsed.data).where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    if (current?.paymentTransactionId) {
      await tx
        .update(transactions)
        .set({ amount: parsed.data.amount, note: parsed.data.title })
        .where(and(eq(transactions.id, current.paymentTransactionId), eq(transactions.userId, user.id)));
    }
  });
  refresh();
  redirect("/tagihan");
}

/** Marks the bill paid and records the expense (see recordBillPayment). */
export async function payBill(id: number, formData: FormData): Promise<void> {
  const user = await requireUser();
  const [bill] = await db
    .select()
    .from(bills)
    .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
  if (!bill) redirect("/tagihan?error=isian");
  if (bill.paidOn !== null) redirect("/tagihan?error=lunas");

  const parsed = paySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/tagihan?error=isian");

  const [category] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(and(eq(categories.id, parsed.data.categoryId), eq(categories.userId, user.id)));
  if (category?.type !== "expense") redirect("/tagihan?error=kategori");
  if (!(await ownsAll(accounts, user.id, [parsed.data.accountId]))) redirect("/tagihan?error=isian");

  if (!(await recordBillPayment(user.id, bill, parsed.data))) redirect("/tagihan?error=lunas");
  refresh();
}

/** Undoes a payment: unlinks the bill first, then removes the expense it created. */
export async function unpayBill(id: number): Promise<void> {
  const user = await requireUser();
  await db.transaction(async (tx) => {
    const [bill] = await tx
      .select({ paymentTransactionId: bills.paymentTransactionId })
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    await tx
      .update(bills)
      .set({ paidOn: null, paymentTransactionId: null })
      .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    if (bill?.paymentTransactionId) {
      await tx
        .delete(transactions)
        .where(and(eq(transactions.id, bill.paymentTransactionId), eq(transactions.userId, user.id)));
    }
  });
  refresh();
}

export async function deleteBill(id: number): Promise<void> {
  const user = await requireUser();
  await db.delete(bills).where(and(eq(bills.id, id), eq(bills.userId, user.id)));
  refresh();
}
