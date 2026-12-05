import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateCategory } from "@/app/actions/categories";
import { AppShell } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { requireUser } from "@/lib/session";

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  if (!row) notFound();

  return (
    <AppShell username={user.username} active="Kategori">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/kategori"
            aria-label="Kembali ke kategori"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Ubah kategori</h1>
        </div>

        <RecordForm
          action={updateCategory.bind(null, id)}
          fields={[
            { type: "text", name: "name", label: "Nama kategori", defaultValue: row.name, maxLength: 40 },
            {
              type: "choice",
              name: "type",
              label: "Jenis",
              defaultValue: row.type,
              disabled: true,
              options: [
                { value: "expense", label: "Pengeluaran" },
                { value: "income", label: "Pemasukan" },
              ],
            },
          ]}
          submitLabel="Simpan perubahan"
          cancelHref="/kategori"
        />
      </main>
    </AppShell>
  );
}
