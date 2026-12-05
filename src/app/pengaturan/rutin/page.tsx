import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { createRecurring, deleteRecurring } from "@/app/actions/recurring";
import { AppShell } from "@/components/app-shell";
import { Empty } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { RecurringForm } from "@/components/recurring-form";
import { db } from "@/db";
import { accounts, categories, recurring } from "@/db/schema";
import { rupiah } from "@/lib/format";
import { monthLabel } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Periksa lagi isian transaksi berulang.",
});

export default async function RecurringPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  const list = await db
    .select({
      id: recurring.id,
      note: recurring.note,
      amount: recurring.amount,
      dayOfMonth: recurring.dayOfMonth,
      startMonth: recurring.startMonth,
      categoryName: categories.name,
      categoryType: categories.type,
      accountName: accounts.name,
    })
    .from(recurring)
    .innerJoin(categories, eq(recurring.categoryId, categories.id))
    .innerJoin(accounts, eq(recurring.accountId, accounts.id))
    .where(eq(recurring.userId, user.id))
    .orderBy(asc(recurring.note));

  const accountOptions = await loadAccounts(user.id);
  const categoryOptions = await db
    .select({ id: categories.id, name: categories.name, type: categories.type })
    .from(categories)
    .where(eq(categories.userId, user.id))
    .orderBy(asc(categories.type), asc(categories.name));

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/pengaturan"
            aria-label="Kembali ke pengaturan"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Transaksi berulang</h1>
        </div>

        <p className="text-sm text-slate-500">
          Dibuat otomatis setiap bulan pada tanggal yang dipilih, mulai bulan yang ditentukan. Hanya untuk pemasukan dan
          pengeluaran.
        </p>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERRORS[error]}
          </p>
        )}

        <section aria-labelledby="recurring-list-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="recurring-list-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Daftar
          </h2>
          {list.length === 0 ? (
            <Empty title="Belum ada transaksi berulang." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {list.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.note}</p>
                    <p className="text-sm text-slate-500">
                      {r.categoryType === "income" ? "Pemasukan" : "Pengeluaran"} · {r.categoryName} · {r.accountName}
                    </p>
                    <p className="text-sm text-slate-500">
                      Tiap tanggal {r.dayOfMonth}, mulai {monthLabel(r.startMonth, "long")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    <p className="mr-2 font-semibold tabular-nums">{rupiah(r.amount)}</p>
                    <Link
                      href={`/pengaturan/rutin/${r.id}`}
                      className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
                    >
                      Ubah
                    </Link>
                    <ConfirmForm action={deleteRecurring.bind(null, r.id)} message={`Hapus transaksi berulang ${r.note}?`} label="Hapus" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="new-recurring-heading" className="flex flex-col gap-3">
          <h2 id="new-recurring-heading" className="font-semibold">
            Tambah transaksi berulang
          </h2>
          {accountOptions.length === 0 || categoryOptions.length === 0 ? (
            <p className="text-sm text-slate-500">Tambah rekening dan kategori dulu.</p>
          ) : (
            <RecurringForm
              action={createRecurring}
              accounts={accountOptions}
              categories={categoryOptions}
              submitLabel="Simpan"
              cancelHref="/pengaturan"
            />
          )}
        </section>
      </main>
    </AppShell>
  );
}
