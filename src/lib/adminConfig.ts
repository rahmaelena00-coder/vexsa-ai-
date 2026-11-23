import type { UserRole } from "../types";

export const ADMIN_EMAIL = "rahmaelena00@gmail.com";

export function isAdminEmail(email?: string | null): boolean {
  if (typeof email !== "string") return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function resolveUserRole(
  email?: string | null,
  explicitRole?: unknown
): UserRole {
  if (isAdminEmail(email)) {
    return "admin";
  }
  if (
    typeof explicitRole === "string" &&
    explicitRole.trim().toLowerCase() === "admin"
  ) {
    return "admin";
  }
  return "user";
}

export function isAdminUser(
  user?: { email?: string | null; role?: unknown } | null
): boolean {
  if (!user) return false;
  return isAdminEmail(user.email);
}
