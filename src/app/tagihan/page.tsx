import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { deleteBill, payBill, unpayBill } from "@/app/actions/bills";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { Pagination } from "@/components/pagination";
import { db } from "@/db";
import { bills, categories } from "@/db/schema";
import { daysBetween, formatDate, todayIso } from "@/lib/dates";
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
  "h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal focus-visible:outline-2 focus-visible:outline-[#007a5c]";
const SUMMARY =
  "inline-flex h-10 sm:h-9 w-fit cursor-pointer list-none items-center rounded-lg bg-[#e6f4ef] px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#d5ebe2] [&::-webkit-details-marker]:hidden";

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

  const all = await db.select().from(bills).where(eq(bills.userId, user.id));
  const unpaid = all.filter((b) => b.paidOn === null).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = all
    .filter((b) => b.paidOn !== null)
    .sort((a, b) => (b.paidOn ?? "").localeCompare(a.paidOn ?? ""));
  // Only the paid list is paginated: it keeps growing, while unpaid bills are few and need to stay in view.
  const paidInfo = pageInfo(paid.length, pageParam(sp.hal));
  const paidPage = paid.slice(paidInfo.offset, paidInfo.offset + PAGE_SIZE);

  const accounts: Account[] = await loadAccounts(user.id);
  const expenseCategories: Category[] = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.type, "expense"), eq(categories.userId, user.id)))
    .orderBy(asc(categories.name));

  return (
    <AppShell username={user.username} active="Tagihan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Tagihan</h1>
            <p className="text-sm text-slate-500">{unpaid.length} belum lunas</p>
          </div>
          <Link
            href="/tagihan/baru"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/20 transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c]"
          >
            <Glyph name="plus" className="size-4" />
            Tambah
          </Link>
        </header>

        {sp.error && ERRORS[sp.error] && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERRORS[sp.error]}
          </p>
        )}

        <section aria-labelledby="unpaid-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="unpaid-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Belum lunas
          </h2>
          {unpaid.length === 0 ? (
            <Empty title="Tidak ada tagihan yang belum lunas." />
          ) : (
            <ul className="divide-y divide-slate-100">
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

        {paid.length > 0 && (
          <section aria-labelledby="paid-heading" className="rounded-2xl border border-slate-200 bg-white">
            <h2 id="paid-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
              Lunas
            </h2>
            <ul className="divide-y divide-slate-100">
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
  let tone = days < 0 ? "text-red-700" : days <= 5 ? "text-[#b7791f]" : "text-slate-500";
  if (isPaid) {
    status = `Dibayar ${formatDate(bill.paidOn ?? bill.dueDate)}`;
    tone = "text-slate-500";
  }

  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="truncate font-medium">{bill.title}</p>
          <p className={`text-sm ${tone}`}>
            Jatuh tempo {formatDate(bill.dueDate)} · {status}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
          <p className="font-semibold tabular-nums">{rupiah(bill.amount)}</p>
          <div className="flex items-center gap-1">
            {isPaid && (
              <form action={unpayBill.bind(null, bill.id)}>
                <button
                  type="submit"
                  className="h-10 sm:h-9 rounded-lg bg-[#e6f4ef] px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#d5ebe2]"
                >
                  Batalkan
                </button>
              </form>
            )}
            <Link
              href={`/tagihan/${bill.id}`}
              className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
            >
              Ubah
            </Link>
            <ConfirmForm action={deleteBill.bind(null, bill.id)} message={`Hapus tagihan ${bill.title}?`} label="Hapus" />
          </div>
        </div>
      </div>

      {!isPaid &&
        (accounts.length === 0 || expenseCategories.length === 0 ? (
          <p className="text-sm text-slate-500">Tambah rekening dan kategori pengeluaran dulu untuk mencatat pembayaran.</p>
        ) : (
          <details>
            <summary className={SUMMARY}>Tandai lunas</summary>
            <form
              action={payBill.bind(null, bill.id)}
              className="mt-3 flex flex-col gap-4 rounded-xl border border-slate-200 p-4"
            >
              <p className="text-sm text-slate-500">Dicatat sebagai pengeluaran {rupiah(bill.amount)}.</p>
              <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                Tanggal bayar
                <input type="date" name="date" defaultValue={today} required className={FIELD} />
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                Rekening
                <select name="accountId" required className={FIELD}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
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
                className="h-11 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00634a]"
              >
                Catat pembayaran
              </button>
            </form>
          </details>
        ))}
    </li>
  );
}
