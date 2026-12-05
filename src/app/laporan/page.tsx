import { eq } from "drizzle-orm";
import { AppShell } from "@/components/app-shell";
import { CashflowChart } from "@/components/dashboard/charts-lazy";
import { Empty, Meter } from "@/components/finance-ui";
import { db } from "@/db";
import { bills } from "@/db/schema";
import { formatDate, todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { buildInsights } from "@/lib/insights";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, categoryFlow, flowByMonth, totalsFor, withBalances } from "@/lib/ledger-sql";
import { materializeRecurring } from "@/lib/recurring";
import { requireUser } from "@/lib/session";

const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayIso();

  // Default period: this month up to today. An invalid or reversed range falls back to the default.
  const monthStart = `${today.slice(0, 7)}-01`;
  let from = isIsoDate(sp.dari ?? "") ? (sp.dari as string) : monthStart;
  let to = isIsoDate(sp.sampai ?? "") ? (sp.sampai as string) : today;
  if (from > to) [from, to] = [monthStart, today];
  // Notes and the cashflow chart follow the month that ends the period.
  const endMonth = to.slice(0, 7);

  await materializeRecurring(user.id, today);
  const totals = await totalsFor(user.id, from, to);
  const expenseByCategory = await categoryFlow(user.id, from, to, "expense");
  const incomeByCategory = await categoryFlow(user.id, from, to, "income");

  const flows = await flowByMonth(user.id, `${shiftMonth(endMonth, -5)}-01`, `${endMonth}-31`);
  const trend = Array.from({ length: 6 }, (_, i) => shiftMonth(endMonth, i - 5)).map((m) => ({
    month: monthLabel(m),
    income: flows.get(m)?.income ?? 0,
    expense: flows.get(m)?.expense ?? 0,
  }));

  const totalBalance = withBalances(await loadAccounts(user.id), await accountDeltas(user.id)).reduce(
    (sum, a) => sum + a.balance,
    0,
  );
  const notes = buildInsights({
    month: endMonth,
    today,
    expense: flows.get(endMonth)?.expense ?? 0,
    previousExpense: flows.get(shiftMonth(endMonth, -1))?.expense ?? 0,
    byCategory: await categoryFlow(user.id, `${endMonth}-01`, `${endMonth}-31`, "expense"),
    bills: await db.select().from(bills).where(eq(bills.userId, user.id)),
    totalBalance,
  });

  return (
    <AppShell username={user.username} active="Laporan">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Laporan</h1>
            <p className="text-sm text-slate-500">
              Periode {formatDate(from)} – {formatDate(to)}
            </p>
          </div>
          <form method="get" className="flex flex-wrap items-center gap-2">
            <label htmlFor="report-from" className="text-sm text-slate-600">
              Dari
            </label>
            <input
              id="report-from"
              type="date"
              name="dari"
              defaultValue={from}
              required
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]"
            />
            <label htmlFor="report-to" className="text-sm text-slate-600">
              Sampai
            </label>
            <input
              id="report-to"
              type="date"
              name="sampai"
              defaultValue={to}
              required
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]"
            />
            <button
              type="submit"
              className="h-11 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00634a]"
            >
              Tampilkan
            </button>
          </form>
        </header>

        <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#cdeedd] bg-white p-5">
            <p className="text-sm text-slate-600">Pemasukan</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-[#007a5c] tabular-nums">{rupiah(totals.income)}</p>
          </div>
          <div className="rounded-2xl border border-[#f7d4cf] bg-white p-5">
            <p className="text-sm text-slate-600">Pengeluaran</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-red-700 tabular-nums">{rupiah(totals.expense)}</p>
          </div>
          <div className="rounded-2xl bg-[#007a5c] p-5 text-white shadow-lg shadow-[#007a5c]/20">
            <p className="text-sm text-[#d5f3e6]">Selisih</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
              {totals.net < 0 ? "−" : ""}
              {rupiah(Math.abs(totals.net))}
            </p>
          </div>
        </section>

        <section aria-labelledby="notes-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="notes-heading" className="font-semibold">
            Catatan
          </h2>
          <ul className="mt-4 flex flex-col gap-4 text-sm text-slate-700">
            {notes.map((text) => (
              <li key={text} className="flex gap-3">
                <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-[#e0a526]" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <CategorySection title="Pengeluaran per kategori" items={expenseByCategory} total={totals.expense} tone="bg-red-600" />
          <CategorySection title="Pemasukan per kategori" items={incomeByCategory} total={totals.income} tone="bg-[#007a5c]" />
        </div>

        <section aria-labelledby="trend-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 id="trend-heading" className="font-semibold">
              Arus kas
            </h2>
            <p className="text-sm text-slate-500">6 bulan sampai {monthLabel(endMonth, "long")}</p>
          </div>
          <CashflowChart data={trend} />
        </section>
      </main>
    </AppShell>
  );
}

function CategorySection({
  title,
  items,
  total,
  tone,
}: {
  title: string;
  items: { name: string; value: number }[];
  total: number;
  tone: string;
}) {
  return (
    <section aria-label={title} className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      {items.length === 0 ? (
        <Empty title="Belum ada data di periode ini." />
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((c) => {
            const share = total > 0 ? Math.round((c.value / total) * 100) : 0;
            return (
              <li key={c.name} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-slate-700">{c.name}</span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {rupiah(c.value)} <span className="font-normal text-slate-500">({share}%)</span>
                  </span>
                </div>
                <Meter value={c.value} max={total} label={`${c.name}: ${share}%`} tone={tone} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
