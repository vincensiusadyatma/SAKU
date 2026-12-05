import { asc, count, eq } from "drizzle-orm";
import Link from "next/link";
import { deleteTag, renameTag } from "@/app/actions/tags";
import { AppShell } from "@/components/app-shell";
import { Empty } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { db } from "@/db";
import { tags, transactionTags } from "@/db/schema";
import { requireUser } from "@/lib/session";

const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Isi satu nama tag saja, tanpa koma.",
  ada: "Sudah ada tag dengan nama itu.",
});

const FIELD =
  "h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]";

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
        <div className="flex items-center gap-3">
          <Link
            href="/pengaturan"
            aria-label="Kembali ke pengaturan"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Tag</h1>
        </div>

        <p className="text-sm text-slate-500">Mengganti nama berlaku di semua transaksi yang memakai tag itu.</p>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERRORS[error]}
          </p>
        )}

        <section aria-label="Daftar tag" className="rounded-2xl border border-slate-200 bg-white">
          {list.length === 0 ? (
            <Empty title="Belum ada tag." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {list.map((t) => (
                <li key={t.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <form action={renameTag.bind(null, t.id)} className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="shrink-0 text-sm text-slate-400">#</span>
                    <input name="name" required maxLength={24} defaultValue={t.name} aria-label={`Nama tag ${t.name}`} className={FIELD} />
                    <button
                      type="submit"
                      className="h-10 shrink-0 rounded-xl bg-[#e6f4ef] px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#d5ebe2]"
                    >
                      Simpan
                    </button>
                  </form>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <p className="text-sm text-slate-500">{t.uses} transaksi</p>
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
