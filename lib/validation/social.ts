import { z } from "zod";

/** Admire a piece, or take the admire back. The count always comes back from the database. */
export const admireSchema = z.object({
  artworkId: z.uuid(),
  admire: z.boolean(),
});
