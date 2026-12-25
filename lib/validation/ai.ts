import { z } from "zod";

/** Ask for a title, medium and tags for one of your pieces. */
export const suggestSchema = z.object({ artworkId: z.uuid() });

/** Ask the curator to propose a hang for one of your rooms. */
export const curateSchema = z.object({
  roomId: z.uuid(),
  mode: z.enum(["color", "timeline", "theme"], { error: "Choose how to hang the room." }),
  /** Bring in pieces from the library that hang nowhere, until the room is full. */
  fill: z.boolean().optional().default(false),
});

/** Ask for a draft of a room's introduction. */
export const introSchema = z.object({ roomId: z.uuid() });

/** Longest curator's note a member can keep (the database allows a little more). */
export const NOTE_MAX = 200;
