// Starter data for a new user. Keep in sync with scripts/seed-finance.mjs and scripts/seed-categories.mjs.
export const DEFAULT_ACCOUNTS = [
  { name: "Dompet", type: "cash" },
  { name: "Bank", type: "bank" },
] as const;

export const DEFAULT_CATEGORIES = [
  ...["Gaji", "Lainnya"].map((name) => ({ name, type: "income" as const })),
  ...["Makanan", "Tagihan", "Transportasi", "Hiburan", "Lainnya"].map((name) => ({ name, type: "expense" as const })),
];
