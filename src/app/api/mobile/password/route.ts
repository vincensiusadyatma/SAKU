import { eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getUserFromBearer, issueSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
  confirmPassword: z.string().max(128),
});

// POST JSON: { currentPassword, newPassword, confirmPassword }. Sesi lain keluar; sesi ini diganti token baru.
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, passwordSchema);
  if (!input) return fail("Password baru minimal 8 karakter.");
  if (input.newPassword !== input.confirmPassword) return fail("Konfirmasi password tidak sama.");

  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(input.currentPassword, row.passwordHash))) {
    return fail("Password saat ini salah.");
  }

  const passwordHash = await hashPassword(input.newPassword);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
  });
  const session = await issueSessionToken(user.id);
  return json({ accessToken: session.token, expiresAt: Math.floor(session.expiresAt.getTime() / 1000) });
}
