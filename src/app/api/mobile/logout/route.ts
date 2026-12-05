import { destroyBearerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await destroyBearerSession(request);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
