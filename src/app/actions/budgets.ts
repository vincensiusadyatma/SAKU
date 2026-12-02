"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { budgets, categories, transactions } from "@/db/schema";
import { shiftMonth } from "@/lib/ledger";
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

const copySchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) });

/** Copies last month's limits into the given month. Categories that already have a limit there are skipped. */
export async function copyBudgets(formData: FormData): Promise<void> {
  await requireUser();
  const parsed = copySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian");
  const target = parsed.data.month;
  const source = shiftMonth(target, -1);

  db.transaction((tx) => {
    const taken = new Set(
      tx.select({ categoryId: budgets.categoryId }).from(budgets).where(eq(budgets.month, target)).all().map((r) => r.categoryId),
    );
    for (const b of tx.select().from(budgets).where(eq(budgets.month, source)).all()) {
      if (!taken.has(b.categoryId)) {
        tx.insert(budgets).values({ categoryId: b.categoryId, month: target, limitAmount: b.limitAmount }).run();
      }
    }
  });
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
