"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { ROOM, SLOTS, pictureSize, viewpointFor, type Viewpoint } from "@/lib/room";
import { Ready } from "@/components/room/RoomCanvas";
import RoomScene, { type RoomPictureData } from "@/components/room/RoomScene";
import { Walk, WalkRig, type WalkPath } from "@/components/room/walk";
import ArtworkViewer, { type ViewerPiece } from "@/components/ui/ArtworkViewer";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import { Thumb } from "@/components/onboarding/ui";
import SignInModal from "@/components/auth/SignInModal";
import { signupHref } from "@/lib/plans";
import { intentParam, rememberIntent, returnPath, takeIntent, type MuseumIntent } from "@/lib/intent";
import { toggleAdmire, toggleFollow } from "@/app/m/[slug]/actions";
import AdmireButton from "./AdmireButton";
import { AdmireCount } from "./AdmireMark";
import FollowButton, { FollowerCount } from "./FollowButton";
import GuestbookPanel from "./GuestbookPanel";
import ReportDialog, { type ReportSubject } from "./ReportDialog";
import { useGuestbook } from "./useGuestbook";
import { EndHall, Forecourt, INK, PickBridge, Picker } from "./Scenery";
import type { LetterLine } from "./lettering";
import type { GuestbookEntry, MuseumViewer, PublicGuestbook, PublicMuseum, PublicPiece } from "./types";

/** Scrolling walks each room from in front of its door to near the back wall. */
const ROOM_WALK: WalkPath = { start: 8, end: -17.5 };
/** …and the last wall's hall up to the wall. */
const END_WALK: WalkPath = { start: 8, end: 2.6 };
const PITCH = 0.04;
/** In front of a door, reading it; in front of the last wall. */
const DOOR_VIEW: Viewpoint = { x: 0, y: ROOM.eyeY, z: ROOM_WALK.start, yaw: 0, pitch: PITCH };
const END_VIEW: Viewpoint = { x: 0, y: ROOM.eyeY, z: END_WALK.start, yaw: 0, pitch: PITCH };
/** Just inside the door: the way in and out between the door and the pictures. */
const DOORWAY: Viewpoint = { x: 0, y: ROOM.eyeY, z: -1.2, yaw: 0, pitch: PITCH };
/** Until the camera passes this point (z), the visitor is still outside, reading the door. */
const OUTSIDE_Z = 3;
const OUTSIDE_AT = (ROOM_WALK.start - OUTSIDE_Z) / (ROOM_WALK.start - ROOM_WALK.end);
const FADE_MS = 450;
const FOV = 62;
/** How long the guided tour stays at each stop once there. */
const DWELL_MS = 6000;

/** The tour: each room's door, then its pictures in the order they hang, and at the end the wall about the artist. */
type Stop =
  | { kind: "door"; room: number }
  | { kind: "piece"; room: number; piece: PublicPiece }
  | { kind: "end"; room: number };

const textButton =
  "text-[0.6875rem] uppercase tracking-[0.3em] text-gilt transition-colors hover:text-bone disabled:cursor-not-allowed disabled:opacity-40";
/** Reporting is there when needed, never loud: bone until hovered, ember then. */
const quietButton =
  "text-[0.5625rem] uppercase tracking-[0.3em] text-bone/35 transition-colors hover:text-ember disabled:cursor-default disabled:hover:text-bone/35";
const headerPill =
  "shrink-0 rounded-full border border-bone/20 bg-ink/60 px-4 py-2 text-[0.625rem] uppercase tracking-[0.3em] text-bone/80 backdrop-blur-md transition-colors hover:border-gilt/60 hover:text-bone";

function roman(n: number) {
  const table: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let out = "";
  for (const [value, numeral] of table) {
    while (n >= value) {
      out += numeral;
      n -= value;
    }
  }
  return out;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const prettyUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Number.isInteger(price) ? 0 : 2,
  }).format(price);
}

function details(piece: PublicPiece) {
  const size =
    piece.widthCm && piece.heightCm ? `${Math.round(piece.widthCm)} × ${Math.round(piece.heightCm)} cm` : null;
  return [piece.medium, size].filter(Boolean).join(" · ") || null;
}

/**
 * A member's museum, walked in 3D. The guided tour is a list of stops: each
 * room's door (the first is the welcome wall), every picture in the order it
 * hangs, framed with its label, and at the end a wall about the artist. Visitors
 * can also scroll to walk and drag to look; pictures open in the viewing room.
 */
type Admire = { admired: boolean; count: number };
type Follow = { following: boolean; count: number };

