import { and, desc, eq, gte, isNotNull, isNull, like, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";

// Totals are computed in SQL, so a page reads summary rows instead of every transaction.
// Same rules as src/lib/ledger.ts: transfers are neither income nor expense. Dates are YYYY-MM-DD, both ends included.

const month = sql<string>`substr(${transactions.date}, 1, 7)`;

/** Net change per account: income in, expense and transfers out, transfers in. Keyed by account id. */
export async function accountDeltas(userId: number) {
  const deltas = new Map<number, number>();
  const add = (id: number, n: number) => deltas.set(id, (deltas.get(id) ?? 0) + n);

  const [out, incoming] = await Promise.all([
    db
      .select({
        accountId: transactions.accountId,
        total: sql<number>`coalesce(sum(case when ${categories.type} = 'income' and ${transactions.toAccountId} is null then ${transactions.amount} else -${transactions.amount} end), 0)`.mapWith(Number),
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(eq(transactions.userId, userId))
      .groupBy(transactions.accountId),
    db
      .select({ accountId: transactions.toAccountId, total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number) })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), isNotNull(transactions.toAccountId)))
      .groupBy(transactions.toAccountId),
  ]);
  for (const r of out) add(r.accountId, r.total);
  for (const r of incoming) if (r.accountId !== null) add(r.accountId, r.total);

  return deltas;
}

/** Starting balance plus the net change. */
export function withBalances<T extends { id: number; initialBalance: number }>(list: T[], deltas: Map<number, number>) {
  return list.map((a) => ({ ...a, balance: a.initialBalance + (deltas.get(a.id) ?? 0) }));
}

/** Income and expense per month (YYYY-MM) in from..to. */
export async function flowByMonth(userId: number, from: string, to: string) {
  const rows = await db
    .select({
      month,
      income: sql<number>`coalesce(sum(case when ${categories.type} = 'income' and ${transactions.toAccountId} is null then ${transactions.amount} end), 0)`.mapWith(Number),
      expense: sql<number>`coalesce(sum(case when ${categories.type} = 'expense' and ${transactions.toAccountId} is null then ${transactions.amount} end), 0)`.mapWith(Number),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, userId), gte(transactions.date, from), lte(transactions.date, to)))
    .groupBy(month);
  return new Map(rows.map((r) => [r.month, { income: r.income, expense: r.expense }]));
}

/** Income and expense total for from..to. */
export async function totalsFor(userId: number, from: string, to: string) {
  let income = 0;
  let expense = 0;
  for (const v of (await flowByMonth(userId, from, to)).values()) {
    income += v.income;
    expense += v.expense;
  }
  return { income, expense, net: income - expense };
}

/** Totals per category for from..to, largest first. */
export async function categoryFlow(userId: number, from: string, to: string, kind: "income" | "expense") {
  return db
    .select({ id: categories.id, name: categories.name, value: sql<number>`sum(${transactions.amount})`.mapWith(Number) })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(categories.type, kind),
        isNull(transactions.toAccountId),
        gte(transactions.date, from),
        lte(transactions.date, to),
      ),
    )
    .groupBy(categories.id, categories.name)
    .orderBy(desc(sql`sum(${transactions.amount})`));
}

/** Expense total per category id in one month (YYYY-MM). */
export async function spentInMonth(userId: number, monthKey: string) {
  const rows = await db
    .select({ categoryId: transactions.categoryId, total: sql<number>`sum(${transactions.amount})`.mapWith(Number) })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(categories.type, "expense"),
        isNull(transactions.toAccountId),
        like(transactions.date, `${monthKey}%`),
      ),
    )
    .groupBy(transactions.categoryId);
  return new Map(rows.map((r) => [r.categoryId as number, r.total]));
}
