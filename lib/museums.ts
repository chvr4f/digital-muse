import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

/** One museum in the list of what's on. */
export type Showing = {
  slug: string;
  name: string;
  artist: string;
  coverUrl: string | null;
  works: number;
  rooms: number;
  exhibition: string | null;
  closesOn: string | null;
};

/**
 * Open museums that chose to be listed and have something on their walls, the latest hung first.
 * Null when they couldn't be read, so a page can say so instead of claiming there are none.
 */
export async function nowShowing(limit: number, offset = 0): Promise<{ museums: Showing[]; total: number } | null> {
  const { data, error } = await createPublicClient().rpc("now_showing", { p_limit: limit, p_offset: offset });
  if (error) {
    console.error("[museums] now showing", error.message);
    return null;
  }
  return {
    total: data[0]?.total ?? 0,
    museums: data.map((m) => ({
      slug: m.slug,
      name: m.name,
      artist: m.artist,
      coverUrl: m.cover_url,
      works: m.works,
      rooms: m.rooms,
      exhibition: m.exhibition,
      closesOn: m.closes_on,
    })),
  };
}
