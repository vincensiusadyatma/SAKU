"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { TransactionState } from "@/app/actions/transactions";
import { Glyph } from "@/components/finance-ui";
import { rupiah } from "@/lib/format";

type Account = { id: number; name: string };
type Category = { id: number; name: string; type: "income" | "expense" };
type Plan = { id: number; name: string; amount: number; spent: number };
type Kind = "expense" | "income" | "transfer";

type Props = {
  action: (state: TransactionState, formData: FormData) => Promise<TransactionState>;
  accounts: Account[];
  categories: Category[];
  plans: Plan[];
  defaults?: {
    kind: Kind;
    date: string;
    amount: number;
    accountId: number;
    categoryId: number | null;
    toAccountId: number | null;
    planId: number | null;
    note: string | null;
    tags?: string[];
  };
  submitLabel: string;
  cancelHref: string;
  today?: string; // WIB date from the server, used when there are no defaults. The browser's UTC date is a day behind before 07:00.
};

const KINDS: { value: Kind; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];

const formatAmount = (digits: string) => (digits ? new Intl.NumberFormat("id-ID").format(Number(digits)) : "");

export function TransactionForm({ action, accounts, categories, plans, defaults, submitLabel, cancelHref, today }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);

  const [kind, setKind] = useState<Kind>(defaults?.kind ?? "expense");
  const [amount, setAmount] = useState(defaults ? String(defaults.amount) : "");
  const [accountId, setAccountId] = useState<number | undefined>(defaults?.accountId ?? accounts[0]?.id);
  const [toAccountId, setToAccountId] = useState<number | undefined>(defaults?.toAccountId ?? undefined);
  const [categoryId, setCategoryId] = useState<number | undefined>(defaults?.categoryId ?? undefined);
  const [fromBudget, setFromBudget] = useState(defaults?.planId != null);
  const [planId, setPlanId] = useState<number | undefined>(defaults?.planId ?? undefined);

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

      <section className="card p-6">
        <div role="group" aria-label="Jenis transaksi" className="grid grid-cols-3 rounded-2xl bg-subtle-strong p-1">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => changeKind(k.value)}
              className={`h-10 rounded-xl text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
                kind === k.value
                  ? `bg-surface shadow-sm ${k.value === "income" ? "text-accent" : k.value === "expense" ? "text-negative" : "text-ink"}`
                  : "text-muted"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <label htmlFor="amount-display" className="mt-6 block text-sm text-muted">
          Jumlah
        </label>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-faint">Rp</span>
          <input
            id="amount-display"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            required
            value={formatAmount(amount)}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 12))}
            className={`w-full min-w-0 bg-transparent text-4xl font-semibold tracking-tight tabular-nums outline-none placeholder:text-faint sm:text-5xl ${kind === "income" ? "text-accent" : kind === "expense" ? "text-negative" : ""}`}
          />
        </div>
        <input type="hidden" name="amount" value={amount} />
      </section>

      {!isTransfer && (
        <section className="card p-6">
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-ink-soft">Kategori</legend>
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
                  <span className="flex h-12 items-center justify-center rounded-xl border border-line bg-surface px-2 text-center text-sm transition-colors peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:font-medium peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                    {c.name}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      )}

      {kind === "expense" && (
        <section className="card flex flex-col gap-3 p-6">
          <p id="source-label" className="text-sm font-medium text-ink-soft">
            Sumber
          </p>
          <div role="group" aria-labelledby="source-label" className="grid grid-cols-2 rounded-2xl bg-subtle-strong p-1">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={fromBudget === value}
                disabled={value && plans.length === 0}
                onClick={() => setFromBudget(value)}
                className={`h-10 rounded-xl text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60 ${
                  fromBudget === value ? "bg-surface text-ink shadow-sm" : "text-muted"
                }`}
              >
                {value ? "Budget" : "Non-budget"}
              </button>
            ))}
          </div>
          {plans.length === 0 && (
            <p className="text-sm text-muted">
              Belum ada budget tujuan.{" "}
              <Link href="/budget" className="font-medium text-accent hover:underline">
                Buat budget
              </Link>
            </p>
          )}
          {fromBudget ? (
            <fieldset>
              <legend className="mb-3 text-sm font-medium text-ink-soft">Pilih budget</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {plans.map((p) => {
                  const remaining = p.amount - p.spent;
                  const status = remaining < 0 ? `lewat ${rupiah(-remaining)}` : `sisa ${rupiah(remaining)}`;
                  return (
                    <AccountOption
                      key={p.id}
                      name="planId"
                      account={{ id: p.id, name: `${p.name} · ${status}` }}
                      checked={planId === p.id}
                      onSelect={() => setPlanId(p.id)}
                    />
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <input type="hidden" name="planId" value="" />
          )}
        </section>
      )}

      <section className="card p-6">
        <fieldset>
          <legend className="mb-3 text-sm font-medium text-ink-soft">{isTransfer ? "Dari rekening" : "Rekening"}</legend>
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
        <section className="card p-6">
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-ink-soft">Ke rekening</legend>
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

      <section className="grid gap-5 card p-6 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
          Tanggal
          <input
            name="date"
            type="date"
            required
            defaultValue={defaults?.date ?? today}
            className="h-12 rounded-xl border border-line bg-surface px-4 font-normal focus-visible:outline-2 focus-visible:outline-brand"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
          Catatan
          <input
            name="note"
            maxLength={200}
            placeholder={isTransfer ? "Contoh: tarik tunai" : "Contoh: makan siang"}
            defaultValue={defaults?.note ?? ""}
            className="h-12 rounded-xl border border-line bg-surface px-4 font-normal placeholder:text-faint focus-visible:outline-2 focus-visible:outline-brand"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft sm:col-span-2">
          Tag
          <input
            name="tags"
            maxLength={300}
            placeholder="Pisahkan dengan koma, contoh: liburan, kerja"
            defaultValue={defaults?.tags?.join(", ") ?? ""}
            className="h-12 rounded-xl border border-line bg-surface px-4 font-normal placeholder:text-faint focus-visible:outline-2 focus-visible:outline-brand"
          />
        </label>
      </section>

      {state?.error && (
        <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="flex h-12 items-center justify-center rounded-xl px-6 text-sm font-medium text-ink-soft transition-colors hover:bg-subtle-strong"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-xl bg-brand px-8 text-sm font-semibold text-white shadow-lg shadow-brand/20 transition-colors hover:bg-brand-strong disabled:opacity-60"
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
      <span className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm transition-colors peer-checked:border-brand peer-checked:bg-brand-soft peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
        <span aria-hidden="true" className="size-3 rounded-full border border-line peer-checked:border-brand peer-checked:bg-brand" />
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
        className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-negative transition-colors hover:bg-negative-soft"
      >
        <Glyph name="trash" className="size-4" />
        Hapus
      </button>
    </form>
  );
}
