import Link from "next/link";
import { AmountInput } from "@/components/record-form";
import { todayIso } from "@/lib/dates";

type Option = { id: number; name: string };
type CategoryOption = Option & { type: "income" | "expense" };

const FIELD =
  "h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal focus-visible:outline-2 focus-visible:outline-[#007a5c]";

/** Create and edit form for a recurring template. Shared so both screens stay identical. */
export function RecurringForm({
  action,
  accounts,
  categories,
  defaults,
  submitLabel,
  cancelHref,
}: {
  action: (formData: FormData) => Promise<void>;
  accounts: Option[];
  categories: CategoryOption[];
  defaults?: { note: string; amount: number; accountId: number; categoryId: number; dayOfMonth: number; startMonth: string };
  submitLabel: string;
  cancelHref: string;
}) {
  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
        Keterangan
        <input name="note" required maxLength={80} placeholder="Contoh: Gaji bulanan" defaultValue={defaults?.note} className={FIELD} />
      </label>
      <AmountInput name="amount" label="Jumlah" defaultValue={defaults?.amount} />
      <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
        Kategori
        <select name="categoryId" required defaultValue={defaults?.categoryId} className={FIELD}>
          <optgroup label="Pemasukan">
            {categories
              .filter((c) => c.type === "income")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
          <optgroup label="Pengeluaran">
            {categories
              .filter((c) => c.type === "expense")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
        Rekening
        <select name="accountId" required defaultValue={defaults?.accountId} className={FIELD}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Tanggal tiap bulan (1-28)
          <input type="number" name="dayOfMonth" min={1} max={28} defaultValue={defaults?.dayOfMonth ?? 1} required className={FIELD} />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Mulai bulan
          <input
            type="month"
            name="startMonth"
            defaultValue={defaults?.startMonth ?? todayIso().slice(0, 7)}
            required
            className={FIELD}
          />
        </label>
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="flex h-11 items-center justify-center rounded-xl px-6 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
        >
          Batal
        </Link>
        <button
          type="submit"
          className="h-11 rounded-xl bg-[#007a5c] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#00634a]"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
