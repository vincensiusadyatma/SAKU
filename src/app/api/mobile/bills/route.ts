import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bills } from "@/db/schema";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { billSchema } from "@/lib/bill-input";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET: tagihan belum lunas (jatuh tempo terdekat dulu) dan yang sudah lunas (terbaru dulu).
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const all = await db
    .select({ id: bills.id, title: bills.title, amount: bills.amount, dueDate: bills.dueDate, paidOn: bills.paidOn, repeatMonthly: bills.repeatMonthly })
    .from(bills)
    .where(eq(bills.userId, user.id))
    .orderBy(asc(bills.dueDate));
  return json({
    unpaid: all.filter((b) => b.paidOn === null),
    paid: all.filter((b) => b.paidOn !== null).sort((a, b) => (b.paidOn ?? "").localeCompare(a.paidOn ?? "")),
  });
}

// POST JSON: { title, amount, dueDate, repeatMonthly? }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, billSchema);
  if (!input) return fail("Periksa lagi isian tagihan.");

  const [row] = await db.insert(bills).values({ ...input, userId: user.id, paidOn: null }).returning({ id: bills.id });
  return json({ id: row.id }, 201);
}
