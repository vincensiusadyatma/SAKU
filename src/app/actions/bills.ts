"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { bills } from "@/db/schema";
import type { FormState } from "@/lib/form-state";
import { todayIso } from "@/lib/dates";
import { requireUser } from "@/lib/session";

const billSchema = z.object({
  title: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive(),
  dueDate: z.iso.date(),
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

/** Editing does not touch paidOn: payment status is set with setBillPaid. */
export async function updateBill(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = billSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  db.update(bills).set(parsed.data).where(eq(bills.id, id)).run();
  refresh();
  redirect("/tagihan");
}

export async function setBillPaid(id: number, paid: boolean): Promise<void> {
  await requireUser();
  db.update(bills).set({ paidOn: paid ? todayIso() : null }).where(eq(bills.id, id)).run();
  refresh();
}

export async function deleteBill(id: number): Promise<void> {
  await requireUser();
  db.delete(bills).where(eq(bills.id, id)).run();
  refresh();
}
