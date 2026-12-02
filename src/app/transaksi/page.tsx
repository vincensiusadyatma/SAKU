import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import Link from "next/link";
import { deleteTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph, IconBubble, KindBadge, signed, type Kind } from "@/components/finance-ui";
import { DeleteTransactionForm } from "@/components/transaction-form";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { rupiah } from "@/lib/format";
import { requireUser } from "@/lib/session";

const PAGE_SIZE = 10;
const KINDS = ["income", "expense", "transfer"] as const;

const fmtDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

type SearchParams = { month?: string; kind?: string; q?: string; page?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;

  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? (sp.month as string) : "";
  const kind = (KINDS as readonly string[]).includes(sp.kind ?? "") ? (sp.kind as Kind) : "";
  const q = (sp.q ?? "").trim().slice(0, 50);
  const pageNo = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const toAccount = alias(accounts, "to_account");
  const rows = db
    .select({
      id: transactions.id,
      date: transactions.date,
      amount: transactions.amount,
      note: transactions.note,
      accountId: transactions.accountId,
      toAccountId: transactions.toAccountId,
      accountName: accounts.name,
      toAccountName: toAccount.name,
      categoryName: categories.name,
      categoryType: categories.type,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(toAccount, eq(transactions.toAccountId, toAccount.id))
    .orderBy(desc(transactions.date), desc(transactions.id))
    .all()
    .map((r) => ({
      ...r,
      kind: (r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense") as Kind,
    }));

  const accountRows = db
    .select({ id: accounts.id, name: accounts.name, initialBalance: accounts.initialBalance })
    .from(accounts)
    .orderBy(asc(accounts.name))
    .all();

  // Balances always use all transactions, whatever the filter.
  const balances = new Map(accountRows.map((a) => [a.id, a.initialBalance]));
  const shift = (id: number, delta: number) => balances.set(id, (balances.get(id) ?? 0) + delta);
  for (const r of rows) {
    if (r.kind === "transfer" && r.toAccountId !== null) {
      shift(r.accountId, -r.amount);
      shift(r.toAccountId, r.amount);
    } else if (r.kind === "income") {
      shift(r.accountId, r.amount);
    } else if (r.kind === "expense") {
      shift(r.accountId, -r.amount);
    }
  }
  const totalBalance = [...balances.values()].reduce((sum, v) => sum + v, 0);

  // Summary and list follow the month filter. Transfers are excluded from income and expense totals.
  const periodRows = month ? rows.filter((r) => r.date.startsWith(month)) : rows;
  const income = periodRows.filter((r) => r.kind === "income").reduce((sum, r) => sum + r.amount, 0);
  const expense = periodRows.filter((r) => r.kind === "expense").reduce((sum, r) => sum + r.amount, 0);
  const net = income - expense;

  // shortcut: filter and paginate in memory. Move to SQL LIMIT/OFFSET when rows reach thousands.
  const needle = q.toLowerCase();
  const filtered = periodRows.filter(
    (r) =>
      (!kind || r.kind === kind) &&
      (!needle || `${r.note ?? ""} ${r.categoryName ?? ""}`.toLowerCase().includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(pageNo, pages);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const isFiltered = Boolean(month || kind || q);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (month) params.set("month", month);
    if (kind) params.set("kind", kind);
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/transaksi?${qs}` : "/transaksi";
  };

  return (
    <AppShell username={user.username} active="Transaksi">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Transaksi</h1>
            {month && <p className="text-sm text-slate-500">Periode {month}</p>}
          </div>
          <Link
            href="/transaksi/baru"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/20 transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c]"
          >
            <Glyph name="plus" className="size-4" />
            Tambah
          </Link>
        </header>

        <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#cdeedd] bg-white p-5">
            <div className="flex items-center gap-3">
              <IconBubble kind="income" size="size-9" />
              <p className="text-sm text-slate-600">Pemasukan</p>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-[#007a5c] tabular-nums">{rupiah(income)}</p>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-[#f7d4cf] bg-white p-5">
            <div className="flex items-center gap-3">
              <IconBubble kind="expense" size="size-9" />
              <p className="text-sm text-slate-600">Pengeluaran</p>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-red-700 tabular-nums">{rupiah(expense)}</p>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-[#007a5c] p-5 text-white shadow-lg shadow-[#007a5c]/20">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-white/15">
                <Glyph name="scale" className="size-5" />
              </span>
              <p className="text-sm text-[#d5f3e6]">Selisih</p>
            </div>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {net < 0 ? "−" : ""}
              {rupiah(Math.abs(net))}
            </p>
          </div>
        </section>

        <section aria-labelledby="balance-heading" className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="balance-heading" className="font-semibold">
              Saldo rekening
            </h2>
            <p className="text-sm font-medium tabular-nums text-slate-800">{rupiah(totalBalance)}</p>
          </div>
          {accountRows.length === 0 ? (
            <Empty title="Belum ada rekening" />
          ) : (
            <ul className="flex flex-col divide-y divide-slate-100">
              {accountRows.map((a) => {
                const balance = balances.get(a.id) ?? 0;
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-[#e6f4ef] text-[#007a5c]">
                        <Glyph name="wallet" className="size-4" />
                      </span>
                      <span className="font-medium">{a.name}</span>
                      {balance < 0 && (
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">Saldo minus</span>
                      )}
                    </span>
                    <span className={`font-semibold tabular-nums ${balance < 0 ? "text-red-700" : ""}`}>{rupiah(balance)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="list-heading" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="list-heading" className="font-semibold">
                Riwayat transaksi
              </h2>
              <p className="text-xs text-slate-500">{filtered.length} transaksi</p>
            </div>
            <form method="get" action="/transaksi" className="grid gap-2 sm:grid-cols-[auto_auto_1fr_auto]">
              <input
                type="month"
                name="month"
                defaultValue={month}
                aria-label="Bulan"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]"
              />
              <select
                name="kind"
                defaultValue={kind}
                aria-label="Jenis"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]"
              >
                <option value="">Semua jenis</option>
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
                <option value="transfer">Transfer</option>
              </select>
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Cari keterangan atau kategori"
                aria-label="Cari"
                className="h-10 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-slate-800 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700"
                >
                  Terapkan
                </button>
                {isFiltered && (
                  <Link
                    href="/transaksi"
                    className="flex h-10 items-center rounded-xl px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
                  >
                    Reset
                  </Link>
                )}
              </div>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Tanggal</th>
                  <th scope="col" className="px-5 py-3 font-medium">Keterangan</th>
                  <th scope="col" className="px-5 py-3 font-medium">Jenis</th>
                  <th scope="col" className="px-5 py-3 font-medium">Rekening</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Jumlah</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.map((t) => {
                  const isTransfer = t.kind === "transfer";
                  const amountClass = t.kind === "income" ? "text-[#007a5c]" : t.kind === "expense" ? "text-red-700" : "text-slate-800";
                  return (
                    <tr key={t.id} className="transition-colors hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">{fmtDate(t.date)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <IconBubble kind={t.kind} size="size-8" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{t.note || (isTransfer ? "Transfer" : t.categoryName)}</span>
                            {!isTransfer && t.note && <span className="block text-xs text-slate-500">{t.categoryName}</span>}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <KindBadge kind={t.kind} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        {isTransfer ? (
                          <span className="flex items-center gap-1.5 text-slate-600">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs">{t.accountName}</span>
                            <Glyph name="transfer" className="size-3.5 text-slate-400" />
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs">{t.toAccountName}</span>
                          </span>
                        ) : (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t.accountName}</span>
                        )}
                      </td>
                      <td className={`whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums ${amountClass}`}>
                        {signed(t.kind, t.amount)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/transaksi/${t.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
                          >
                            <Glyph name="pencil" className="size-4" />
                            Edit
                          </Link>
                          <DeleteTransactionForm action={deleteTransaction.bind(null, t.id)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {pageRows.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      {isFiltered ? (
                        <Empty title="Tidak ada transaksi yang cocok">Coba ubah bulan, jenis, atau kata pencarian.</Empty>
                      ) : (
                        <Empty title="Belum ada transaksi">Tekan “Tambah” untuk mulai mencatat.</Empty>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <nav aria-label="Halaman" className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-sm">
              {current > 1 ? (
                <Link href={pageHref(current - 1)} className="rounded-lg px-3 py-2 font-medium text-[#007a5c] hover:bg-[#e6f4ef]">
                  ← Sebelumnya
                </Link>
              ) : (
                <span className="px-3 py-2 text-slate-400">← Sebelumnya</span>
              )}
              <span className="text-slate-500">
                Halaman {current} dari {pages}
              </span>
              {current < pages ? (
                <Link href={pageHref(current + 1)} className="rounded-lg px-3 py-2 font-medium text-[#007a5c] hover:bg-[#e6f4ef]">
                  Berikutnya →
                </Link>
              ) : (
                <span className="px-3 py-2 text-slate-400">Berikutnya →</span>
              )}
            </nav>
          )}
        </section>
      </main>
    </AppShell>
  );
}
