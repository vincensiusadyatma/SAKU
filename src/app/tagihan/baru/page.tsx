import Link from "next/link";
import { createBill } from "@/app/actions/bills";
import { AppShell } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { todayIso } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export default async function NewBillPage() {
  const user = await requireUser();

  return (
    <AppShell username={user.username} active="Tagihan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <Link
            href="/tagihan"
            aria-label="Kembali ke tagihan"
            className="flex size-10 items-center justify-center rounded-full text-[#10261f] transition-colors hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            ←
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Tambah tagihan</h1>
        </div>

        <RecordForm
          action={createBill}
          fields={[
            { type: "text", name: "title", label: "Nama tagihan", placeholder: "Contoh: Cicilan motor", maxLength: 80 },
            { type: "amount", name: "amount", label: "Jumlah" },
            { type: "date", name: "dueDate", label: "Jatuh tempo", defaultValue: todayIso() },
          ]}
          submitLabel="Simpan tagihan"
          cancelHref="/tagihan"
        />
      </main>
    </AppShell>
  );
}
