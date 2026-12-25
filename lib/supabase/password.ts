import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Whether this is the member's password, asked apart from their session: a wrong answer
 * signs nobody out. Supabase limits how often an address can try.
 */
export async function checkPassword(email: string, password: string): Promise<"right" | "wrong" | "later"> {
  const { url, key } = supabaseEnv();
  const apart = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await apart.auth.signInWithPassword({ email, password });
  if (!error) {
    await apart.auth.signOut({ scope: "local" });
    return "right";
  }
  return error.code === "invalid_credentials" ? "wrong" : "later";
}
