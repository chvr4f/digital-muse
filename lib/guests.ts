import "server-only";
import { createHmac } from "node:crypto";
import { cookies, headers } from "next/headers";
import { VISITOR_COOKIE } from "@/lib/visitor";

/**
 * What limits a visitor without an account: an HMAC of their museum cookie and another of
 * their network address, each counted on its own (clearing cookies doesn't start a new day).
 * Neither the cookie nor the address is kept. Null when there's no key to make them with.
 */
export async function guestMarks(scope: string): Promise<string[] | null> {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  const [cookieStore, h] = await Promise.all([cookies(), headers()]);
  const mark = (kind: string, value: string) => createHmac("sha256", key).update(`guest:${kind}:${scope}:${value}`).digest("hex");
  const cookie = cookieStore.get(VISITOR_COOKIE)?.value;
  // the host in front of the site writes the visitor's address first
  const address = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip"))?.trim();
  const marks = [cookie ? mark("cookie", cookie) : null, address ? mark("address", address) : null].filter((m) => m !== null);
  // a visitor with neither shares one day's allowance with everyone like them
  return marks.length ? marks : [mark("none", "none")];
}
