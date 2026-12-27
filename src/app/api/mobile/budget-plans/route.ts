import { db } from "@/db";
import { budgetPlans } from "@/db/schema";
import { budgetPlanSchema } from "@/lib/budget-plan-input";
import { loadBudgetPlans } from "@/lib/ledger-data";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET: budget tujuan (misal "Main ke Surabaya") dengan pengeluaran terpakai, terbaru dulu.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();
  return json({ plans: await loadBudgetPlans(user.id) });
}

// POST JSON: { name, amount }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, budgetPlanSchema);
  if (!input) return fail("Periksa lagi isian budget.");

  const [row] = await db.insert(budgetPlans).values({ ...input, userId: user.id }).returning({ id: budgetPlans.id });
  return json({ id: row.id }, 201);
}
