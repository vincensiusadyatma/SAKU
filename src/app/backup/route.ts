import { BACKUP_TABLES, csvDump, sqlDump, type BackupTable } from "@/lib/backup";
import { todayIso } from "@/lib/dates";
import { getUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /backup?format=sql                  full dump
// GET /backup?format=csv&table=<name>     one table as CSV
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const params = new URL(request.url).searchParams;
  const date = todayIso();
  const common = { "Cache-Control": "no-store" };

  if (params.get("format") === "sql") {
    return new Response(await sqlDump(user.id), {
      headers: {
        ...common,
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="saku-${date}.sql"`,
      },
    });
  }

  const table = params.get("table") as BackupTable | null;
  if (params.get("format") === "csv" && table && (BACKUP_TABLES as readonly string[]).includes(table)) {
    return new Response(await csvDump(user.id, table), {
      headers: {
        ...common,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="saku-${table}-${date}.csv"`,
      },
    });
  }

  return new Response("Format atau tabel tidak dikenal.", { status: 400 });
}
