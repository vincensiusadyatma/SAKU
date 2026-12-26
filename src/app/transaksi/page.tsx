import { and, count, desc, eq, gte, inArray, isNotNull, isNull, like, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "next/link";
import { deleteTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph, IconBubble, KindBadge, PageHeader, signed, type Kind } from "@/components/finance-ui";
import { LinkLabel } from "@/components/link-label";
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
import { getFormOptions } from "@/lib/transaction-options";

const KINDS = ["income", "expense", "transfer"] as const;

type SearchParams = { dari?: string; sampai?: string; kind?: string; q?: string; tag?: string; akun?: string; kategori?: string; page?: string };

const idParam = (v?: string) => (/^\d{1,9}$/.test(v ?? "") && Number(v) > 0 ? Number(v) : 0);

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
  const akun = idParam(sp.akun);
  const kategori = idParam(sp.kategori);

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
  // Account filter: money out of it and transfers into it, so the list reads as the account's statement.
  const accountCond = akun ? or(eq(transactions.accountId, akun), eq(transactions.toAccountId, akun)) : undefined;
  const categoryCond = kategori ? eq(transactions.categoryId, kategori) : undefined;
  const filterCond = and(eq(transactions.userId, user.id), dateCond, kindCond, searchCond, tagCond, accountCond, categoryCond);

  // Independent reads run together, so the page waits for the slowest query instead of the sum of all.
  const [[totalRow], [totals], accountRows, deltas, { categories: categoryOptions }] = await Promise.all([
    db
      .select({ total: count() })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(filterCond),
    // Summary follows the date, account and category filters. Transfers are excluded from income and expense.
    // mapWith(Number): Postgres returns sum() as a string, so convert it here.
    db
      .select({
        income: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'income' then ${transactions.amount} end), 0)`.mapWith(Number),
        expense: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'expense' then ${transactions.amount} end), 0)`.mapWith(Number),
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(and(eq(transactions.userId, user.id), dateCond, accountCond, categoryCond)),
    // Balances always use every transaction, whatever the filter.
    loadAccounts(user.id),
    accountDeltas(user.id),
    getFormOptions(user.id),
  ]);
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

  const income = totals?.income ?? 0;
  const expense = totals?.expense ?? 0;
  const net = income - expense;

  const balances = withBalances(accountRows, deltas);
  const totalBalance = balances.reduce((sum, a) => sum + a.balance, 0);

  const filterAccount = balances.find((a) => a.id === akun);
  const filterCategory = categoryOptions.find((c) => c.id === kategori);
  const isFiltered = Boolean(dari || sampai || kind || q || tag || akun || kategori);

  const rangeParams = new URLSearchParams();
  if (dari) rangeParams.set("dari", dari);
  if (sampai) rangeParams.set("sampai", sampai);

  const pageHref = (p: number) => {
    const params = new URLSearchParams(rangeParams);
    if (kind) params.set("kind", kind);
    if (q) params.set("q", q);
    if (tag) params.set("tag", tag);
    if (akun) params.set("akun", String(akun));
    if (kategori) params.set("kategori", String(kategori));
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/transaksi?${qs}` : "/transaksi";
  };

  const field =
    "h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-sm placeholder:text-faint focus-visible:outline-2 focus-visible:outline-brand";
  const subtitle = [
    filterAccount && `Rekening ${filterAccount.name}`,
    filterCategory && `Kategori ${filterCategory.name}`,
    (dari || sampai) && `${dari ? formatDate(dari) : "awal"} – ${sampai ? formatDate(sampai) : "sekarang"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <AppShell username={user.username} active="Transaksi">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title={filterAccount ? `Mutasi ${filterAccount.name}` : "Transaksi"} subtitle={subtitle || `${total} transaksi tercatat`}>
          <a
            href={`/transaksi/export${rangeParams.size ? `?${rangeParams}` : `?month=${todayIso().slice(0, 7)}`}`}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Glyph name="download" className="size-4" />
            Export CSV
          </a>
          <Link
            href="/transaksi/baru"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-lg shadow-brand/25 transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Glyph name="plus" className="size-4" />
            Tambah
          </Link>
        </PageHeader>

        <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-3">
          <div className="card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <IconBubble kind="income" size="size-9" />
              <p className="text-sm text-muted">Pemasukan</p>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-accent tabular-nums">{rupiah(income)}</p>
          </div>
          <div className="card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <IconBubble kind="expense" size="size-9" />
              <p className="text-sm text-muted">Pengeluaran</p>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-negative tabular-nums">{rupiah(expense)}</p>
          </div>
          <div className="hero flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/15">
                <Glyph name={filterAccount ? "wallet" : "scale"} className="size-5" />
              </span>
              <p className="text-sm text-white/80">{filterAccount ? "Saldo rekening" : "Selisih"}</p>
            </div>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {filterAccount ? (
                rupiah(filterAccount.balance)
              ) : (
                <>
                  {net < 0 ? "−" : "+"}
                  {rupiah(Math.abs(net))}
                </>
              )}
            </p>
          </div>
        </section>

        {!filterAccount && balances.length > 0 && (
          <section aria-labelledby="balance-heading" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4 px-1">
              <h2 id="balance-heading" className="font-semibold">
                Saldo rekening
              </h2>
              <p className="text-sm font-medium tabular-nums text-ink-soft">{rupiah(totalBalance)}</p>
            </div>
            <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
              {balances.map((a) => (
                <li key={a.id} className="w-56 shrink-0 snap-start sm:w-auto">
                  <Link
                    href={`/transaksi?akun=${a.id}`}
                    className="card flex flex-col gap-2 p-4 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <span className="flex items-center gap-2 text-sm text-muted">
                      <Glyph name="wallet" className="size-4 text-accent" />
                      <span className="truncate">
                        <LinkLabel>{a.name}</LinkLabel>
                      </span>
                    </span>
                    <span className={`text-lg font-semibold tabular-nums ${a.balance < 0 ? "text-negative" : ""}`}>{rupiah(a.balance)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="list-heading" className="card">
          <div className="flex flex-col gap-4 border-b border-line px-5 py-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="list-heading" className="font-semibold">
                Riwayat transaksi
              </h2>
              <p className="text-xs text-muted">{total} transaksi</p>
            </div>
            <form method="get" action="/transaksi" className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input type="search" name="q" defaultValue={q} placeholder="Cari keterangan atau kategori" aria-label="Cari" className={`${field} flex-1`} />
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Terapkan
                </button>
                {isFiltered && (
                  <Link
                    href="/transaksi"
                    className="flex h-11 shrink-0 items-center rounded-xl px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-subtle-strong"
                  >
                    <LinkLabel>Reset</LinkLabel>
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                <input type="date" name="dari" defaultValue={dari} aria-label="Dari tanggal" className={field} />
                <input type="date" name="sampai" defaultValue={sampai} aria-label="Sampai tanggal" className={field} />
                <select name="kind" defaultValue={kind} aria-label="Jenis" className={field}>
                  <option value="">Semua jenis</option>
                  <option value="income">Pemasukan</option>
                  <option value="expense">Pengeluaran</option>
                  <option value="transfer">Transfer</option>
                </select>
                <select name="akun" defaultValue={akun || ""} aria-label="Rekening" className={field}>
                  <option value="">Semua rekening</option>
                  {balances.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <select name="kategori" defaultValue={kategori || ""} aria-label="Kategori" className={field}>
                  <option value="">Semua kategori</option>
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.type === "income" ? "masuk" : "keluar"})
                    </option>
                  ))}
                </select>
                <input type="text" name="tag" defaultValue={tag} placeholder="Tag" aria-label="Tag" className={field} />
              </div>
            </form>
          </div>

          {/* Phones get cards. The table is for wider screens only, so nothing has to scroll sideways. */}
          {pageRows.length === 0 ? (
            <div className="sm:hidden">
              {isFiltered ? (
                <Empty title="Tidak ada transaksi yang cocok">Coba ubah tanggal, jenis, rekening, atau kata pencarian.</Empty>
              ) : (
                <Empty title="Belum ada transaksi">Tekan “Tambah” untuk mulai mencatat.</Empty>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-line-soft sm:hidden">
              {pageRows.map((t) => {
                const isTransfer = t.kind === "transfer";
                const amountClass = t.kind === "income" ? "text-accent" : t.kind === "expense" ? "text-negative" : "text-ink";
                return (
                  <li key={t.id} className="flex flex-col gap-3 px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <IconBubble kind={t.kind} size="size-9" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{t.note || (isTransfer ? "Transfer" : t.categoryName)}</p>
                          <p className="truncate text-xs text-muted">
                            {formatDate(t.date)} · {isTransfer ? `${t.accountName} → ${t.toAccountName}` : t.accountName}
                          </p>
                          {pageTags.get(t.id)?.map((name) => (
                            <span key={name} className="mr-1 inline-block rounded-full bg-subtle-strong px-2 py-0.5 text-[11px] text-ink-soft">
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
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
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
              <thead className="bg-subtle text-left text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Tanggal</th>
                  <th scope="col" className="px-5 py-3 font-medium">Keterangan</th>
                  <th scope="col" className="px-5 py-3 font-medium">Jenis</th>
                  <th scope="col" className="px-5 py-3 font-medium">Rekening</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Jumlah</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pageRows.map((t) => {
                  const isTransfer = t.kind === "transfer";
                  const amountClass = t.kind === "income" ? "text-accent" : t.kind === "expense" ? "text-negative" : "text-ink";
                  return (
                    <tr key={t.id} className="transition-colors hover:bg-subtle">
                      <td className="whitespace-nowrap px-5 py-3 text-ink-soft">{formatDate(t.date)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <IconBubble kind={t.kind} size="size-8" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{t.note || (isTransfer ? "Transfer" : t.categoryName)}</span>
                            {!isTransfer && t.note && <span className="block text-xs text-muted">{t.categoryName}</span>}
                            {pageTags.get(t.id)?.map((name) => (
                              <span key={name} className="mr-1 inline-block rounded-full bg-subtle-strong px-2 py-0.5 text-[11px] text-ink-soft">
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
                          <span className="flex items-center gap-1.5 text-ink-soft">
                            <span className="rounded-md bg-subtle-strong px-2 py-0.5 text-xs">{t.accountName}</span>
                            <Glyph name="transfer" className="size-3.5 text-faint" />
                            <span className="rounded-md bg-subtle-strong px-2 py-0.5 text-xs">{t.toAccountName}</span>
                          </span>
                        ) : (
                          <span className="rounded-md bg-subtle-strong px-2 py-0.5 text-xs text-ink-soft">{t.accountName}</span>
                        )}
                      </td>
                      <td className={`whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums ${amountClass}`}>
                        {signed(t.kind, t.amount)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/transaksi/${t.id}`}
                            className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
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
                        <Empty title="Tidak ada transaksi yang cocok">Coba ubah tanggal, jenis, rekening, atau kata pencarian.</Empty>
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
