import Link from "next/link";
import { changePassword } from "@/app/actions/password";
import { AppShell } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { requireUser } from "@/lib/session";

export default async function ChangePasswordPage() {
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
          <h1 className="text-2xl font-semibold tracking-tight">Ubah password</h1>
        </div>

        <RecordForm
          action={changePassword}
          fields={[
            { type: "password", name: "currentPassword", label: "Password saat ini" },
            { type: "password", name: "newPassword", label: "Password baru (minimal 8 karakter)" },
            { type: "password", name: "confirmPassword", label: "Ulangi password baru" },
          ]}
          submitLabel="Simpan password"
          cancelHref="/pengaturan"
        />
      </main>
    </AppShell>
  );
}
