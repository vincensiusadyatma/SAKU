import Link from "next/link";
import { createTransaction } from "@/app/actions/transactions";
import { AppShell } from "@/components/app-shell";
import { TransactionForm } from "@/components/transaction-form";
import { getFormOptions } from "@/lib/transaction-options";
import { requireUser } from "@/lib/session";

export default async function NewTransactionPage() {
  const user = await requireUser();
  const { accounts, categories } = await getFormOptions(user.id);
  const canAdd = accounts.length > 0 && categories.length > 0;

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
          <h1 className="text-2xl font-semibold tracking-tight">Tambah transaksi</h1>
        </div>

        {canAdd ? (
          <TransactionForm
            action={createTransaction}
            accounts={accounts}
            categories={categories}
            submitLabel="Simpan transaksi"
            cancelHref="/transaksi"
          />
        ) : (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Belum ada rekening atau kategori. Jalankan <code>npm run db:seed-finance</code> lalu muat ulang halaman.
          </p>
        )}
      </main>
    </AppShell>
  );
}
