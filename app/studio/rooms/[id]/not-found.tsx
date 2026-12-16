import Link from "next/link";
import { EmptyState } from "@/components/studio/ui";

export default function RoomNotFound() {
  return (
    <EmptyState
      title="This room isn't in your museum."
      action={
        <Link href="/studio/rooms" className="btn-ghost btn-compact">
          Back to your rooms
        </Link>
      }
    >
      It may have been taken down, or the link is from someone else&apos;s studio.
    </EmptyState>
  );
}
