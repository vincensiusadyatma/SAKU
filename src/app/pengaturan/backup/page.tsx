import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { BACKUP_TABLES, type BackupTable } from "@/lib/backup";
import { requireUser } from "@/lib/session";

const TABLE_LABEL: Record<BackupTable, string> = {
  accounts: "Rekening",
  categories: "Kategori",
  tags: "Tag",
  recurring: "Transaksi berulang",
  transactions: "Transaksi",
  transaction_tags: "Tag transaksi",
  budgets: "Budget",
  bills: "Tagihan",
};

export default async function BackupPage() {
  const user = await requireUser();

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
          <h1 className="text-2xl font-semibold tracking-tight">Backup & export</h1>
        </div>

        <p className="rounded-xl bg-[#fff7e6] px-4 py-3 text-sm text-[#8a5a00]">
          File ini berisi data keuangan Anda. Password login dan sesi tidak ikut. Simpan di tempat yang aman.
        </p>

        <section aria-labelledby="sql-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="sql-heading" className="font-semibold">
            Semua data (SQL)
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Satu file untuk semua tabel (data saja). Pulihkan ke database kosong yang sudah dimigrasi (<code>npm run db:migrate</code>), lalu jalankan file ini di SQL editor Supabase.
          </p>
          <a
            href="/backup?format=sql"
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-[#007a5c] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            Unduh SQL
          </a>
        </section>

        <section aria-labelledby="csv-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="csv-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Per tabel (CSV)
          </h2>
          <ul className="divide-y divide-slate-100">
            {BACKUP_TABLES.map((table) => (
              <li key={table} className="flex items-center justify-between gap-4 px-5 py-3">
                <span className="font-medium">{TABLE_LABEL[table]}</span>
                <a
                  href={`/backup?format=csv&table=${table}`}
                  className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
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
