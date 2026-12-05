import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateBill } from "@/app/actions/bills";
import { AppShell } from "@/components/app-shell";
import { RecordForm } from "@/components/record-form";
import { db } from "@/db";
import { bills } from "@/db/schema";
import { requireUser } from "@/lib/session";

export default async function EditBillPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [row] = await db
    .select()
    .from(bills)
    .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
  if (!row) notFound();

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
          <h1 className="text-2xl font-semibold tracking-tight">Ubah tagihan</h1>
        </div>

        <RecordForm
          action={updateBill.bind(null, id)}
          fields={[
            { type: "text", name: "title", label: "Nama tagihan", defaultValue: row.title, maxLength: 80 },
            { type: "amount", name: "amount", label: "Jumlah", defaultValue: row.amount },
            { type: "date", name: "dueDate", label: "Jatuh tempo", defaultValue: row.dueDate },
          ]}
          submitLabel="Simpan perubahan"
          cancelHref="/tagihan"
        />
      </main>
    </AppShell>
  );
}
