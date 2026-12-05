import { db } from "@/db";
import { auditLog } from "@/db/schema";

export const AUDIT_LABEL = {
  user_create: "Tambah user",
  password_reset: "Reset password",
  role_change: "Ubah role",
  user_delete: "Hapus user",
} as const;
export type AuditAction = keyof typeof AUDIT_LABEL;

/** Records one user-management action. Call it after the change itself. */
export async function logAudit(
  actor: { id: number; username: string },
  action: AuditAction,
  targetUsername?: string,
  detail?: string,
) {
  await db.insert(auditLog).values({
    actorId: actor.id,
    actorUsername: actor.username,
    action,
    targetUsername: targetUsername ?? null,
    detail: detail ?? null,
  });
}
