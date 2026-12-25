import type { Metadata } from "next";
import Link from "next/link";
import { getKept } from "@/app/me/data";
import Kept from "@/components/member/Kept";
import { PageHeader } from "@/components/studio/ui";
import { getStudio } from "../data";

export const metadata: Metadata = { title: "Following" };

/** The other side of being on Muse: the museums the artist follows and the works they admire. */
export default async function FollowingPage() {
  const { member } = await getStudio("/studio/following");
  const { following, admired } = await getKept(member.userId);
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Studio · Following"
        title="Following"
        lede="The museums you follow and the works you admire. You hear when a new room opens."
        actions={
          <Link href="/museums" className="btn-ghost btn-compact">
            See what&apos;s on
          </Link>
        }
      />
      <Kept following={following} admired={admired} />
    </div>
  );
}
