import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage from "@/components/ui/PlaceholderPage";
import PlanFeatureName from "@/components/ui/PlanFeatureName";
import SignupForm from "@/components/auth/SignupForm";
import { PLANS, findPlan, parseBilling, signupHref } from "@/lib/plans";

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
    <PlaceholderPage
      label="Start your museum"
      title={
        <>
          Open the doors
          <br />
          <span className="italic">to your work.</span>
        </>
      }
    >
      <nav aria-label="Plans" className="flex gap-2">
        {PLANS.map((p) => {
          const active = p.slug === selected.slug;
          return (
            <Link
              key={p.slug}
              href={signupHref(p.slug, billing)}
              replace
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={`rounded-full border px-5 py-2 text-[0.6875rem] uppercase tracking-[0.28em] transition-colors duration-300 ${
                active ? "border-gilt/70 text-gilt" : "border-bone/15 text-bone/60 hover:border-bone/35 hover:text-bone"
              }`}
            >
              {p.tier}
            </Link>
          );
        })}
      </nav>

      <div className="mt-10 grid w-full items-start gap-12 text-left md:grid-cols-2 md:gap-10">
        <div className="w-full rounded-sm border border-gilt/40 bg-[#141210]/70 p-7 backdrop-blur-md">
          <p className="text-[0.625rem] uppercase tracking-[0.35em] text-gilt">{selected.tier}</p>
          <p className="font-display mt-4 text-5xl font-light text-bone">
            {price.amount}
            <span className="ml-2 align-middle font-sans text-sm text-bone/75">{price.cadence}</span>
          </p>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-bone/80">{selected.copy}</p>
          <ul className="mt-6 space-y-2.5 border-t border-bone/10 pt-6">
            {selected.features.map((f) => (
              <li key={f.name} className="flex items-baseline gap-3 text-[0.9375rem] text-bone/85">
                <span aria-hidden className="text-[0.5rem] text-gilt">◆</span>
                <PlanFeatureName feature={f} />
              </li>
            ))}
          </ul>
          {selected.slug !== "resident" ? (
            <p className="mt-6 border-t border-bone/10 pt-6 text-sm leading-relaxed text-bone/85">
              {`You'll open on Resident while ${selected.tier} billing gets ready. We'll remember your choice and let you know the moment it opens.`}
            </p>
          ) : null}
        </div>

        <SignupForm plan={selected.slug} billing={billing} cta={selected.cta} />
      </div>
    </PlaceholderPage>
  );
}
