import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { createRecurring, deleteRecurring } from "@/app/actions/recurring";
import { AppShell } from "@/components/app-shell";
import { Empty, PageHeader } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { RecurringForm } from "@/components/recurring-form";
import { db } from "@/db";
import { accounts, categories, recurring } from "@/db/schema";
import { rupiah } from "@/lib/format";
import { monthLabel } from "@/lib/ledger";
import { requireUser } from "@/lib/session";
import { getFormOptions } from "@/lib/transaction-options";

const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Periksa lagi isian transaksi berulang.",
});

export default async function RecurringPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  const [list, { accounts: accountOptions, categories: categoryOptions }] = await Promise.all([
    db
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
      .orderBy(asc(recurring.note)),
    getFormOptions(user.id),
  ]);

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Transaksi berulang" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        <p className="text-sm text-muted">
          Dibuat otomatis setiap bulan pada tanggal yang dipilih, mulai bulan yang ditentukan. Hanya untuk pemasukan dan
          pengeluaran.
        </p>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            {ERRORS[error]}
          </p>
        )}

        <section aria-labelledby="recurring-list-heading" className="card">
          <h2 id="recurring-list-heading" className="border-b border-line px-5 py-4 font-semibold">
            Daftar
          </h2>
          {list.length === 0 ? (
            <Empty title="Belum ada transaksi berulang." />
          ) : (
            <ul className="divide-y divide-line-soft">
              {list.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.note}</p>
                    <p className="text-sm text-muted">
                      {r.categoryType === "income" ? "Pemasukan" : "Pengeluaran"} · {r.categoryName} · {r.accountName}
                    </p>
                    <p className="text-sm text-muted">
                      Tiap tanggal {r.dayOfMonth}, mulai {monthLabel(r.startMonth, "long")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    <p className="mr-2 font-semibold tabular-nums">{rupiah(r.amount)}</p>
                    <Link
                      href={`/pengaturan/rutin/${r.id}`}
                      className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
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
            <p className="text-sm text-muted">Tambah rekening dan kategori dulu.</p>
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
