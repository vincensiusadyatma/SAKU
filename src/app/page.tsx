import { desc, eq } from "drizzle-orm";
import { AppShell } from "@/components/app-shell";
import type { CategoryPoint } from "@/components/dashboard/charts";
import { CashflowChart, CategoryDonut } from "@/components/dashboard/charts-lazy";
import { Empty } from "@/components/finance-ui";
import { db } from "@/db";
import { bills, categories, transactions } from "@/db/schema";
import { ACCOUNT_TYPE_LABEL } from "@/lib/account-type";
import { daysBetween, formatDate, todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { buildInsights } from "@/lib/insights";
import { accountBalances, categoryTotals, monthLabel, monthlyTrend, monthTotals } from "@/lib/ledger";
import { loadAccounts, loadLedger } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

// Chart colors follow spending order. Categories past the list share the last color.
const PALETTE = ["#007a5c", "#00a57a", "#f4c453", "#86d4b5", "#94a3b8"];

export default async function Home() {
  const user = await requireUser();
  const today = todayIso();
  const month = today.slice(0, 7);

  const rows = loadLedger();
  const accounts = accountBalances(loadAccounts(), rows);
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totals = monthTotals(rows, month);

  const cashflow = monthlyTrend(rows, month, 6).map((p) => ({
    month: monthLabel(p.month),
    income: p.income,
    expense: p.expense,
  }));
  const spending: CategoryPoint[] = categoryTotals(rows, month, "expense").map((c, i) => ({
    ...c,
    color: PALETTE[Math.min(i, PALETTE.length - 1)],
  }));

  const allBills = db.select().from(bills).all();
  const unpaid = allBills.filter((b) => b.paidOn === null).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = unpaid.slice(0, 3);
  const insights = buildInsights({ month, today, rows, bills: allBills, totalBalance });

  const recent = db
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
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(5)
    .all()
    .map((r) => ({
      ...r,
      kind: r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense",
    }));

  const periodLabel = monthLabel(month, "long");

  return (
    <AppShell username={user.username} active="Dashboard">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Halo, {user.username}</h1>
          <p className="text-sm text-slate-500">Ringkasan keuangan Anda bulan {periodLabel}</p>
        </div>

        <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#007a5c] p-5 text-white shadow-lg shadow-[#007a5c]/20">
            <p className="text-sm text-[#d5f3e6]">Total saldo</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{rupiah(totalBalance)}</p>
          </div>
          <div className="rounded-2xl border border-[#cdeedd] bg-[#f0faf6] p-5">
            <p className="text-sm text-slate-600">Pemasukan bulan ini</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-[#007a5c] tabular-nums">{rupiah(totals.income)}</p>
          </div>
          <div className="rounded-2xl border border-[#f7d4cf] bg-[#fff5f4] p-5">
            <p className="text-sm text-slate-600">Pengeluaran bulan ini</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-red-700 tabular-nums">{rupiah(totals.expense)}</p>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          <section aria-labelledby="cashflow-heading" className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
            <div className="mb-4">
              <h2 id="cashflow-heading" className="font-semibold">
                Arus kas
              </h2>
              <p className="text-sm text-slate-500">6 bulan sampai {periodLabel}</p>
            </div>
            <CashflowChart data={cashflow} />
          </section>

          <section aria-labelledby="category-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-2">
              <h2 id="category-heading" className="font-semibold">
                Pengeluaran per kategori
              </h2>
              <p className="text-sm text-slate-500">{periodLabel}</p>
            </div>
            {spending.length === 0 ? (
              <Empty title="Belum ada pengeluaran bulan ini." />
            ) : (
              <>
                <CategoryDonut data={spending} />
                <ul className="mt-4 flex flex-col gap-2 text-sm">
                  {spending.map((c) => (
                    <li key={c.name} className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-slate-600">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                        {c.name}
                      </span>
                      <span className="font-medium tabular-nums">{rupiah(c.value)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section aria-labelledby="accounts-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 id="accounts-heading" className="font-semibold">
                Rekening
              </h2>
              <p className="text-sm font-medium tabular-nums">{rupiah(totalBalance)}</p>
            </div>
            {accounts.length === 0 ? (
              <Empty title="Belum ada rekening." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{a.name}</p>
                      <p className="text-sm text-slate-500">{ACCOUNT_TYPE_LABEL[a.type]}</p>
                    </div>
                    <p className={`shrink-0 font-medium tabular-nums ${a.balance < 0 ? "text-red-700" : ""}`}>{rupiah(a.balance)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="insight-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="insight-heading" className="font-semibold">
              Catatan
            </h2>
            <ul className="mt-4 flex flex-col gap-4 text-sm text-slate-700">
              {insights.map((text) => (
                <li key={text} className="flex gap-3">
                  <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-[#e0a526]" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="bills-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 id="bills-heading" className="font-semibold">
                Tagihan mendatang
              </h2>
              <p className="text-sm text-slate-500">{unpaid.length} belum lunas</p>
            </div>
            {upcoming.length === 0 ? (
              <Empty title="Tidak ada tagihan yang belum lunas." />
            ) : (
              <ul className="flex flex-col gap-3">
                {upcoming.map((b) => {
                  const days = daysBetween(today, b.dueDate);
                  const when = days < 0 ? `Lewat ${-days} hari` : days === 0 ? "Hari ini" : `${days} hari lagi`;
                  return (
                    <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{b.title}</p>
                        <p className="text-sm text-slate-500">Jatuh tempo {formatDate(b.dueDate)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-medium tabular-nums">{rupiah(b.amount)}</p>
                        <p className={`text-xs ${days < 0 ? "font-medium text-red-700" : days <= 5 ? "font-medium text-[#b7791f]" : "text-slate-500"}`}>
                          {when}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="recent-heading" className="rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 id="recent-heading" className="font-semibold">
              Transaksi terbaru
            </h2>
          </div>
          {recent.length === 0 ? (
            <Empty title="Belum ada transaksi." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((t) => {
                const isTransfer = t.kind === "transfer";
                const title = t.note || (isTransfer ? "Transfer" : t.categoryName) || "Transaksi";
                const sign = t.kind === "income" ? "+" : t.kind === "expense" ? "−" : "";
                const tone = t.kind === "income" ? "text-[#007a5c]" : t.kind === "expense" ? "text-red-700" : "text-slate-800";
                const kindLabel = t.kind === "income" ? "Pemasukan" : t.kind === "expense" ? "Pengeluaran" : "Transfer";
                return (
                  <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{title}</p>
                      <p className="text-sm text-slate-500">
                        {kindLabel} · {formatDate(t.date)}
                      </p>
                    </div>
                    <p className={`shrink-0 font-semibold tabular-nums ${tone}`}>
                      {sign}
                      {rupiah(t.amount)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </AppShell>
  );
}
