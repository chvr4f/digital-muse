import { memberHome } from "@/lib/memberHome";

/** Who is asking, for the header of the static pages. Null when signed out. */
export async function GET() {
  return Response.json(await memberHome(), { headers: { "Cache-Control": "private, no-store" } });
}
