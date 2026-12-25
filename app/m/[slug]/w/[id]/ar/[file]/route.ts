import { z } from "zod";
import { arSize, toGlb, toUsdz } from "@/lib/ar";
import { jpegOf } from "@/lib/ogPicture";
import { getPublicPiece } from "../../../../data";

/** The files a phone's AR viewer asks for, and what each one is called on the wire. */
const FILES = {
  "piece.glb": { type: "model/gltf-binary", make: toGlb },
  "piece.usdz": { type: "model/vnd.usdz+zip", make: toUsdz },
} as const;

/** Sharp enough to walk up to, small enough for a phone's memory. */
const MAX_TEXTURE = 2048;

const missing = () => new Response("Not found", { status: 404 });

/** One work on show, as a 3D canvas at its true size (lib/ar.ts). */
export async function GET(_: Request, { params }: RouteContext<"/m/[slug]/w/[id]/ar/[file]">) {
  const { slug, id, file } = await params;
  const kind = Object.hasOwn(FILES, file) ? FILES[file as keyof typeof FILES] : null;
  if (!kind || !z.uuid().safeParse(id).success) return missing();
  const found = await getPublicPiece(slug, id);
  if (!found) return missing();
  const { piece, museum } = found;
  const size = arSize(piece.aspect, piece.widthCm, piece.heightCm);
  if (!size) return missing();
  const jpeg = await jpegOf(piece.url, MAX_TEXTURE, MAX_TEXTURE, "inside");
  if (!jpeg) return new Response("The picture couldn't be read.", { status: 502 });

  return new Response(kind.make(size, jpeg), {
    headers: {
      "Content-Type": kind.type,
      "Content-Disposition": `inline; filename="${file}"`,
      // the artist may change the size or take it down: an hour is long enough to save the work of making it twice
      "Cache-Control": museum.preview ? "private, no-store" : "public, max-age=600, s-maxage=3600",
    },
  });
}
