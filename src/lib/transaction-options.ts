import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories } from "@/db/schema";

/** Accounts and categories for the transaction form. */
export async function getFormOptions(userId: number) {
  const [accountOptions, categoryOptions] = await Promise.all([
    db
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .orderBy(asc(accounts.name)),
    db
      .select({ id: categories.id, name: categories.name, type: categories.type })
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(asc(categories.type), asc(categories.name)),
  ]);
  return { accounts: accountOptions, categories: categoryOptions };
}
