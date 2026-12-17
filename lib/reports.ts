export type ReportTarget = "guestbook" | "artwork" | "museum";
export type ReportReason = "spam" | "offensive" | "rights" | "other";

/** What can be wrong with each kind of thing (someone else's work only applies to art). */
export const REPORT_REASONS: { value: ReportReason; label: string; for: ReportTarget[] }[] = [
  { value: "spam", label: "Spam or advertising", for: ["guestbook", "artwork", "museum"] },
  { value: "offensive", label: "Offensive or hateful", for: ["guestbook", "artwork", "museum"] },
  { value: "rights", label: "Someone else's work", for: ["artwork", "museum"] },
  { value: "other", label: "Something else", for: ["guestbook", "artwork", "museum"] },
];
