import type { Metadata } from "next";
import Link from "next/link";
import { findPlan, isPlanSlug, plansAbove } from "@/lib/plans";
import { isCurrency } from "@/lib/money";
import { isRoomStyle } from "@/lib/room";
import { isUnits } from "@/lib/units";
import AccountPanel from "@/components/account/AccountPanel";
import SignOutButton from "@/components/member/SignOutButton";
import MuseumForm from "@/components/studio/MuseumForm";
import ProfileForm from "@/components/studio/ProfileForm";
import PlanFeatureName from "@/components/ui/PlanFeatureName";
import FocusFromHash from "@/components/studio/FocusFromHash";
import { Badge, PageHeader, Panel, ProgressLine, SectionTitle } from "@/components/studio/ui";
import { countArtworks, getReadiness, getRooms, getStudio } from "../data";

export const metadata: Metadata = { title: "Settings" };

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between text-xs font-light text-bone/60">
        <span>{label}</span>
        <span className="lining-nums">{limit === null ? `${used} · no limit` : `${used} of ${limit}`}</span>
      </div>
      {limit !== null ? <ProgressLine value={Math.min(1, used / limit)} /> : null}
    </div>
  );
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { email: moved } = await searchParams;
  const studio = await getStudio("/studio/settings");
  const { member, profile, museum } = studio;
  const [artworkCount, rooms, ready] = await Promise.all([countArtworks(member.userId), getRooms(museum.id), getReadiness(studio)]);
  const plan = findPlan(member.plan)!;
  const upgrades = plansAbove(member.plan);
  const requested = isPlanSlug(profile?.requested_plan) ? findPlan(profile.requested_plan) : undefined;

  return (
    <div className="flex flex-col gap-10">
      <PageHeader label="Studio · Settings" title="Settings" lede="You, your museum, and your plan." />
      <FocusFromHash />

      <Panel>
        <SectionTitle>Profile</SectionTitle>
        <ProfileForm
          userId={member.userId}
          displayName={profile?.display_name ?? null}
          bio={profile?.bio ?? null}
          contactEmail={profile?.contact_email ?? null}
          website={profile?.website ?? null}
          avatarUrl={profile?.avatar_url ?? null}
        />
      </Panel>

      <Panel>
        <SectionTitle>Museum</SectionTitle>
        <MuseumForm
          museum={{
            name: museum.name,
            slug: museum.slug,
            room_style: isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood",
            is_published: museum.is_published,
            currency: isCurrency(museum.currency) ? museum.currency : "USD",
            units: isUnits(museum.units) ? museum.units : "cm",
            is_listed: museum.is_listed,
            guest_signatures: museum.guest_signatures,
          }}
          gaps={ready.gaps}
        />
      </Panel>

      <Panel id="plan">
        <SectionTitle aside={<Badge tone="open">Current plan</Badge>}>Plan</SectionTitle>
        <div className="grid gap-10 md:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col gap-5">
            <div className="flex items-baseline gap-4">
              <span className="font-display text-4xl font-light text-bone">{plan.tier}</span>
              <span className="text-sm font-light text-bone/50">
                {plan.price.monthly.amount} {plan.price.monthly.cadence}
              </span>
            </div>
            <p className="text-sm font-light leading-relaxed text-bone/55">{plan.copy}</p>
            <ul className="flex flex-col gap-1.5">
              {plan.features.map((f) => (
                <li key={f.name} className="flex items-center gap-3 text-[0.8125rem] font-light text-bone/70">
                  <span aria-hidden className="h-px w-3 bg-gilt/70" />
                  <PlanFeatureName feature={f} />
                </li>
              ))}
            </ul>
            {[plan, ...upgrades].some((p) => p.features.some((f) => f.soon)) ? (
              <p className="text-xs font-light leading-relaxed text-bone/50">
                Features marked Soon are on their way. They open in your Studio as soon as they&apos;re ready.
              </p>
            ) : null}
            <Usage label="Pieces" used={artworkCount} limit={member.artworkLimit} />
            <Usage label="Rooms" used={rooms.length} limit={member.roomLimit} />
          </div>

          {upgrades.length ? (
            <div className="flex flex-col gap-4">
              {upgrades.map((p, i) => (
                <div key={p.slug} className="flex flex-col gap-4 rounded-sm border border-bone/10 p-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-display text-2xl font-light text-bone">{p.tier}</span>
                    <span className="text-xs font-light text-bone/50">
                      {p.price.monthly.amount} {p.price.monthly.cadence}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {p.features.map((f) => (
                      <li key={f.name} className="flex items-center gap-3 text-xs font-light text-bone/60">
                        <span aria-hidden className="h-px w-3 bg-gilt/70" />
                        <PlanFeatureName feature={f} />
                      </li>
                    ))}
                  </ul>
                  {/* TODO(billing): checkout instead of the plans page */}
                  <Link href="/pricing" className={`${i === 0 ? "btn-primary" : "btn-ghost"} btn-compact self-start`}>
                    {p.cta}
                  </Link>
                </div>
              ))}
              {requested && requested.slug !== member.plan ? (
                <p className="text-xs font-light text-bone/45">
                  You chose {requested.tier} when you joined. Billing opens soon; until then the plans page has the details.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm font-light leading-relaxed text-bone/55">
              You&apos;re on our fullest plan. Thank you for being a Patron.
            </p>
          )}
        </div>
      </Panel>

      <AccountPanel
        email={member.email ?? ""}
        hasPassword={member.hasPassword}
        artist
        move={moved === "half" || moved === "done" ? moved : undefined}
      />
      <div className="flex justify-end">
        <SignOutButton />
      </div>
    </div>
  );
}
