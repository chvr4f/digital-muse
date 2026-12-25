import "server-only";
import { notFound } from "next/navigation";
import { getProfile, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import type { QueueItem, QueueView } from "@/lib/reports";

/**
 * Admins only: anyone else gets the ordinary "not found" (the page doesn't say it
 * exists). The database checks again on every read and decision.
 */
export async function requireAdmin(path: string) {
  const user = await requireUser(path);
  const profile = await getProfile(user.id);
  if (!profile?.is_admin) notFound();
  return { user, profile };
}

/** The moderation queue, one row per reported thing; null if it couldn't be read. */
export async function getReportQueue(view: QueueView): Promise<QueueItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_queue", {
    p_status: view === "open" ? "open" : "resolved",
    p_limit: 100,
  });
  if (error) {
    console.error("[admin] report queue", error.code, error.message);
    return null;
  }
  return (data ?? []).map((row) => ({
    type: row.target_type,
    id: row.target_id,
    reports: row.reports,
    reasons: row.reasons ?? [],
    firstAt: row.first_at,
    lastAt: row.last_at,
    resolution: row.resolution ?? null,
    resolvedAt: row.resolved_at ?? null,
    exists: row.exists_still,
    hidden: row.is_hidden,
    title: row.title ?? "Untitled",
    excerpt: row.excerpt ?? null,
    imageUrl: row.image_url ?? null,
    author: row.author_name?.trim() || null,
    museum: row.museum_name && row.museum_slug ? { name: row.museum_name, slug: row.museum_slug } : null,
    owner: row.owner_name?.trim() || null,
  }));
}

export type MuseLetter = Pick<
  Database["public"]["Tables"]["contact_messages"]["Row"],
  "id" | "user_id" | "topic" | "name" | "email" | "message" | "status" | "created_at"
>;

/** Letters from the contact page, newest first; null if they couldn't be read. */
export async function getLetters(archive: boolean): Promise<MuseLetter[] | null> {
  const supabase = await createClient();
  const query = supabase.from("contact_messages").select("id, user_id, topic, name, email, message, status, created_at");
  const { data, error } = await (archive ? query.eq("status", "archived") : query.neq("status", "archived"))
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[admin] letters", error.code, error.message);
    return null;
  }
  return data;
}

/** How many letters nobody has opened yet. */
export async function countNewLetters() {
  const supabase = await createClient();
  const { count } = await supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}

/** How many things wait in the open queue (for the link on /me). */
export async function countOpenReports() {
  const supabase = await createClient();
  const { count } = await supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open");
  return count ?? 0;
}
