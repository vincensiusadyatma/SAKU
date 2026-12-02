import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, budgets, categories, transactions } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import type { LedgerRow } from "@/lib/ledger";
import { materializeRecurring } from "@/lib/recurring";

export function loadLedger(): LedgerRow[] {
  // Every page that needs balances or month totals reads through here, so due recurring entries appear first.
  materializeRecurring(todayIso());
  return db
    .select({
      date: transactions.date,
      amount: transactions.amount,
      accountId: transactions.accountId,
      toAccountId: transactions.toAccountId,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryType: categories.type,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .all()
    .map(
      (r): LedgerRow => ({
        date: r.date,
        amount: r.amount,
        accountId: r.accountId,
        toAccountId: r.toAccountId,
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        kind: r.toAccountId !== null ? "transfer" : (r.categoryType ?? "expense"),
      }),
    );
}

export function loadAccounts() {
  return db
    .select({ id: accounts.id, name: accounts.name, initialBalance: accounts.initialBalance, type: accounts.type })
    .from(accounts)
    .orderBy(asc(accounts.name))
    .all();
}

/** Number of transactions that use each account, as source or destination. */
export function accountUseCounts() {
  const uses = new Map<number, number>();
  const bump = (id: number | null) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  };
  for (const r of db.select({ a: transactions.accountId, b: transactions.toAccountId }).from(transactions).all()) {
    bump(r.a);
    bump(r.b);
  }
  return uses;
}

/** Transactions plus budgets that use each category. */
export function categoryUseCounts() {
  const uses = new Map<number, number>();
  const bump = (id: number | null) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  };
  for (const r of db.select({ c: transactions.categoryId }).from(transactions).all()) bump(r.c);
  for (const r of db.select({ c: budgets.categoryId }).from(budgets).all()) bump(r.c);
  return uses;
}
