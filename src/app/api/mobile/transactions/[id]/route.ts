import { getUserFromBearer } from "@/lib/session";
import { changeTransaction, parseTransaction, removeTransaction } from "@/lib/transaction-service";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
type Context = { params: Promise<{ id: string }> };

const parseId = (value: string) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export async function PUT(request: Request, { params }: Context) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });

  const id = parseId((await params).id);
  const input = id ? await parseTransaction(user.id, await request.json().catch(() => null)) : null;
  if (!id || !input) return Response.json({ error: "Periksa lagi isian transaksi." }, { status: 400, headers: noStore });

  const result = await changeTransaction(user.id, id, input);
  if (result === "paid-bill") {
    return Response.json(
      { error: "Transaksi ini hasil pembayaran tagihan. Ubah lewat halaman Tagihan." },
      { status: 409, headers: noStore },
    );
  }
  return Response.json({ id }, { headers: noStore });
}

export async function DELETE(request: Request, { params }: Context) {
  const user = await getUserFromBearer(request);
  if (!user) return Response.json({ error: "Sesi berakhir." }, { status: 401, headers: noStore });

  const id = parseId((await params).id);
  if (!id) return Response.json({ error: "Transaksi tidak ditemukan." }, { status: 404, headers: noStore });

  await removeTransaction(user.id, id);
  return Response.json({ ok: true }, { headers: noStore });
}
