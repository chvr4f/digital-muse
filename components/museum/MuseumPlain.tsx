"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SignInModal from "@/components/auth/SignInModal";
import ArtworkViewer from "@/components/ui/ArtworkViewer";
import { takeIntent, returnPath, type MuseumIntent } from "@/lib/intent";
import { datesLine } from "@/lib/exhibition";
import { formatPrice } from "@/lib/money";
import { signupHref } from "@/lib/plans";
import { sizeLine } from "@/lib/units";
import { EnquireControl, FollowControl, SoldMark } from "./controls";
import EnquiryDialog, { type EnquirySubject } from "./EnquiryDialog";
import GuestbookPanel from "./GuestbookPanel";
import Programme from "./Programme";
import ReportDialog, { type ReportSubject } from "./ReportDialog";
import { useFollow } from "./useFollow";
import { useGuestbook } from "./useGuestbook";
import { NoticeLine, passOn, useNotice } from "./useNotice";
import { useStay } from "./useStay";
import type { MuseumViewer, PublicGuestbook, PublicMuseum, PublicPiece } from "./types";

const headerPill =
  "shrink-0 rounded-full border border-bone/20 px-4 py-2 text-[0.625rem] uppercase tracking-[0.3em] text-bone/80 transition-colors hover:border-gilt/60 hover:text-bone";
const END = "end";

const titleOf = (piece: PublicPiece) => piece.title || "Untitled";
const prettyUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** Why this is a page and not a walk: they asked for it, this browser can't draw the rooms, or they broke. */
export type PlainReason = "asked" | "cannot" | "broke";

/**
 * The museum as a page that simply scrolls: the same rooms, works and words as the walk,
 * and everything a visitor can do there. Also drawn by the server for `?as=page`, so it
 * works without 3D, and even without JavaScript.
 */
