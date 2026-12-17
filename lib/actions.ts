import "server-only";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** What a Server Action returns when it can't do what was asked. */
export type Failure = {
  ok: false;
  error: string;
  field?: string;
  code?: "signed_out" | "plan_limit" | "conflict" | "not_found" | "rate_limit";
};
export type Result<T = object> = ({ ok: true } & T) | Failure;

export const SIGNED_OUT: Failure = {
  ok: false,
  code: "signed_out",
  error: "Your session has ended. Sign in again to pick up where you left off.",
};
export const UNEXPECTED: Failure = { ok: false, error: "Something went wrong on our side. Try again in a moment." };

/** The signed-in member and a Supabase client acting as them (row level security applies). */
export async function member() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

/** The first validation problem, phrased for the person who typed it. */
export function firstIssue(error: z.ZodError): Failure {
  const issue = error.issues[0];
  return { ok: false, error: issue?.message ?? "Check what you entered.", field: issue?.path.join(".") || undefined };
}

/** Every field's first problem, for forms that show errors beside each field. */
export function fieldIssues(error: z.ZodError): Failure & { fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fields[key] ??= issue.message;
  }
  return { ok: false, error: "Some fields need another look.", fields };
}
