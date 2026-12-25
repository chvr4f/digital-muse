/** Membership tiers, shared by the landing page's pricing section and /signup. */
export type PlanSlug = "resident" | "curator" | "patron";

/** How a paid plan is billed. Yearly is two months free. */
export type Billing = "monthly" | "yearly";
export const BILLINGS: Billing[] = ["monthly", "yearly"];

/** One line of a plan. `soon`: promised, not built yet, and always shown as such. */
export type PlanFeature = { name: string; soon?: true };

export interface Plan {
  slug: PlanSlug;
  tier: string;
  /** What it costs, per billing period. */
  price: Record<Billing, { amount: string; cadence: string }>;
  copy: string;
  features: PlanFeature[];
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
    features: [
      { name: "1 exhibition room" },
      { name: "20 artworks" },
      { name: "Your own link and QR code" },
      { name: "Guestbook and weekly visitors" },
    ],
    featured: false,
    cta: "Start Free",
  },
  {
    slug: "curator",
    tier: "Curator",
    price: {
      monthly: { amount: "$19", cadence: "per month" },
      yearly: { amount: "$190", cadence: "per year" },
    },
    copy: "The working artist's museum: as many rooms as you need, hung with an AI curator.",
    features: [
      { name: "Unlimited rooms and artworks" },
      { name: "AI curator" },
      { name: "Visitor analytics" },
      { name: "Custom domain", soon: true },
    ],
    featured: true,
    cta: "Start Curator",
  },
  {
    slug: "patron",
    tier: "Patron",
    price: {
      monthly: { amount: "$49", cadence: "per month" },
      yearly: { amount: "$490", cadence: "per year" },
    },
    copy: "For studios and estates: prices and enquiries on the wall, priority support, hands-on onboarding.",
    features: [
      { name: "Everything in Curator" },
      { name: "Prices and enquiries" },
      { name: "Checkout in the museum", soon: true },
      { name: "5 team seats", soon: true },
    ],
    featured: false,
    cta: "Start Patron",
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

/**
 * Studio features that belong to a paid plan. The sidebar shows the built ones (with an `href`) to
 * everyone, with the plan that opens them; the rest are listed once, as "Soon", with the plans.
 */
export type StudioFeature = {
  id: "analytics" | "ai-curator" | "store" | "domain";
  name: string;
  plan: PlanSlug;
  blurb: string;
  /** Where it lives in the Studio once it's built. Without one, it's still coming. */
  href?: string;
};

export const STUDIO_FEATURES: StudioFeature[] = [
  {
    id: "analytics",
    name: "Visitors",
    plan: "curator",
    blurb: "See how long visits last, how far through the rooms people get, and the pieces they stop in front of. Every plan already counts visitors each week.",
    href: "/studio/visitors",
  },
  {
    id: "ai-curator",
    name: "AI Curator",
    plan: "curator",
    blurb: "Let a curator hang each room by colour, theme or year, with a short note beside every piece.",
    href: "/studio/rooms",
  },
  {
    id: "store",
    name: "Enquiries",
    plan: "patron",
    blurb: "Prices on the wall, and visitors write to you from in front of the work; what they ask waits in your Studio. Checkout in the museum is on its way.",
    href: "/studio/enquiries",
  },
  {
    id: "domain",
    name: "Custom domain",
    plan: "curator",
    blurb: "Open your museum at your own address, like gallery.yourname.com, instead of a Muse subdomain.",
  },
];

/** The line under every sign-up button. Keep in step with PLAN_LIMITS. */
export const FREE_TIER_LINE = "Free for one room and 20 works. No card required.";

/** "Your Resident museum holds 20 pieces." */
export function artworkLimitMessage(plan: PlanSlug) {
  const limit = PLAN_LIMITS[plan].artworks;
  const tier = findPlan(plan)?.tier ?? "Resident";
  return limit === null ? "" : `Your ${tier} museum holds ${limit} pieces.`;
}
