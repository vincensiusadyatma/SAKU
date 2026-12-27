import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { BACKUP_TABLES, type BackupTable } from "@/lib/backup";
import { requireUser } from "@/lib/session";

const TABLE_LABEL: Record<BackupTable, string> = {
  accounts: "Rekening",
  categories: "Kategori",
  tags: "Tag",
  recurring: "Transaksi berulang",
  budget_plans: "Budget tujuan",
  transactions: "Transaksi",
  transaction_tags: "Tag transaksi",
  budgets: "Budget bulanan",
  bills: "Tagihan",
};

export default async function BackupPage() {
  const user = await requireUser();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Backup & export" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-text">
          File ini berisi data keuangan Anda. Password login dan sesi tidak ikut. Simpan di tempat yang aman.
        </p>

        <section aria-labelledby="sql-heading" className="card p-5">
          <h2 id="sql-heading" className="font-semibold">
            Semua data (SQL)
          </h2>
          <p className="mt-1 text-sm text-muted">
            Satu file untuk semua tabel (data saja). Pulihkan ke database kosong yang sudah dimigrasi (<code>npm run db:migrate</code>), lalu jalankan file ini di SQL editor Supabase.
          </p>
          <a
            href="/backup?format=sql"
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-brand"
          >
            Unduh SQL
          </a>
        </section>

        <section aria-labelledby="csv-heading" className="card">
          <h2 id="csv-heading" className="border-b border-line px-5 py-4 font-semibold">
            Per tabel (CSV)
          </h2>
          <ul className="divide-y divide-line-soft">
            {BACKUP_TABLES.map((table) => (
              <li key={table} className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="font-medium">{TABLE_LABEL[table]}</span>
                <a
                  href={`/backup?format=csv&table=${table}`}
                  className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
                >
                  Unduh CSV
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </AppShell>
  );
}
