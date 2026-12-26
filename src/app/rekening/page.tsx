import Link from "next/link";
import { createAccount, deleteAccount } from "@/app/actions/accounts";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph, PageHeader } from "@/components/finance-ui";
import { ConfirmForm, RecordForm } from "@/components/record-form";
import { ACCOUNT_TYPE_LABEL, ACCOUNT_TYPE_OPTIONS } from "@/lib/account-type";
import { todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { accountUseCounts, loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, withBalances } from "@/lib/ledger-sql";
import { materializeRecurring } from "@/lib/recurring";
import { requireUser } from "@/lib/session";

// Prototype-less, so a query like ?error=constructor cannot match an inherited key.
const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  dipakai: "Rekening tidak bisa dihapus karena dipakai transaksi.",
});

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  await materializeRecurring(user.id, todayIso());
  const [accountRows, deltas, uses] = await Promise.all([loadAccounts(user.id), accountDeltas(user.id), accountUseCounts(user.id)]);
  const list = withBalances(accountRows, deltas);

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Rekening"
          subtitle={`${list.length} rekening · total ${rupiah(list.reduce((sum, a) => sum + a.balance, 0))}`}
          back={{ href: "/pengaturan", label: "Kembali ke pengaturan" }}
        />

        {error && ERRORS[error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            {ERRORS[error]}
          </p>
        )}

        <section aria-label="Daftar rekening" className="card">
          {list.length === 0 ? (
            <Empty title="Belum ada rekening." />
          ) : (
            <ul className="divide-y divide-line-soft">
              {list.map((a) => {
                const count = uses.get(a.id) ?? 0;
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-accent">
                        <Glyph name="wallet" className="size-5" />
                      </span>
                      <div className="min-w-0">
                      <p className="truncate font-medium">{a.name}</p>
                      <p className="text-sm text-muted">
                        {ACCOUNT_TYPE_LABEL[a.type]} · Saldo awal {rupiah(a.initialBalance)} · {count} transaksi
                      </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <p className={`mr-2 font-semibold tabular-nums ${a.balance < 0 ? "text-negative" : ""}`}>{rupiah(a.balance)}</p>
                      <Link
                        href={`/transaksi?akun=${a.id}`}
                        className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
                      >
                        Mutasi
                      </Link>
                      <Link
                        href={`/rekening/${a.id}`}
                        className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
                      >
                        Ubah
                      </Link>
                      {count === 0 && (
                        <ConfirmForm action={deleteAccount.bind(null, a.id)} message={`Hapus rekening ${a.name}?`} label="Hapus" />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="new-account-heading" className="flex flex-col gap-3">
          <h2 id="new-account-heading" className="font-semibold">
            Tambah rekening
          </h2>
          <RecordForm
            action={createAccount}
            fields={[
              { type: "text", name: "name", label: "Nama rekening", placeholder: "Contoh: Bank BCA", maxLength: 50 },
              { type: "amount", name: "initialBalance", label: "Saldo awal", defaultValue: 0 },
              { type: "choice", name: "type", label: "Jenis", options: ACCOUNT_TYPE_OPTIONS, defaultValue: "bank" },
            ]}
            submitLabel="Tambah rekening"
            cancelHref="/pengaturan"
          />
        </section>
      </main>
    </AppShell>
  );
}
