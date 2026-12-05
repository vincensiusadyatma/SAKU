import Link from "next/link";
import { resetApp } from "@/app/actions/reset";
import { AppShell } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { requireSuperadmin } from "@/lib/session";

export default async function ResetAppPage() {
  const user = await requireSuperadmin();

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
          <h1 className="text-2xl font-semibold tracking-tight">Reset aplikasi</h1>
        </div>

        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          Semua data dihapus: semua user, rekening, transaksi, tagihan, dan budget. Tidak bisa dibatalkan. Unduh backup
          SQL dulu jika perlu. Setelah reset, Anda masuk sebagai superadmin baru dengan username dan password di bawah.
        </p>

        <RecordForm
          action={resetApp}
          fields={[
            { type: "text", name: "username", label: "Username superadmin baru", defaultValue: "superadmin", maxLength: 32 },
            { type: "password", name: "password", label: "Password superadmin baru (minimal 8 karakter)" },
            { type: "text", name: "confirm", label: "Ketik RESET untuk konfirmasi", placeholder: "RESET" },
          ]}
          submitLabel="Hapus semua dan reset"
          cancelHref="/pengaturan"
        />
      </main>
    </AppShell>
  );
}
