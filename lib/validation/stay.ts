import { z } from "zod";
import { STAY_MAX } from "@/lib/stay";

const seconds = z.number().int().min(1).max(STAY_MAX);
const spent = (most: number) => z.array(z.object({ id: z.uuid(), seconds })).max(most);

/** What a visitor's browser says about a walk (lib/stay.ts). The database checks every id against the museum. */
export const staySchema = z.object({
  museumId: z.uuid(),
  /** Shown inside another site, where browsers keep no cookie for us. */
  embedded: z.boolean(),
  seconds,
  lastRoom: z.uuid().nullable(),
  reachedEnd: z.boolean(),
  rooms: spent(100),
  pieces: spent(300),
});

export type StayInput = z.infer<typeof staySchema>;
