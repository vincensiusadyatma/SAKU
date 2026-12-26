import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { bills, budgets, categories, recurring, transactions } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { buildInsights, previousPeriod } from "@/lib/insights";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, categoryFlow, flowByMonth, spentInMonth, totalsFor, withBalances } from "@/lib/ledger-sql";
import { materializeRecurring } from "@/lib/recurring";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

// Data yang sama dengan halaman Dashboard web (src/app/page.tsx), dalam bentuk JSON untuk app mobile.
// Field lama tidak diubah; field baru ditambahkan di belakang, jadi app versi lama tetap jalan.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });

  const today = todayIso();
  const month = today.slice(0, 7);
  const [year, monthNo] = month.split("-").map(Number);

  await materializeRecurring(user.id, today);
  const [accountRows, deltas, flows, previous, byCategory, unpaid, recentRows, budgetRows, spent, templates] = await Promise.all([
    loadAccounts(user.id),
    accountDeltas(user.id),
    flowByMonth(user.id, `${shiftMonth(month, -5)}-01`, `${month}-31`),
    totalsFor(user.id, ...previousPeriod(month, today)),
    categoryFlow(user.id, `${month}-01`, `${month}-31`, "expense"),
    db
      .select()
      .from(bills)
      .where(and(eq(bills.userId, user.id), isNull(bills.paidOn)))
      .orderBy(asc(bills.dueDate)),
    db
      .select({
        id: transactions.id,
        date: transactions.date,
        amount: transactions.amount,
        note: transactions.note,
        categoryName: categories.name,
        categoryType: categories.type,
        toAccountId: transactions.toAccountId,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(eq(transactions.userId, user.id))
      .orderBy(desc(transactions.date), desc(transactions.id))
      .limit(5),
    db
      .select({ id: budgets.id, categoryId: budgets.categoryId, name: categories.name, limit: budgets.limitAmount })
      .from(budgets)
      .innerJoin(categories, eq(budgets.categoryId, categories.id))
      .where(and(eq(budgets.userId, user.id), eq(budgets.month, month))),
    spentInMonth(user.id, month),
    db
      .select({
        id: recurring.id,
        note: recurring.note,
        amount: recurring.amount,
        dayOfMonth: recurring.dayOfMonth,
        startMonth: recurring.startMonth,
        lastMonth: recurring.lastMonth,
        type: categories.type,
      })
      .from(recurring)
      .innerJoin(categories, eq(recurring.categoryId, categories.id))
      .where(eq(recurring.userId, user.id))
      .orderBy(asc(recurring.dayOfMonth)),
  ]);

  const accounts = withBalances(accountRows, deltas);
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totals = flows.get(month) ?? { income: 0, expense: 0 };

  const insights = buildInsights({
    month,
    today,
    expense: totals.expense,
    previousExpense: previous.expense,
    byCategory,
    bills: unpaid,
    totalBalance,
  });

  const recent = recentRows.map((r) => {
    const kind = r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense";
    return {
      id: r.id,
      title: r.note || (kind === "transfer" ? "Transfer" : r.categoryName) || "Transaksi",
      kind,
      date: r.date,
      amount: r.amount,
      categoryName: r.categoryName, // null untuk transfer
    };
  });

  const dayOfMonth = Number(today.slice(8, 10));
  return Response.json(
    {
      periodLabel: monthLabel(month, "long"),
      totalBalance,
      income: totals.income,
      expense: totals.expense,
      accounts: accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, balance: a.balance })),
      spending: byCategory, // [{ id, name, value }], terbesar dulu
      unpaidBills: unpaid.map((b) => ({ id: b.id, title: b.title, amount: b.amount, dueDate: b.dueDate, repeatMonthly: b.repeatMonthly })),
      recent,
      insights,
      today,
      dayOfMonth,
      daysInMonth: new Date(Date.UTC(year, monthNo, 0)).getUTCDate(),
      // Periode yang sama bulan lalu (tanggal 1 sampai tanggal hari ini).
      previous: { income: previous.income, expense: previous.expense },
      cashflow: Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => ({
        month: monthLabel(m),
        income: flows.get(m)?.income ?? 0,
        expense: flows.get(m)?.expense ?? 0,
      })),
      budgets: budgetRows
        .map((b) => ({ id: b.id, name: b.name, limit: b.limit, spent: spent.get(b.categoryId) ?? 0 }))
        .sort((a, b) => b.spent / b.limit - a.spent / a.limit),
      // Transaksi berulang bulan ini: sudah dicatat, atau masih akan datang.
      recurring: templates
        .filter((r) => r.startMonth <= month && (r.lastMonth === month || r.dayOfMonth > dayOfMonth))
        .map((r) => ({ id: r.id, note: r.note, amount: r.amount, type: r.type, dayOfMonth: r.dayOfMonth, recorded: r.lastMonth === month })),
    },
    { headers: noStore },
  );
}
