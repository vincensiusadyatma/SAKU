import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, budgets, recurring, transactions } from "@/db/schema";

export async function loadAccounts(userId: number) {
  return db
    .select({ id: accounts.id, name: accounts.name, initialBalance: accounts.initialBalance, type: accounts.type })
    .from(accounts)
    .where(eq(accounts.userId, userId))
    .orderBy(asc(accounts.name));
}

/** Number of transactions and recurring templates that use each account, as source or destination. */
export async function accountUseCounts(userId: number) {
  const uses = new Map<number, number>();
  const bump = (id: number | null) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  };
  const rows = await db
    .select({ a: transactions.accountId, b: transactions.toAccountId })
    .from(transactions)
    .where(eq(transactions.userId, userId));
  for (const r of rows) {
    bump(r.a);
    bump(r.b);
  }
  for (const r of await db.select({ a: recurring.accountId }).from(recurring).where(eq(recurring.userId, userId))) {
    bump(r.a);
  }
  return uses;
}

/** Transactions, budgets, and recurring templates that use each category. */
export async function categoryUseCounts(userId: number) {
  const uses = new Map<number, number>();
  const bump = (id: number | null) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  };
  for (const r of await db.select({ c: transactions.categoryId }).from(transactions).where(eq(transactions.userId, userId))) {
    bump(r.c);
  }
  for (const r of await db.select({ c: budgets.categoryId }).from(budgets).where(eq(budgets.userId, userId))) {
    bump(r.c);
  }
  for (const r of await db.select({ c: recurring.categoryId }).from(recurring).where(eq(recurring.userId, userId))) {
    bump(r.c);
  }
  return uses;
}
