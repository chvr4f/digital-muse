/** Membership tiers, shared by the landing page's pricing section and /signup. */
export type PlanSlug = "resident" | "curator" | "patron";

/** How a paid plan is billed. Yearly is two months free. */
export type Billing = "monthly" | "yearly";
export const BILLINGS: Billing[] = ["monthly", "yearly"];

export interface Plan {
  slug: PlanSlug;
  tier: string;
  /** What it costs, per billing period. */
  price: Record<Billing, { amount: string; cadence: string }>;
  copy: string;
  features: string[];
  featured: boolean;
  cta: string;
}

export const PLANS: Plan[] = [
  {
    slug: "resident",
    tier: "Resident",
    price: {
      monthly: { amount: "Free", cadence: "forever" },
      yearly: { amount: "Free", cadence: "forever" },
    },
    copy: "One exhibition room, twenty artworks, the full architecture.",
    features: ["1 exhibition room", "20 artworks", "Muse subdomain"],
    featured: false,
    cta: "Open Your Room",
  },
  {
    slug: "curator",
    tier: "Curator",
    price: {
      monthly: { amount: "$19", cadence: "per month" },
      yearly: { amount: "$190", cadence: "per year" },
    },
    copy: "The working artist's museum — unlimited rooms, AI curation, your own door.",
    features: ["Unlimited rooms", "AI curator", "Custom domain", "Visitor analytics"],
    featured: true,
    cta: "Become a Curator",
  },
  {
    slug: "patron",
    tier: "Patron",
    price: {
      monthly: { amount: "$49", cadence: "per month" },
      yearly: { amount: "$490", cadence: "per year" },
    },
    copy: "For studios and estates. Integrated store, team seats, white glove onboarding.",
    features: ["Everything in Curator", "Integrated store", "5 team seats", "Priority support"],
    featured: false,
    cta: "Become a Patron",
  },
];

export function findPlan(slug: string | undefined) {
  return PLANS.find((p) => p.slug === slug);
}

/** Monthly unless the value says yearly (e.g. a ?billing= query value). */
export function parseBilling(value: string | undefined): Billing {
  return value === "yearly" ? "yearly" : "monthly";
}

export function signupHref(slug?: PlanSlug, billing: Billing = "monthly") {
  const query = new URLSearchParams();
  if (slug) query.set("plan", slug);
  if (billing === "yearly") query.set("billing", billing);
  const search = query.toString();
  return search ? `/signup?${search}` : "/signup";
}

/** What each plan may hold; null means unlimited. Keep in step with plan_limit() in the SQL migration. */
export const PLAN_LIMITS: Record<PlanSlug, { artworks: number | null; rooms: number | null }> = {
  resident: { artworks: 20, rooms: 1 },
  curator: { artworks: null, rooms: null },
  patron: { artworks: null, rooms: null },
};

export function isPlanSlug(value: unknown): value is PlanSlug {
  return value === "resident" || value === "curator" || value === "patron";
}

const RANK: Record<PlanSlug, number> = { resident: 0, curator: 1, patron: 2 };

/** Does `plan` include what `needed` unlocks? */
export function planIncludes(plan: PlanSlug, needed: PlanSlug) {
  return RANK[plan] >= RANK[needed];
}

/** The plans above this one, cheapest first (upgrade buttons). */
export function plansAbove(plan: PlanSlug) {
  return PLANS.filter((p) => RANK[p.slug] > RANK[plan]);
}

/** Studio features that belong to a paid plan. They stay visible to everyone, with the plan that opens them. */
export type StudioFeature = { id: "analytics" | "ai-curator" | "store" | "domain"; name: string; plan: PlanSlug; blurb: string };

export const STUDIO_FEATURES: StudioFeature[] = [
  {
    id: "analytics",
    name: "Analytics",
    plan: "curator",
    blurb: "See who walks through: visits, time in each room, and the pieces people stop in front of.",
  },
  {
    id: "ai-curator",
    name: "AI Curator",
    plan: "curator",
    blurb: "Tag your pieces from their images and let a curator hang each room by colour, theme or year.",
  },
  {
    id: "store",
    name: "Store",
    plan: "patron",
    blurb: "Sell from the wall: a Buy button on pieces you mark for sale, with checkout handled for you.",
  },
  {
    id: "domain",
    name: "Custom domain",
    plan: "curator",
    blurb: "Open your museum at your own address, like gallery.yourname.com, instead of a Muse subdomain.",
  },
];

/** "Your Resident museum holds 20 pieces." */
export function artworkLimitMessage(plan: PlanSlug) {
  const limit = PLAN_LIMITS[plan].artworks;
  const tier = findPlan(plan)?.tier ?? "Resident";
  return limit === null ? "" : `Your ${tier} museum holds ${limit} pieces.`;
}
