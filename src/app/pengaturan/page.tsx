import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ReminderToggle } from "@/components/reminder-notifier";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireUser } from "@/lib/session";

const MASTER = [
  { href: "/rekening", title: "Rekening", description: "Nama dan saldo awal rekening." },
  { href: "/kategori", title: "Kategori", description: "Kategori pemasukan dan pengeluaran." },
  { href: "/pengaturan/tag", title: "Tag", description: "Ganti nama atau hapus tag transaksi." },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ info?: string }> }) {
  const user = await requireUser();
  const { info } = await searchParams;

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Pengaturan</h1>

        {info === "password" && (
          <p role="status" className="rounded-xl bg-[#e6f4ef] px-4 py-3 text-sm text-[#007a5c]">
            Password diubah. Sesi di perangkat lain sudah keluar.
          </p>
        )}

        <section aria-labelledby="data-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="data-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Data
          </h2>
          <Link href="/pengaturan/backup" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
            <div>
              <p className="font-medium">Backup & export</p>
              <p className="text-sm text-slate-500">Unduh semua data dalam SQL, atau per tabel dalam CSV.</p>
            </div>
            <span aria-hidden="true" className="text-slate-400">
              →
            </span>
          </Link>
        </section>

        <section aria-labelledby="auto-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="auto-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Otomatis
          </h2>
          <Link href="/pengaturan/rutin" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
            <div>
              <p className="font-medium">Transaksi berulang</p>
              <p className="text-sm text-slate-500">Gaji, langganan, dan pengeluaran rutin dicatat tiap bulan.</p>
            </div>
            <span aria-hidden="true" className="text-slate-400">
              →
            </span>
          </Link>
        </section>

        <section aria-labelledby="display-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="display-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Tampilan
          </h2>
          <ThemeToggle />
        </section>

        <section aria-labelledby="notif-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="notif-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Notifikasi
          </h2>
          <ReminderToggle />
        </section>

        <section aria-labelledby="account-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="account-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Akun
          </h2>
          {user.role !== "user" && (
            <Link href="/pengaturan/pengguna" className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 transition-colors hover:bg-slate-50">
              <div>
                <p className="font-medium">Pengguna</p>
                <p className="text-sm text-slate-500">Tambah dan kelola user yang bisa login.</p>
              </div>
              <span aria-hidden="true" className="text-slate-400">
                →
              </span>
            </Link>
          )}
          <Link href="/pengaturan/password" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
            <div>
              <p className="font-medium">Ubah password</p>
              <p className="text-sm text-slate-500">Mengganti password login.</p>
            </div>
            <span aria-hidden="true" className="text-slate-400">
              →
            </span>
          </Link>
        </section>

        <section aria-labelledby="master-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="master-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Data master
          </h2>
          <ul className="divide-y divide-slate-100">
            {MASTER.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-slate-500">{item.description}</p>
                  </div>
                  <span aria-hidden="true" className="text-slate-400">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {user.role === "superadmin" && (
          <section aria-labelledby="danger-heading" className="rounded-2xl border border-red-200 bg-white">
            <h2 id="danger-heading" className="border-b border-red-200 px-5 py-4 font-semibold text-red-700">
              Zona berbahaya
            </h2>
            <Link href="/pengaturan/reset" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-red-50">
              <div>
                <p className="font-medium text-red-700">Reset aplikasi</p>
                <p className="text-sm text-slate-500">Hapus semua user dan data. Hanya superadmin.</p>
              </div>
              <span aria-hidden="true" className="text-slate-400">
                →
              </span>
            </Link>
          </section>
        )}
      </main>
    </AppShell>
  );
}
