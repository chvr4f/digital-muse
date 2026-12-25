/** What someone writes to Muse about; the words the form and the back room use. */
export const CONTACT_TOPICS = [
  { id: "museum", label: "My museum, or one I have in mind" },
  { id: "plan", label: "Plans and payment" },
  { id: "trouble", label: "Something isn't working" },
  { id: "rights", label: "A work shown here is mine" },
  { id: "press", label: "Press and partnerships" },
  { id: "other", label: "Something else" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["id"];

export const TOPIC_IDS = CONTACT_TOPICS.map((t) => t.id) as [ContactTopic, ...ContactTopic[]];

export function isTopic(value: unknown): value is ContactTopic {
  return TOPIC_IDS.some((id) => id === value);
}

export const topicLabel = (id: ContactTopic) => CONTACT_TOPICS.find((t) => t.id === id)!.label;

/** Longest letter to Muse (the database holds the same limit). */
export const CONTACT_MAX = 4000;
