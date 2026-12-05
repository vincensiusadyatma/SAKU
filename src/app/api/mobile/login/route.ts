import { checkLogin, credentialsSchema, INVALID_LOGIN, LOCKED } from "@/lib/login";
import { issueSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

// Tanpa captcha. Batas 5 kali gagal per username (15 menit) dari checkLogin tetap berlaku.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = credentialsSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: INVALID_LOGIN }, { status: 400, headers: noStore });

  const outcome = await checkLogin(parsed.data);
  if (!outcome.ok) {
    const status = outcome.error === LOCKED ? 429 : 401;
    return Response.json({ error: outcome.error }, { status, headers: noStore });
  }

  // Token sesi biasa (disimpan hash-nya di tabel sessions), jadi bisa dicabut dan tidak butuh secret tambahan.
  const { token, expiresAt } = await issueSessionToken(outcome.user.id);
  return Response.json(
    { accessToken: token, expiresAt: Math.floor(expiresAt.getTime() / 1000), user: outcome.user },
    { headers: noStore },
  );
}
