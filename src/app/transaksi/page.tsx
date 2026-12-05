import { and, count, desc, eq, gte, inArray, isNotNull, isNull, like, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "next/link";
import { deleteTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph, IconBubble, KindBadge, signed, type Kind } from "@/components/finance-ui";
import { Pagination } from "@/components/pagination";
import { DeleteTransactionForm } from "@/components/transaction-form";
import { db } from "@/db";
import { accounts, categories, tags, transactions, transactionTags } from "@/db/schema";
import { formatDate, todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, withBalances } from "@/lib/ledger-sql";
import { pageInfo, pageParam, PAGE_SIZE } from "@/lib/pagination";
import { materializeRecurring } from "@/lib/recurring";
import { requireUser } from "@/lib/session";
import { tagsByTransaction } from "@/lib/tags";

const KINDS = ["income", "expense", "transfer"] as const;

type SearchParams = { dari?: string; sampai?: string; kind?: string; q?: string; tag?: string; page?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;
  await materializeRecurring(user.id, todayIso());

  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
  let dari = isDate(sp.dari ?? "") ? (sp.dari as string) : "";
  let sampai = isDate(sp.sampai ?? "") ? (sp.sampai as string) : "";
  if (dari && sampai && dari > sampai) [dari, sampai] = [sampai, dari];
  const kind = (KINDS as readonly string[]).includes(sp.kind ?? "") ? (sp.kind as Kind) : "";
  // % and _ are LIKE wildcards. Dropping them makes the search match the text literally.
  const q = (sp.q ?? "").trim().slice(0, 50).replace(/[%_]/g, "");
  const tag = (sp.tag ?? "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 24);

  // Filters run in SQL, so only one page of rows is read.
  const dateCond = and(
    dari ? gte(transactions.date, dari) : undefined,
    sampai ? lte(transactions.date, sampai) : undefined,
  );
  const tagCond = tag
    ? inArray(
        transactions.id,
        db
          .select({ id: transactionTags.transactionId })
          .from(transactionTags)
          .innerJoin(tags, eq(transactionTags.tagId, tags.id))
          .where(eq(tags.name, tag)),
      )
    : undefined;
  const kindCond =
    kind === "transfer"
      ? isNotNull(transactions.toAccountId)
      : kind === "income" || kind === "expense"
        ? and(isNull(transactions.toAccountId), eq(categories.type, kind))
        : undefined;
  const searchCond = q ? or(like(transactions.note, `%${q}%`), like(categories.name, `%${q}%`)) : undefined;
  const filterCond = and(eq(transactions.userId, user.id), dateCond, kindCond, searchCond, tagCond);

  const [totalRow] = await db
    .select({ total: count() })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(filterCond);
  const total = totalRow?.total ?? 0;
  const info = pageInfo(total, pageParam(sp.page));

  const toAccount = alias(accounts, "to_account");
  const pageRows = (await db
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
    .where(filterCond)
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(PAGE_SIZE)
    .offset(info.offset)).map((r) => ({
      ...r,
      kind: (r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense") as Kind,
    }));
  const pageTags = await tagsByTransaction(user.id, pageRows.map((r) => r.id));

  // Summary follows the date filter only. Transfers are excluded from income and expense.
  // mapWith(Number): Postgres returns sum() as a string, so convert it here.
  const [totals] = await db
    .select({
      income: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'income' then ${transactions.amount} end), 0)`.mapWith(Number),
      expense: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'expense' then ${transactions.amount} end), 0)`.mapWith(Number),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, user.id), dateCond));
  const income = totals?.income ?? 0;
  const expense = totals?.expense ?? 0;
  const net = income - expense;

  // Balances always use every transaction, whatever the filter.
  const balances = withBalances(await loadAccounts(user.id), await accountDeltas(user.id));
  const totalBalance = balances.reduce((sum, a) => sum + a.balance, 0);

  const isFiltered = Boolean(dari || sampai || kind || q || tag);

  const rangeParams = new URLSearchParams();
  if (dari) rangeParams.set("dari", dari);
  if (sampai) rangeParams.set("sampai", sampai);

  const pageHref = (p: number) => {
    const params = new URLSearchParams(rangeParams);
    if (kind) params.set("kind", kind);
    if (q) params.set("q", q);
    if (tag) params.set("tag", tag);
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
            {isFiltered && (dari || sampai) && (
              <p className="text-sm text-slate-500">
                Periode {dari ? formatDate(dari) : "awal"} – {sampai ? formatDate(sampai) : "sekarang"}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={`/transaksi/export${rangeParams.size ? `?${rangeParams}` : `?month=${todayIso().slice(0, 7)}`}`}
              className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
            >
              Export CSV
            </a>
            <Link
              href="/transaksi/baru"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/20 transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c]"
            >
              <Glyph name="plus" className="size-4" />
              Tambah
            </Link>
          </div>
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
          {balances.length === 0 ? (
            <Empty title="Belum ada rekening" />
          ) : (
            <ul className="flex flex-col divide-y divide-slate-100">
              {balances.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-full bg-[#e6f4ef] text-[#007a5c]">
                      <Glyph name="wallet" className="size-4" />
                    </span>
                    <span className="font-medium">{a.name}</span>
                    {a.balance < 0 && (
                      <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">Saldo minus</span>
                    )}
                  </span>
                  <span className={`font-semibold tabular-nums ${a.balance < 0 ? "text-red-700" : ""}`}>{rupiah(a.balance)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="list-heading" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="list-heading" className="font-semibold">
                Riwayat transaksi
              </h2>
              <p className="text-xs text-slate-500">{total} transaksi</p>
            </div>
            <form method="get" action="/transaksi" className="grid gap-2 sm:grid-cols-[auto_auto_auto_1fr_8rem_auto]">
              <input
                type="date"
                name="dari"
                defaultValue={dari}
                aria-label="Dari tanggal"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]"
              />
              <input
                type="date"
                name="sampai"
                defaultValue={sampai}
                aria-label="Sampai tanggal"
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
              <input
                type="text"
                name="tag"
                defaultValue={tag}
                placeholder="Tag"
                aria-label="Tag"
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

          {/* Phones get cards. The table is for wider screens only, so nothing has to scroll sideways. */}
          {pageRows.length === 0 ? (
            <div className="sm:hidden">
              {isFiltered ? (
                <Empty title="Tidak ada transaksi yang cocok">Coba ubah tanggal, jenis, atau kata pencarian.</Empty>
              ) : (
                <Empty title="Belum ada transaksi">Tekan “Tambah” untuk mulai mencatat.</Empty>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 sm:hidden">
              {pageRows.map((t) => {
                const isTransfer = t.kind === "transfer";
                const amountClass = t.kind === "income" ? "text-[#007a5c]" : t.kind === "expense" ? "text-red-700" : "text-slate-800";
                return (
                  <li key={t.id} className="flex flex-col gap-3 px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <IconBubble kind={t.kind} size="size-9" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{t.note || (isTransfer ? "Transfer" : t.categoryName)}</p>
                          <p className="truncate text-xs text-slate-500">
                            {formatDate(t.date)} · {isTransfer ? `${t.accountName} → ${t.toAccountName}` : t.accountName}
                          </p>
                          {pageTags.get(t.id)?.map((name) => (
                            <span key={name} className="mr-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                              #{name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className={`shrink-0 font-semibold tabular-nums ${amountClass}`}>{signed(t.kind, t.amount)}</p>
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/transaksi/${t.id}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
                      >
                        <Glyph name="pencil" className="size-4" />
                        Edit
                      </Link>
                      <DeleteTransactionForm action={deleteTransaction.bind(null, t.id)} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="hidden overflow-x-auto sm:block">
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
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">{formatDate(t.date)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <IconBubble kind={t.kind} size="size-8" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{t.note || (isTransfer ? "Transfer" : t.categoryName)}</span>
                            {!isTransfer && t.note && <span className="block text-xs text-slate-500">{t.categoryName}</span>}
                            {pageTags.get(t.id)?.map((name) => (
                              <span key={name} className="mr-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                #{name}
                              </span>
                            ))}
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
                            className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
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
                        <Empty title="Tidak ada transaksi yang cocok">Coba ubah tanggal, jenis, atau kata pencarian.</Empty>
                      ) : (
                        <Empty title="Belum ada transaksi">Tekan “Tambah” untuk mulai mencatat.</Empty>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination page={info.page} pages={info.pages} href={pageHref} />
        </section>
      </main>
    </AppShell>
  );
}
