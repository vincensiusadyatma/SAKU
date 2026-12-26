import "server-only";
import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { bills, categories, transactions } from "@/db/schema";
import { addDays, daysBetween } from "@/lib/dates";
import { buildInsights, previousPeriod } from "@/lib/insights";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, categoryFlow, flowByMonth, totalsFor, withBalances } from "@/lib/ledger-sql";

const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** Period from ?dari&sampai. Default: this month up to today. An invalid or reversed range falls back to the default. */
export function reportRange(dari: string | null | undefined, sampai: string | null | undefined, today: string) {
  const monthStart = `${today.slice(0, 7)}-01`;
  let from = isIsoDate(dari ?? "") ? (dari as string) : monthStart;
  let to = isIsoDate(sampai ?? "") ? (sampai as string) : today;
  if (from > to) [from, to] = [monthStart, today];
  return { from, to };
}

/** Quick picks shown above the report: this month, last month, 3 months, this year. */
export function reportPresets(today: string) {
  const month = today.slice(0, 7);
  const monthStart = `${month}-01`;
  return [
    { label: "Bulan ini", from: monthStart, to: today },
    { label: "Bulan lalu", from: `${shiftMonth(month, -1)}-01`, to: addDays(monthStart, -1) },
    { label: "3 bulan", from: `${shiftMonth(month, -2)}-01`, to: today },
    { label: "Tahun ini", from: `${month.slice(0, 4)}-01-01`, to: today },
  ];
}

/**
 * Everything the report shows for from..to, used by /laporan and /api/mobile/report.
 * The previous period is the same number of days right before. Notes and the trend follow the month that ends the period.
 */
export async function buildReport(userId: number, from: string, to: string, today: string) {
  const endMonth = to.slice(0, 7);
  const days = daysBetween(from, to) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));

  const [totals, previous, expenseByCategory, incomeByCategory, flows, accountRows, deltas, endMonthCategories, endMonthPrevious, unpaid, largest, prevExpenseByCategory] =
    await Promise.all([
      totalsFor(userId, from, to),
      totalsFor(userId, prevFrom, prevTo),
      categoryFlow(userId, from, to, "expense"),
      categoryFlow(userId, from, to, "income"),
      flowByMonth(userId, `${shiftMonth(endMonth, -5)}-01`, `${endMonth}-31`),
      loadAccounts(userId),
      accountDeltas(userId),
      categoryFlow(userId, `${endMonth}-01`, `${endMonth}-31`, "expense"),
      totalsFor(userId, ...previousPeriod(endMonth, today)),
      db.select().from(bills).where(and(eq(bills.userId, userId), isNull(bills.paidOn))),
      db
        .select({ id: transactions.id, date: transactions.date, amount: transactions.amount, note: transactions.note, categoryName: categories.name })
        .from(transactions)
        .innerJoin(categories, eq(transactions.categoryId, categories.id))
        .where(
          and(
            eq(transactions.userId, userId),
            eq(categories.type, "expense"),
            isNull(transactions.toAccountId),
            gte(transactions.date, from),
            lte(transactions.date, to),
          ),
        )
        .orderBy(desc(transactions.amount), desc(transactions.date))
        .limit(5),
      categoryFlow(userId, prevFrom, prevTo, "expense"),
    ]);

  // Kategori pengeluaran yang paling berubah dibanding periode sebelumnya (naik atau turun), 5 teratas.
  const before = new Map(prevExpenseByCategory.map((c) => [c.id, c]));
  const ids = new Set([...expenseByCategory.map((c) => c.id), ...prevExpenseByCategory.map((c) => c.id)]);
  const now = new Map(expenseByCategory.map((c) => [c.id, c]));
  const categoryChanges = [...ids]
    .map((id) => {
      const value = now.get(id)?.value ?? 0;
      const previousValue = before.get(id)?.value ?? 0;
      return { id, name: now.get(id)?.name ?? before.get(id)?.name ?? "", value, previous: previousValue, diff: value - previousValue };
    })
    .filter((c) => c.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, 5);

  const trend = Array.from({ length: 6 }, (_, i) => shiftMonth(endMonth, i - 5)).map((m) => ({
    month: monthLabel(m),
    income: flows.get(m)?.income ?? 0,
    expense: flows.get(m)?.expense ?? 0,
  }));

  const notes = buildInsights({
    month: endMonth,
    today,
    expense: flows.get(endMonth)?.expense ?? 0,
    previousExpense: endMonthPrevious.expense,
    byCategory: endMonthCategories,
    bills: unpaid,
    totalBalance: withBalances(accountRows, deltas).reduce((sum, a) => sum + a.balance, 0),
  });

  return {
    from,
    to,
    days,
    endMonth,
    endMonthLabel: monthLabel(endMonth, "long"),
    previous: { from: prevFrom, to: prevTo, income: previous.income, expense: previous.expense },
    totals,
    savingsRate: totals.income > 0 ? Math.round((totals.net / totals.income) * 100) : null,
    dailyAverage: Math.round(totals.expense / days),
    expenseByCategory,
    incomeByCategory,
    largest,
    categoryChanges,
    trend,
    notes,
  };
}
