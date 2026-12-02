export const ACCOUNT_TYPES = ["bank", "cash", "ewallet"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  bank: "Rekening bank",
  cash: "Tunai",
  ewallet: "E-wallet",
};

export const ACCOUNT_TYPE_OPTIONS = ACCOUNT_TYPES.map((value) => ({ value, label: ACCOUNT_TYPE_LABEL[value] }));
