import Link from "next/link";
import { ADMIRED_SHOWN, type AdmiredPiece, type FollowedMuseum } from "@/app/me/data";
import { intentParam } from "@/lib/intent";
import { EmptyState, Panel, SectionTitle, Thumb } from "@/components/studio/ui";
import FollowingList from "./FollowingList";

const aside = "text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 lining-nums";

/** What a member keeps from other museums: the artists they follow and the works they admire. */
export default function Kept({
  following,
  admired,
}: {
  following: FollowedMuseum[];
  admired: { pieces: AdmiredPiece[]; total: number };
}) {
  return (
    <>
      <Panel>
        <SectionTitle aside={following.length ? <span className={aside}>{following.length}</span> : null}>
          Following
        </SectionTitle>
        {following.length ? (
          <FollowingList initial={following} />
        ) : (
          <EmptyState title="You're not following any museums yet.">
            Follow an artist from their museum&apos;s welcome wall or its last wall to hear when a new room opens.
          </EmptyState>
        )}
      </Panel>

      <Panel>
        <SectionTitle
          aside={
            admired.total ? (
              <span className={aside}>
                {admired.total > ADMIRED_SHOWN ? `Your ${ADMIRED_SHOWN} latest of ${admired.total}` : admired.total}
              </span>
            ) : null
          }
        >
          Admired
        </SectionTitle>
        {admired.pieces.length ? (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {admired.pieces.map((piece) => (
              <li key={piece.id}>
                <Link
                  href={`/m/${piece.museum.slug}?intent=${intentParam({ kind: "piece", artworkId: piece.id })}`}
                  className="group flex flex-col gap-3"
                >
                  <span className="block aspect-square overflow-hidden rounded-sm border border-bone/10 bg-charcoal transition-colors group-hover:border-gilt/40">
                    <Thumb
                      src={piece.thumbUrl}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-lg font-light text-bone">{piece.title}</span>
                    <span className="block truncate text-xs font-light text-bone/45">{piece.museum.name}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing admired yet.">
            {admired.total
              ? "The pieces you admired aren't on show right now. They come back here when their museums open again."
              : "The pieces you admire in any museum are kept here."}
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
