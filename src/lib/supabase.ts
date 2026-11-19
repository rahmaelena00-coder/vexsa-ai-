import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { UserProfile } from "../types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

export const supabaseConfigError: string | null =
  !supabaseUrl || !supabaseAnonKey
    ? "Supabase environment variables are missing: please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
    : null;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export function mapSupabaseUser(user: User): UserProfile {
  const email = (user.email || "").trim().toLowerCase();
  const metaName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";
  return {
    id: user.id,
    name: metaName || (email ? email.split("@")[0] : "User"),
    email,
    provider: "email",
  };
}
