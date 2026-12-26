const DAY_MS = 86_400_000;

// Dates are stored as YYYY-MM-DD. Compare them in UTC so the server time zone does not shift the day.
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

// "Today" is the Indonesian day (WIB), whatever time zone the server runs in.
const jakartaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" });
export const todayIso = () => jakartaDay.format(new Date());

/** Positive when iso is after fromIso. */
export const daysBetween = (fromIso: string, iso: string) => Math.round((utc(iso) - utc(fromIso)) / DAY_MS);

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Same day next month, clamped to the month's last day (31 Jan -> 28 Feb). */
export function nextMonthDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** iso moved by n days (negative goes back). */
export const addDays = (iso: string, n: number) => new Date(utc(iso) + n * DAY_MS).toISOString().slice(0, 10);
