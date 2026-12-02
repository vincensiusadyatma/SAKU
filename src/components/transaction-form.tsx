"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { TransactionState } from "@/app/actions/transactions";
import { Glyph } from "@/components/finance-ui";

type Account = { id: number; name: string };
type Category = { id: number; name: string; type: "income" | "expense" };
type Kind = "expense" | "income" | "transfer";

type Props = {
  action: (state: TransactionState, formData: FormData) => Promise<TransactionState>;
  accounts: Account[];
  categories: Category[];
  defaults?: {
    kind: Kind;
    date: string;
    amount: number;
    accountId: number;
    categoryId: number | null;
    toAccountId: number | null;
    note: string | null;
    tags?: string[];
  };
  submitLabel: string;
  cancelHref: string;
};

const KINDS: { value: Kind; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];

const formatAmount = (digits: string) => (digits ? new Intl.NumberFormat("id-ID").format(Number(digits)) : "");

export function TransactionForm({ action, accounts, categories, defaults, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);

  const [kind, setKind] = useState<Kind>(defaults?.kind ?? "expense");
  const [amount, setAmount] = useState(defaults ? String(defaults.amount) : "");
  const [accountId, setAccountId] = useState<number | undefined>(defaults?.accountId ?? accounts[0]?.id);
  const [toAccountId, setToAccountId] = useState<number | undefined>(defaults?.toAccountId ?? undefined);
  const [categoryId, setCategoryId] = useState<number | undefined>(defaults?.categoryId ?? undefined);

  const isTransfer = kind === "transfer";
  const visibleCategories = categories.filter((c) => c.type === kind);
  const destinations = accounts.filter((a) => a.id !== accountId);

  function changeKind(next: Kind) {
    setKind(next);
    // Drop a category that does not fit the new kind.
    if (next === "transfer" || categories.find((c) => c.id === categoryId)?.type !== next) setCategoryId(undefined);
    if (next !== "transfer") setToAccountId(undefined);
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="kind" value={kind} />

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div role="group" aria-label="Jenis transaksi" className="grid grid-cols-3 rounded-2xl bg-slate-100 p-1">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => changeKind(k.value)}
              className={`h-10 rounded-xl text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#007a5c] ${
                kind === k.value
                  ? `bg-white shadow-sm ${k.value === "income" ? "text-[#007a5c]" : k.value === "expense" ? "text-red-700" : "text-slate-800"}`
                  : "text-slate-500"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <label htmlFor="amount-display" className="mt-6 block text-sm text-slate-500">
          Jumlah
        </label>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-slate-400">Rp</span>
          <input
            id="amount-display"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            required
            value={formatAmount(amount)}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 12))}
            className="w-full min-w-0 bg-transparent text-4xl font-semibold tabular-nums outline-none placeholder:text-slate-300"
          />
        </div>
        <input type="hidden" name="amount" value={amount} />
      </section>

      {!isTransfer && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-slate-700">Kategori</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {visibleCategories.map((c) => (
                <label key={c.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="categoryId"
                    value={c.id}
                    checked={categoryId === c.id}
                    onChange={() => setCategoryId(c.id)}
                    required
                    className="peer sr-only"
                  />
                  <span className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-2 text-center text-sm transition-colors peer-checked:border-[#007a5c] peer-checked:bg-[#e6f4ef] peer-checked:font-medium peer-checked:text-[#007a5c] peer-focus-visible:outline-2 peer-focus-visible:outline-[#007a5c]">
                    {c.name}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <fieldset>
          <legend className="mb-3 text-sm font-medium text-slate-700">{isTransfer ? "Dari rekening" : "Rekening"}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {accounts.map((a) => (
              <AccountOption
                key={a.id}
                name="accountId"
                account={a}
                checked={accountId === a.id}
                onSelect={() => {
                  setAccountId(a.id);
                  if (toAccountId === a.id) setToAccountId(undefined);
                }}
              />
            ))}
          </div>
        </fieldset>
      </section>

      {isTransfer && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-slate-700">Ke rekening</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {destinations.map((a) => (
                <AccountOption
                  key={a.id}
                  name="toAccountId"
                  account={a}
                  checked={toAccountId === a.id}
                  onSelect={() => setToAccountId(a.id)}
                />
              ))}
            </div>
          </fieldset>
        </section>
      )}

      <section className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Tanggal
          <input
            name="date"
            type="date"
            required
            defaultValue={defaults?.date ?? new Date().toISOString().slice(0, 10)}
            className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Catatan
          <input
            name="note"
            maxLength={200}
            placeholder={isTransfer ? "Contoh: tarik tunai" : "Contoh: makan siang"}
            defaultValue={defaults?.note ?? ""}
            className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
          Tag
          <input
            name="tags"
            maxLength={300}
            placeholder="Pisahkan dengan koma, contoh: liburan, kerja"
            defaultValue={defaults?.tags?.join(", ") ?? ""}
            className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          />
        </label>
      </section>

      {state?.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="flex h-12 items-center justify-center rounded-xl px-6 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-xl bg-[#007a5c] px-8 text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/20 transition-colors hover:bg-[#00634a] disabled:opacity-60"
        >
          {pending ? "Menyimpan…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function AccountOption({
  name,
  account,
  checked,
  onSelect,
}: {
  name: string;
  account: Account;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label className="cursor-pointer">
      <input type="radio" name={name} value={account.id} checked={checked} onChange={onSelect} required className="peer sr-only" />
      <span className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition-colors peer-checked:border-[#007a5c] peer-checked:bg-[#e6f4ef] peer-focus-visible:outline-2 peer-focus-visible:outline-[#007a5c]">
        <span aria-hidden="true" className="size-3 rounded-full border border-slate-300 peer-checked:border-[#007a5c] peer-checked:bg-[#007a5c]" />
        {account.name}
      </span>
    </label>
  );
}

export function DeleteTransactionForm({ action }: { action: (formData: FormData) => Promise<void> }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Hapus transaksi ini?")) e.preventDefault();
      }}
    >
      <button
        type="submit"
        className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
      >
        <Glyph name="trash" className="size-4" />
        Hapus
      </button>
    </form>
  );
}
