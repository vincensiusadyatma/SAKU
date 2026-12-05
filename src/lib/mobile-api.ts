import type * as z from "zod";

// Helper bersama route /api/mobile/*. Semua respons JSON tidak di-cache.

export const noStore = { "Cache-Control": "no-store" };

export type Ctx = { params: Promise<{ id: string }> };

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: noStore });

export const fail = (error: string, status = 400) => json({ error }, status);

export const unauthorized = () => fail("Sesi berakhir.", 401);

/** "12" → 12. Null untuk id yang bukan bilangan bulat positif. */
export function parseId(value: string) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Isi body JSON yang sudah divalidasi, atau null bila tidak valid. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T> | null> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}