export default function MuseumPlain({
  museum,
  viewer,
  guestbook,
  intent,
  why,
  onWalk,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  guestbook: PublicGuestbook;
  intent: MuseumIntent | null;
  why: PlainReason;
  onWalk: () => void;
}) {
  const { artist, rooms } = museum;
  const demo = museum.demo === true;
  const firstName = artist.name.split(/\s+/)[0];
  const show = museum.only && rooms[0] ? rooms[0].id : null;
  const here = `/m/${museum.slug}?${show ? `show=${show}&` : ""}as=page`;
  /** Coming back from signing in lands on this page again, not in the rooms. */
  const back = (ask: MuseumIntent) => `${returnPath(museum.slug, ask, show)}&as=page`;

  const book = useGuestbook(museum.id, guestbook);
  const [composing, setComposing] = useState(false);
  const [entrance, setEntrance] = useState<{ reason?: string; next?: string } | null>(null);
  const [enquiring, setEnquiring] = useState<EnquirySubject | null>(null);
  const [reporting, setReporting] = useState<ReportSubject | null>(null);
  const [reported, setReported] = useState<ReadonlySet<string>>(() => new Set());
  const [notice, say] = useNotice();
  /** The demo's works have no pages of their own: they open here. */
  const [open, setOpen] = useState<PublicPiece | null>(null);
  const follow = useFollow({
    museum,
    viewer,
    show,
    here,
    signIn: ({ reason, next }) => setEntrance({ reason, next: next === here ? here : `${next}&as=page` }),
    say,
  });

  // which room is being read, for the artist's Visitors page
  const page = useRef<HTMLDivElement>(null);
  const [reading, setReading] = useState<string | null>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setReading((e.target as HTMLElement).dataset.place ?? null);
      },
      // whatever crosses the middle of the screen
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const el of page.current?.querySelectorAll("[data-place]") ?? []) seen.observe(el);
    return () => seen.disconnect();
  }, []);
  useStay({
    museumId: museum.id,
    slug: museum.slug,
    counts: !demo && !museum.preview && !viewer?.isOwner,
    watching: false,
    place: { room: reading && reading !== END ? reading : null, piece: null, end: reading === END },
  });

  const canReport = !viewer?.isOwner && !museum.preview && !demo;
  const signToSign = () => setEntrance({ reason: "Sign in to sign the guestbook.", next: back({ kind: "guestbook" }) });
  const reportMuseum = () =>
    viewer
      ? setReporting({ type: "museum", id: museum.id, label: museum.name })
      : setEntrance({ reason: `Sign in to report ${museum.name}.`, next: back({ kind: "report-museum" }) });

  // back from signing in, or here from a link to a piece: to the right place, and finish what was started
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!intent) return;
    const key = `${viewer?.id ?? "visitor"}:${JSON.stringify(intent)}`;
    if (done.current === key) return;
    const timer = window.setTimeout(() => {
      done.current = key;
      window.history.replaceState(null, "", here);
      const to = (place: string) => page.current?.querySelector(place)?.scrollIntoView({ block: "center" });
      if (intent.kind === "guestbook") {
        to("#guestbook");
        setComposing(!viewer?.isOwner && !museum.preview && (viewer !== null || museum.guestsSign));
      } else if (intent.kind === "follow") {
        if (viewer && takeIntent(museum.slug, intent)) void follow.toggle(true);
      } else if (intent.kind === "report-museum") {
        if (viewer && canReport) reportMuseum();
      } else to(`[data-piece="${intent.artworkId}"]`);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per intent and member
  }, [intent, viewer]);

  const picture = (p: PublicPiece) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={p.thumbUrl ?? p.url}
      srcSet={p.thumbUrl ? `${p.thumbUrl} 1x, ${p.url} 2x` : undefined}
      alt=""
      width={Math.round(p.aspect * 1000)}
      height={1000}
      loading="lazy"
      className="block h-auto max-h-[21rem] w-auto max-w-full border-[5px] border-[#181510] shadow-[0_30px_70px_-24px_rgba(0,0,0,0.95)] transition-opacity duration-300 group-hover:opacity-85"
    />
  );

  return (
    <div ref={page} className="min-h-dvh bg-ink text-bone">
      <header className="flex items-center justify-between gap-4 px-6 py-6 md:px-14 md:py-8">
        <Link href="/" aria-label="Muse, home" className="font-display text-xl tracking-[0.32em] text-bone/80 transition-colors hover:text-bone">
          MUSE
        </Link>
        {demo ? (
          <Link href={signupHref("resident")} className={`${headerPill} !border-gilt/60 !text-gilt hover:!text-bone`}>
            Start free
          </Link>
        ) : viewer ? (
          <Link href={viewer.isOwner ? "/studio" : "/me"} className={headerPill}>
            {viewer.isOwner ? "Your studio" : "Your account"}
          </Link>
        ) : (
          <button type="button" onClick={() => setEntrance({})} aria-haspopup="dialog" className={headerPill}>
            Sign in
          </button>
        )}
      </header>

      <main>
        <div className="mx-auto max-w-[88rem] px-6 pb-16 pt-6 md:px-14 md:pb-24 md:pt-10">
          <p className="museum-label mb-5">{demo ? "Demo exhibition" : museum.name === artist.name ? "Welcome" : `A museum by ${artist.name}`}</p>
          <h1 className="headline break-words text-bone" style={{ fontSize: "clamp(2.6rem, 6.5vw, 5.5rem)" }}>
            {museum.name}
          </h1>
          <div className="mt-8 grid gap-10 min-[900px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] min-[900px]:gap-20">
            <div>
              {artist.bio ? (
                <p className="max-w-[40rem] whitespace-pre-line text-[1.0625rem] leading-[1.75] text-bone/90">{artist.bio}</p>
              ) : null}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                {demo ? null : museum.takesEnquiries && !viewer?.isOwner && !museum.preview ? (
                  <button type="button" onClick={() => setEnquiring({ piece: null })} aria-haspopup="dialog" className="btn-primary btn-compact">
                    Write to {firstName}
                  </button>
                ) : artist.email ? (
                  <a href={`mailto:${artist.email}`} className="btn-primary btn-compact">
                    Write to {firstName}
                  </a>
                ) : null}
                <FollowControl museum={museum} viewer={viewer} follow={follow} />
                {demo || museum.preview ? null : (
                  <button
                    type="button"
                    onClick={() => void passOn({ path: show ? `/m/${museum.slug}?show=${show}` : `/m/${museum.slug}`, title: museum.name, text: `A museum by ${artist.name}` }, say)}
                    className="btn-ghost btn-compact"
                  >
                    Share
                    <span className="sr-only"> {museum.name}</span>
                  </button>
                )}
                {artist.website ? (
                  <a href={artist.website} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-compact">
                    {prettyUrl(artist.website)}
                  </a>
                ) : null}
              </div>
            </div>
            <div className="flex flex-col gap-6">
              <div role={why === "broke" ? "status" : undefined} className="border-l border-gilt/40 pl-5">
                <p className="text-[0.9375rem] font-light leading-relaxed text-bone/75">
                  {why === "cannot"
                    ? "This museum has rooms to walk through in 3D. This browser can't draw them, so here is all of it as a page."
                    : why === "broke"
                      ? "The 3D rooms stopped working on this device, so here is all of the museum as a page."
                      : museum.rooms.length
                        ? "The whole museum as a page. The same works also hang in 3D rooms you can walk through."
                        : "The whole museum as a page. You can also step inside, in 3D."}
                </p>
                {why === "cannot" ? null : (
                  <button type="button" onClick={onWalk} className="mt-3 text-[0.6875rem] uppercase tracking-[0.3em] text-gilt transition-colors hover:text-bone">
                    {why === "broke" ? "Try the rooms again" : museum.rooms.length ? "Walk the rooms" : "Step inside"}
                  </button>
                )}
              </div>
              {museum.only && museum.only.moment !== "now" ? (
                <p className="text-sm font-light text-bone/60">
                  {museum.only.moment === "past" ? "A past exhibition." : "Not open yet: only you can see it."}{" "}
                  <Link href={`/m/${museum.slug}?as=page`} className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
                    What&apos;s on now
                  </Link>
                </p>
              ) : null}
              {museum.preview ? (
                <p className="text-sm font-light text-bone/60">
                  {museum.hidden ? "Hidden by Muse's moderators after a report: visitors can't open it." : "Private preview: closed to visitors."}{" "}
                  <Link href="/studio" className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
                    {museum.hidden ? "More in the Studio" : "Open it from the Studio"}
                  </Link>
                </p>
              ) : null}
              {museum.only ? null : <Programme slug={museum.slug} coming={museum.coming} past={museum.past} />}
            </div>
          </div>
        </div>

        {rooms.length === 0 ? (
          <p className="border-t border-bone/10 px-6 py-20 text-center font-display text-xl font-light italic text-bone/60">
            Nothing is on show today.
          </p>
        ) : null}
        {rooms.map((room, index) => (
          <section key={room.id} data-place={room.id} aria-labelledby={`room-${room.id}`} className="border-t border-bone/10">
            <div className="mx-auto max-w-[88rem] px-6 py-14 md:px-14 md:py-20">
              {rooms.length > 1 ? <p className="museum-label mb-4">Room {index + 1}</p> : null}
              <h2 id={`room-${room.id}`} className="headline break-words text-3xl text-bone md:text-[2.75rem]">
                {room.name}
              </h2>
              {datesLine(room) ? <p className="mt-3 text-sm font-light text-bone/60">{datesLine(room)}</p> : null}
              {room.intro ? (
                <p className="mt-6 max-w-[40rem] whitespace-pre-line text-[0.9375rem] leading-[1.75] text-bone/85">{room.intro}</p>
              ) : null}
              {room.pieces.length ? (
                <ul className="mt-12 flex flex-wrap items-start gap-x-12 gap-y-14 md:gap-x-16">
                  {[...room.pieces]
                    .sort((a, b) => a.slot - b.slot)
                    .map((p) => {
                      const title = titleOf(p);
                      const price = p.forSale && p.price !== null ? formatPrice(p.price, museum.currency) : null;
                      const line = [p.credit ?? p.year, p.medium, sizeLine(p.widthCm, p.heightCm, museum.units)].filter(Boolean).join(" · ");
                      return (
                        // as wide as its picture, so a label never runs under its neighbour
                        <li key={p.id} data-piece={p.id} className="w-min min-w-[13rem] max-w-full">
                          {demo ? (
                            <button type="button" onClick={() => setOpen(p)} aria-haspopup="dialog" aria-label={`Look closely at “${title}”`} className="group block text-left">
                              <span className="flex w-max max-w-[calc(100vw-3rem)] items-end sm:h-[21rem]">{picture(p)}</span>
                            </button>
                          ) : (
                            <Link href={`/m/${museum.slug}/w/${p.id}`} aria-label={`“${title}”, closer`} className="group block">
                              <span className="flex w-max max-w-[calc(100vw-3rem)] items-end sm:h-[21rem]">{picture(p)}</span>
                            </Link>
                          )}
                          <h3 className="mt-5 break-words font-display text-xl font-light leading-snug text-bone">{title}</h3>
                          {line ? <p className="mt-1.5 text-xs font-light leading-relaxed text-bone/60">{line}</p> : null}
                          {p.note ? <p className="mt-2.5 text-[0.8125rem] font-light italic leading-relaxed text-bone/75">{p.note}</p> : null}
                          {p.audio ? <p className="mt-2.5 text-[0.5625rem] uppercase tracking-[0.28em] text-gilt">Audio guide</p> : null}
                          {p.sold || p.forSale ? (
                            <div className="mt-3 flex flex-wrap items-center gap-4">
                              {p.sold ? <SoldMark /> : null}
                              {price ? <span className="font-display text-lg font-light lining-nums">{price}</span> : null}
                              {p.forSale ? (
                                <EnquireControl
                                  museum={museum}
                                  viewer={viewer}
                                  piece={p}
                                  onEnquire={() => setEnquiring({ piece: { id: p.id, title, price } })}
                                />
                              ) : null}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="mt-10 font-display text-lg font-light italic text-bone/55">Nothing hangs here yet.</p>
              )}
            </div>
          </section>
        ))}

        {demo ? (
          <section className="flex flex-col items-center gap-5 border-t border-bone/10 px-6 py-20 text-center">
            <p className="font-display text-3xl font-light">Yours could open tonight.</p>
            <Link href={signupHref()} className="btn-primary">
              Start your museum
            </Link>
            <p className="text-sm text-bone/75">Free for one room and 20 works.</p>
          </section>
        ) : (
          <section id="guestbook" data-place={END} aria-labelledby="guestbook-page" className="border-t border-bone/10">
            <div className="mx-auto flex max-w-2xl flex-col py-10 md:py-16">
              <GuestbookPanel
                book={book}
                viewer={viewer}
                closed={museum.preview}
                composing={composing}
                onCompose={setComposing}
                onSignIn={signToSign}
                guests={museum.guestsSign}
                onReport={(entry) => setReporting({ type: "guestbook", id: entry.id, label: `the entry by ${entry.author.name}` })}
                reported={reported}
                artistFirstName={firstName}
                headingId="guestbook-page"
              />
            </div>
          </section>
        )}
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-5 border-t border-bone/10 px-6 py-8 md:px-14">
        <Link href="/" className="text-[0.625rem] uppercase tracking-[0.3em] text-bone/55 transition-colors hover:text-bone">
          Made with Muse
        </Link>
        {canReport ? (
          <button
            type="button"
            onClick={reportMuseum}
            disabled={reported.has(museum.id)}
            aria-haspopup="dialog"
            className="text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 transition-colors hover:text-ember disabled:hover:text-bone/45"
          >
            {reported.has(museum.id) ? "Reported" : "Report this museum"}
          </button>
        ) : null}
      </footer>

      <ArtworkViewer
        piece={
          open && {
            key: open.id,
            src: open.url,
            title: titleOf(open),
            kicker: open.credit ?? artist.name,
            medium: [open.medium, sizeLine(open.widthCm, open.heightCm, museum.units)].filter(Boolean).join(" · ") || null,
            note: open.note,
            story: open.story,
          }
        }
        onClose={() => setOpen(null)}
      />
      <EnquiryDialog
        subject={enquiring}
        museumId={museum.id}
        artist={artist.name}
        viewerName={viewer?.name ?? null}
        email={artist.email}
        onClose={() => setEnquiring(null)}
      />
      <ReportDialog
        subject={reporting}
        onClose={() => setReporting(null)}
        onReported={(subject) => setReported((prev) => new Set(prev).add(subject.id))}
      />
      <NoticeLine notice={notice} />
      <SignInModal
        open={entrance !== null && !viewer}
        onClose={() => setEntrance(null)}
        next={entrance?.next ?? here}
        reason={entrance?.reason}
      />
    </div>
  );
}
