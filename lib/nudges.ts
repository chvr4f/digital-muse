import { z } from "zod";

/** What a member can put away on Studio home: the checklist, once the museum is open. */
export const nudgeSchema = z.enum(["checklist"], { error: "Unknown suggestion." });
export type Nudge = z.infer<typeof nudgeSchema>;

/** Holds "checklist:<user id>,…": dismissals per member, so a shared browser doesn't hide them for others. */
export const NUDGE_COOKIE = "muse_nudges";

export function readDismissed(value: string | undefined) {
  return (value ?? "").split(",").filter((e) => /^[a-z]+:[0-9a-f-]{36}$/.test(e));
}

export function isDismissed(value: string | undefined, nudge: Nudge, userId: string) {
  return readDismissed(value).includes(`${nudge}:${userId}`);
}
