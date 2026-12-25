"use client";

import { useEffect, useId, useRef, useState } from "react";
import { clock, quietOthers } from "@/lib/audio";

export type Recording = { url: string; seconds: number; transcript: string | null };

export function PlayMark({ playing, className = "h-3 w-3" }: { playing: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={className} fill="currentColor">
      {playing ? (
        <>
          <rect x="2" y="1.5" width="2.75" height="9" rx="0.5" />
          <rect x="7.25" y="1.5" width="2.75" height="9" rx="0.5" />
        </>
      ) : (
        <path d="M3 1.4v9.2a.4.4 0 0 0 .62.33l7-4.6a.4.4 0 0 0 0-.66l-7-4.6A.4.4 0 0 0 3 1.4Z" />
      )}
    </svg>
  );
}

/**
 * The artist's voice about a piece: play, scrub, and the words for anyone who'd rather read.
 * Nothing is downloaded until it's played.
 */
export default function AudioGuide({
  recording,
  title,
  label = "Audio guide",
  startNow = false,
  className = "",
}: {
  recording: Recording;
  /** The piece it's about, for screen readers. */
  title: string;
  label?: string;
  /** Already listening to the guide elsewhere: carry on here without another press. */
  startNow?: boolean;
  className?: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const wordsId = useId();
  const length = recording.seconds;

  const play = () => {
    setFailed(false);
    // play() also rejects when it's paused before it got going; only a real failure is worth telling
    audio.current?.play().catch((e: unknown) => {
      if (!(e instanceof DOMException && (e.name === "AbortError" || e.name === "NotAllowedError"))) setFailed(true);
    });
  };

  useEffect(() => {
    if (startNow) void audio.current?.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only as it opens
  }, []);

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <audio
        ref={audio}
        src={recording.url}
        preload="none"
        onPlay={(e) => {
          quietOthers(e.currentTarget);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={(e) => {
          e.currentTarget.currentTime = 0;
          setTime(0);
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      />
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => (playing ? audio.current?.pause() : play())}
          aria-label={playing ? "Pause the audio guide" : `Listen to the audio guide for “${title}”`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gilt/60 text-gilt transition-colors hover:border-gilt hover:bg-gilt/10 hover:text-bone"
        >
          <PlayMark playing={playing} className={`h-3.5 w-3.5 ${playing ? "" : "translate-x-px"}`} />
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 text-xs font-light text-bone/60 lining-nums">
            <span className="text-[0.6875rem] uppercase tracking-[0.25em] text-bone/80">{label}</span>
            <span className="tabular-nums">
              {playing || time > 0 ? `${clock(time)} / ` : ""}
              {clock(length)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={length}
            step={0.1}
            value={Math.min(length, time)}
            onChange={(e) => {
              const to = Number(e.target.value);
              setTime(to);
              if (audio.current) audio.current.currentTime = to;
            }}
            onKeyDown={(e) => {
              // five seconds at a time, not a tenth of one
              const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
              if (!by || !audio.current) return;
              e.preventDefault();
              const to = Math.max(0, Math.min(length, audio.current.currentTime + by));
              audio.current.currentTime = to;
              setTime(to);
            }}
            aria-label="Where you are in the recording"
            aria-valuetext={`${clock(time)} of ${clock(length)}`}
            className="audio-line w-full"
            style={{ ["--played" as string]: Math.min(time, length) / length }}
          />
        </div>
      </div>
      {failed ? (
        <p role="status" className="text-xs font-light text-ember">
          The recording couldn&apos;t be played. {recording.transcript ? "Its words are below." : "Try again in a moment."}
        </p>
      ) : null}
      {recording.transcript ? (
        <details className="group">
          <summary className="inline-block cursor-pointer py-1 text-[0.6875rem] uppercase tracking-[0.25em] text-bone/60 transition-colors hover:text-gilt">
            <span className="group-open:hidden">Read it instead</span>
            <span className="hidden group-open:inline">Hide the words</span>
          </summary>
          <p id={wordsId} className="mt-3 whitespace-pre-line border-l border-gilt/30 pl-4 text-sm font-light leading-relaxed text-bone/75">
            {recording.transcript}
          </p>
        </details>
      ) : null}
    </div>
  );
}
