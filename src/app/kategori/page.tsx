import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { createCategory, deleteCategory } from "@/app/actions/categories";
import { AppShell } from "@/components/app-shell";
import { Empty } from "@/components/finance-ui";
import { ConfirmForm, RecordForm } from "@/components/record-form";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { categoryUseCounts } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

// Prototype-less, so a query like ?error=constructor cannot match an inherited key.
const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  dipakai: "Kategori tidak bisa dihapus karena dipakai transaksi atau budget.",
});

const GROUPS = [
  { type: "income", title: "Pemasukan" },
  { type: "expense", title: "Pengeluaran" },
] as const;

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  const list = await db
    .select({ id: categories.id, name: categories.name, type: categories.type })
    .from(categories)
    .where(eq(categories.userId, user.id))
    .orderBy(asc(categories.name));
  const uses = await categoryUseCounts(user.id);

  return (
    <AppShell username={user.username} active="Kategori">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/pengaturan"
            aria-label="Kembali ke pengaturan"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Kategori</h1>
        </div>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERRORS[error]}
          </p>
        )}

        {GROUPS.map((group) => {
          const items = list.filter((c) => c.type === group.type);
          return (
            <section key={group.type} aria-labelledby={`${group.type}-heading`} className="rounded-2xl border border-slate-200 bg-white">
              <h2 id={`${group.type}-heading`} className="border-b border-slate-200 px-5 py-4 font-semibold">
                {group.title}
              </h2>
              {items.length === 0 ? (
                <Empty title={`Belum ada kategori ${group.title.toLowerCase()}.`} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {items.map((c) => {
                    const count = uses.get(c.id) ?? 0;
                    return (
                      <li key={c.id} className="flex items-center justify-between gap-4 px-5 py-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="text-sm text-slate-500">{count} pemakaian</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Link
                            href={`/kategori/${c.id}`}
                            className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
                          >
                            Ubah
                          </Link>
                          {count === 0 && (
                            <ConfirmForm action={deleteCategory.bind(null, c.id)} message={`Hapus kategori ${c.name}?`} label="Hapus" />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}

        <section aria-labelledby="new-category-heading" className="flex flex-col gap-3">
          <h2 id="new-category-heading" className="font-semibold">
            Tambah kategori
          </h2>
          <RecordForm
            action={createCategory}
            fields={[
              { type: "text", name: "name", label: "Nama kategori", placeholder: "Contoh: Langganan", maxLength: 40 },
              {
                type: "choice",
                name: "type",
                label: "Jenis",
                defaultValue: "expense",
                options: [
                  { value: "expense", label: "Pengeluaran" },
                  { value: "income", label: "Pemasukan" },
                ],
              },
            ]}
            submitLabel="Tambah kategori"
            cancelHref="/pengaturan"
          />
        </section>
      </main>
    </AppShell>
  );
}