/** Wide enough for the guestbook to stand beside the last wall; narrower, it opens as a drawer. */
const WIDE = "(min-width: 1280px)";
const watchWide = (onChange: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export default function MuseumWalk({
  museum,
  viewer,
  guestbook,
  intent,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  guestbook: PublicGuestbook;
  intent: MuseumIntent | null;
}) {
  const { artist, rooms } = museum;
  const endIndex = rooms.length;
  const reducedMotion = useReducedMotion() ?? false;
  const [walk] = useState(() => new Walk(reducedMotion, { progress: 0, yaw: 0 }, ROOM_WALK));
  const [picker] = useState(() => new Picker());
  // lettering as wide as fits the screen from where visitors stand (decided once, on arrival)
  const [letteringWidth] = useState(() => {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const visible = 2 * (ROOM_WALK.start - 0.5) * Math.tan(((FOV / 2) * Math.PI) / 180) * aspect;
    return Math.max(3, Math.min(9, visible * 0.86));
  });

  const stops = useMemo<Stop[]>(
    () => [
      ...rooms.flatMap((r, room): Stop[] => [
        { kind: "door", room },
        ...[...r.pieces].sort((a, b) => a.slot - b.slot).map((piece): Stop => ({ kind: "piece", room, piece })),
      ]),
      { kind: "end", room: endIndex },
    ],
    [rooms, endIndex],
  );
  const lastStop = stops.length - 1;

  /** The stop the tour is at. */
  const [at, setAt] = useState(0);
  /** The room on screen (endIndex: the last wall). */
  const [shown, setShown] = useState(0);
  /** The stop the camera has come to rest at; -1 while it moves or the visitor wanders off. */
  const [settledAt, setSettledAt] = useState(0);
  const [fading, setFading] = useState(false);
  const [touring, setTouring] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<PublicPiece | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [pointing, setPointing] = useState(false);
  /** The members' entrance, open over the museum (it closes itself once someone is signed in). */
  const [entrance, setEntrance] = useState<{ reason?: string; next?: string } | null>(null);
  /** The visitor's admires as they change here, over what the page arrived with. */
  const [admires, setAdmires] = useState<Record<string, Admire>>({});
  /** A short line about something that didn't work, or (ok) that did (read out too). */
  const [notice, setNotice] = useState<{ text: string; ok?: boolean } | null>(null);
  /** Following the artist, as it changes here, over what the page arrived with. */
  const [follow, setFollow] = useState<Follow | null>(null);
  const book = useGuestbook(museum.id, guestbook);
  /** The guestbook's form is open; on narrow screens the guestbook opens as a drawer. */
  const [composing, setComposing] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [reporting, setReporting] = useState<ReportSubject | null>(null);
  const [reported, setReported] = useState<ReadonlySet<string>>(() => new Set());
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);

  const atRef = useRef(0);
  const shownRef = useRef(0);
  const fadeTimer = useRef<number | undefined>(undefined);
  const surface = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; lastX: number; id: number; moved: boolean; at: number } | null>(null);
  const hoverFrame = useRef(0);
  /** Per piece: the latest admire request (older answers are ignored), and the last state the server confirmed. */
  const admireSeq = useRef(new Map<string, number>());
  const admireConfirmed = useRef(new Map<string, Admire>());
  /** The same for following: the latest request, and the last state the server confirmed. */
  const followSeq = useRef(0);
  const followConfirmed = useRef<Follow | null>(null);
  const intentDone = useRef<string | null>(null);

  const room = shown < endIndex ? rooms[shown] : null;
  const atEnd = room === null;
  const outside = room !== null && progress < OUTSIDE_AT;
  const current = stops[at];
  const firstName = artist.name.split(/\s+/)[0];
  const demo = museum.demo === true;
  const totalWorks = rooms.reduce((n, r) => n + r.pieces.length, 0);

  const pictures = useMemo<RoomPictureData[]>(
    () =>
      (room?.pieces ?? []).map((p) => ({
        id: p.id,
        url: p.url,
        aspect: p.aspect,
        slot: p.slot,
        widthCm: p.widthCm,
        heightCm: p.heightCm,
        label: {
          title: p.title || "Untitled",
          line: [p.credit ?? p.year, p.medium].filter(Boolean).join(" · ") || null,
        },
      })),
    [room],
  );

  const roomLine = (index: number) =>
    rooms.length > 1 ? `Room ${roman(index + 1)} · ${rooms[index].name}` : rooms[index].name;

  // ———————————————— the tour's stops ————————————————

  /** Where to stand for a stop: a picture is framed for the screen as it is now. */
  const viewOf = useCallback((stop: Stop): Viewpoint => {
    if (stop.kind === "door") return DOOR_VIEW;
    if (stop.kind === "end") return END_VIEW;
    const slot = SLOTS[stop.piece.slot];
    if (!slot) return DOOR_VIEW;
    const el = surface.current;
    const aspect = el ? el.clientWidth / Math.max(1, el.clientHeight) : 16 / 9;
    const size = pictureSize(slot, stop.piece.aspect, { width: stop.piece.widthCm, height: stop.piece.heightCm });
    return viewpointFor(slot, size, aspect, FOV);
  }, []);

  const goTo = useCallback(
    (next: number) => {
      const index = Math.max(0, Math.min(lastStop, next));
      const stop = stops[index];
      atRef.current = index;
      setAt(index);
      setSettledAt(-1);
      if (index === lastStop) setTouring(false);
      window.clearTimeout(fadeTimer.current);
      const view = viewOf(stop);

      if (stop.room === shownRef.current) {
        setFading(false);
        // in the same room, walk there, through the doorway when going in or out
        const crossing = walk.seen.z > 0 !== view.z > 0;
        walk.glideTo(view, crossing ? [DOORWAY] : []);
        return;
      }
      // another room: a short fade, and the visitor is there
      const arrive = () => {
        shownRef.current = stop.room;
        setShown(stop.room);
        setListOpen(false);
        walk.arrive(view, stop.room === endIndex ? END_WALK : ROOM_WALK);
        setSettledAt(index);
      };
      if (walk.reducedMotion) return arrive();
      setFading(true);
      fadeTimer.current = window.setTimeout(() => {
        arrive();
        fadeTimer.current = window.setTimeout(() => setFading(false), 120);
      }, FADE_MS);
    },
    [walk, stops, lastStop, endIndex, viewOf],
  );

  useEffect(() => walk.onSettle(() => setSettledAt(atRef.current)), [walk]);
  useEffect(() => walk.listen(setProgress), [walk]);
  useEffect(() => {
    const timers = fadeTimer;
    return () => window.clearTimeout(timers.current);
  }, []);

  // the guided tour: once at a stop, stay a while, then move on (not while a piece or the list is open)
  useEffect(() => {
    if (!touring || open || listOpen || settledAt !== at || at >= lastStop) return;
    const timer = window.setTimeout(() => goTo(at + 1), DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [touring, open, listOpen, settledAt, at, lastStop, goTo]);

  /** The visitor takes over (scrolls, drags, uses the keys or the slider): the tour pauses where they are. */
  const wander = () => {
    setTouring(false);
    setSettledAt(-1);
  };

  // scrolling walks (a non-passive listener, so the page doesn't scroll too)
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      walk.moveTo(walk.progress + (e.deltaY * 0.012) / walk.length);
      setTouring(false);
      setSettledAt(-1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [walk]);

  /** Through the first door to the first picture; the tour runs on from there (not with reduced motion). */
  const stepInside = () => {
    goTo(1);
    if (!walk.reducedMotion && 1 < lastStop) setTouring(true);
    surface.current?.focus({ preventScroll: true });
  };

  const toggleTour = () => {
    if (touring) return setTouring(false);
    setTouring(true);
    // resting at a stop, the tour moves on at once; after wandering off, it first goes back to it
    goTo(settledAt === at ? at + 1 : at);
  };

  // ———————————————— looking at a piece ————————————————

  /** Open a piece in the viewing room, and frame it on the wall behind, so closing finds the tour there. */
  const show = (id: string | null) => {
    const index = id ? stops.findIndex((s) => s.kind === "piece" && s.piece.id === id) : -1;
    const stop = stops[index];
    if (!stop || stop.kind !== "piece") return;
    if (index !== atRef.current || settledAt !== index) goTo(index);
    setOpen(stop.piece);
  };

  const closeViewer = useCallback(() => setOpen(null), []);

  // ———————————————— admiring ————————————————

  const admiredAtArrival = useMemo(() => new Set(viewer?.admired ?? []), [viewer]);
  /** The artist doesn't admire their own work: no button for them. */
  const canAdmire = !viewer?.isOwner && !museum.preview && !demo;
  const admireOf = (piece: PublicPiece): Admire =>
    admires[piece.id] ?? { admired: admiredAtArrival.has(piece.id), count: piece.admireCount };

  /** Admire or stop admiring (`want` forces one); shown at once, then squared with what the server counted. */
  const admire = async (piece: PublicPiece, want?: boolean) => {
    if (!canAdmire) return;
    if (!viewer) {
      const ask: MuseumIntent = { kind: "admire", artworkId: piece.id };
      rememberIntent(museum.slug, ask);
      setEntrance({ reason: `Sign in to admire “${piece.title || "Untitled"}”.`, next: returnPath(museum.slug, ask) });
      return;
    }
    const now = admireOf(piece);
    const next = want ?? !now.admired;
    if (next === now.admired) return;
    const seq = (admireSeq.current.get(piece.id) ?? 0) + 1;
    admireSeq.current.set(piece.id, seq);
    setNotice(null);
    setAdmires((all) => ({ ...all, [piece.id]: { admired: next, count: Math.max(0, now.count + (next ? 1 : -1)) } }));

    const result = await toggleAdmire({ artworkId: piece.id, admire: next }).catch(() => null);
    if (result?.ok) admireConfirmed.current.set(piece.id, { admired: result.admired, count: result.count });
    if (admireSeq.current.get(piece.id) !== seq) return; // a later click has the last word
    if (result?.ok) {
      setAdmires((all) => ({ ...all, [piece.id]: { admired: result.admired, count: result.count } }));
      return;
    }
    // back to what the server last said
    const back = admireConfirmed.current.get(piece.id) ?? {
      admired: admiredAtArrival.has(piece.id),
      count: piece.admireCount,
    };
    setAdmires((all) => ({ ...all, [piece.id]: back }));
    if (result?.code === "signed_out") setEntrance({ reason: result.error, next: `/m/${museum.slug}` });
    else setNotice({ text: result?.error ?? "Couldn't reach the museum. Check your connection and try again." });
  };

  const admireButton = (piece: PublicPiece) => {
    // the artist reads how each piece is doing; they don't admire their own
    if (viewer?.isOwner) return <AdmireCount count={piece.admireCount} />;
    if (!canAdmire) return null;
    const state = admireOf(piece);
    return (
      <AdmireButton
        admired={state.admired}
        count={state.count}
        title={piece.title || "Untitled"}
        onToggle={() => void admire(piece)}
      />
    );
  };

  // ———————————————— following ————————————————

  const followState: Follow = follow ?? { following: viewer?.following ?? false, count: museum.followerCount };

  /** Follow the artist or stop (`want` forces one); shown at once, then squared with what the server counted. */
  const followArtist = async (want?: boolean) => {
    if (viewer?.isOwner || museum.preview) return;
    if (!viewer) {
      const ask: MuseumIntent = { kind: "follow" };
      rememberIntent(museum.slug, ask);
      setEntrance({ reason: `Sign in to follow ${artist.name}.`, next: returnPath(museum.slug, ask) });
      return;
    }
    const now = followState;
    const next = want ?? !now.following;
    if (next === now.following) return;
    const seq = ++followSeq.current;
    setNotice(null);
    setFollow({ following: next, count: Math.max(0, now.count + (next ? 1 : -1)) });

    const result = await toggleFollow({ artistId: museum.artistId, follow: next }).catch(() => null);
    if (result?.ok) followConfirmed.current = { following: result.following, count: result.count };
    if (followSeq.current !== seq) return; // a later click has the last word
    if (result?.ok) {
      setFollow({ following: result.following, count: result.count });
      if (result.following) setNotice({ text: `Following ${artist.name}. You'll hear when a new room opens.`, ok: true });
      return;
    }
    setFollow(followConfirmed.current ?? { following: viewer.following, count: museum.followerCount });
    if (result?.code === "signed_out") setEntrance({ reason: result.error, next: `/m/${museum.slug}` });
    else setNotice({ text: result?.error ?? "Couldn't reach the museum. Check your connection and try again." });
  };

  /** Follow, with the count; the artist reads the count in their own museum. */
  const followControl = () => {
    if (viewer?.isOwner) return <FollowerCount count={museum.followerCount} />;
    if (museum.preview || demo) return null;
    return (
      <FollowButton
        following={followState.following}
        count={followState.count}
        name={artist.name}
        onToggle={() => void followArtist()}
      />
    );
  };

  /** Passing the museum on: the phone's share sheet where there is one, else the link copied. */
  const shareMuseum = async () => {
    const url = `${window.location.origin}/m/${museum.slug}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: museum.name, text: `A museum by ${artist.name}`, url });
        return;
      } catch (e) {
        // closing the share sheet isn't a failure; anything else falls back to copying
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ text: "Link copied. Send it to someone who'd like it.", ok: true });
    } catch {
      setNotice({ text: `Couldn't copy the link. It's ${url}` });
    }
  };

  // ———————————————— the guestbook ————————————————

  /** At the last wall, the guestbook in view (a drawer on narrow screens), its form open if asked. */
  const openGuestbook = (compose: boolean) => {
    if (atRef.current !== lastStop || shownRef.current !== endIndex) goTo(lastStop);
    setComposing(compose && !viewer?.isOwner && !museum.preview);
    if (!wide) setBookOpen(true);
  };

  const signInToSign = () =>
    setEntrance({ reason: "Sign in to sign the guestbook.", next: returnPath(museum.slug, { kind: "guestbook" }) });

  const reportEntry = (entry: GuestbookEntry) =>
    setReporting({ type: "guestbook", id: entry.id, label: `the entry by ${entry.author.name}` });

  /** Anyone but the artist can report a piece or the museum; signing in comes first, the form after. */
  const canReport = !viewer?.isOwner && !museum.preview && !demo;
  const reportPiece = (piece: PublicPiece) => {
    const title = piece.title || "Untitled";
    if (!viewer) {
      setEntrance({
        reason: `Sign in to report “${title}”.`,
        next: returnPath(museum.slug, { kind: "report", artworkId: piece.id }),
      });
      return;
    }
    setReporting({ type: "artwork", id: piece.id, label: `“${title}”` });
  };
  const reportMuseum = () => {
    if (!viewer) {
      setEntrance({ reason: `Sign in to report ${museum.name}.`, next: returnPath(museum.slug, { kind: "report-museum" }) });
      return;
    }
    setReporting({ type: "museum", id: museum.id, label: museum.name });
  };

  const guestbookPanel = (headingId: string) => (
    <GuestbookPanel
      book={book}
      viewer={viewer}
      closed={museum.preview}
      composing={composing}
      onCompose={setComposing}
      onSignIn={signInToSign}
      onReport={reportEntry}
      reported={reported}
      artistFirstName={firstName}
      headingId={headingId}
      aside={wide ? null : <CloseButton onClick={() => setBookOpen(false)} label="Close the guestbook" />}
    />
  );

  // back from signing in: finish what they were doing
  useEffect(() => {
    // opening a piece needs no account; the rest finish what a member started
    if (!intent || (!viewer && intent.kind !== "piece")) return;
    const key = `${viewer?.id ?? "visitor"}:${intentParam(intent)}`;
    if (intentDone.current === key) return;
    const timer = window.setTimeout(() => {
      intentDone.current = key;
      // the address goes back to the museum's own, so a reload or a shared link doesn't carry the intent
      window.history.replaceState(null, "", `/m/${museum.slug}`);
      // the guestbook: at the last wall, the form open
      if (intent.kind === "guestbook") return openGuestbook(true);
      // the report form for the museum (sending it is still the visitor's choice)
      if (intent.kind === "report-museum") {
        if (canReport) reportMuseum();
        return;
      }
      // following: only if this browser asked to (the welcome wall shows the button either way)
      if (intent.kind === "follow") {
        if (takeIntent(museum.slug, intent)) void followArtist(true);
        return;
      }
      // a piece: open it, and admire it if this browser asked to
      const stop = stops.find((s) => s.kind === "piece" && s.piece.id === intent.artworkId);
      if (!stop || stop.kind !== "piece") return;
      const asked = intent.kind === "admire" && takeIntent(museum.slug, intent);
      show(stop.piece.id);
      if (asked) void admire(stop.piece, true);
      if (intent.kind === "report" && canReport) reportPiece(stop.piece);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per intent and member
  }, [viewer, intent]);

  // the notice goes after a few seconds
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // rebuilt each render: the admire button in it follows the count
  const viewerPiece = ((): ViewerPiece | null => {
    if (!open) return null;
    const title = open.title || "Untitled";
    // an enquiry goes straight to the artist: by email, or else their website
    const enquire = artist.email
      ? `mailto:${artist.email}?subject=${encodeURIComponent(`About “${title}”`)}`
      : artist.website;
    return {
      key: open.id,
      src: open.url,
      title,
      kicker: open.credit ?? [artist.name, open.year].filter(Boolean).join(" — "),
      medium: details(open),
      note: open.note,
      story: open.story,
      // TODO(store): a real checkout for Patron members; until then visitors enquire with the artist
      actions: (
        <>
          {admireButton(open)}
          {open.forSale && open.price !== null ? (
            <span className="font-display text-2xl font-light text-bone lining-nums">{formatPrice(open.price)}</span>
          ) : null}
          {!open.forSale ? null : enquire ? (
            <a
              href={enquire}
              target={artist.email ? undefined : "_blank"}
              rel={artist.email ? undefined : "noopener noreferrer"}
              aria-label={`Enquire about “${title}”`}
              className="inline-block border-b border-gilt/50 pb-1 text-[0.6875rem] uppercase tracking-[0.3em] text-gilt transition-colors duration-300 hover:border-gilt"
            >
              Enquire
            </a>
          ) : (
            <span className="rounded-full border border-bone/15 px-3 py-1 text-[0.5625rem] uppercase tracking-[0.28em] text-bone/50">
              For sale
            </span>
          )}
          {canReport ? (
            <button
              type="button"
              onClick={() => reportPiece(open)}
              disabled={reported.has(open.id)}
              aria-haspopup="dialog"
              aria-label={reported.has(open.id) ? `“${title}” reported` : `Report “${title}”`}
              className={`${quietButton} mt-4 basis-full text-left`}
            >
              {reported.has(open.id) ? "Reported" : "Report this piece"}
            </button>
          ) : null}
        </>
      ),
    };
  })();

  // ———————————————— input ————————————————

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    press.current = { x: e.clientX, y: e.clientY, lastX: e.clientX, id: e.pointerId, moved: false, at: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (p && p.id === e.pointerId) {
      // a drag looks around; a press that barely moves is a click on whatever is there
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) {
        p.moved = true;
        wander();
      }
      if (p.moved) walk.turn((e.clientX - p.lastX) * 0.0045);
      p.lastX = e.clientX;
      return;
    }
    if (e.pointerType !== "mouse") return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(hoverFrame.current);
    hoverFrame.current = requestAnimationFrame(() => setPointing(picker.pick(clientX, clientY) !== null));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    if (!p.moved && performance.now() - p.at < 700) show(picker.pick(e.clientX, e.clientY));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const key = e.key.toLowerCase();
    if (key === "arrowup" || key === "w") walk.step(0.9);
    else if (key === "arrowdown" || key === "s") walk.step(-0.9);
    else if (key === "arrowleft" || key === "a") walk.turn(0.22);
    else if (key === "arrowright" || key === "d") walk.turn(-0.22);
    else if (key === "enter" || key === " ") {
      // the piece in the middle of the view
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      return show(picker.pick(rect.left + rect.width / 2, rect.top + rect.height / 2));
    } else return;
    e.preventDefault();
    wander();
  };

  const onReady = useCallback(() => setReady(true), []);

  // ———————————————— lettering ————————————————

  const doorLines = (index: number): LetterLine[] => {
    const ink = INK[rooms[index].style];
    const label = { font: "sans", size: 0.15, tracking: 0.42, upper: true, weight: 500, color: ink.label } as const;
    if (index === 0) {
      return [
        // a museum still named after its artist says so once, below
        { ...label, text: museum.name === artist.name ? "Welcome" : museum.name },
        { text: artist.name, font: "display", size: 0.72, min: 0.36, weight: 300, color: ink.name, gap: 0.12 },
        { text: roomLine(0), font: "display", size: 0.2, italic: true, color: ink.note, gap: 0.1 },
      ];
    }
    const count = rooms[index].pieces.length;
    return [
      { ...label, text: `Room ${roman(index + 1)}` },
      { text: rooms[index].name, font: "display", size: 0.66, min: 0.34, weight: 300, color: ink.name, gap: 0.12 },
      { text: plural(count, "work", "works"), font: "sans", size: 0.12, tracking: 0.3, upper: true, color: ink.note, gap: 0.16 },
    ];
  };

  const endInk = INK[museum.style];
  const contactLine = [artist.email, artist.website && prettyUrl(artist.website)].filter(Boolean).join("   ·   ");
  const endLines: LetterLine[] = [
    { text: demo ? "About this demo" : "About the artist", font: "sans", size: 0.15, tracking: 0.42, upper: true, weight: 500, color: endInk.label },
    { text: artist.name, font: "display", size: 0.66, min: 0.34, weight: 300, color: endInk.name, gap: 0.12 },
    {
      text: contactLine || "Thank you for visiting",
      font: contactLine ? "sans" : "display",
      italic: !contactLine,
      size: contactLine ? 0.13 : 0.2,
      tracking: contactLine ? 0.08 : 0,
      color: endInk.note,
      gap: 0.18,
    },
  ];

  const caption = current.kind === "piece" && settledAt === at && !fading ? current.piece : null;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-ink text-bone">
      <div
        ref={surface}
        role="application"
        aria-label={`${museum.name}, ${room ? roomLine(shown) : demo ? "about this demo" : "about the artist"}. Drag to look around; use the arrow keys or scroll to walk; press Enter to look closely at the piece in front of you.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (press.current = null)}
        onPointerLeave={() => setPointing(false)}
        className={`absolute inset-0 touch-none outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-gilt/60 ${
          pointing ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ fov: FOV, near: 0.15, far: 70, position: [0, ROOM.eyeY, ROOM_WALK.start] }}
          gl={{ antialias: true, powerPreference: "high-performance", stencil: false }}
        >
          {room ? (
            <>
              <RoomScene style={room.style} pictures={pictures} />
              <Forecourt style={room.style} lines={doorLines(shown)} width={letteringWidth} />
            </>
          ) : (
            <EndHall style={museum.style} lines={endLines} width={letteringWidth} portrait={artist.avatarUrl} />
          )}
          <WalkRig walk={walk} />
          <PickBridge picker={picker} />
          <Ready onReady={onReady} />
        </Canvas>
      </div>

      {/* between rooms */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 bg-ink transition-opacity duration-[450ms] ${fading ? "opacity-100" : "opacity-0"}`}
      />

      {/* while the first room is built */}
      <div
        aria-hidden={ready}
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-5 bg-ink transition-opacity duration-700 ${
          ready ? "opacity-0" : "opacity-100"
        }`}
      >
        <p className="font-display text-3xl font-light text-bone/85">{museum.name}</p>
        <div className="h-px w-24 overflow-hidden bg-bone/10">
          <div className="h-full w-1/2 bg-gilt motion-safe:animate-pulse" />
        </div>
        <p className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">Opening the doors…</p>
      </div>

      {/* where you are */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-linear-to-b from-ink/70 via-ink/25 to-transparent p-5 pb-12 md:p-8 md:pb-14">
        <div className="min-w-0">
          {/* outside a door, or at the last wall, the lettering already says where you are */}
          <div
            aria-hidden={!room || outside}
            className={`transition-opacity duration-500 ${room && !outside ? "opacity-100" : "opacity-0"} ${demo ? "max-sm:hidden" : ""}`}
          >
            <p className="museum-label truncate">{museum.name}</p>
            <p className="mt-2 truncate font-display text-lg font-light text-bone/85">{room ? roomLine(shown) : ""}</p>
          </div>
          {museum.preview ? (
            <p className="pointer-events-auto mt-3 text-[0.6875rem] font-light text-bone/60">
              {museum.hidden ? "Hidden by Muse's moderators after a report: visitors can't open it." : "Private preview: closed to visitors."}{" "}
              <Link href="/studio" className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
                {museum.hidden ? "More in the Studio" : "Open it from the Studio"}
              </Link>
            </p>
          ) : null}
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          {room && room.pieces.length ? (
            <button
              type="button"
              onClick={() => setListOpen(true)}
              aria-label={`Works in this room: ${room.pieces.length}`}
              className={headerPill}
            >
              Works <span className="ml-1 text-bone/45 lining-nums">{room.pieces.length}</span>
            </button>
          ) : null}
          {demo ? (
            <>
              <Link href="/" className={headerPill}>
                Back<span className="max-sm:sr-only"> to Muse</span>
              </Link>
              <Link href={signupHref("resident")} className={`${headerPill} !border-gilt/60 !text-gilt hover:!text-bone`}>
                Start free
              </Link>
            </>
          ) : viewer ? (
            <Link
              href={viewer.isOwner ? "/studio" : "/me"}
              aria-label={viewer.isOwner ? `Signed in as ${viewer.name}. Back to your studio` : `Signed in as ${viewer.name}. Your account`}
              title={viewer.name}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gilt/40 bg-ink/60 font-display text-base text-gilt backdrop-blur-md transition-colors hover:border-gilt hover:text-bone"
            >
              <span aria-hidden>{viewer.name.trim().charAt(0).toUpperCase() || "M"}</span>
            </Link>
          ) : (
            <button type="button" onClick={() => setEntrance({})} aria-haspopup="dialog" className={headerPill}>
              Sign in
            </button>
          )}
        </div>
      </header>

      {/* the welcome wall's text, beside the first door */}
      {shown === 0 && outside && !fading ? (
        <section
          aria-label="Welcome"
          className="absolute inset-x-4 bottom-24 rounded-sm border border-bone/10 bg-ink/85 p-6 backdrop-blur-md md:inset-x-auto md:bottom-auto md:left-10 md:top-1/2 md:w-[24rem] md:-translate-y-1/2"
        >
          <p className="museum-label mb-4">Welcome</p>
          {artist.bio ? (
            <p className="max-h-[24vh] overflow-y-auto whitespace-pre-line text-[0.9375rem] leading-[1.7] text-bone/90 md:max-h-[40vh]">
              {artist.bio}
            </p>
          ) : (
            <p className="text-[0.9375rem] leading-[1.7] text-bone/90">
              {artist.name} invites you in. Walk through at your own pace, and click any piece to see it closely.
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" onClick={stepInside} className="btn-primary btn-compact">
              Step inside
            </button>
            {followControl()}
          </div>
          <p className="mt-4 text-[0.625rem] uppercase tracking-[0.3em] text-bone/50 lining-nums">
            {plural(rooms.length, "room", "rooms")} · {plural(totalWorks, "work", "works")}
          </p>
        </section>
      ) : null}

      {/* the last wall's text and the ways to reach the artist */}
      {atEnd && !fading ? (
        <section
          aria-label={demo ? "About this demo" : "About the artist"}
          className={`absolute inset-x-4 bottom-5 rounded-sm border border-bone/10 bg-ink/85 p-6 backdrop-blur-md md:inset-x-auto md:bottom-8 md:left-1/2 md:w-[28rem] md:-translate-x-1/2 xl:bottom-auto xl:left-10 xl:top-1/2 xl:translate-x-0 xl:-translate-y-1/2 ${
            demo ? "xl:w-[21rem]" : "xl:w-[26rem]"
          }`}
        >
          {/* the wall above says who; the card carries the words, following, and the ways to get in touch (only those there are).
              Below xl it stands on the floor, under the lettering; from xl it moves beside it, with the guestbook opposite. */}
          <h2 className="sr-only">About {artist.name}</h2>
          {artist.bio ? (
            <p className="mb-6 max-h-[18vh] overflow-y-auto whitespace-pre-line text-[0.9375rem] leading-[1.7] text-bone/90 xl:max-h-[36vh]">
              {artist.bio}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            {demo ? (
              <>
                <Link href={signupHref()} className="btn-primary btn-compact">
                  Start your museum
                </Link>
                <span className="text-[0.8125rem] text-bone/90">Free for one room and 20 works.</span>
              </>
            ) : null}
            {artist.email ? (
              <a href={`mailto:${artist.email}`} className="btn-primary btn-compact">
                Write to {firstName}
              </a>
            ) : null}
            {followControl()}
            {demo || museum.preview ? null : (
              <button type="button" onClick={() => void shareMuseum()} className="btn-ghost btn-compact">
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
          {wide || demo ? null : (
            <button
              type="button"
              onClick={() => openGuestbook(false)}
              aria-haspopup="dialog"
              className="group mt-6 flex w-full items-center justify-between gap-4 border-t border-bone/10 pt-5 text-left"
            >
              <span className="museum-label">Guestbook</span>
              <span className="text-[0.75rem] font-light text-bone/60 transition-colors group-hover:text-gilt lining-nums">
                {book.total ? `${book.total} ${book.total === 1 ? "signature" : "signatures"}` : "Be the first to sign"}
                <span aria-hidden> →</span>
              </span>
            </button>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-bone/10 pt-5">
            <div className="flex items-center gap-5">
              <button type="button" onClick={() => goTo(0)} className={textButton}>
                Walk again
              </button>
              <button type="button" onClick={() => goTo(lastStop - 1)} className={`${textButton} text-bone/60`}>
                Back to the rooms
              </button>
            </div>
            <div className="flex items-center gap-5">
              {canReport ? (
                <button
                  type="button"
                  onClick={reportMuseum}
                  disabled={reported.has(museum.id)}
                  aria-haspopup="dialog"
                  aria-label={reported.has(museum.id) ? `${museum.name} reported` : `Report ${museum.name}`}
                  className={quietButton}
                >
                  {reported.has(museum.id) ? "Reported" : "Report"}
                </button>
              ) : null}
              <Link href="/" className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/40 transition-colors hover:text-bone">
                Made with Muse
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* the guestbook, by the way out */}
      {atEnd && !fading && wide && !demo ? (
        <section
          aria-labelledby="guestbook-wall"
          className="absolute right-10 top-1/2 flex max-h-[calc(100dvh-11rem)] w-[24rem] -translate-y-1/2 flex-col rounded-sm border border-bone/10 bg-ink/65 backdrop-blur-md"
        >
          {guestbookPanel("guestbook-wall")}
        </section>
      ) : null}

      {/* the piece the tour stands before: its wall label, and a way to look closer. On wide screens it sits
          bottom right, just above the tour bar's line, so a long title or a note never runs under the bar. */}
      {caption ? (
        <div className="pointer-events-none absolute inset-x-4 bottom-24 flex justify-center md:bottom-28 xl:inset-x-auto xl:bottom-24 xl:right-8 xl:justify-end">
          <div className="pointer-events-auto flex min-w-0 max-w-md items-end gap-4 rounded-sm border border-bone/10 bg-ink/60 py-3 pl-5 pr-4 backdrop-blur-md transition-colors hover:border-gilt/40">
            <button type="button" onClick={() => show(caption.id)} className="min-w-0 flex-1 text-left">
              <span className="block truncate font-display text-lg font-light text-bone">{caption.title || "Untitled"}</span>
              <span className="mt-0.5 block truncate text-xs font-light text-bone/50">
                {[caption.credit ?? caption.year, caption.medium].filter(Boolean).join(" · ") || artist.name}
              </span>
              {caption.note ? (
                <span className="mt-1.5 line-clamp-2 block text-xs font-light italic leading-snug text-bone/70">{caption.note}</span>
              ) : null}
              <span className="mt-2 block text-[0.5625rem] uppercase tracking-[0.3em] text-gilt">Look closer</span>
            </button>
            {admireButton(caption)}
          </div>
        </div>
      ) : null}

      {/* tour, position and stops */}
      {room ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4 md:bottom-6">
          <div className="pointer-events-auto flex w-full max-w-2xl items-center gap-3 rounded-full border border-bone/15 bg-ink/70 px-4 py-3 backdrop-blur-md sm:gap-4 sm:px-5">
            <button
              type="button"
              onClick={toggleTour}
              aria-pressed={touring}
              className="shrink-0 text-[0.625rem] uppercase tracking-[0.3em] text-gilt transition-colors hover:text-bone"
            >
              {touring ? "Pause tour" : "Guided tour"}
            </button>
            <label className="flex min-w-0 flex-1 items-center gap-3">
              <span className="sr-only">Where you stand in the room</span>
              <span aria-hidden className="hidden text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 sm:inline">
                Door
              </span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => {
                  walk.moveTo(Number(e.target.value) / 1000);
                  wander();
                }}
                className="h-px min-w-0 flex-1 cursor-pointer appearance-none bg-bone/20 accent-gilt focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-gilt/70"
              />
              <span aria-hidden className="hidden text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 sm:inline">
                Back
              </span>
            </label>
            <nav aria-label="Tour stops" className="flex shrink-0 items-center gap-1 border-l border-bone/15 pl-3">
              <button
                type="button"
                onClick={() => goTo(at - 1)}
                disabled={at === 0}
                aria-label="Previous stop"
                className="flex h-7 w-7 items-center justify-center rounded-full text-bone/70 transition-colors hover:text-gilt disabled:opacity-25"
              >
                ‹
              </button>
              <span data-stop-counter className="min-w-[2.5rem] text-center text-[0.625rem] tracking-[0.2em] text-bone/55 lining-nums">
                <span aria-hidden>
                  {at + 1}/{stops.length}
                </span>
                <span className="sr-only">
                  Stop {at + 1} of {stops.length}
                </span>
              </span>
              <button
                type="button"
                onClick={() => goTo(at + 1)}
                aria-label={at === lastStop - 1 ? "To the last wall" : "Next stop"}
                className="flex h-7 w-7 items-center justify-center rounded-full text-bone/70 transition-colors hover:text-gilt"
              >
                ›
              </button>
            </nav>
          </div>
        </div>
      ) : null}

      <Dialog open={listOpen && room !== null} onClose={() => setListOpen(false)} title={`Works in ${room?.name ?? "this room"}`} variant="drawer">
        {room ? (
          <div className="flex flex-col">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-bone/10 bg-[#0e0d0c] px-6 py-5">
              <div>
                <p className="museum-label">Works</p>
                <h2 className="mt-2 font-display text-2xl font-light text-bone">{room.name}</h2>
              </div>
              <CloseButton onClick={() => setListOpen(false)} />
            </div>
            <ul className="flex flex-col gap-1 p-4">
              {[...room.pieces]
                .sort((a, b) => a.slot - b.slot)
                .map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setListOpen(false);
                        show(p.id);
                      }}
                      className="flex w-full items-center gap-4 rounded-sm p-2 text-left transition-colors hover:bg-bone/5"
                    >
                      <span className="h-16 w-16 shrink-0 overflow-hidden rounded-[2px] bg-charcoal">
                        <Thumb src={p.thumbUrl ?? p.url} alt="" className="h-full w-full object-cover" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-display text-lg font-light text-bone">{p.title || "Untitled"}</span>
                        <span className="block truncate text-xs font-light text-bone/45">
                          {[p.credit ?? p.year, p.medium].filter(Boolean).join(" · ") || " "}
                        </span>
                        {p.forSale ? (
                          <span className="mt-1 block text-[0.5625rem] uppercase tracking-[0.28em] text-gilt">For sale</span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
      </Dialog>

      <ArtworkViewer piece={viewerPiece} onClose={closeViewer} />

      <Dialog open={bookOpen && !wide && atEnd} onClose={() => setBookOpen(false)} title="Guestbook" variant="drawer">
        <div className="flex h-full flex-col">{guestbookPanel("guestbook-drawer")}</div>
      </Dialog>

      <ReportDialog
        subject={reporting}
        onClose={() => setReporting(null)}
        onReported={(subject) => setReported((prev) => new Set(prev).add(subject.id))}
      />

      {/* above the viewing room, so a failed admire is seen where it was clicked */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-5 z-[60] flex justify-center px-4 md:top-8">
        {notice ? (
          <p
            className={`pointer-events-auto max-w-md rounded-sm border bg-ink/90 px-5 py-3 text-center text-[0.8125rem] font-light leading-relaxed text-bone/85 backdrop-blur-md ${
              notice.ok ? "border-gilt/35" : "border-ember/30"
            }`}
          >
            {notice.text}
          </p>
        ) : null}
      </div>

      <SignInModal
        open={entrance !== null && !viewer}
        onClose={() => setEntrance(null)}
        next={entrance?.next ?? `/m/${museum.slug}`}
        reason={entrance?.reason}
      />
    </div>
  );
}
