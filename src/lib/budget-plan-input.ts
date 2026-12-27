import * as z from "zod";
import { MAX_AMOUNT } from "@/lib/limits";

export const budgetPlanSchema = z.object({
  name: z.string().trim().min(1).max(60),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
});
