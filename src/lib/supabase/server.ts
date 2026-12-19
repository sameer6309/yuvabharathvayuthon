import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

export function getSupabasePublicEnv(): { url: string | undefined; key: string | undefined } {
  // Use dynamic env reference so Next.js/Turbopack reads live runtime env vars on the server
  // instead of freezing a build-time NEXT_PUBLIC_* value from .env.local.
  const env = process.env;
  const url = (env["SUPABASE_URL"] || env["NEXT_PUBLIC_SUPABASE_URL"])?.trim() || undefined;
  const key =
    (
      env["SUPABASE_PUBLISHABLE_KEY"] ||
      env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] ||
      env["SUPABASE_ANON_KEY"] ||
      env["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
    )?.trim() || undefined;
  return { url, key };
}

/**
 * Server-side Supabase client for Next.js App Router Server Components,
 * Route Handlers, and Server Actions using Next.js cookie store.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const { url, key } = getSupabasePublicEnv();
  if (!url || !key) {
    throw new Error(
      "Supabase server client is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your environment."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where setting cookies is not permitted;
          // proxy/middleware or Route Handlers handle session cookie refreshes.
        }
      },
    },
  });
}

export async function createSupabaseServerClientOrNull(): Promise<SupabaseClient | null> {
  const { url, key } = getSupabasePublicEnv();
  if (!url || !key) return null;
  return createSupabaseServerClient();
}
