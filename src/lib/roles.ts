// Roles and who may manage whom. Finance data is never shared: every role sees only its own rows.
// superadmin: manages admins and users, creates any role, resets the whole app (src/app/actions/reset.ts).
// admin:      manages users only (add, reset password, delete). Cannot touch admins or superadmins.
// user:       own finance data only.
export const ROLES = ["superadmin", "admin", "user"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = { superadmin: "Superadmin", admin: "Admin", user: "User" };

/** Roles the actor may give to a new user. */
export function assignableRoles(actor: Role): Role[] {
  if (actor === "superadmin") return ["superadmin", "admin", "user"];
  if (actor === "admin") return ["user"];
  return [];
}

/** Can the actor reset the password of, or delete, a user with this role? Callers also block acting on oneself. */
export function canManage(actor: Role, target: Role): boolean {
  if (actor === "superadmin") return target !== "superadmin";
  if (actor === "admin") return target === "user";
  return false;
}
