import { and, asc, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import Link from "next/link";
import { deleteBill, payBill, unpayBill } from "@/app/actions/bills";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph, PageHeader } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { Pagination } from "@/components/pagination";
import { db } from "@/db";
import { bills, categories } from "@/db/schema";
import { daysBetween, formatDate, nextMonthDate, todayIso } from "@/lib/dates";
import { monthLabel } from "@/lib/ledger";
import { rupiah } from "@/lib/format";
import { loadAccounts } from "@/lib/ledger-data";
import { pageInfo, pageParam, PAGE_SIZE } from "@/lib/pagination";
import { requireUser } from "@/lib/session";

const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Pilih tanggal, rekening, dan kategori pengeluaran.",
  lunas: "Tagihan ini sudah lunas.",
  kategori: "Kategori pembayaran harus jenis pengeluaran.",
});

const FIELD =
  "h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal focus-visible:outline-2 focus-visible:outline-brand";
const SUMMARY =
  "inline-flex h-10 sm:h-9 w-fit cursor-pointer list-none items-center rounded-lg bg-brand-soft px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft-strong [&::-webkit-details-marker]:hidden";

type Bill = typeof bills.$inferSelect;
type Account = { id: number; name: string };
type Category = { id: number; name: string };

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; hal?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayIso();

  const [unpaid, [paidRow], accounts, expenseCategories] = await Promise.all([
    db
      .select()
      .from(bills)
      .where(and(eq(bills.userId, user.id), isNull(bills.paidOn)))
      .orderBy(asc(bills.dueDate)),
    db
      .select({ total: count() })
      .from(bills)
      .where(and(eq(bills.userId, user.id), isNotNull(bills.paidOn))),
    loadAccounts(user.id),
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(and(eq(categories.type, "expense"), eq(categories.userId, user.id)))
      .orderBy(asc(categories.name)),
  ]);
  // Only the paid list is paginated: it keeps growing, while unpaid bills are few and need to stay in view.
  const paidInfo = pageInfo(paidRow?.total ?? 0, pageParam(sp.hal));
  const paidPage = await db
    .select()
    .from(bills)
    .where(and(eq(bills.userId, user.id), isNotNull(bills.paidOn)))
    .orderBy(desc(bills.paidOn), desc(bills.id))
    .limit(PAGE_SIZE)
    .offset(paidInfo.offset);

  const unpaidTotal = unpaid.reduce((sum, b) => sum + b.amount, 0);
  const overdue = unpaid.filter((b) => b.dueDate < today);
  const thisWeek = unpaid.filter((b) => b.dueDate >= today && daysBetween(today, b.dueDate) <= 7);

  return (
    <AppShell username={user.username} active="Tagihan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Tagihan" subtitle={`${unpaid.length} belum lunas`}>
          <Link
            href="/tagihan/baru"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-lg shadow-brand/20 transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Glyph name="plus" className="size-4" />
            Tambah
          </Link>
        </PageHeader>

        {unpaid.length > 0 && (
          <section aria-label="Ringkasan tagihan" className="grid grid-cols-3 gap-3">
            <div className="hero col-span-3 flex flex-col gap-1 p-5 sm:col-span-1">
              <p className="text-sm text-white/80">Total belum lunas</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{rupiah(unpaidTotal)}</p>
            </div>
            <div className={`card flex flex-col gap-1 p-5 ${overdue.length > 0 ? "border-negative-line" : ""}`}>
              <p className="text-sm text-muted">Lewat jatuh tempo</p>
              <p className={`text-2xl font-semibold tabular-nums ${overdue.length > 0 ? "text-negative" : ""}`}>{overdue.length}</p>
            </div>
            <div className="card col-span-2 flex flex-col gap-1 p-5 sm:col-span-1">
              <p className="text-sm text-muted">7 hari ke depan</p>
              <p className="text-2xl font-semibold tabular-nums">
                {thisWeek.length} <span className="text-sm font-normal text-muted">· {rupiah(thisWeek.reduce((sum, b) => sum + b.amount, 0))}</span>
              </p>
            </div>
          </section>
        )}

        {sp.error && ERRORS[sp.error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            {ERRORS[sp.error]}
          </p>
        )}

        <section aria-labelledby="unpaid-heading" className="card">
          <h2 id="unpaid-heading" className="border-b border-line px-5 py-4 font-semibold">
            Belum lunas
          </h2>
          {unpaid.length === 0 ? (
            <Empty title="Tidak ada tagihan yang belum lunas." />
          ) : (
            <ul className="divide-y divide-line-soft">
              {unpaid.map((b) => (
                <BillRow
                  key={b.id}
                  bill={b}
                  today={today}
                  accounts={accounts}
                  expenseCategories={expenseCategories}
                />
              ))}
            </ul>
          )}
        </section>

        {paidPage.length > 0 && (
          <section aria-labelledby="paid-heading" className="card">
            <h2 id="paid-heading" className="border-b border-line px-5 py-4 font-semibold">
              Lunas
            </h2>
            <ul className="divide-y divide-line-soft">
              {paidPage.map((b) => (
                <BillRow
                  key={b.id}
                  bill={b}
                  today={today}
                  accounts={accounts}
                  expenseCategories={expenseCategories}
                />
              ))}
            </ul>
            <Pagination
              page={paidInfo.page}
              pages={paidInfo.pages}
              href={(p) => (p > 1 ? `/tagihan?hal=${p}` : "/tagihan")}
            />
          </section>
        )}
      </main>
    </AppShell>
  );
}

