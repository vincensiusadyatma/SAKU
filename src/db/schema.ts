import { sql } from "drizzle-orm";
import { check, integer, primaryKey, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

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
  type: text("type", { enum: ["bank", "cash", "ewallet"] }).notNull().default("bank"),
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
    // The expense created when the bill was paid. Null while unpaid. deleteTransaction unlinks it first,
    // because the generated migration has no ON DELETE clause.
    paymentTransactionId: integer("payment_transaction_id").references(() => transactions.id),
  },
  (t) => [check("bills_amount_check", sql`${t.amount} > 0`)],
);

export const tags = sqliteTable("tags", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(), // lowercase
});

export const transactionTags = sqliteTable(
  "transaction_tags",
  {
    transactionId: integer("transaction_id").notNull().references(() => transactions.id, { onDelete: "cascade" }),
    tagId: integer("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.transactionId, t.tagId] })],
);

// A template: one transaction is created per month, on dayOfMonth, from startMonth on. Income and expense only.
export const recurring = sqliteTable(
  "recurring",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    note: text("note").notNull(),
    amount: integer("amount").notNull(),
    accountId: integer("account_id").notNull().references(() => accounts.id),
    categoryId: integer("category_id").notNull().references(() => categories.id),
    dayOfMonth: integer("day_of_month").notNull(), // 1-28, so every month has that day
    startMonth: text("start_month").notNull(), // YYYY-MM
    lastMonth: text("last_month"), // YYYY-MM of the newest transaction created, null before the first
  },
  (t) => [
    check("recurring_amount_check", sql`${t.amount} > 0`),
    check("recurring_day_check", sql`${t.dayOfMonth} between 1 and 28`),
  ],
);
