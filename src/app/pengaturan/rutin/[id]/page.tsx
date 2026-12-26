import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { updateRecurring } from "@/app/actions/recurring";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { RecurringForm } from "@/components/recurring-form";
import { db } from "@/db";
import { recurring } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getFormOptions } from "@/lib/transaction-options";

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

  const [[row], { accounts: accountOptions, categories: categoryOptions }] = await Promise.all([
    db
      .select()
      .from(recurring)
      .where(and(eq(recurring.id, id), eq(recurring.userId, user.id))),
    getFormOptions(user.id),
  ]);
  if (!row) notFound();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Ubah transaksi berulang" back={{ href: "/pengaturan/rutin", label: "Kembali ke transaksi berulang" }} />

        <p className="text-sm text-muted">Perubahan berlaku mulai bulan berikutnya. Transaksi yang sudah dibuat tidak berubah.</p>

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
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
