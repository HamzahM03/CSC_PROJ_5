import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.js";

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();

if (!supabaseUrl || !publishableKey?.startsWith("sb_publishable_")) {
  throw new Error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the project's URL and publishable key");
}

export const createAuthClient = () => createClient<Database>(supabaseUrl, publishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

// Bind the verified token to this request's client so PostgREST applies the user's RLS policies.
export const createUserDatabase = (accessToken: string) => createClient<Database>(
  supabaseUrl,
  publishableKey,
  { accessToken: async () => accessToken }
);
