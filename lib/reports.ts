export type ReportTarget = "guestbook" | "artwork" | "museum";
export type ReportReason = "spam" | "offensive" | "rights" | "other";

/** What can be wrong with each kind of thing (someone else's work only applies to art). */
export const REPORT_REASONS: { value: ReportReason; label: string; for: ReportTarget[] }[] = [
  { value: "spam", label: "Spam or advertising", for: ["guestbook", "artwork", "museum"] },
  { value: "offensive", label: "Offensive or hateful", for: ["guestbook", "artwork", "museum"] },
  { value: "rights", label: "Someone else's work", for: ["artwork", "museum"] },
  { value: "other", label: "Something else", for: ["guestbook", "artwork", "museum"] },
];

/** One reported thing in the moderation queue, with every report about it gathered. */
export type QueueItem = {
  type: ReportTarget;
  id: string;
  /** How many reports (open ones in the open queue, resolved ones in the other). */
  reports: number;
  /** The latest reasons, newest first: "Spam or advertising: …". */
  reasons: string[];
  firstAt: string;
  lastAt: string;
  resolution: "hidden" | "dismissed" | null;
  resolvedAt: string | null;
  /** False once the owner deleted it: there's nothing left to hide. */
  exists: boolean;
  hidden: boolean;
  /** The piece's title, the museum's name, or "Guestbook entry". */
  title: string;
  /** A guestbook entry's words. */
  excerpt: string | null;
  imageUrl: string | null;
  /** Who wrote a guestbook entry. */
  author: string | null;
  museum: { name: string; slug: string } | null;
  /** The artist behind the museum. */
  owner: string | null;
};

export type QueueView = "open" | "resolved";
