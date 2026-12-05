import { asc, desc } from "drizzle-orm";
import Link from "next/link";
import { createUser } from "@/app/actions/users";
import { AppShell } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { db } from "@/db";
import { auditLog, users } from "@/db/schema";
import { AUDIT_LABEL, type AuditAction } from "@/lib/audit";
import { assignableRoles, canManage, ROLE_LABEL } from "@/lib/roles";
import { requireAdmin } from "@/lib/session";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ info?: string; error?: string }>;
}) {
  const user = await requireAdmin();
  const { info, error } = await searchParams;

  const list = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(users)
    .orderBy(asc(users.id));
  const history = await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(20);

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
          <h1 className="text-2xl font-semibold tracking-tight">Pengguna</h1>
        </div>

        {info === "dibuat" && (
          <p role="status" className="rounded-xl bg-[#e6f4ef] px-4 py-3 text-sm text-[#007a5c]">
            User baru dibuat.
          </p>
        )}
        {info === "dihapus" && (
          <p role="status" className="rounded-xl bg-[#e6f4ef] px-4 py-3 text-sm text-[#007a5c]">
            User dihapus beserta datanya.
          </p>
        )}
        {error === "hapus" && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            User tidak bisa dihapus.
          </p>
        )}

        <section aria-labelledby="list-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="list-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Daftar pengguna
          </h2>
          <ul className="divide-y divide-slate-100">
            {list.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <p className="truncate font-medium">{u.username}</p>
                <div className="flex shrink-0 items-center gap-3">
                  <p className="text-sm text-slate-500">{ROLE_LABEL[u.role]}</p>
                  {canManage(user.role, u.role) && u.id !== user.id && (
                    <Link
                      href={`/pengaturan/pengguna/${u.id}`}
                      className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
                    >
                      Kelola
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="history-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="history-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Riwayat
          </h2>
          {history.length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-500">Belum ada perubahan.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((h) => (
                <li key={h.id} className="flex flex-col gap-1 px-5 py-3">
                  <p className="font-medium">
                    {AUDIT_LABEL[h.action as AuditAction] ?? h.action}
                    {h.targetUsername && <span className="font-normal text-slate-600"> · {h.targetUsername}</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    oleh {h.actorUsername} · {h.at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}
                    {h.detail && ` · ${h.detail}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Tambah user</h2>
          <RecordForm
            action={createUser}
            fields={[
              { type: "text", name: "username", label: "Username", placeholder: "contoh: budi", maxLength: 32 },
              { type: "password", name: "password", label: "Password (minimal 8 karakter)" },
              {
                type: "select",
                name: "role",
                label: "Role",
                options: assignableRoles(user.role).map((r) => ({ value: r, label: ROLE_LABEL[r] })),
                defaultValue: "user",
              },
            ]}
            submitLabel="Tambah user"
            cancelHref="/pengaturan"
          />
        </div>
      </main>
    </AppShell>
  );
}
