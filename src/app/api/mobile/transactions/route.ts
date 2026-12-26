import { todayIso } from "@/lib/dates";
import { materializeRecurring } from "@/lib/recurring";
import { getUserFromBearer } from "@/lib/session";
import { listTransactions } from "@/lib/transaction-list";
import { insertTransaction, parseTransaction } from "@/lib/transaction-service";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

// GET ?kind=&q=&dari=&sampai=&tag=&akun=&kategori=&page=  daftar transaksi + ringkasan, 10 per halaman.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });

  await materializeRecurring(user.id, todayIso());
  const params = Object.fromEntries(new URL(request.url).searchParams);
  return Response.json(await listTransactions(user.id, params), { headers: noStore });
}

// POST JSON: { kind, date, amount, accountId, categoryId | toAccountId, note?, tags? ("a, b") }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });

  const input = await parseTransaction(user.id, await request.json().catch(() => null));
  if (!input) return Response.json({ error: "Periksa lagi isian transaksi." }, { status: 400, headers: noStore });

  const id = await insertTransaction(user.id, input);
  return Response.json({ id }, { status: 201, headers: noStore });
}
