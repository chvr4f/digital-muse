import type { Metadata } from "next";
import Link from "next/link";
import SignupForm from "@/components/auth/SignupForm";
import Icon from "@/components/ui/Icon";
import PlanFeatureName from "@/components/ui/PlanFeatureName";
import SplitPage from "@/components/ui/SplitPage";
import { FREE_TIER_LINE, PLANS, findPlan, parseBilling, signupHref } from "@/lib/plans";

export const metadata: Metadata = { title: "Start your museum" };

// The pricing buttons link here with ?plan=resident|curator|patron&billing=yearly.
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { plan, billing: billingParam } = await searchParams;
  const selected = findPlan(typeof plan === "string" ? plan : undefined) ?? PLANS[0];
  const billing = parseBilling(typeof billingParam === "string" ? billingParam : undefined);
  const price = selected.price[billing];

  return (
    <SplitPage
      title="Open the doors to your work."
      still="muse"
      aside={
        <section aria-label={`What ${selected.tier} holds`} className="rounded-md border border-bone/14 bg-ink/85 p-6 md:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className="font-display text-2xl text-bone">{selected.tier}</h2>
            <p className="text-ui text-ash">
              <span className="font-display text-2xl text-gilt-bright lining-nums">{price.amount}</span> {price.cadence}
            </p>
          </div>
          <p className="mt-2 text-copy text-ash">{selected.copy}</p>
          <ul className="mt-5 grid gap-x-6 gap-y-2.5 border-t border-bone/12 pt-5 sm:grid-cols-2">
            {selected.features.map((f) => (
              <li key={f.name} className="flex items-start gap-2.5 text-ui text-bone">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-gilt" />
                <PlanFeatureName feature={f} />
              </li>
            ))}
          </ul>
        </section>
      }
    >
      <nav aria-label="Plans" className="grid grid-cols-3 gap-1 rounded-full bg-bone/7 p-1">
        {PLANS.map((p) => {
          const active = p.slug === selected.slug;
          return (
            <Link
              key={p.slug}
              href={signupHref(p.slug, billing)}
              replace
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={`flex min-h-11 items-center justify-center rounded-full text-ui font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt lg:min-h-10 ${
                active ? "bg-bone text-ink" : "text-ash hover:text-bone"
              }`}
            >
              {p.tier}
            </Link>
          );
        })}
      </nav>
      <p className="mb-7 mt-4 text-ui leading-relaxed text-ash">
        {selected.slug === "resident"
          ? FREE_TIER_LINE
          : `You'll open on Resident while ${selected.tier} billing gets ready. We'll remember your choice and let you know the moment it opens.`}
      </p>
      <SignupForm plan={selected.slug} billing={billing} cta={selected.cta} />
    </SplitPage>
  );
}
