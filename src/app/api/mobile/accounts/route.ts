import { db } from "@/db";
import { accounts } from "@/db/schema";
import { loadAccounts } from "@/lib/ledger-data";
import { accountDeltas, withBalances } from "@/lib/ledger-sql";
import { accountSchema } from "@/lib/account-input";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET: rekening beserta saldo sekarang.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const [rows, deltas] = await Promise.all([loadAccounts(user.id), accountDeltas(user.id)]);
  const list = withBalances(rows, deltas);
  return json({ accounts: list });
}

// POST JSON: { name, initialBalance, type }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, accountSchema);
  if (!input) return fail("Periksa lagi isian rekening.");

  const [row] = await db.insert(accounts).values({ ...input, userId: user.id }).returning({ id: accounts.id });
  return json({ id: row.id }, 201);
}
