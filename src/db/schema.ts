import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  initialBalance: integer("initial_balance").notNull().default(0),
});

export const categories = sqliteTable(
  "categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    type: text("type", { enum: ["income", "expense"] }).notNull(),
  },
  (t) => [
    unique().on(t.name, t.type),
    check("categories_type_check", sql`${t.type} in ('income', 'expense')`),
  ],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(), // YYYY-MM-DD
    amount: integer("amount").notNull(), // Rupiah
    accountId: integer("account_id").notNull().references(() => accounts.id),
    // Income or expense: categoryId set, toAccountId null. Transfer: the reverse.
    categoryId: integer("category_id").references(() => categories.id),
    toAccountId: integer("to_account_id").references(() => accounts.id),
    note: text("note"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [
    check("transactions_amount_check", sql`${t.amount} > 0`),
    check(
      "transactions_kind_check",
      sql`(${t.toAccountId} is null and ${t.categoryId} is not null)
        or (${t.toAccountId} is not null and ${t.categoryId} is null and ${t.toAccountId} <> ${t.accountId})`,
    ),
  ],
);

export const budgets = sqliteTable(
  "budgets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    categoryId: integer("category_id").notNull().references(() => categories.id),
    month: text("month").notNull(), // YYYY-MM
    limitAmount: integer("limit_amount").notNull(),
  },
  (t) => [
    unique().on(t.categoryId, t.month),
    check("budgets_limit_check", sql`${t.limitAmount} > 0`),
  ],
);

export const bills = sqliteTable(
  "bills",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    amount: integer("amount").notNull(), // Rupiah
    dueDate: text("due_date").notNull(), // YYYY-MM-DD
    paidOn: text("paid_on"), // YYYY-MM-DD, null while unpaid
  },
  (t) => [check("bills_amount_check", sql`${t.amount} > 0`)],
);
