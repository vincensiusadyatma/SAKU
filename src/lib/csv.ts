/**
 * One CSV cell. Quotes are doubled. Text that starts with = + - @ gets a leading ' so spreadsheets do not
 * run it as a formula. Numbers are never prefixed, so a negative value stays a number.
 */
export function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
