import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/session";

const MASTER = [
  { href: "/rekening", title: "Rekening", description: "Nama dan saldo awal rekening." },
  { href: "/kategori", title: "Kategori", description: "Kategori pemasukan dan pengeluaran." },
];

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <AppShell username={user.username} active="Pengaturan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Pengaturan</h1>

        <section aria-labelledby="master-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="master-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Data master
          </h2>
          <ul className="divide-y divide-slate-100">
            {MASTER.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-slate-500">{item.description}</p>
                  </div>
                  <span aria-hidden="true" className="text-slate-400">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </AppShell>
  );
}
