import * as z from "zod";
import { ACCOUNT_TYPES } from "@/lib/account-type";
import { MAX_AMOUNT } from "@/lib/limits";

export const accountSchema = z.object({
  name: z.string().trim().min(1).max(50),
  initialBalance: z.coerce.number().int().nonnegative().max(MAX_AMOUNT),
  type: z.enum(ACCOUNT_TYPES),
});
