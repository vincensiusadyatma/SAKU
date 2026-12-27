"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { changeTransaction, insertTransaction, parseTransaction, removeTransaction } from "@/lib/transaction-service";

export type TransactionState = { error: string } | undefined;

const invalid: TransactionState = { error: "Periksa lagi isian transaksi." };

function refresh() {
  revalidatePath("/transaksi");
  revalidatePath("/budget");
  revalidatePath("/");
}

export async function createTransaction(_prev: TransactionState, formData: FormData): Promise<TransactionState> {
  const user = await requireUser();
  const input = await parseTransaction(user.id, Object.fromEntries(formData));
  if (!input) return invalid;

  await insertTransaction(user.id, input);
  refresh();
  redirect("/transaksi");
}

export async function updateTransaction(id: number, _prev: TransactionState, formData: FormData): Promise<TransactionState> {
  const user = await requireUser();
  const input = await parseTransaction(user.id, Object.fromEntries(formData));
  if (!input) return invalid;

  const result = await changeTransaction(user.id, id, input);
  if (result === "paid-bill") return { error: "Transaksi ini hasil pembayaran tagihan. Ubah lewat halaman Tagihan." };
  refresh();
  redirect("/transaksi");
}

export async function deleteTransaction(id: number): Promise<void> {
  const user = await requireUser();
  await removeTransaction(user.id, id);
  refresh();
}
