import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { SESSION_COOKIE as COOKIE } from "@/lib/session-cookie";

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// Only the hash is stored, so a leaked database file does not expose usable tokens.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Sesi baru di database, tanpa cookie. Web menaruhnya di cookie, app mobile memakainya sebagai Bearer token. */
export async function issueSessionToken(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + MAX_AGE_MS);

  await db.delete(sessions).where(lte(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

async function userByToken(token: string) {
  const [user] = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return user ?? null;
}

const bearerToken = (request: Request) => {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
};

/** User dari header "Authorization: Bearer <token>", atau null bila token tidak ada, salah, atau kedaluwarsa. */
export async function getUserFromBearer(request: Request) {
  const token = bearerToken(request);
  return token ? userByToken(token) : null;
}

export async function destroyBearerSession(request: Request) {
  const token = bearerToken(request);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function createSession(userId: number) {
  const { token, expiresAt } = await issueSessionToken(userId);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? userByToken(token) : null;
});

/** Call this in every protected page and Server Action. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

/** For superadmin-only pages and actions. Other users are sent to the settings page. */
export async function requireSuperadmin() {
  const user = await requireUser();
  if (user.role !== "superadmin") redirect("/pengaturan");
  return user;
}

/** For pages and actions that manage other users: superadmin and admin. Plain users are sent to the settings page. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role === "user") redirect("/pengaturan");
  return user;
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  cookieStore.delete(COOKIE);
}
