import "server-only";
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, like, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { accounts, categories, tags, transactions, transactionTags } from "@/db/schema";
import { pageInfo, pageParam, PAGE_SIZE } from "@/lib/pagination";
import { tagsByTransaction } from "@/lib/tags";

// Daftar transaksi untuk API mobile. Filter dan ringkasan sama dengan halaman /transaksi di web.

const KINDS = ["income", "expense", "transfer"] as const;
type Kind = (typeof KINDS)[number];

export type ListParams = { dari?: string; sampai?: string; kind?: string; q?: string; tag?: string; page?: string };

export async function listTransactions(userId: number, sp: ListParams) {
  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
  let dari = isDate(sp.dari ?? "") ? (sp.dari as string) : "";
  let sampai = isDate(sp.sampai ?? "") ? (sp.sampai as string) : "";
  if (dari && sampai && dari > sampai) [dari, sampai] = [sampai, dari];
  const kind = (KINDS as readonly string[]).includes(sp.kind ?? "") ? (sp.kind as Kind) : "";
  // % and _ are LIKE wildcards. Dropping them makes the search match the text literally.
  const q = (sp.q ?? "").trim().slice(0, 50).replace(/[%_]/g, "");
  const tag = (sp.tag ?? "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 24);

  const dateCond = and(
    dari ? gte(transactions.date, dari) : undefined,
    sampai ? lte(transactions.date, sampai) : undefined,
  );
  const tagCond = tag
    ? inArray(
        transactions.id,
        db
          .select({ id: transactionTags.transactionId })
          .from(transactionTags)
          .innerJoin(tags, eq(transactionTags.tagId, tags.id))
          .where(eq(tags.name, tag)),
      )
    : undefined;
  const kindCond =
    kind === "transfer"
      ? isNotNull(transactions.toAccountId)
      : kind === "income" || kind === "expense"
        ? and(isNull(transactions.toAccountId), eq(categories.type, kind))
        : undefined;
  const searchCond = q ? or(like(transactions.note, `%${q}%`), like(categories.name, `%${q}%`)) : undefined;
  const filterCond = and(eq(transactions.userId, userId), dateCond, kindCond, searchCond, tagCond);

  const [totalRow] = await db
    .select({ total: count() })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(filterCond);
  const total = totalRow?.total ?? 0;
  const info = pageInfo(total, pageParam(sp.page));

  const toAccount = alias(accounts, "to_account");
  const rows = await db
    .select({
      id: transactions.id,
      date: transactions.date,
      amount: transactions.amount,
      note: transactions.note,
      accountId: transactions.accountId,
      toAccountId: transactions.toAccountId,
      categoryId: transactions.categoryId,
      accountName: accounts.name,
      toAccountName: toAccount.name,
      categoryName: categories.name,
      categoryType: categories.type,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(toAccount, eq(transactions.toAccountId, toAccount.id))
    .where(filterCond)
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(PAGE_SIZE)
    .offset(info.offset);
  const pageTags = await tagsByTransaction(userId, rows.map((r) => r.id));

  // Summary follows the date filter only. Transfers are excluded from income and expense.
  const [totals] = await db
    .select({
      income: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'income' then ${transactions.amount} end), 0)`.mapWith(Number),
      expense: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'expense' then ${transactions.amount} end), 0)`.mapWith(Number),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, userId), dateCond));

  return {
    total,
    page: info.page,
    pages: info.pages,
    income: totals?.income ?? 0,
    expense: totals?.expense ?? 0,
    items: rows.map((r) => ({
      id: r.id,
      date: r.date,
      amount: r.amount,
      note: r.note,
      kind: (r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense") as Kind,
      accountId: r.accountId,
      accountName: r.accountName,
      toAccountId: r.toAccountId,
      toAccountName: r.toAccountName,
      categoryId: r.categoryId,
      categoryName: r.categoryName,
      tags: pageTags.get(r.id) ?? [],
    })),
  };
}
