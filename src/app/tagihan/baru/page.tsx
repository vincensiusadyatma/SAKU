import { createBill } from "@/app/actions/bills";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { RecordForm } from "@/components/record-form";
import { todayIso } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export default async function NewBillPage() {
  const user = await requireUser();

  return (
    <AppShell username={user.username} active="Tagihan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Tambah tagihan" back={{ href: "/tagihan", label: "Kembali ke tagihan" }} />

        <RecordForm
          action={createBill}
          fields={[
            { type: "text", name: "title", label: "Nama tagihan", placeholder: "Contoh: Cicilan motor", maxLength: 80 },
            { type: "amount", name: "amount", label: "Jumlah" },
            { type: "date", name: "dueDate", label: "Jatuh tempo", defaultValue: todayIso() },
            { type: "check", name: "repeatMonthly", label: "Tagihan bulanan", description: "Setelah dibayar, tagihan bulan berikutnya dibuat otomatis." },
          ]}
          submitLabel="Simpan tagihan"
          cancelHref="/tagihan"
        />
      </main>
    </AppShell>
  );
}
