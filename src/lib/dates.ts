import { format } from "date-fns";

const DAY_MS = 86_400_000;

// Dates are stored as YYYY-MM-DD. Compare them in UTC so the server time zone does not shift the day.
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const todayIso = () => format(new Date(), "yyyy-MM-dd");

/** Positive when iso is after fromIso. */
export const daysBetween = (fromIso: string, iso: string) => Math.round((utc(iso) - utc(fromIso)) / DAY_MS);

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
