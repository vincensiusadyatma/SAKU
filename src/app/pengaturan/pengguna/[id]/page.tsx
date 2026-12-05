import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { changeUserRole, deleteUser, resetUserPassword } from "@/app/actions/users";
import { AppShell } from "@/components/app-shell";
import { ConfirmForm, RecordForm } from "@/components/record-form";
import { db } from "@/db";
import { users } from "@/db/schema";
import { canManage, ROLE_LABEL } from "@/lib/roles";
import { requireAdmin } from "@/lib/session";

export default async function ManageUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ info?: string }>;
}) {
  const user = await requireAdmin();
  const { id: rawId } = await params;
  const { info } = await searchParams;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0 || id === user.id) notFound();

  const [target] = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(users)
    .where(eq(users.id, id));
  if (!target || !canManage(user.role, target.role)) notFound();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/pengaturan/pengguna"
            aria-label="Kembali ke daftar pengguna"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{target.username}</h1>
        </div>

        {info === "reset" && (
          <p role="status" className="rounded-xl bg-[#e6f4ef] px-4 py-3 text-sm text-[#007a5c]">
            Password diubah. User ini sudah keluar dari semua perangkat.
          </p>
        )}
        {info === "role" && (
          <p role="status" className="rounded-xl bg-[#e6f4ef] px-4 py-3 text-sm text-[#007a5c]">
            Role diubah. User ini sudah keluar dari semua perangkat.
          </p>
        )}

        <section aria-labelledby="reset-heading" className="flex flex-col gap-3">
          <h2 id="reset-heading" className="font-semibold">
            Reset password
          </h2>
          <RecordForm
            action={resetUserPassword.bind(null, target.id)}
            fields={[{ type: "password", name: "password", label: "Password baru (minimal 8 karakter)" }]}
            submitLabel="Simpan password"
            cancelHref="/pengaturan/pengguna"
          />
        </section>

        {user.role === "superadmin" && (
          <section aria-labelledby="role-heading" className="flex flex-col gap-3">
            <h2 id="role-heading" className="font-semibold">
              Role
            </h2>
            <RecordForm
              action={changeUserRole.bind(null, target.id)}
              fields={[
                {
                  type: "select",
                  name: "role",
                  label: "Role",
                  options: [
                    { value: "admin", label: ROLE_LABEL.admin },
                    { value: "user", label: ROLE_LABEL.user },
                  ],
                  defaultValue: target.role,
                },
              ]}
              submitLabel="Simpan role"
              cancelHref="/pengaturan/pengguna"
            />
          </section>
        )}

        {user.role === "superadmin" && (
          <section aria-labelledby="delete-heading" className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-white p-5">
            <h2 id="delete-heading" className="font-semibold text-red-700">
              Hapus user
            </h2>
            <p className="text-sm text-slate-600">
              Semua rekening, transaksi, kategori, anggaran, tagihan, dan tag user ini ikut terhapus. Tidak bisa dikembalikan.
            </p>
            <div>
              <ConfirmForm
                action={deleteUser.bind(null, target.id)}
                message={`Hapus user ${target.username} beserta semua datanya? Tidak bisa dikembalikan.`}
                label="Hapus user"
              />
            </div>
          </section>
        )}
      </main>
    </AppShell>
  );
}
