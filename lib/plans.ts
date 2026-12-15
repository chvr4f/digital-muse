/** Membership tiers, shared by the landing page's pricing section and /signup. */
export type PlanSlug = "resident" | "curator" | "patron";

export interface Plan {
  slug: PlanSlug;
  tier: string;
  price: string;
  cadence: string;
  copy: string;
  features: string[];
  featured: boolean;
  cta: string;
}

export const PLANS: Plan[] = [
  {
    slug: "resident",
    tier: "Resident",
    price: "Free",
    cadence: "forever",
    copy: "One exhibition room, twenty artworks, the full architecture.",
    features: ["1 exhibition room", "20 artworks", "Muse subdomain"],
    featured: false,
    cta: "Open Your Room",
  },
  {
    slug: "curator",
    tier: "Curator",
    price: "$19",
    cadence: "per month",
    copy: "The working artist's museum — unlimited rooms, AI curation, your own door.",
    features: ["Unlimited rooms", "AI curator", "Custom domain", "Visitor analytics"],
    featured: true,
    cta: "Become a Curator",
  },
  {
    slug: "patron",
    tier: "Patron",
    price: "$49",
    cadence: "per month",
    copy: "For studios and estates. Integrated store, team seats, white glove onboarding.",
    features: ["Everything in Curator", "Integrated store", "5 team seats", "Priority support"],
    featured: false,
    cta: "Become a Patron",
  },
];

export function findPlan(slug: string | undefined) {
  return PLANS.find((p) => p.slug === slug);
}

export function signupHref(slug?: PlanSlug) {
  return slug ? `/signup?plan=${slug}` : "/signup";
}
