import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { updateAccount } from "@/app/actions/accounts";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/finance-ui";
import { RecordForm } from "@/components/record-form";
import { db } from "@/db";
import { accounts } from "@/db/schema";
import { ACCOUNT_TYPE_OPTIONS } from "@/lib/account-type";
import { requireUser } from "@/lib/session";

export default async function EditAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [row] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, user.id)));
  if (!row) notFound();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Ubah rekening" back={{ href: "/rekening", label: "Kembali ke rekening" }} />

        <RecordForm
          action={updateAccount.bind(null, id)}
          fields={[
            { type: "text", name: "name", label: "Nama rekening", defaultValue: row.name, maxLength: 50 },
            { type: "amount", name: "initialBalance", label: "Saldo awal", defaultValue: row.initialBalance },
            { type: "choice", name: "type", label: "Jenis", options: ACCOUNT_TYPE_OPTIONS, defaultValue: row.type },
          ]}
          submitLabel="Simpan perubahan"
          cancelHref="/rekening"
        />
      </main>
    </AppShell>
  );
}
