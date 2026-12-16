import { z } from "zod";

/** Suggestions on Studio home that a member can put away. */
export const nudgeSchema = z.enum(["bio", "name"], { error: "Unknown suggestion." });
export type Nudge = z.infer<typeof nudgeSchema>;

/** Holds "bio:<user id>,name:<user id>": dismissals per member, so a shared browser doesn't hide them for others. */
export const NUDGE_COOKIE = "muse_nudges";

export function readDismissed(value: string | undefined) {
  return (value ?? "").split(",").filter((e) => /^[a-z]+:[0-9a-f-]{36}$/.test(e));
}

export function isDismissed(value: string | undefined, nudge: Nudge, userId: string) {
  return readDismissed(value).includes(`${nudge}:${userId}`);
}
