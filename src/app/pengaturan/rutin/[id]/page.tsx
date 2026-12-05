import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateRecurring } from "@/app/actions/recurring";
import { AppShell } from "@/components/app-shell";
import { RecurringForm } from "@/components/recurring-form";
import { db } from "@/db";
import { categories, recurring } from "@/db/schema";
import { loadAccounts } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Periksa lagi isian transaksi berulang.",
});

export default async function EditRecurringPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const { error } = await searchParams;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [row] = await db
    .select()
    .from(recurring)
    .where(and(eq(recurring.id, id), eq(recurring.userId, user.id)));
  if (!row) notFound();

  const accountOptions = await loadAccounts(user.id);
  const categoryOptions = await db
    .select({ id: categories.id, name: categories.name, type: categories.type })
    .from(categories)
    .where(eq(categories.userId, user.id));

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/pengaturan/rutin"
            aria-label="Kembali ke transaksi berulang"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Ubah transaksi berulang</h1>
        </div>

        <p className="text-sm text-slate-500">Perubahan berlaku mulai bulan berikutnya. Transaksi yang sudah dibuat tidak berubah.</p>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERRORS[error]}
          </p>
        )}

        <RecurringForm
          action={updateRecurring.bind(null, id)}
          accounts={accountOptions}
          categories={categoryOptions}
          defaults={{
            note: row.note,
            amount: row.amount,
            accountId: row.accountId,
            categoryId: row.categoryId,
            dayOfMonth: row.dayOfMonth,
            startMonth: row.startMonth,
          }}
          submitLabel="Simpan perubahan"
          cancelHref="/pengaturan/rutin"
        />
      </main>
    </AppShell>
  );
}
