import type { Metadata } from "next";
import Link from "next/link";
import ReportQueue from "@/components/admin/ReportQueue";
import { FormNotice } from "@/components/auth/fields";
import { PageHeader } from "@/components/studio/ui";
import type { QueueView } from "@/lib/reports";
import { getReportQueue, requireAdmin } from "../data";

export const metadata: Metadata = { title: "Reports" };

const tab =
  "-mb-px border-b pb-2 text-[0.625rem] uppercase tracking-[0.3em] transition-colors aria-[current=page]:border-gilt aria-[current=page]:text-gilt";

/**
 * Muse's moderators read what visitors reported, one row per reported thing, and
 * hide it or dismiss the reports. Only admins reach this page; everyone else gets
 * "not found".
 */
export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const [{ show }] = await Promise.all([searchParams, requireAdmin("/admin/reports")]);
  const view: QueueView = (Array.isArray(show) ? show[0] : show) === "resolved" ? "resolved" : "open";
  const items = await getReportQueue(view);
  const open = view === "open";

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Moderation"
        title="Reports"
        lede={
          open
            ? "Everything visitors flagged, the most reported first. Hiding takes it out of the museum for everyone but its artist; it can be shown again."
            : "What has been decided, newest first. A hidden thing can be shown again from here."
        }
      />

      <nav aria-label="Reports" className="flex gap-8 border-b border-bone/10">
        <Link
          href="/admin/reports"
          aria-current={open ? "page" : undefined}
          className={`${tab} border-transparent text-bone/50 hover:text-bone`}
        >
          Open
        </Link>
        <Link
          href="/admin/reports?show=resolved"
          aria-current={open ? undefined : "page"}
          className={`${tab} border-transparent text-bone/50 hover:text-bone`}
        >
          Resolved
        </Link>
      </nav>

      {items ? (
        // a new list for each tab: decisions made on one don't follow you to the other
        <ReportQueue key={view} view={view} initial={items} />
      ) : (
        <FormNotice>Couldn&apos;t read the reports just now. Reload the page to try again.</FormNotice>
      )}
    </div>
  );
}
