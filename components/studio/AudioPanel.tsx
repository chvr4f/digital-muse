"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AUDIO_ACCEPT, AUDIO_MAX_BYTES, AUDIO_MAX_SECONDS, audioKind, clock, measureAudio, recordingType } from "@/lib/audio";
import AudioGuide from "@/components/ui/AudioGuide";
import { fieldLabel, textButton } from "./ui";

/** What Save will do with the piece's recording: put up a new one, or take the old one down. */
export type AudioChange = { kind: "new"; blob: Blob; ext: string; seconds: number; url: string } | { kind: "remove" };

const NO_MICROPHONE: Record<string, string> = {
  NotAllowedError: "Your browser is keeping the microphone from Muse. Allow it in the address bar, or upload a recording instead.",
  NotFoundError: "No microphone found. Plug one in, or upload a recording instead.",
  NotReadableError: "Another app is using the microphone. Close it and try again.",
};

/**
 * The audio guide in the edit drawer: record it here or bring a file, listen back, start over.
 * Like every other field it's kept when the form is saved, so nothing goes up by accident.
 */
export default function AudioPanel({
  title,
  saved,
  change,
  onChange,
}: {
  title: string;
  /** The recording hanging there now. */
  saved: { url: string; seconds: number } | null;
  change: AudioChange | null;
  onChange: (change: AudioChange | null) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [reading, setReading] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const level = useRef<HTMLSpanElement>(null);
  const file = useRef<HTMLInputElement>(null);
  /** Ends whatever holds the microphone; safe to call twice. */
  const release = useRef<() => void>(() => {});

  // leaving the form lets go of the microphone at once
  useEffect(() => () => release.current(), []);

  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return setError("This browser can't record. Upload a recording instead.");
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      return setError((e instanceof DOMException && NO_MICROPHONE[e.name]) || "The microphone couldn't be opened. Upload a recording instead.");
    }
    const type = recordingType();
    const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 96_000 });
    const chunks: Blob[] = [];
    const began = performance.now();
    const passed = () => Math.min(AUDIO_MAX_SECONDS, (performance.now() - began) / 1000);
    const timer = window.setInterval(() => {
      setSeconds(passed());
      if (passed() >= AUDIO_MAX_SECONDS && rec.state === "recording") rec.stop();
    }, 200);

    // a line that moves with the voice, so nobody records two minutes of silence
    const context = new AudioContext();
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    context.createMediaStreamSource(stream).connect(meter);
    const wave = new Uint8Array(meter.fftSize);
    let frame = requestAnimationFrame(function draw() {
      meter.getByteTimeDomainData(wave);
      const loud = Math.sqrt(wave.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / wave.length);
      if (level.current) level.current.style.transform = `scaleX(${Math.min(1, loud * 5).toFixed(3)})`;
      frame = requestAnimationFrame(draw);
    });

    let kept = true;
    const end = () => {
      window.clearInterval(timer);
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((t) => t.stop());
      void context.close().catch(() => {});
      release.current = () => {};
    };
    release.current = () => {
      kept = false;
      if (rec.state !== "inactive") rec.stop();
      end();
    };
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const length = passed();
      end();
      setRecording(false);
      if (!kept) return;
      const kind = audioKind(rec.mimeType || type);
      if (!kind || !chunks.length || length < 1) return setError("Nothing was recorded. Try once more, a little longer.");
      const blob = new Blob(chunks, { type: kind.type });
      onChange({ kind: "new", blob, ext: kind.ext, seconds: length, url: URL.createObjectURL(blob) });
    };
    recorder.current = rec;
    setSeconds(0);
    setRecording(true);
    rec.start(1000);
  };

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    setError(null);
    const kind = audioKind(chosen.type, chosen.name);
    if (!kind) return setError("Use an MP3 or M4A recording.");
    if (chosen.size > AUDIO_MAX_BYTES) return setError("That file is over 15 MB. An MP3 or M4A of the same recording will be smaller.");
    const blob = chosen.slice(0, chosen.size, kind.type);
    const url = URL.createObjectURL(blob);
    setReading(true);
    try {
      const length = await measureAudio(url);
      if (length > AUDIO_MAX_SECONDS + 1) throw new Error("long");
      onChange({ kind: "new", blob, ext: kind.ext, seconds: length, url });
    } catch (e) {
      URL.revokeObjectURL(url);
      setError(e instanceof Error && e.message === "long" ? "Keep it under ten minutes." : "This file couldn't be played. Try an MP3 or M4A.");
    } finally {
      setReading(false);
    }
  };

  const current = change?.kind === "new" ? change : change?.kind === "remove" ? null : saved;

  return (
    <div className="flex flex-col gap-4">
      <span className={fieldLabel}>Audio guide</span>
      {recording ? (
        <div className="flex flex-col gap-4 rounded-sm border border-ember/40 p-5">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-3 text-sm font-light text-bone">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-ember motion-safe:animate-pulse" />
              <span role="status">Recording</span>
              <span className="tabular-nums text-bone/60 lining-nums">{clock(seconds)}</span>
            </span>
            <button type="button" onClick={() => recorder.current?.stop()} className="btn-primary btn-compact">
              Stop
            </button>
          </div>
          <span aria-hidden className="block h-0.5 w-full overflow-hidden bg-bone/10">
            <span ref={level} className="block h-full w-full origin-left bg-ember" style={{ transform: "scaleX(0)" }} />
          </span>
        </div>
      ) : current ? (
        <div className="flex flex-col gap-4 rounded-sm border border-bone/10 p-5">
          <AudioGuide key={current.url} recording={{ url: current.url, seconds: Math.max(1, Math.round(current.seconds)), transcript: null }} title={title} label={change ? "New recording" : "On the wall"} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="button" onClick={() => void start()} className={textButton}>
              Record again
            </button>
            <button type="button" onClick={() => file.current?.click()} disabled={reading} className={textButton}>
              Upload another
            </button>
            <button
              type="button"
              onClick={() => onChange(change?.kind === "new" ? null : { kind: "remove" })}
              className={`${textButton} text-bone/60 hover:text-ember`}
            >
              {change?.kind === "new" ? "Discard" : "Take it down"}
            </button>
          </div>
          {change?.kind === "new" ? (
            <p className="text-xs font-light text-bone/55">Save hangs it beside the piece{saved ? ", in place of the old one" : ""}.</p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void start()} disabled={reading} className="btn-ghost btn-compact">
              Record
            </button>
            <button type="button" onClick={() => file.current?.click()} disabled={reading} className="btn-ghost btn-compact">
              {reading ? "Reading…" : "Upload a file"}
            </button>
            {change?.kind === "remove" ? (
              <button type="button" onClick={() => onChange(null)} className={textButton}>
                Keep the old one
              </button>
            ) : null}
          </div>
          <p className="text-xs font-light leading-relaxed text-bone/55">
            {change?.kind === "remove"
              ? "Save takes the recording down."
              : "Say what you'd say standing beside it. Visitors can listen while they look, for up to ten minutes."}
          </p>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs font-light leading-relaxed text-ember">
          {error}
        </p>
      ) : null}
      <input ref={file} type="file" accept={AUDIO_ACCEPT} onChange={(e) => void choose(e)} className="sr-only" tabIndex={-1} aria-label="Choose a recording" />
    </div>
  );
}
