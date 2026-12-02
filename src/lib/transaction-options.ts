import { asc } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories } from "@/db/schema";

/** Accounts and categories for the transaction form. */
export function getFormOptions() {
  const accountOptions = db.select({ id: accounts.id, name: accounts.name }).from(accounts).orderBy(asc(accounts.name)).all();
  const categoryOptions = db
    .select({ id: categories.id, name: categories.name, type: categories.type })
    .from(categories)
    .orderBy(asc(categories.type), asc(categories.name))
    .all();
  return { accounts: accountOptions, categories: categoryOptions };
}
