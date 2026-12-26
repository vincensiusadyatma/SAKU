"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import type { FormState } from "@/lib/form-state";

export type Field =
  | { type: "text"; name: string; label: string; defaultValue?: string; placeholder?: string; maxLength?: number }
  | { type: "amount"; name: string; label: string; defaultValue?: number }
  | { type: "date"; name: string; label: string; defaultValue?: string }
  | { type: "password"; name: string; label: string; defaultValue?: string }
  | { type: "check"; name: string; label: string; description?: string; defaultChecked?: boolean }
  | { type: "select"; name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string }
  | {
      type: "choice";
      name: string;
      label: string;
      options: { value: string; label: string }[];
      defaultValue?: string;
      disabled?: boolean;
    };

const inputClass =
  "h-12 rounded-xl border border-line bg-surface px-4 font-normal placeholder:text-faint focus-visible:outline-2 focus-visible:outline-brand";

const formatAmount = (digits: string) => (digits ? new Intl.NumberFormat("id-ID").format(Number(digits)) : "");

/** Generic create/edit form for the master data and bill pages. */
export function RecordForm({
  action,
  fields,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  fields: Field[];
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="card flex flex-col gap-5 p-6">
      {fields.map((field) => (
        <FieldInput key={field.name} field={field} />
      ))}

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

function FieldInput({ field }: { field: Field }) {
  if (field.type === "check") {
    return (
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 transition-colors hover:bg-subtle has-checked:border-brand has-checked:bg-brand-soft">
        <input type="checkbox" name={field.name} defaultChecked={field.defaultChecked} className="mt-0.5 size-5 shrink-0 accent-brand" />
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">{field.label}</span>
          {field.description && <span className="text-sm text-muted">{field.description}</span>}
        </span>
      </label>
    );
  }

  if (field.type === "amount") return <AmountInput name={field.name} label={field.label} defaultValue={field.defaultValue} />;

  if (field.type === "select") {
    return (
      <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
        {field.label}
        <select name={field.name} defaultValue={field.defaultValue} required className={inputClass}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === "choice") {
    return (
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-soft">{field.label}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {field.options.map((o) => (
            <label key={o.value} className="cursor-pointer">
              <input
                type="radio"
                name={field.name}
                value={o.value}
                defaultChecked={field.defaultValue === o.value}
                disabled={field.disabled}
                required
                className="peer sr-only"
              />
              <span className="flex h-12 items-center rounded-xl border border-line bg-surface px-4 text-sm transition-colors peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:font-medium peer-checked:text-accent peer-disabled:opacity-60 peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                {o.label}
              </span>
            </label>
          ))}
        </div>
        {field.disabled && <p className="mt-2 text-xs text-muted">Jenis tidak bisa diubah setelah dibuat.</p>}
      </fieldset>
    );
  }

  return (
    <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
      {field.label}
      <input
        name={field.name}
        type={field.type === "date" ? "date" : field.type === "password" ? "password" : "text"}
        required
        maxLength={field.type === "text" ? field.maxLength : undefined}
        placeholder={field.type === "text" ? field.placeholder : undefined}
        defaultValue={field.defaultValue}
        className={inputClass}
      />
    </label>
  );
}

export function AmountInput({ name, label, defaultValue }: { name: string; label: string; defaultValue?: number }) {
  const [digits, setDigits] = useState(defaultValue !== undefined ? String(defaultValue) : "");
  const id = useId();

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <div className="flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 focus-within:outline-2 focus-within:outline-brand">
        <span className="text-faint">Rp</span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={formatAmount(digits)}
          onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 12))}
          className="w-full min-w-0 bg-transparent tabular-nums outline-none"
        />
      </div>
      <input type="hidden" name={name} value={digits} />
    </div>
  );
}

/** Delete button that asks for confirmation first. */
export function ConfirmForm({
  action,
  message,
  label,
}: {
  action: (formData: FormData) => Promise<void>;
  message: string;
  label: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      <button
        type="submit"
        className="inline-flex h-10 sm:h-9 items-center rounded-lg px-3 text-sm font-medium text-negative transition-colors hover:bg-negative-soft"
      >
        {label}
      </button>
    </form>
  );
}
