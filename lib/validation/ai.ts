import { z } from "zod";

/** Ask for a title, medium and tags for one of your pieces. */
export const suggestSchema = z.object({ artworkId: z.uuid() });

/** Ask the curator to propose a hang for one of your rooms. */
export const curateSchema = z.object({
  roomId: z.uuid(),
  mode: z.enum(["color", "timeline", "theme"], { error: "Choose how to hang the room." }),
});

/** Longest curator's note a member can keep (the database allows a little more). */
export const NOTE_MAX = 200;
