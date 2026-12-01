import { logout } from "@/app/actions/auth";
import { requireUser } from "@/lib/session";

export default async function Home() {
  const user = await requireUser();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Saku</h1>
        <form action={logout}>
          <button type="submit" className="rounded-md border border-foreground/20 px-4 py-2">
            Keluar
          </button>
        </form>
      </header>
      <p>Halo, {user.username}.</p>
    </main>
  );
}
