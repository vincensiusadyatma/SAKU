import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bills, categories, transactions } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { buildInsights } from "@/lib/insights";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, categoryFlow, flowByMonth, withBalances } from "@/lib/ledger-sql";
import { materializeRecurring } from "@/lib/recurring";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

// Data yang sama dengan halaman Dashboard web (src/app/page.tsx), dalam bentuk JSON untuk app mobile.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });

  const today = todayIso();
  const month = today.slice(0, 7);

  await materializeRecurring(user.id, today);
  const accounts = withBalances(await loadAccounts(user.id), await accountDeltas(user.id));
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

  const flows = await flowByMonth(user.id, `${shiftMonth(month, -1)}-01`, `${month}-31`);
  const flowOf = (m: string) => flows.get(m) ?? { income: 0, expense: 0 };
  const totals = flowOf(month);
  const byCategory = await categoryFlow(user.id, `${month}-01`, `${month}-31`, "expense");

  const allBills = await db.select().from(bills).where(eq(bills.userId, user.id));
  const unpaid = allBills.filter((b) => b.paidOn === null).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const insights = buildInsights({
    month,
    today,
    expense: totals.expense,
    previousExpense: flowOf(shiftMonth(month, -1)).expense,
    byCategory,
    bills: allBills,
    totalBalance,
  });

  const recent = (
    await db
      .select({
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
      .limit(5)
  ).map((r) => {
    const kind = r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense";
    return {
      title: r.note || (kind === "transfer" ? "Transfer" : r.categoryName) || "Transaksi",
      kind,
      date: r.date,
      amount: r.amount,
    };
  });

  return Response.json(
    {
      periodLabel: monthLabel(month, "long"),
      totalBalance,
      income: totals.income,
      expense: totals.expense,
      accounts: accounts.map((a) => ({ name: a.name, type: a.type, balance: a.balance })),
      spending: byCategory, // [{ name, value }], terbesar dulu
      unpaidBills: unpaid.map((b) => ({ title: b.title, amount: b.amount, dueDate: b.dueDate })),
      recent,
      insights,
    },
    { headers: noStore },
  );
}
