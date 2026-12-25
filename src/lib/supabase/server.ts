import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import type { Database } from "@/lib/database.types";
import { cookieOptions, supabaseKey, supabaseUrl } from "./env";

/** Acts as the signed-in member. Row level security decides what it can touch. */
export const memberDb = cache(async () => {
  await connection(); // Session checks read the clock, so this never runs in a prerender.
  const store = await cookies();
  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
});

/** Acts as a visitor. The only client allowed inside "use cache", so cached data is public data. */
export const publicDb = () =>
  createClient<Database>(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });

export type Db = ReturnType<typeof publicDb>;
