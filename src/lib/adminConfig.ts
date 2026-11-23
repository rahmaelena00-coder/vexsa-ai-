import type { UserRole } from "../types";

export const ADMIN_EMAIL = "rahmaelena00@gmail.com";
const DEFAULT_ADMIN_EMAIL = ADMIN_EMAIL;

function parseAdminEmails(raw: unknown): Set<string> {
  const result = new Set<string>([DEFAULT_ADMIN_EMAIL]);
  if (typeof raw !== "string") return result;
  for (const part of raw.split(",")) {
    const clean = part.trim().toLowerCase();
    if (clean && clean.includes("@")) {
      result.add(clean);
    }
  }
  return result;
}

export function getAllowedAdminEmails(): Set<string> {
  const env = (import.meta as { env?: Record<string, unknown> }).env;
  return parseAdminEmails(env?.VITE_ADMIN_EMAIL);
}

export function isAdminEmail(email?: string | null): boolean {
  if (typeof email !== "string") return false;
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return getAllowedAdminEmails().has(clean);
}

export function resolveUserRole(
  email?: string | null,
  explicitRole?: unknown
): UserRole {
  if (
    typeof explicitRole === "string" &&
    explicitRole.trim().toLowerCase() === "admin"
  ) {
    return "admin";
  }
  return isAdminEmail(email) ? "admin" : "user";
}

export function isAdminUser(
  user?: { email?: string | null; role?: unknown } | null
): boolean {
  if (!user) return false;
  if (
    typeof user.role === "string" &&
    user.role.trim().toLowerCase() === "admin"
  ) {
    return true;
  }
  return isAdminEmail(user.email);
}
