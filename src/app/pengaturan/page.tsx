import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Glyph, PageHeader } from "@/components/finance-ui";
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
        <PageHeader title="Pengaturan" subtitle={`Masuk sebagai ${user.username}`} />

        {info === "password" && (
          <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-accent">
            Password diubah. Sesi di perangkat lain sudah keluar.
          </p>
        )}

        <section aria-labelledby="master-heading" className="card">
          <h2 id="master-heading" className="border-b border-line px-5 py-4 font-semibold">
            Data master
          </h2>
          <ul className="divide-y divide-line-soft">
            {MASTER.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-subtle">
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted">{item.description}</p>
                  </div>
                  <Glyph name="arrow" className="size-4 shrink-0 text-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="data-heading" className="card">
          <h2 id="data-heading" className="border-b border-line px-5 py-4 font-semibold">
            Data
          </h2>
          <Link href="/pengaturan/backup" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-subtle">
            <div>
              <p className="font-medium">Backup & export</p>
              <p className="text-sm text-muted">Unduh semua data dalam SQL, atau per tabel dalam CSV.</p>
            </div>
            <Glyph name="arrow" className="size-4 shrink-0 text-faint" />
          </Link>
        </section>

        <section aria-labelledby="auto-heading" className="card">
          <h2 id="auto-heading" className="border-b border-line px-5 py-4 font-semibold">
            Otomatis
          </h2>
          <Link href="/pengaturan/rutin" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-subtle">
            <div>
              <p className="font-medium">Transaksi berulang</p>
              <p className="text-sm text-muted">Gaji, langganan, dan pengeluaran rutin dicatat tiap bulan.</p>
            </div>
            <Glyph name="arrow" className="size-4 shrink-0 text-faint" />
          </Link>
        </section>

        <section aria-labelledby="display-heading" className="card">
          <h2 id="display-heading" className="border-b border-line px-5 py-4 font-semibold">
            Tampilan
          </h2>
          <ThemeToggle />
        </section>

        <section aria-labelledby="notif-heading" className="card">
          <h2 id="notif-heading" className="border-b border-line px-5 py-4 font-semibold">
            Notifikasi
          </h2>
          <ReminderToggle />
        </section>

        <section aria-labelledby="account-heading" className="card">
          <h2 id="account-heading" className="border-b border-line px-5 py-4 font-semibold">
            Akun
          </h2>
          {user.role !== "user" && (
            <Link href="/pengaturan/pengguna" className="flex items-center justify-between gap-4 border-b border-line-soft px-5 py-4 transition-colors hover:bg-subtle">
              <div>
                <p className="font-medium">Pengguna</p>
                <p className="text-sm text-muted">Tambah dan kelola user yang bisa login.</p>
              </div>
              <Glyph name="arrow" className="size-4 shrink-0 text-faint" />
            </Link>
          )}
          <Link href="/pengaturan/password" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-subtle">
            <div>
              <p className="font-medium">Ubah password</p>
              <p className="text-sm text-muted">Mengganti password login.</p>
            </div>
            <Glyph name="arrow" className="size-4 shrink-0 text-faint" />
          </Link>
        </section>

        {user.role === "superadmin" && (
          <section aria-labelledby="danger-heading" className="card border-negative-line">
            <h2 id="danger-heading" className="border-b border-negative-line px-5 py-4 font-semibold text-negative">
              Zona berbahaya
            </h2>
            <Link href="/pengaturan/reset" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-negative-soft">
              <div>
                <p className="font-medium text-negative">Reset aplikasi</p>
                <p className="text-sm text-muted">Hapus semua user dan data. Hanya superadmin.</p>
              </div>
              <Glyph name="arrow" className="size-4 shrink-0 text-faint" />
            </Link>
          </section>
        )}
      </main>
    </AppShell>
  );
}
