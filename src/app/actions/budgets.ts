"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts, budgetPlans, budgets, categories, transactions } from "@/db/schema";
import { shiftMonth } from "@/lib/ledger";
import { MAX_AMOUNT } from "@/lib/limits";
import { ownsAll } from "@/lib/ownership";
import { requireUser } from "@/lib/session";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const createSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  month: z.string().regex(MONTH),
  limitAmount: z.coerce.number().int().positive().max(MAX_AMOUNT),
});

const limitSchema = z.object({ limitAmount: z.coerce.number().int().positive().max(MAX_AMOUNT) });

const spendSchema = z.object({
  date: z.iso.date(),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
  accountId: z.coerce.number().int().positive(),
});

const planSchema = z.object({
  name: z.string().trim().min(1).max(60),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
});

function refresh() {
  revalidatePath("/", "layout");
}

function fail(error: string, month?: string): never {
  redirect(`/budget?${month ? `month=${month}&` : ""}error=${error}`);
}

export async function createBudget(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian");
  const { categoryId, month, limitAmount } = parsed.data;

  const [category] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, user.id)));
  if (category?.type !== "expense") fail("kategori", month);

  const [exists] = await db
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.categoryId, categoryId), eq(budgets.month, month), eq(budgets.userId, user.id)));
  if (exists) fail("ada", month);

  await db.insert(budgets).values({ userId: user.id, categoryId, month, limitAmount });
  refresh();
}

export async function updateBudgetLimit(id: number, formData: FormData): Promise<void> {
  const user = await requireUser();
  const [budget] = await db
    .select({ month: budgets.month })
    .from(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)));
  if (!budget) fail("isian");
  const parsed = limitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian", budget.month);

  await db.update(budgets).set(parsed.data).where(and(eq(budgets.id, id), eq(budgets.userId, user.id)));
  refresh();
}

const copySchema = z.object({ month: z.string().regex(MONTH) });

/** Copies last month's limits into the given month. Categories that already have a limit there are skipped. */
export async function copyBudgets(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = copySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian");
  const target = parsed.data.month;
  const source = shiftMonth(target, -1);

  await db.transaction(async (tx) => {
    const taken = new Set(
      (
        await tx
          .select({ categoryId: budgets.categoryId })
          .from(budgets)
          .where(and(eq(budgets.month, target), eq(budgets.userId, user.id)))
      ).map((r) => r.categoryId),
    );
    for (const b of await tx
      .select()
      .from(budgets)
      .where(and(eq(budgets.month, source), eq(budgets.userId, user.id)))) {
      if (!taken.has(b.categoryId)) {
        await tx.insert(budgets).values({ userId: user.id, categoryId: b.categoryId, month: target, limitAmount: b.limitAmount });
      }
    }
  });
  refresh();
}

export async function deleteBudget(id: number): Promise<void> {
  const user = await requireUser();
  await db.delete(budgets).where(and(eq(budgets.id, id), eq(budgets.userId, user.id)));
  refresh();
}

/** A named budget, such as "Main ke Surabaya". Expenses choose it in the transaction form. */
export async function createBudgetPlan(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = planSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian");
  await db.insert(budgetPlans).values({ ...parsed.data, userId: user.id });
  refresh();
}

export async function updateBudgetPlan(id: number, formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = planSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian");
  await db.update(budgetPlans).set(parsed.data).where(and(eq(budgetPlans.id, id), eq(budgetPlans.userId, user.id)));
  refresh();
}

/** Its expenses stay and become non-budget (ON DELETE SET NULL). */
export async function deleteBudgetPlan(id: number): Promise<void> {
  const user = await requireUser();
  await db.delete(budgetPlans).where(and(eq(budgetPlans.id, id), eq(budgetPlans.userId, user.id)));
  refresh();
}

/** "Pakai": records an expense in the budget's category. Shows up in Transaksi as a normal expense. */
export async function spendFromBudget(budgetId: number, formData: FormData): Promise<void> {
  const user = await requireUser();
  const [budget] = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.id, budgetId), eq(budgets.userId, user.id)));
  if (!budget) fail("isian");
  const parsed = spendSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("isian", budget.month);
  if (!(await ownsAll(accounts, user.id, [parsed.data.accountId]))) fail("isian", budget.month);

  await db
    .insert(transactions)
    .values({ ...parsed.data, userId: user.id, categoryId: budget.categoryId, toAccountId: null, note: null });
  refresh();
}
