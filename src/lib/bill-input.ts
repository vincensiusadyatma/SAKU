import * as z from "zod";
import { MAX_AMOUNT } from "@/lib/limits";

export const billSchema = z.object({
  title: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
  dueDate: z.iso.date(),
});
