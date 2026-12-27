import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, budgetPlans, budgets, recurring, transactions } from "@/db/schema";

export async function loadAccounts(userId: number) {
  return db
    .select({ id: accounts.id, name: accounts.name, initialBalance: accounts.initialBalance, type: accounts.type })
    .from(accounts)
    .where(eq(accounts.userId, userId))
    .orderBy(asc(accounts.name));
}

/** Named budgets with the total of the expenses recorded against each, newest first. */
export async function loadBudgetPlans(userId: number) {
  return db
    .select({
      id: budgetPlans.id,
      name: budgetPlans.name,
      amount: budgetPlans.amount,
      spent: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
    })
    .from(budgetPlans)
    .leftJoin(transactions, eq(transactions.budgetPlanId, budgetPlans.id))
    .where(eq(budgetPlans.userId, userId))
    .groupBy(budgetPlans.id)
    .orderBy(desc(budgetPlans.id));
}

/** Number of transactions and recurring templates that use each account, as source or destination. */
export async function accountUseCounts(userId: number) {
  const uses = new Map<number, number>();
  const bump = (id: number | null) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  };
  const [rows, templates] = await Promise.all([
    db
      .select({ a: transactions.accountId, b: transactions.toAccountId })
      .from(transactions)
      .where(eq(transactions.userId, userId)),
    db.select({ a: recurring.accountId }).from(recurring).where(eq(recurring.userId, userId)),
  ]);
  for (const r of rows) {
    bump(r.a);
    bump(r.b);
  }
  for (const r of templates) bump(r.a);
  return uses;
}

/** Transactions, budgets, and recurring templates that use each category. */
export async function categoryUseCounts(userId: number) {
  const uses = new Map<number, number>();
  const bump = (id: number | null) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  };
  const rows = await Promise.all([
    db.select({ c: transactions.categoryId }).from(transactions).where(eq(transactions.userId, userId)),
    db.select({ c: budgets.categoryId }).from(budgets).where(eq(budgets.userId, userId)),
    db.select({ c: recurring.categoryId }).from(recurring).where(eq(recurring.userId, userId)),
  ]);
  for (const r of rows.flat()) bump(r.c);
  return uses;
}
