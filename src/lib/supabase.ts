import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { UserProfile } from "../types";
import { resolveUserRole } from "./adminConfig";

function readEnvValue(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  if (!value || value.toLowerCase() === "undefined" || value.toLowerCase() === "null") {
    return "";
  }
  return value;
}

const memoryStorage = new Map<string, string>();

const safeAuthStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Fallback for restricted WebViews or private browsing
    }
    return memoryStorage.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    memoryStorage.set(key, value);
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota / security errors
    }
  },
  removeItem(key: string): void {
    memoryStorage.delete(key);
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  },
};

function initSupabaseClient(): {
  client: SupabaseClient | null;
  error: string | null;
} {
  try {
    const env = (import.meta as { env?: Record<string, unknown> }).env;
    const supabaseUrl = readEnvValue(env?.VITE_SUPABASE_URL);
    const supabaseAnonKey = readEnvValue(env?.VITE_SUPABASE_ANON_KEY);

    if (!supabaseUrl && !supabaseAnonKey) {
      return {
        client: null,
        error:
          "Supabase is not configured: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing.",
      };
    }
    if (!supabaseUrl) {
      return {
        client: null,
        error: "Supabase is not configured: VITE_SUPABASE_URL is missing.",
      };
    }
    if (!supabaseAnonKey) {
      return {
        client: null,
        error: "Supabase is not configured: VITE_SUPABASE_ANON_KEY is missing.",
      };
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(supabaseUrl);
    } catch {
      return {
        client: null,
        error: `Invalid VITE_SUPABASE_URL ("${supabaseUrl}"): must be a valid HTTP or HTTPS URL.`,
      };
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return {
        client: null,
        error: `Invalid VITE_SUPABASE_URL ("${supabaseUrl}"): must start with https:// or http://.`,
      };
    }

    const client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: safeAuthStorage,
      },
    });

    return { client, error: null };
  } catch (err) {
    return {
      client: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const { client: initializedClient, error: initializedError } = initSupabaseClient();

export const supabase: SupabaseClient | null = initializedClient;
export const supabaseConfigError: string | null = initializedError;

export function mapSupabaseUser(user: User): UserProfile {
  const email = (user.email || "").trim().toLowerCase();
  const metaName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";
  const explicitRole =
    user.app_metadata?.role ?? user.user_metadata?.role ?? undefined;
  return {
    id: user.id,
    name: metaName || (email ? email.split("@")[0] : "User"),
    email,
    role: resolveUserRole(email, explicitRole),
    provider: "email",
  };
}
