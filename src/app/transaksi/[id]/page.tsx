import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { TransactionForm } from "@/components/transaction-form";
import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getFormOptions } from "@/lib/transaction-options";
import { tagsByTransaction } from "@/lib/tags";
import { requireUser } from "@/lib/session";

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [row] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));
  if (!row) notFound();

  const { accounts, categories } = await getFormOptions(user.id);
  const kind =
    row.toAccountId !== null ? "transfer" : (categories.find((c) => c.id === row.categoryId)?.type ?? "expense");

  return (
    <AppShell username={user.username} active="Transaksi">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/transaksi"
            aria-label="Kembali ke transaksi"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Edit transaksi</h1>
        </div>

        <TransactionForm
          action={updateTransaction.bind(null, id)}
          accounts={accounts}
          categories={categories}
          defaults={{
            kind,
            date: row.date,
            amount: row.amount,
            accountId: row.accountId,
            categoryId: row.categoryId,
            toAccountId: row.toAccountId,
            note: row.note,
            tags: (await tagsByTransaction(user.id, [row.id])).get(row.id) ?? [],
          }}
          submitLabel="Simpan perubahan"
          cancelHref="/transaksi"
        />
      </main>
    </AppShell>
  );
}
