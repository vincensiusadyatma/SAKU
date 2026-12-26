import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { createCategory, deleteCategory } from "@/app/actions/categories";
import { AppShell } from "@/components/app-shell";
import { Empty, PageHeader } from "@/components/finance-ui";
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

  const [list, uses] = await Promise.all([
    db
      .select({ id: categories.id, name: categories.name, type: categories.type })
      .from(categories)
      .where(eq(categories.userId, user.id))
      .orderBy(asc(categories.name)),
    categoryUseCounts(user.id),
  ]);

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Kategori" back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }} />

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            {ERRORS[error]}
          </p>
        )}

        {GROUPS.map((group) => {
          const items = list.filter((c) => c.type === group.type);
          return (
            <section key={group.type} aria-labelledby={`${group.type}-heading`} className="card">
              <h2 id={`${group.type}-heading`} className="border-b border-line px-5 py-4 font-semibold">
                {group.title}
              </h2>
              {items.length === 0 ? (
                <Empty title={`Belum ada kategori ${group.title.toLowerCase()}.`} />
              ) : (
                <ul className="divide-y divide-line-soft">
                  {items.map((c) => {
                    const count = uses.get(c.id) ?? 0;
                    return (
                      <li key={c.id} className="flex items-center justify-between gap-4 px-5 py-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="text-sm text-muted">{count} pemakaian</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Link
                            href={`/kategori/${c.id}`}
                            className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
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
