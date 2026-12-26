import { asc, desc } from "drizzle-orm";
import Link from "next/link";
import { createUser } from "@/app/actions/users";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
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

  const [list, history] = await Promise.all([
    db
      .select({ id: users.id, username: users.username, role: users.role })
      .from(users)
      .orderBy(asc(users.id)),
    db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(20),
  ]);

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Pengguna" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        {info === "dibuat" && (
          <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-accent">
            User baru dibuat.
          </p>
        )}
        {info === "dihapus" && (
          <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-accent">
            User dihapus beserta datanya.
          </p>
        )}
        {error === "hapus" && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            User tidak bisa dihapus.
          </p>
        )}

        <section aria-labelledby="list-heading" className="card">
          <h2 id="list-heading" className="border-b border-line px-5 py-4 font-semibold">
            Daftar pengguna
          </h2>
          <ul className="divide-y divide-line-soft">
            {list.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <p className="truncate font-medium">{u.username}</p>
                <div className="flex shrink-0 items-center gap-3">
                  <p className="text-sm text-muted">{ROLE_LABEL[u.role]}</p>
                  {canManage(user.role, u.role) && u.id !== user.id && (
                    <Link
                      href={`/pengaturan/pengguna/${u.id}`}
                      className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
                    >
                      Kelola
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="history-heading" className="card">
          <h2 id="history-heading" className="border-b border-line px-5 py-4 font-semibold">
            Riwayat
          </h2>
          {history.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">Belum ada perubahan.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {history.map((h) => (
                <li key={h.id} className="flex flex-col gap-1 px-5 py-3">
                  <p className="font-medium">
                    {AUDIT_LABEL[h.action as AuditAction] ?? h.action}
                    {h.targetUsername && <span className="font-normal text-ink-soft"> · {h.targetUsername}</span>}
                  </p>
                  <p className="text-xs text-muted">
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
