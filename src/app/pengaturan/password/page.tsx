import { changePassword } from "@/app/actions/password";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { RecordForm } from "@/components/record-form";
import { requireUser } from "@/lib/session";

export default async function ChangePasswordPage() {
  const user = await requireUser();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Ubah password" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        <RecordForm
          action={changePassword}
          fields={[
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
