import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { updateTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { TransactionForm } from "@/components/transaction-form";
import { db } from "@/db";
import { transactions } from "@/db/schema";
import { loadBudgetPlans } from "@/lib/ledger-data";
import { getFormOptions } from "@/lib/transaction-options";
import { tagsByTransaction } from "@/lib/tags";
import { requireUser } from "@/lib/session";

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [[row], { accounts, categories }, tags, plans] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, user.id))),
    getFormOptions(user.id),
    tagsByTransaction(user.id, [id]),
    loadBudgetPlans(user.id),
  ]);
  if (!row) notFound();

  const kind =
    row.toAccountId !== null ? "transfer" : (categories.find((c) => c.id === row.categoryId)?.type ?? "expense");

  return (
    <AppShell username={user.username} active="Transaksi">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Edit transaksi" back={{ href: "/transaksi", label: "Kembali ke transaksi" }} />

        <TransactionForm
          action={updateTransaction.bind(null, id)}
          accounts={accounts}
          categories={categories}
          plans={plans}
          defaults={{
            kind,
            date: row.date,
            amount: row.amount,
            accountId: row.accountId,
            categoryId: row.categoryId,
            toAccountId: row.toAccountId,
            planId: row.budgetPlanId,
            note: row.note,
            tags: tags.get(id) ?? [],
          }}
          submitLabel="Simpan perubahan"
          cancelHref="/transaksi"
        />
      </main>
    </AppShell>
  );
}
