import { createTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { TransactionForm } from "@/components/transaction-form";
import { todayIso } from "@/lib/dates";
import { loadBudgetPlans } from "@/lib/ledger-data";
import { getFormOptions } from "@/lib/transaction-options";
import { requireUser } from "@/lib/session";

export default async function NewTransactionPage() {
  const user = await requireUser();
  const [{ accounts, categories }, plans] = await Promise.all([getFormOptions(user.id), loadBudgetPlans(user.id)]);
  const canAdd = accounts.length > 0 && categories.length > 0;

  return (
    <AppShell username={user.username} active="Transaksi">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Tambah transaksi" back={{ href: "/transaksi", label: "Kembali ke transaksi" }} />

        {canAdd ? (
          <TransactionForm
            action={createTransaction}
            accounts={accounts}
            categories={categories}
            plans={plans}
            submitLabel="Simpan transaksi"
            cancelHref="/transaksi"
            today={todayIso()}
          />
        ) : (
          <p className="card p-6 text-sm text-ink-soft">
            Belum ada rekening atau kategori. Jalankan <code>npm run db:seed-finance</code> lalu muat ulang halaman.
          </p>
        )}
      </main>
    </AppShell>
  );
}
