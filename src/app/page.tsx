import { and, asc, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import type { CategoryPoint } from "@/components/dashboard/charts";
import { CashflowChart, CategoryDonut } from "@/components/dashboard/charts-lazy";
import {
  AmountRow,
  CardHeader,
  DateBadge,
  dueState,
  Empty,
  Glyph,
  IconBubble,
  Meter,
  MoreLink,
  Ring,
  signed,
  usageState,
  type Kind,
  type Tone,
} from "@/components/finance-ui";
import { ReminderNotifier } from "@/components/reminder-notifier";
import { db } from "@/db";
import { bills, budgets, categories, recurring, transactions } from "@/db/schema";
import { ACCOUNT_TYPE_LABEL } from "@/lib/account-type";
import { daysBetween, formatDate, todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { buildInsights, previousPeriod } from "@/lib/insights";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, categoryFlow, flowByMonth, spentInMonth, totalsFor, withBalances } from "@/lib/ledger-sql";
import { materializeRecurring } from "@/lib/recurring";
import { requireUser } from "@/lib/session";

// Chart colors follow spending order. Categories past the list share the last color.
const PALETTE = ["#007a5c", "#14b88a", "#f4c453", "#7cc8ff", "#94a3b8"];

/** "+12%" style change against an earlier value, or null when there is nothing to compare with. */
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
const dueLabel = (days: number) => (days < 0 ? `Lewat ${-days} hari` : days === 0 ? "Hari ini" : `${days} hari lagi`);

// Panel behind the budget total, tinted by how much is used.
const PANEL: Record<Tone, string> = { ok: "bg-brand-soft", warn: "bg-warning-soft", over: "bg-negative-soft" };

export default async function Home() {
  const user = await requireUser();
  const today = todayIso();
  const month = today.slice(0, 7);
  const dayOfMonth = Number(today.slice(8, 10));
  const [year, monthNo] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNo, 0)).getUTCDate();

  await materializeRecurring(user.id, today);
  // Independent reads run together, so the page waits for the slowest query instead of the sum of all.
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
      .limit(6),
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

  const flowOf = (m: string) => flows.get(m) ?? { income: 0, expense: 0 };
  const totals = flowOf(month);
  const net = totals.income - totals.expense;
  const savingsRate = totals.income > 0 ? Math.round((net / totals.income) * 100) : null;
  const dailyAverage = Math.round(totals.expense / dayOfMonth);
  const projection = dailyAverage * daysInMonth;
  const incomeChange = change(totals.income, previous.income);
  const expenseChange = change(totals.expense, previous.expense);

  const cashflow = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => ({ month: monthLabel(m), ...flowOf(m) }));
  const spendTotal = byCategory.reduce((sum, c) => sum + c.value, 0);
  const spending: CategoryPoint[] = byCategory.map((c, i) => ({ ...c, color: PALETTE[Math.min(i, PALETTE.length - 1)] }));

  // Reminder: unpaid bills due within 3 days, or already overdue.
  const dueSoon = unpaid.filter((b) => daysBetween(today, b.dueDate) <= 3);
  const unpaidTotal = unpaid.reduce((sum, b) => sum + b.amount, 0);
  const insights = buildInsights({
    month,
    today,
    expense: totals.expense,
    previousExpense: previous.expense,
    byCategory,
    bills: unpaid,
    totalBalance,
  });

  const budgetList = budgetRows
    .map((b) => ({ ...b, spent: spent.get(b.categoryId) ?? 0 }))
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
  const budgetLimit = budgetList.reduce((sum, b) => sum + b.limit, 0);
  const budgetSpent = budgetList.reduce((sum, b) => sum + b.spent, 0);
  const budgetLeft = budgetLimit - budgetSpent;
  const budgetState = usageState(budgetSpent, budgetLimit);
  const daysLeft = daysInMonth - dayOfMonth + 1;
  const overBudget = budgetList.filter((b) => b.spent > b.limit).length;

  // Recurring this month: already recorded, or still to come later in the month.
  const activeTemplates = templates.filter((r) => r.startMonth <= month);
  const recordedNow = activeTemplates.filter((r) => r.lastMonth === month);
  const comingUp = activeTemplates.filter((r) => r.lastMonth !== month && r.dayOfMonth > dayOfMonth);

  const recent = recentRows.map((r) => ({
    ...r,
    kind: (r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense") as Kind,
  }));

  const periodLabel = monthLabel(month, "long");
  const longDate = new Date(`${today}T00:00:00Z`).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  return (
    <AppShell username={user.username} active="Dashboard">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted first-letter:uppercase">{longDate}</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Halo, {user.username}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/laporan"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand"
            >
              <Glyph name="trend" className="size-4" />
              Laporan
            </Link>
            <Link
              href="/transaksi/baru"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-lg shadow-brand/25 transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Glyph name="plus" className="size-4" />
              Catat transaksi
            </Link>
          </div>
        </header>

        {dueSoon.length > 0 && (
          <section
            aria-labelledby="reminder-heading"
            className="flex flex-col gap-3 rounded-3xl border border-warning-line bg-warning-soft p-5 sm:flex-row sm:items-start"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning text-white">
              <Glyph name="alert" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="reminder-heading" className="font-semibold text-warning-text">
                {dueSoon.length} tagihan perlu dibayar
              </h2>
              <ul className="mt-1 flex flex-col gap-1 text-sm">
                {dueSoon.map((b) => (
                  <li key={b.id} className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-medium">{b.title}</span>
                    <span className="text-ink-soft tabular-nums">
                      {formatDate(b.dueDate)} · {dueLabel(daysBetween(today, b.dueDate)).toLowerCase()} · {rupiah(b.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/tagihan"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-surface px-4 text-sm font-semibold text-warning-text transition-colors hover:bg-subtle"
            >
              Bayar sekarang
            </Link>
            <ReminderNotifier title={`${dueSoon.length} tagihan perlu dibayar`} body={dueSoon.map((b) => b.title).join(", ")} />
          </section>
        )}

        <section aria-label="Ringkasan bulan ini" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="hero flex flex-col justify-between gap-4 p-5 sm:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between">
              <p className="text-sm text-white/80">Total saldo</p>
              <Glyph name="wallet" className="size-5 text-white/70" />
            </div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{rupiah(totalBalance)}</p>
            <p className="text-xs text-white/75">
              {accounts.length} rekening{unpaid.length > 0 ? ` · ${rupiah(unpaidTotal)} tagihan belum lunas` : ""}
            </p>
          </div>

          <SummaryTile
            kind="income"
            label="Pemasukan"
            value={rupiah(totals.income)}
            valueClass="text-accent"
            hint={incomeChange === null ? periodLabel : <Trend pct={incomeChange} goodWhenUp />}
          />
          <SummaryTile
            kind="expense"
            label="Pengeluaran"
            value={rupiah(totals.expense)}
            valueClass="text-negative"
            hint={
              <>
                {expenseChange !== null && <Trend pct={expenseChange} />}
                <span>
                  {rupiah(dailyAverage)}/hari · proyeksi {rupiah(projection)}
                </span>
              </>
            }
          />
          <div className="card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-subtle-strong text-ink-soft">
                <Glyph name="scale" className="size-5" />
              </span>
              <p className="text-sm text-muted">Selisih bulan ini</p>
            </div>
            <p className={`text-2xl font-semibold tracking-tight tabular-nums ${net < 0 ? "text-negative" : ""}`}>
              {net < 0 ? "−" : "+"}
              {rupiah(Math.abs(net))}
            </p>
            {savingsRate !== null ? (
              <div className="flex flex-col gap-1.5">
                <Meter value={Math.max(0, savingsRate)} max={100} label={`Disisihkan ${savingsRate}% dari pemasukan`} tone={savingsRate < 0 ? "bg-negative" : "bg-brand"} />
                <p className="text-xs text-muted">
                  {savingsRate >= 0 ? `${savingsRate}% pemasukan tersisa` : "Pengeluaran melebihi pemasukan"}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted">Belum ada pemasukan bulan ini.</p>
            )}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          <section aria-labelledby="cashflow-heading" className="card lg:col-span-2">
            <CardHeader
              id="cashflow-heading"
              title="Arus kas"
              subtitle={`6 bulan sampai ${periodLabel}`}
              action={
                <div className="flex items-center gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-full bg-brand" />
                    Pemasukan
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-full bg-[#dc2626]" />
                    Pengeluaran
                  </span>
                </div>
              }
            />
            <div className="px-3 pb-4">
              <CashflowChart data={cashflow} />
            </div>
          </section>

          <section aria-labelledby="category-heading" className="card">
            <CardHeader id="category-heading" title="Pengeluaran per kategori" subtitle={periodLabel} action={<MoreLink href="/laporan">Detail</MoreLink>} />
            {spending.length === 0 ? (
              <Empty title="Belum ada pengeluaran bulan ini." />
            ) : (
              <div className="px-5 pb-5">
                <div className="relative">
                  <CategoryDonut data={spending} />
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xs text-muted">Total</span>
                    <span className="text-sm font-semibold tabular-nums">{rupiah(spendTotal)}</span>
                  </div>
                </div>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                  {spending.map((c) => (
                    <li key={c.name} className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 text-ink-soft">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="font-medium">{rupiah(c.value)}</span>
                        <span className="ml-2 inline-block w-9 text-right text-xs text-muted">{Math.round((c.value / spendTotal) * 100)}%</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section aria-labelledby="budget-heading" className="card">
            <CardHeader
              id="budget-heading"
              title="Budget bulan ini"
              subtitle={`${periodLabel}${overBudget > 0 ? ` · ${overBudget} lewat batas` : ""}`}
              action={<MoreLink href="/budget">Kelola</MoreLink>}
            />
            {budgetList.length === 0 ? (
              <Empty title="Belum ada budget bulan ini.">
                <Link href="/budget" className="font-medium text-accent hover:underline">
                  Buat batas pengeluaran
                </Link>
              </Empty>
            ) : (
              <div className="px-5 pb-3">
                <div className={`flex items-center gap-4 rounded-2xl p-4 ${PANEL[budgetState]}`}>
                  <Ring
                    value={budgetSpent}
                    max={budgetLimit}
                    tone={budgetState}
                    size="size-18"
                    track="stroke-surface"
                    label={`Semua budget: ${rupiah(budgetSpent)} dari ${rupiah(budgetLimit)}`}
                  >
                    {Math.round((budgetSpent / budgetLimit) * 100)}%
                  </Ring>
                  <div className="min-w-0 text-xs text-ink-soft tabular-nums">
                    <p>
                      {budgetLeft < 0 ? "Lewat" : "Sisa"} dari {rupiah(budgetLimit)}
                    </p>
                    <p className={`text-2xl font-semibold tracking-tight ${budgetLeft < 0 ? "text-negative" : "text-ink"}`}>
                      {rupiah(Math.abs(budgetLeft))}
                    </p>
                    <p>
                      {budgetLeft < 0
                        ? `Terpakai ${rupiah(budgetSpent)}`
                        : `±${rupiah(Math.floor(budgetLeft / daysLeft))}/hari · ${daysLeft} hari lagi`}
                    </p>
                  </div>
                </div>
                <ul className="mt-1 divide-y divide-line-soft">
                  {budgetList.slice(0, 5).map((b) => {
                    const pct = Math.round((b.spent / b.limit) * 100);
                    const tone = usageState(b.spent, b.limit);
                    return (
                      <li key={b.id} className="py-2.5">
                        <AmountRow
                          leading={
                            <Ring value={b.spent} max={b.limit} tone={tone} label={`${b.name}: ${pct}% terpakai`}>
                              <span className="text-[11px]">{pct}%</span>
                            </Ring>
                          }
                          title={b.name}
                          caption={`${rupiah(b.spent)} dari ${rupiah(b.limit)}`}
                          amount={Math.abs(b.limit - b.spent)}
                          status={tone === "over" ? "Lewat" : "Sisa"}
                          tone={tone}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="bills-heading" className="card">
            <CardHeader
              id="bills-heading"
              title="Tagihan mendatang"
              subtitle={unpaid.length > 0 ? `${unpaid.length} belum lunas · ${rupiah(unpaidTotal)}` : "Semua lunas"}
              action={<MoreLink href="/tagihan">Semua</MoreLink>}
            />
            {unpaid.length === 0 ? (
              <Empty title="Tidak ada tagihan yang belum lunas.">
                <Link href="/tagihan/baru" className="font-medium text-accent hover:underline">
                  Tambah tagihan
                </Link>
              </Empty>
            ) : (
              <ul className="flex flex-col px-3 pb-3">
                {unpaid.slice(0, 4).map((b) => {
                  const days = daysBetween(today, b.dueDate);
                  const tone = dueState(days);
                  return (
                    <li key={b.id}>
                      <Link href="/tagihan" className="block rounded-2xl px-2 py-2.5 transition-colors hover:bg-subtle">
                        <AmountRow
                          leading={<DateBadge date={b.dueDate} tone={tone} />}
                          title={b.title}
                          caption={
                            <>
                              <Glyph name={b.repeatMonthly ? "repeat" : "calendar"} className="size-3.5 shrink-0" />
                              {b.repeatMonthly ? "Bulanan" : "Sekali bayar"}
                            </>
                          }
                          amount={b.amount}
                          status={dueLabel(days)}
                          tone={tone}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="insight-heading" className="card flex flex-col">
            <CardHeader id="insight-heading" title="Catatan" />
            <ul className="flex flex-col gap-3 px-5 text-sm text-ink-soft">
              {insights.map((text) => (
                <li key={text} className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning-text">
                    <Glyph name="bulb" className="size-3.5" />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            {(recordedNow.length > 0 || comingUp.length > 0) && (
              <div className="mx-5 mt-4 mb-5 rounded-2xl bg-subtle p-4">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Glyph name="repeat" className="size-4 text-accent" />
                  Transaksi berulang bulan ini
                </p>
                <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                  {recordedNow.map((r) => (
                    <li key={r.id} className="flex justify-between gap-3">
                      <span className="truncate text-ink-soft">
                        {r.note} <span className="text-xs text-muted">· sudah dicatat</span>
                      </span>
                      <span className={`shrink-0 tabular-nums ${r.type === "income" ? "text-accent" : ""}`}>{signed(r.type, r.amount)}</span>
                    </li>
                  ))}
                  {comingUp.map((r) => (
                    <li key={r.id} className="flex justify-between gap-3">
                      <span className="truncate text-ink-soft">
                        {r.note} <span className="text-xs text-muted">· tgl {r.dayOfMonth}</span>
                      </span>
                      <span className="shrink-0 text-muted tabular-nums">{signed(r.type, r.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {recordedNow.length === 0 && comingUp.length === 0 && <div className="pb-5" />}
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section aria-labelledby="accounts-heading" className="card">
            <CardHeader id="accounts-heading" title="Rekening" subtitle="Klik untuk lihat mutasi" action={<MoreLink href="/rekening">Kelola</MoreLink>} />
            {accounts.length === 0 ? (
              <Empty title="Belum ada rekening." />
            ) : (
              <ul className="flex flex-col px-3 pb-3">
                {accounts.map((a) => (
                  <li key={a.id}>
                    <Link href={`/transaksi?akun=${a.id}`} className="flex items-center justify-between gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-subtle">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-accent">
                          <Glyph name="wallet" className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{a.name}</p>
                          <p className="text-xs text-muted">{ACCOUNT_TYPE_LABEL[a.type]}</p>
                        </div>
                      </div>
                      <p className={`shrink-0 font-semibold tabular-nums ${a.balance < 0 ? "text-negative" : ""}`}>{rupiah(a.balance)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="recent-heading" className="card lg:col-span-2">
            <CardHeader id="recent-heading" title="Transaksi terbaru" action={<MoreLink href="/transaksi">Lihat semua</MoreLink>} />
            {recent.length === 0 ? (
              <Empty title="Belum ada transaksi.">
                <Link href="/transaksi/baru" className="font-medium text-accent hover:underline">
                  Catat transaksi pertama
                </Link>
              </Empty>
            ) : (
              <ul className="flex flex-col px-3 pb-3">
                {recent.map((t) => {
                  const title = t.note || (t.kind === "transfer" ? "Transfer" : t.categoryName) || "Transaksi";
                  const tone = t.kind === "income" ? "text-accent" : t.kind === "expense" ? "text-negative" : "";
                  return (
                    <li key={t.id}>
                      <Link href={`/transaksi/${t.id}`} className="flex items-center justify-between gap-4 rounded-2xl px-2 py-2.5 transition-colors hover:bg-subtle">
                        <div className="flex min-w-0 items-center gap-3">
                          <IconBubble kind={t.kind} />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{title}</p>
                            <p className="truncate text-xs text-muted">
                              {t.kind !== "transfer" && t.note ? `${t.categoryName} · ` : ""}
                              {formatDate(t.date)}
                            </p>
                          </div>
                        </div>
                        <p className={`shrink-0 font-semibold tabular-nums ${tone}`}>{signed(t.kind, t.amount)}</p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>
    </AppShell>
  );
}

function SummaryTile({ kind, label, value, valueClass, hint }: { kind: Kind; label: string; value: string; valueClass: string; hint: ReactNode }) {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <IconBubble kind={kind} size="size-9" />
        <p className="text-sm text-muted">{label}</p>
      </div>
      <p className={`text-2xl font-semibold tracking-tight tabular-nums ${valueClass}`}>{value}</p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">{hint}</div>
    </div>
  );
}

/** Change against the same days last month. Expense going up is bad, income going up is good. */
function Trend({ pct, goodWhenUp = false }: { pct: number; goodWhenUp?: boolean }) {
  const good = pct === 0 ? null : pct > 0 === goodWhenUp;
  const tone = good === null ? "bg-subtle-strong text-ink-soft" : good ? "bg-brand-soft text-accent" : "bg-negative-soft text-negative";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium tabular-nums ${tone}`} title="Dibanding periode yang sama bulan lalu">
      {pct > 0 ? "▲" : pct < 0 ? "▼" : "="} {Math.abs(pct)}%
      <span className="sr-only"> dibanding periode yang sama bulan lalu</span>
    </span>
  );
}
