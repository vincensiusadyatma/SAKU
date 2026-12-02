import { AppShell } from "@/components/app-shell";
import { CashflowChart } from "@/components/dashboard/charts-lazy";
import { Empty, Meter } from "@/components/finance-ui";
import { db } from "@/db";
import { bills } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { buildInsights } from "@/lib/insights";
import { accountBalances, categoryTotals, monthLabel, monthlyTrend, monthTotals } from "@/lib/ledger";
import { loadAccounts, loadLedger } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayIso();

  const requested = sp.month ?? "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : today.slice(0, 7);

  const rows = loadLedger();
  const totals = monthTotals(rows, month);
  const expenseByCategory = categoryTotals(rows, month, "expense");
  const incomeByCategory = categoryTotals(rows, month, "income");
  const trend = monthlyTrend(rows, month, 6).map((p) => ({ month: monthLabel(p.month), income: p.income, expense: p.expense }));

  const totalBalance = accountBalances(loadAccounts(), rows).reduce((sum, a) => sum + a.balance, 0);
  const notes = buildInsights({ month, today, rows, bills: db.select().from(bills).all(), totalBalance });

  return (
    <AppShell username={user.username} active="Laporan">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Laporan</h1>
            <p className="text-sm text-slate-500">Periode {monthLabel(month, "long")}</p>
          </div>
          <form method="get" className="flex items-center gap-2">
            <label htmlFor="report-month" className="sr-only">
              Pilih bulan
            </label>
            <input
              id="report-month"
              type="month"
              name="month"
              defaultValue={month}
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
            <p className="text-sm text-slate-500">6 bulan sampai {monthLabel(month, "long")}</p>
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
