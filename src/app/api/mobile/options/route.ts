import { getUserFromBearer } from "@/lib/session";
import { getFormOptions } from "@/lib/transaction-options";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

// Rekening dan kategori untuk form transaksi.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });
  return Response.json(await getFormOptions(user.id), { headers: noStore });
}
