import { asc, eq, like } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { csvCell } from "@/lib/csv";
import { todayIso } from "@/lib/dates";
import { getUser } from "@/lib/session";

const KIND_LABEL = { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" } as const;

// GET /transaksi/export?month=YYYY-MM. Proxy checks the cookie; this checks the session in the database.
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const requested = new URL(request.url).searchParams.get("month") ?? "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : todayIso().slice(0, 7);

  const toAccount = alias(accounts, "to_account");
  const rows = db
    .select({
      date: transactions.date,
      amount: transactions.amount,
      note: transactions.note,
      toAccountId: transactions.toAccountId,
      categoryName: categories.name,
      categoryType: categories.type,
      accountName: accounts.name,
      toAccountName: toAccount.name,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(toAccount, eq(transactions.toAccountId, toAccount.id))
    .where(like(transactions.date, `${month}%`))
    .orderBy(asc(transactions.date), asc(transactions.id))
    .all();

  const header = ["Tanggal", "Jenis", "Kategori", "Rekening", "Rekening tujuan", "Jumlah", "Catatan"];
  const lines = rows.map((r) => {
    const kind = r.toAccountId !== null ? "transfer" : r.categoryType === "income" ? "income" : "expense";
    return [r.date, KIND_LABEL[kind], r.categoryName, r.accountName, r.toAccountName, r.amount, r.note]
      .map(csvCell)
      .join(",");
  });

  // BOM so Excel reads the file as UTF-8.
  const body = `﻿${[header.map(csvCell).join(","), ...lines].join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="saku-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
