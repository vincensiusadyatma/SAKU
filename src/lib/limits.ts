// Largest amount a form may send. The database column is a 32-bit integer (max 2,147,483,647), so a bigger
// value would fail inside Postgres instead of showing a form error.
export const MAX_AMOUNT = 2_000_000_000;