function BillRow({
  bill,
  today,
  accounts,
  expenseCategories,
}: {
  bill: Bill;
  today: string;
  accounts: Account[];
  expenseCategories: Category[];
}) {
  const isPaid = bill.paidOn !== null;
  const days = daysBetween(today, bill.dueDate);

  let status = days === 0 ? "Jatuh tempo hari ini" : days > 0 ? `${days} hari lagi` : `Lewat ${-days} hari`;
  let tone = days < 0 ? "text-negative" : days <= 5 ? "text-warning-text" : "text-muted";
  if (isPaid) {
    status = `Dibayar ${formatDate(bill.paidOn ?? bill.dueDate)}`;
    tone = "text-muted";
  }

  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-[10px] font-semibold uppercase leading-tight ${
              isPaid ? "bg-brand-soft text-accent" : days < 0 ? "bg-negative-soft text-negative" : days <= 5 ? "bg-warning-soft text-warning-text" : "bg-subtle-strong text-ink-soft"
            }`}
          >
            <span className="text-base">{Number(bill.dueDate.slice(8, 10))}</span>
            {monthLabel(bill.dueDate.slice(0, 7))}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-medium">
              <span className="truncate">{bill.title}</span>
              {bill.repeatMonthly && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-subtle-strong px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                  <Glyph name="repeat" className="size-3" />
                  Bulanan
                </span>
              )}
            </p>
            <p className={`text-sm ${tone}`}>
              Jatuh tempo {formatDate(bill.dueDate)} · {status}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
          <p className="font-semibold tabular-nums">{rupiah(bill.amount)}</p>
          <div className="flex items-center gap-1">
            {isPaid && (
              <form action={unpayBill.bind(null, bill.id)}>
                <button
                  type="submit"
                  className="h-10 sm:h-9 rounded-lg bg-brand-soft px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft-strong"
                >
                  Batalkan
                </button>
              </form>
            )}
            <Link
              href={`/tagihan/${bill.id}`}
              className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
            >
              Ubah
            </Link>
            <ConfirmForm action={deleteBill.bind(null, bill.id)} message={`Hapus tagihan ${bill.title}?`} label="Hapus" />
          </div>
        </div>
      </div>

      {!isPaid &&
        (accounts.length === 0 || expenseCategories.length === 0 ? (
          <p className="text-sm text-muted">Tambah rekening dan kategori pengeluaran dulu untuk mencatat pembayaran.</p>
        ) : (
          <details>
            <summary className={SUMMARY}>Tandai lunas</summary>
            <form
              action={payBill.bind(null, bill.id)}
              className="mt-3 flex flex-col gap-4 rounded-xl border border-line p-4"
            >
              <p className="text-sm text-muted">
                Dicatat sebagai pengeluaran {rupiah(bill.amount)}.
                {bill.repeatMonthly && ` Tagihan ${formatDate(nextMonthDate(bill.dueDate))} dibuat otomatis.`}
              </p>
              <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
                Tanggal bayar
                <input type="date" name="date" defaultValue={today} required className={FIELD} />
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
                Rekening
                <select name="accountId" required className={FIELD}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
                Kategori
                <select name="categoryId" required className={FIELD}>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong"
              >
                Catat pembayaran
              </button>
            </form>
          </details>
        ))}
    </li>
  );
}
