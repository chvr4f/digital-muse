/** A notification as the bell and /me show it (built on the server from the notifications table). */
export type NoticeKind = "new_follower" | "new_admire" | "new_guestbook" | "new_room" | "new_enquiry";

export type Notice = {
  id: string;
  kind: NoticeKind;
  /** When it happened (for a day's admires, the latest one). */
  at: string;
  unread: boolean;
  /** How many it stands for: a day's admires of one piece. */
  count: number;
  /** A day's admires from today (UTC). */
  today: boolean;
  /** Who did it, when the reader may see their name. */
  actor: { name: string; avatarUrl: string | null } | null;
  /** The piece's title (admires) or the room's name (a new room). */
  subject: string | null;
  /** The museum, for a new room. */
  museum: string | null;
  /** The guestbook entry's first words, or the enquiry's. */
  excerpt: string | null;
  /** A guest's entry that hasn't been let in yet. */
  waiting: boolean;
  href: string | null;
};

/** Notifications shown at once, in the bell and on /me. */
export const NOTICE_PAGE = 20;
