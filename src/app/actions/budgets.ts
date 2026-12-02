"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { budgets, categories, transactions } from "@/db/schema";
import { requireUser } from "@/lib/session";

const createSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  limitAmount: z.coerce.number().int().positive(),
});

const limitSchema = z.object({ limitAmount: z.coerce.number().int().positive() });

const spendSchema = z.object({
  date: z.iso.date(),
  amount: z.coerce.number().int().positive(),
  accountId: z.coerce.number().int().positive(),
});

function refresh() {
  revalidatePath("/", "layout");
}

function fail(error: string, month?: string): never {
  redirect(`/budget?${month ? `month=${month}&` : ""}error=${error}`);
}

export async function createBudget(formData: FormData): Promise<void> {
  await requireUser();
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian");
  const { categoryId, month, limitAmount } = parsed.data;

  const category = db.select({ type: categories.type }).from(categories).where(eq(categories.id, categoryId)).get();
  if (category?.type !== "expense") fail("kategori", month);

  const exists = db
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.categoryId, categoryId), eq(budgets.month, month)))
    .get();
  if (exists) fail("ada", month);

  db.insert(budgets).values({ categoryId, month, limitAmount }).run();
  refresh();
}

export async function updateBudgetLimit(id: number, formData: FormData): Promise<void> {
  await requireUser();
  const budget = db.select({ month: budgets.month }).from(budgets).where(eq(budgets.id, id)).get();
  if (!budget) fail("isian");
  const parsed = limitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian", budget.month);

  db.update(budgets).set(parsed.data).where(eq(budgets.id, id)).run();
  refresh();
}

export async function deleteBudget(id: number): Promise<void> {
  await requireUser();
  db.delete(budgets).where(eq(budgets.id, id)).run();
  refresh();
}

/** "Pakai": records an expense in the budget's category. Shows up in Transaksi as a normal expense. */
export async function spendFromBudget(budgetId: number, formData: FormData): Promise<void> {
  await requireUser();
  const budget = db.select().from(budgets).where(eq(budgets.id, budgetId)).get();
  if (!budget) fail("isian");
  const parsed = spendSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian", budget.month);

  db.insert(transactions)
    .values({ ...parsed.data, categoryId: budget.categoryId, toAccountId: null, note: null })
    .run();
  refresh();
}
