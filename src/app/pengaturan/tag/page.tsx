import { asc, count, eq } from "drizzle-orm";
import { deleteTag, renameTag } from "@/app/actions/tags";
import { AppShell } from "@/components/app-shell";
import { Empty, PageHeader } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { db } from "@/db";
import { tags, transactionTags } from "@/db/schema";
import { requireUser } from "@/lib/session";

const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Isi satu nama tag saja, tanpa koma.",
  ada: "Sudah ada tag dengan nama itu.",
});

const FIELD =
  "h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand";

export default async function TagsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  const list = await db
    .select({ id: tags.id, name: tags.name, uses: count(transactionTags.transactionId) })
    .from(tags)
    .leftJoin(transactionTags, eq(transactionTags.tagId, tags.id))
    .where(eq(tags.userId, user.id))
    .groupBy(tags.id)
    .orderBy(asc(tags.name));

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Tag" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        <p className="text-sm text-muted">Mengganti nama berlaku di semua transaksi yang memakai tag itu.</p>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            {ERRORS[error]}
          </p>
        )}

        <section aria-label="Daftar tag" className="card">
          {list.length === 0 ? (
            <Empty title="Belum ada tag." />
          ) : (
            <ul className="divide-y divide-line-soft">
              {list.map((t) => (
                <li key={t.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <form action={renameTag.bind(null, t.id)} className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="shrink-0 text-sm text-faint">#</span>
                    <input name="name" required maxLength={24} defaultValue={t.name} aria-label={`Nama tag ${t.name}`} className={FIELD} />
                    <button
                      type="submit"
                      className="h-10 shrink-0 rounded-xl bg-brand-soft px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft-strong"
                    >
                      Simpan
                    </button>
                  </form>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <p className="text-sm text-muted">{t.uses} transaksi</p>
                    <ConfirmForm
                      action={deleteTag.bind(null, t.id)}
                      message={`Hapus tag ${t.name}? Tag dilepas dari ${t.uses} transaksi, transaksinya tetap ada.`}
                      label="Hapus"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </AppShell>
  );
}
