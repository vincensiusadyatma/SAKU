import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { CashflowChart } from "@/components/dashboard/charts-lazy";
import { CardHeader, Empty, Glyph, IconBubble, Meter, PageHeader } from "@/components/finance-ui";
import { LinkLabel } from "@/components/link-label";
import { formatDate, todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { materializeRecurring } from "@/lib/recurring";
import { buildReport, reportPresets, reportRange } from "@/lib/report";
import { requireUser } from "@/lib/session";

const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayIso();
  const { from, to } = reportRange(sp.dari, sp.sampai, today);
  const presets = reportPresets(today);

  await materializeRecurring(user.id, today);
  const report = await buildReport(user.id, from, to, today);
  const { days, totals, savingsRate, expenseByCategory, incomeByCategory, largest, trend, notes } = report;
  const prevTotals = report.previous;
  const prevFrom = report.previous.from;
  const prevTo = report.previous.to;
  const range = `dari=${from}&sampai=${to}`;

  return (
    <AppShell username={user.username} active="Laporan">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Laporan" subtitle={`${formatDate(from)} – ${formatDate(to)} · ${days} hari`}>
          <a
            href={`/transaksi/export?${range}`}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Glyph name="download" className="size-4" />
            Export CSV
          </a>
        </PageHeader>

        <section aria-label="Pilih periode" className="card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Periode cepat" className="flex flex-wrap gap-2">
            {presets.map((p) => {
              const active = p.from === from && p.to === to;
              return (
                <Link
                  key={p.label}
                  href={`/laporan?dari=${p.from}&sampai=${p.to}`}
                  aria-current={active ? "true" : undefined}
                  className={`inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors ${
                    active ? "bg-brand text-white" : "bg-subtle-strong text-ink-soft hover:bg-brand-soft hover:text-accent"
                  }`}
                >
                  <LinkLabel>{p.label}</LinkLabel>
                </Link>
              );
            })}
          </nav>
          <form method="get" className="flex flex-wrap items-center gap-2">
            <label htmlFor="report-from" className="sr-only">
              Dari
            </label>
            <input
              id="report-from"
              type="date"
              name="dari"
              defaultValue={from}
              required
              className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand"
            />
            <span aria-hidden="true" className="text-muted">
              –
            </span>
            <label htmlFor="report-to" className="sr-only">
              Sampai
            </label>
            <input
              id="report-to"
              type="date"
              name="sampai"
              defaultValue={to}
              required
              className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand"
            />
            <button type="submit" className="h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong">
              Tampilkan
            </button>
          </form>
        </section>

        <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportTile kind="income" label="Pemasukan" value={totals.income} previous={prevTotals.income} goodWhenUp tone="text-accent" />
          <ReportTile kind="expense" label="Pengeluaran" value={totals.expense} previous={prevTotals.expense} tone="text-negative" />
          <div className="hero flex flex-col gap-3 p-5">
            <p className="text-sm text-white/80">Selisih</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {totals.net < 0 ? "−" : "+"}
              {rupiah(Math.abs(totals.net))}
            </p>
            <p className="text-xs text-white/75">
              {savingsRate === null ? "Belum ada pemasukan" : savingsRate >= 0 ? `${savingsRate}% pemasukan tersisa` : "Pengeluaran melebihi pemasukan"}
            </p>
          </div>
          <div className="card flex flex-col gap-3 p-5">
            <p className="text-sm text-muted">Rata-rata pengeluaran</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">{rupiah(report.dailyAverage)}</p>
            <p className="text-xs text-muted">per hari · {rupiah(Math.round((totals.expense / days) * 30))} per 30 hari</p>
          </div>
        </section>
        <p className="-mt-3 px-1 text-xs text-muted">
          Perbandingan dengan {days} hari sebelumnya ({formatDate(prevFrom)} – {formatDate(prevTo)}).
        </p>

        <div className="grid gap-6 lg:grid-cols-2">
          <CategorySection title="Pengeluaran per kategori" items={expenseByCategory} total={totals.expense} tone="bg-negative" range={range} />
          <CategorySection title="Pemasukan per kategori" items={incomeByCategory} total={totals.income} tone="bg-brand" range={range} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section aria-labelledby="trend-heading" className="card lg:col-span-2">
            <CardHeader id="trend-heading" title="Arus kas" subtitle={`6 bulan sampai ${report.endMonthLabel}`} />
            <div className="px-3 pb-4">
              <CashflowChart data={trend} />
            </div>
          </section>

          <div className="flex flex-col gap-6">
            <section aria-labelledby="notes-heading" className="card pb-5">
              <CardHeader id="notes-heading" title="Catatan" subtitle={report.endMonthLabel} />
              <ul className="flex flex-col gap-3 px-5 text-sm text-ink-soft">
                {notes.map((text) => (
                  <li key={text} className="flex gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning-text">
                      <Glyph name="bulb" className="size-3.5" />
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="largest-heading" className="card">
              <CardHeader id="largest-heading" title="Pengeluaran terbesar" subtitle="Di periode ini" />
              {largest.length === 0 ? (
                <Empty title="Belum ada pengeluaran." />
              ) : (
                <ol className="flex flex-col px-3 pb-3">
                  {largest.map((t, i) => (
                    <li key={t.id}>
                      <Link href={`/transaksi/${t.id}`} className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-subtle">
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="w-4 text-sm font-semibold text-faint tabular-nums">{i + 1}</span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{t.note || t.categoryName}</span>
                            <span className="block text-xs text-muted">
                              {t.categoryName} · {formatDate(t.date)}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-negative tabular-nums">{rupiah(t.amount)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      </main>
    </AppShell>
  );
}

function ReportTile({
  kind,
  label,
  value,
  previous,
  tone,
  goodWhenUp = false,
}: {
  kind: "income" | "expense";
  label: string;
  value: number;
  previous: number;
  tone: string;
  goodWhenUp?: boolean;
}) {
  const pct = change(value, previous);
  const good = pct === null || pct === 0 ? null : pct > 0 === goodWhenUp;
  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <IconBubble kind={kind} size="size-9" />
        <p className="text-sm text-muted">{label}</p>
      </div>
      <p className={`text-2xl font-semibold tracking-tight tabular-nums ${tone}`}>{rupiah(value)}</p>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
        {pct !== null && (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium tabular-nums ${
              good === null ? "bg-subtle-strong text-ink-soft" : good ? "bg-brand-soft text-accent" : "bg-negative-soft text-negative"
            }`}
          >
            {pct > 0 ? "▲" : pct < 0 ? "▼" : "="} {Math.abs(pct)}%
          </span>
        )}
        <span>sebelumnya {rupiah(previous)}</span>
      </p>
    </div>
  );
}

function CategorySection({
  title,
  items,
  total,
  tone,
  range,
}: {
  title: string;
  items: { id: number; name: string; value: number }[];
  total: number;
  tone: string;
  range: string;
}) {
  return (
    <section aria-label={title} className="card">
      <CardHeader title={title} subtitle={items.length > 0 ? `${items.length} kategori · klik untuk lihat transaksi` : undefined} />
      {items.length === 0 ? (
        <Empty title="Belum ada data di periode ini." />
      ) : (
        <ul className="flex flex-col px-3 pb-3">
          {items.map((c) => {
            const share = total > 0 ? Math.round((c.value / total) * 100) : 0;
            return (
              <li key={c.id}>
                <Link href={`/transaksi?kategori=${c.id}&${range}`} className="flex flex-col gap-2 rounded-2xl px-3 py-2.5 transition-colors hover:bg-subtle">
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="shrink-0 tabular-nums">
                      {rupiah(c.value)} <span className="inline-block w-10 text-right text-xs text-muted">{share}%</span>
                    </span>
                  </span>
                  <Meter value={c.value} max={total} label={`${c.name}: ${share}%`} tone={tone} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
