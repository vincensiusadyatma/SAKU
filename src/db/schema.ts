import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  // Who may manage which user: see src/lib/roles.ts. The column is plain text, so no migration for a new value.
  role: text("role", { enum: ["superadmin", "admin", "user"] }).notNull().default("user"),
});

// Who changed which user, and when. Names are copied in, so entries stay readable after a user is deleted.
export const auditLog = pgTable("audit_log", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorUsername: text("actor_username").notNull(),
  action: text("action").notNull(),
  targetUsername: text("target_username"),
  detail: text("detail"),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// Failed login counts per username. Kept in the database so a lockout survives a restart.
// A row expires when its window ends; a new window starts after that.
export const loginAttempts = pgTable("login_attempts", {
  username: text("username").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
});

// Every finance table has userId. Each user sees and changes only their own rows.
const owner = () => integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" });

export const accounts = pgTable(
  "accounts",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    name: text("name").notNull(),
    initialBalance: integer("initial_balance").notNull().default(0),
    type: text("type", { enum: ["bank", "cash", "ewallet"] }).notNull().default("bank"),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const categories = pgTable(
  "categories",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    name: text("name").notNull(),
    type: text("type", { enum: ["income", "expense"] }).notNull(),
  },
  (t) => [
    unique().on(t.userId, t.name, t.type),
    check("categories_type_check", sql`${t.type} in ('income', 'expense')`),
  ],
);

// A named budget the user sets money aside for ("Main ke Surabaya"). Not tied to a month or a category, unlike budgets.
export const budgetPlans = pgTable(
  "budget_plans",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    name: text("name").notNull(),
    amount: integer("amount").notNull(), // Rupiah
  },
  (t) => [check("budget_plans_amount_check", sql`${t.amount} > 0`), index("budget_plans_user_idx").on(t.userId)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    date: text("date").notNull(), // YYYY-MM-DD
    amount: integer("amount").notNull(), // Rupiah
    accountId: integer("account_id").notNull().references(() => accounts.id),
    // Income or expense: categoryId set, toAccountId null. Transfer: the reverse.
    categoryId: integer("category_id").references(() => categories.id),
    toAccountId: integer("to_account_id").references(() => accounts.id),
    // The named budget this expense uses up. Null for non-budget, income, and transfers.
    budgetPlanId: integer("budget_plan_id").references(() => budgetPlans.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("transactions_amount_check", sql`${t.amount} > 0`),
    check(
      "transactions_kind_check",
      sql`(${t.toAccountId} is null and ${t.categoryId} is not null)
        or (${t.toAccountId} is not null and ${t.categoryId} is null and ${t.toAccountId} <> ${t.accountId})`,
    ),
    index("transactions_user_date_idx").on(t.userId, t.date),
    index("transactions_account_idx").on(t.accountId),
    index("transactions_category_idx").on(t.categoryId),
    index("transactions_budget_plan_idx").on(t.budgetPlanId),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    categoryId: integer("category_id").notNull().references(() => categories.id),
    month: text("month").notNull(), // YYYY-MM
    limitAmount: integer("limit_amount").notNull(),
  },
  (t) => [
    unique().on(t.categoryId, t.month),
    check("budgets_limit_check", sql`${t.limitAmount} > 0`),
    index("budgets_user_month_idx").on(t.userId, t.month),
  ],
);

export const bills = pgTable(
  "bills",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    title: text("title").notNull(),
    amount: integer("amount").notNull(), // Rupiah
    dueDate: text("due_date").notNull(), // YYYY-MM-DD
    paidOn: text("paid_on"), // YYYY-MM-DD, null while unpaid
    // The expense created when the bill was paid. Null while unpaid. deleteTransaction unlinks it first,
    // because the generated migration has no ON DELETE clause.
    paymentTransactionId: integer("payment_transaction_id").references(() => transactions.id),
    // Monthly bill: paying it creates next month's bill (see src/lib/bill-pay.ts).
    repeatMonthly: boolean("repeat_monthly").notNull().default(false),
  },
  (t) => [
    check("bills_amount_check", sql`${t.amount} > 0`),
    index("bills_user_due_idx").on(t.userId, t.dueDate),
    index("bills_payment_idx").on(t.paymentTransactionId),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
    name: text("name").notNull(), // lowercase
  },
  (t) => [unique().on(t.userId, t.name)],
);

export const transactionTags = pgTable(
  "transaction_tags",
  {
    transactionId: integer("transaction_id").notNull().references(() => transactions.id, { onDelete: "cascade" }),
    tagId: integer("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.transactionId, t.tagId] })],
);

// A template: one transaction is created per month, on dayOfMonth, from startMonth on. Income and expense only.
export const recurring = pgTable(
  "recurring",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    userId: owner(),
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
    index("recurring_user_idx").on(t.userId),
  ],
);
