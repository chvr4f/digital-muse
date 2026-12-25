import type { Metadata } from "next";
import Link from "next/link";
import EnquiryInbox from "@/components/studio/EnquiryInbox";
import FeatureButton from "@/components/studio/FeatureButton";
import { EmptyState, PageHeader } from "@/components/studio/ui";
import { planIncludes } from "@/lib/plans";
import { getEnquiries, getStudio, hasEnquiries } from "../data";

export const metadata: Metadata = { title: "Enquiries" };

/** What visitors wrote through the museum: the inbox, and what was put away (`?view=archive`). */
export default async function EnquiriesPage({ searchParams }: PageProps<"/studio/enquiries">) {
  const { member, museum } = await getStudio("/studio/enquiries");
  const archive = (await searchParams).view === "archive";
  const [enquiries, any] = await Promise.all([getEnquiries(museum.id, archive), hasEnquiries(museum.id)]);
  const answers = planIncludes(member.plan, "patron");

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Studio · Enquiries"
        title={archive ? "Archive" : "Enquiries"}
        lede={
          archive
            ? "Enquiries you put away. Bring one back whenever you like."
            : "What visitors asked about your work. Your reply goes from your own mail, straight to them."
        }
        actions={
          answers || any ? (
            <Link href={archive ? "/studio/enquiries" : "/studio/enquiries?view=archive"} className="btn-ghost btn-compact">
              {archive ? "Back to the inbox" : "Archive"}
            </Link>
          ) : null
        }
      />
      {enquiries.length ? (
        <EnquiryInbox key={archive ? "archive" : "inbox"} initial={enquiries} museumName={museum.name} archive={archive} />
      ) : any ? (
        <EmptyState title={archive ? "The archive is empty." : "The inbox is empty."}>
          {archive ? "Enquiries you put away wait here." : "Everything is answered or put away. New enquiries show up here, and in your bell."}
        </EmptyState>
      ) : !answers ? (
        <EmptyState
          title="Let visitors ask about a piece."
          action={
            <FeatureButton feature="store" plan={member.plan} className="btn-primary">
              See what Patron adds
            </FeatureButton>
          }
        >
          On Patron, visitors see your prices and can write to you from in front of the work. What they write waits for you here.
        </EmptyState>
      ) : (
        <EmptyState
          title="No enquiries yet."
          action={
            <Link href="/studio/artworks" className="btn-ghost btn-compact">
              Mark pieces for sale
            </Link>
          }
        >
          Visitors can write to you from the last wall, and from any piece marked for sale. You&apos;ll find it here, and a notice
          in your bell.
        </EmptyState>
      )}
    </div>
  );
}
