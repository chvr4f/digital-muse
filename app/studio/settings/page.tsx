import type { Metadata } from "next";
import Link from "next/link";
import { findPlan, isPlanSlug, plansAbove } from "@/lib/plans";
import { isCurrency } from "@/lib/money";
import { isRoomStyle } from "@/lib/room";
import { isUnits } from "@/lib/units";
import AccountPanel from "@/components/account/AccountPanel";
import SignOutButton from "@/components/member/SignOutButton";
import MuseumForm from "@/components/studio/MuseumForm";
import { OpenSwitch } from "@/components/studio/OpenDoors";
import ProfileForm from "@/components/studio/ProfileForm";
import SavedSwitch, { ListedSwitch } from "@/components/studio/SavedSwitch";
import Icon from "@/components/ui/Icon";
import SectionNav from "@/components/ui/SectionNav";
import PlanFeatureName from "@/components/ui/PlanFeatureName";
import FocusFromHash from "@/components/studio/FocusFromHash";
import { PageHeader, Panel, ProgressLine, SectionTitle } from "@/components/studio/ui";
import { countArtworks, getReadiness, getRooms, getStudio } from "../data";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "museum", label: "Museum" },
  { id: "visitors", label: "Who can visit" },
  { id: "plan", label: "Plan" },
  { id: "account", label: "Account" },
];

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between text-note text-ash">
        <span>{label}</span>
        <span className="lining-nums">{limit === null ? `${used}, no limit` : `${used} of ${limit}`}</span>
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
    <div className="flex flex-col gap-8">
      <PageHeader title="Settings" />
      <FocusFromHash />
      <div className="grid gap-6 [--header-h:1.5rem] lg:grid-cols-[11rem_minmax(0,46rem)] lg:gap-12">
        <SectionNav sections={SECTIONS} label="Settings" />
        <div className="flex min-w-0 flex-col gap-6">
          <Panel id="profile">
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

          <Panel id="museum">
            <SectionTitle>Museum</SectionTitle>
            <MuseumForm
              museum={{
                name: museum.name,
                slug: museum.slug,
                room_style: isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood",
                currency: isCurrency(museum.currency) ? museum.currency : "USD",
                units: isUnits(museum.units) ? museum.units : "cm",
              }}
            />
          </Panel>

          <Panel id="visitors">
            <SectionTitle>Who can visit</SectionTitle>
            <div className="flex flex-col gap-6">
              <OpenSwitch published={museum.is_published} gaps={ready.gaps} />
              <ListedSwitch on={museum.is_listed} />
              <SavedSwitch
                field="guest_signatures"
                on={museum.guest_signatures}
                label="Guests can sign the guestbook"
                hint="Visitors without an account leave a name and a few words. Nothing goes on the wall until you let it in."
              />
            </div>
          </Panel>

          <Panel id="plan">
            <SectionTitle>Plan</SectionTitle>
            <div className="grid gap-10 md:grid-cols-[1fr_1.1fr]">
              <div className="flex flex-col gap-5">
                <div className="flex items-baseline gap-4">
                  <span className="font-display text-4xl text-bone">{plan.tier}</span>
                  <span className="text-ui text-ash">
                    {plan.price.monthly.amount} {plan.price.monthly.cadence}
                  </span>
                </div>
                <p className="text-copy leading-relaxed text-ash">{plan.copy}</p>
                <ul className="flex flex-col gap-1.5">
                  {plan.features.map((f) => (
                    <li key={f.name} className="flex items-start gap-2.5 text-ui text-ash">
                      <Icon name="check" className="h-4 w-4 text-gilt" />
                      <PlanFeatureName feature={f} />
                    </li>
                  ))}
                </ul>
                {[plan, ...upgrades].some((p) => p.features.some((f) => f.soon)) ? (
                  <p className="text-note leading-relaxed text-stone">
                    Features marked Soon are on their way. They open in your Studio as soon as they&apos;re ready.
                  </p>
                ) : null}
                <Usage label="Pieces" used={artworkCount} limit={member.artworkLimit} />
                <Usage label="Rooms" used={rooms.length} limit={member.roomLimit} />
              </div>

              {upgrades.length ? (
                <div className="flex flex-col gap-4">
                  {upgrades.map((p, i) => (
                    <div key={p.slug} className="flex flex-col gap-4 rounded-md border border-bone/15 p-5">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="font-display text-2xl text-bone">{p.tier}</span>
                        <span className="text-note text-stone">
                          {p.price.monthly.amount} {p.price.monthly.cadence}
                        </span>
                      </div>
                      <ul className="flex flex-col gap-1.5">
                        {p.features.map((f) => (
                          <li key={f.name} className="flex items-start gap-2.5 text-ui text-ash">
                            <Icon name="check" className="h-4 w-4 text-gilt" />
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
                    <p className="text-note text-stone">
                      You chose {requested.tier} when you joined. Billing opens soon; until then the plans page has the details.
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-copy leading-relaxed text-ash">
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
          <div className="flex justify-end pr-1">
            <SignOutButton />
          </div>
        </div>
      </div>
    </div>
  );
}
