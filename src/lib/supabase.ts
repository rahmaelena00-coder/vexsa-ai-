import { createClient, type SupabaseClient } from "@supabase/supabase-js";

interface SupabaseConfig {
  url: string;
  anonKey: string;
}

let clientPromise: Promise<SupabaseClient | null> | null = null;

function readBuildTimeConfig(): SupabaseConfig | null {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  return url && anonKey ? { url, anonKey } : null;
}

// Falls back to the server so the app still works when the VITE_ variables
// were not present at build time (the server also reads SUPABASE_URL / SUPABASE_ANON_KEY).
async function fetchRuntimeConfig(): Promise<SupabaseConfig | null> {
  try {
    const res = await fetch("/api/auth/config");
    if (!res.ok) return null;
    const data = (await res.json()) as { supabaseUrl?: string | null; supabaseAnonKey?: string | null };
    return data.supabaseUrl && data.supabaseAnonKey
      ? { url: data.supabaseUrl, anonKey: data.supabaseAnonKey }
      : null;
  } catch {
    return null;
  }
}

export function getSupabase(): Promise<SupabaseClient | null> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const config = readBuildTimeConfig() ?? (await fetchRuntimeConfig());
      if (!config) {
        console.error("Supabase config missing: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
        return null;
      }
      return createClient(config.url, config.anonKey, {
        auth: {
          flowType: "pkce",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: "vexsa_supabase_auth",
        },
      });
    })();
  }
  return clientPromise;
}
