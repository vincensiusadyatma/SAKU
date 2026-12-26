import { resetApp } from "@/app/actions/reset";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { RecordForm } from "@/components/record-form";
import { requireSuperadmin } from "@/lib/session";

export default async function ResetAppPage() {
  const user = await requireSuperadmin();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Reset aplikasi" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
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
