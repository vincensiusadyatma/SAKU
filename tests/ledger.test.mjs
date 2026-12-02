import assert from "node:assert/strict";
import { test } from "node:test";
import { accountBalances, categoryTotals, monthTotals, monthlyTrend, shiftMonth } from "../src/lib/ledger.ts";

const rows = [
  { date: "2026-11-05", amount: 6_000_000, accountId: 1, toAccountId: null, categoryId: 1, categoryName: "Gaji", kind: "income" },
  { date: "2026-11-10", amount: 500_000, accountId: 1, toAccountId: null, categoryId: 2, categoryName: "Makanan", kind: "expense" },
  { date: "2026-11-12", amount: 200_000, accountId: 1, toAccountId: 2, categoryId: null, categoryName: null, kind: "transfer" },
  { date: "2026-12-01", amount: 100_000, accountId: 2, toAccountId: null, categoryId: 3, categoryName: "Tagihan", kind: "expense" },
];

test("saldo akun: saldo awal + pemasukan - pengeluaran, transfer memindahkan saldo", () => {
  const out = accountBalances(
    [
      { id: 1, name: "Bank", initialBalance: 1_000_000 },
      { id: 2, name: "Dompet", initialBalance: 0 },
    ],
    rows,
  );
  assert.equal(out[0].balance, 1_000_000 + 6_000_000 - 500_000 - 200_000);
  assert.equal(out[1].balance, 200_000 - 100_000);
});

test("total bulan hanya menghitung pemasukan dan pengeluaran, bukan transfer", () => {
  assert.deepEqual(monthTotals(rows, "2026-11"), { income: 6_000_000, expense: 500_000, net: 5_500_000 });
});

test("kategori bulan ini", () => {
  assert.deepEqual(categoryTotals(rows, "2026-12", "expense"), [{ name: "Tagihan", value: 100_000 }]);
});

test("shiftMonth melewati batas tahun", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
});

test("tren enam bulan urut dari yang terlama", () => {
  const trend = monthlyTrend(rows, "2026-12", 6);
  assert.deepEqual(
    trend.map((p) => p.month),
    ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
  );
  assert.equal(trend[4].income, 6_000_000);
});
