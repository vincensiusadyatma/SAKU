import { todayIso } from "@/lib/dates";
import { json, unauthorized } from "@/lib/mobile-api";
import { materializeRecurring } from "@/lib/recurring";
import { buildReport, reportPresets, reportRange } from "@/lib/report";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET ?dari=YYYY-MM-DD&sampai=YYYY-MM-DD: data yang sama dengan halaman Laporan web (src/app/laporan/page.tsx).
// Tanpa parameter: bulan ini sampai hari ini.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const today = todayIso();
  const params = new URL(request.url).searchParams;
  const { from, to } = reportRange(params.get("dari"), params.get("sampai"), today);

  await materializeRecurring(user.id, today);
  return json({ ...(await buildReport(user.id, from, to, today)), presets: reportPresets(today) });
}
