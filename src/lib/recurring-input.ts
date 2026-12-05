import * as z from "zod";
import { MAX_AMOUNT } from "@/lib/limits";

export const recurringSchema = z.object({
  note: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
  accountId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  dayOfMonth: z.coerce.number().int().min(1).max(28),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/),
});
