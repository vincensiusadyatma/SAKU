import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { tags, transactionTags } from "@/db/schema";
import { json, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET: semua tag beserta jumlah transaksi yang memakainya.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const list = await db
    .select({ id: tags.id, name: tags.name, uses: count(transactionTags.transactionId) })
    .from(tags)
    .leftJoin(transactionTags, eq(transactionTags.tagId, tags.id))
    .where(eq(tags.userId, user.id))
    .groupBy(tags.id)
    .orderBy(asc(tags.name));
  return json({ tags: list });
}
