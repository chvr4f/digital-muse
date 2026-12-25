import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { createPublicClient } from "@/lib/supabase/public";

/** Rebuilt at most once an hour. */
export const revalidate = 3600;

const PAGES = ["/", "/museums", "/demo", "/help", "/contact", "/credits", "/terms", "/privacy"];

/** The site's own pages and every open museum that chose to be listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const at = (path: string) => new URL(path, SITE_URL).href;
  const pages = PAGES.map((path) => ({ url: at(path) }));
  const { data, error } = await createPublicClient()
    .from("museums")
    .select("slug, updated_at")
    .eq("is_published", true)
    .eq("is_listed", true)
    .eq("is_hidden", false)
    .order("updated_at", { ascending: false })
    .limit(5000);
  // no database (a build without one): the pages alone are still a valid map
  if (error) {
    console.error("[sitemap] museums", error.message);
    return pages;
  }
  return [...pages, ...data.map((m) => ({ url: at(`/m/${m.slug}`), lastModified: m.updated_at }))];
}
