import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { read } from "@/lib/supabase/read";
import { zipStream, type ZipEntry } from "@/lib/zip";

/** A large collection takes a while to pack. */
export const maxDuration = 300;

type Supabase = Awaited<ReturnType<typeof createClient>>;

const json = (value: unknown) => new TextEncoder().encode(`${JSON.stringify(value, null, 2)}\n`);

/** One spreadsheet cell: quoted when it must be, and never read as a formula. */
function cell(value: unknown) {
  if (value === null || value === undefined) return "";
  let s = Array.isArray(value) ? value.join("; ") : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csv(rows: Record<string, unknown>[], columns: string[]) {
  // the mark at the front tells Excel it's UTF-8
  return new TextEncoder().encode(
    `\uFEFF${[columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n")}\r\n`,
  );
}

/** Every row of a query, a thousand at a time (the most the API gives at once). */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) return rows;
  }
}

/** Everything the member has put into Muse, read as themselves: nobody else's rows can slip in. */
async function* everything(supabase: Supabase, user: { id: string; email: string | null }): AsyncGenerator<ZipEntry> {
  const [profileAnswer, museumAnswer, artworks, admires, follows, signed] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("museums").select("*").eq("owner_id", user.id).maybeSingle(),
    all((a, b) => supabase.from("artworks").select("*").eq("owner_id", user.id).order("created_at").range(a, b)),
    all((a, b) => supabase.from("admires").select("artwork_id, created_at").eq("user_id", user.id).order("created_at").range(a, b)),
    all((a, b) => supabase.from("follows").select("artist_id, created_at").eq("follower_id", user.id).order("created_at").range(a, b)),
    all((a, b) =>
      supabase.from("guestbook_entries").select("museum_id, body, created_at").eq("user_id", user.id).order("created_at").range(a, b),
    ),
  ]);
  // a copy that lacks something must fail, not pass for complete
  const profile = read(profileAnswer, "a profile to export");
  const museum = read(museumAnswer, "a museum to export");
  const museumId = museum?.id;
  const rooms = museumId ? await all((a, b) => supabase.from("rooms").select("*").eq("museum_id", museumId).order("order_index").range(a, b)) : [];
  const roomIds = rooms.map((r) => r.id);
  const placements = roomIds.length
    ? await all((a, b) => supabase.from("placements").select("*").in("room_id", roomIds).order("wall_slot").range(a, b))
    : [];
  const guestbook = museumId
    ? await all((a, b) =>
        supabase.from("guestbook_entries").select("body, guest_name, created_at, is_hidden").eq("museum_id", museumId).order("created_at").range(a, b),
      )
    : [];
  const enquiries = museumId
    ? await all((a, b) =>
        supabase.from("enquiries").select("name, email, message, artwork_title, status, created_at").eq("museum_id", museumId).order("created_at").range(a, b),
      )
    : [];

  yield {
    name: "README.txt",
    data: new TextEncoder().encode(
      [
        "Everything you've put into Muse, as it was on " + new Date().toISOString().slice(0, 10) + ".",
        "",
        "artworks.csv     your pieces, for a spreadsheet",
        "artworks.json    the same, with every detail",
        "pictures/        your pieces as Muse keeps them, named after their titles",
        "audio/           your audio guides, named the same way",
        "account.json     your profile and your museum",
        "rooms.json       your rooms and what hangs where",
        "guestbook.json   what visitors wrote in your guestbook",
        "enquiries.json   what visitors wrote to you, if anyone did",
        "activity.json    what you admired, whom you follow, and what you wrote in other guestbooks",
        "",
      ].join("\r\n"),
    ),
  };
  yield { name: "account.json", data: json({ email: user.email, profile, museum }) };
  yield { name: "artworks.json", data: json(artworks) };
  yield {
    name: "artworks.csv",
    data: csv(artworks, ["title", "year", "medium", "width_cm", "height_cm", "price", "for_sale", "tags", "story", "transcript", "admire_count", "created_at", "id"]),
  };
  yield {
    name: "rooms.json",
    data: json(rooms.map((r) => ({ ...r, walls: placements.filter((p) => p.room_id === r.id) }))),
  };
  yield { name: "guestbook.json", data: json(guestbook) };
  if (enquiries.length) yield { name: "enquiries.json", data: json(enquiries) };
  yield { name: "activity.json", data: json({ admired: admires, following: follows, guestbooks_signed: signed }) };

  const used = new Set<string>();
  for (const piece of artworks) {
    const ext = piece.image_path.split(".").pop() ?? "webp";
    const base =
      (piece.title ?? "")
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80) || "Untitled";
    let name = `${base}.${ext}`;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).${ext}`;
    used.add(name.toLowerCase());
    // a file that's gone missing costs only itself
    const { data: picture } = await supabase.storage.from("artworks").download(piece.image_path);
    if (picture) yield { name: `pictures/${name}`, data: new Uint8Array(await picture.arrayBuffer()) };
    else console.error("[export] picture missing", piece.id);
    if (!piece.audio_path) continue;
    const { data: voice } = await supabase.storage.from("audio").download(piece.audio_path);
    if (voice) {
      yield {
        name: `audio/${name.slice(0, -ext.length)}${piece.audio_path.split(".").pop()}`,
        data: new Uint8Array(await voice.arrayBuffer()),
      };
    } else console.error("[export] recording missing", piece.id);
  }
}

/** Downloads the member's data as a ZIP, written as it's read so its size doesn't matter. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=/account", request.url));
  const supabase = await createClient();
  const { error } = await supabase.rpc("take_ai_allowance", { p_action: "data_export" });
  if (error) {
    const limited = error.message.startsWith("rate_limit");
    if (!limited) console.error("[export]", error.code, error.message);
    return new Response(
      limited ? "You've downloaded your data five times today. Try again tomorrow." : "Something went wrong on our side. Try again in a moment.",
      { status: limited ? 429 : 500, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }
  return new Response(zipStream(everything(supabase, user)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="muse-${new Date().toISOString().slice(0, 10)}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
