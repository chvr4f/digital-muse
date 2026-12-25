/** The audio guide: what a recording may be, and how the browser makes and measures one. */

/** Longest recording, in seconds, and largest file (the database and the bucket hold the same limits). */
export const AUDIO_MAX_SECONDS = 600;
export const AUDIO_MAX_BYTES = 15 * 1024 * 1024;

export const AUDIO_EXTS = ["mp3", "m4a", "aac", "webm", "ogg"] as const;
export type AudioExt = (typeof AUDIO_EXTS)[number];

/** Every name browsers give to the kinds we keep → the bucket's name for it, and the file's ending. */
const KINDS: Record<string, { type: string; ext: AudioExt }> = {
  "audio/mpeg": { type: "audio/mpeg", ext: "mp3" },
  "audio/mp3": { type: "audio/mpeg", ext: "mp3" },
  "audio/mp4": { type: "audio/mp4", ext: "m4a" },
  "audio/m4a": { type: "audio/mp4", ext: "m4a" },
  "audio/x-m4a": { type: "audio/mp4", ext: "m4a" },
  "audio/aac": { type: "audio/aac", ext: "aac" },
  "audio/webm": { type: "audio/webm", ext: "webm" },
  "audio/ogg": { type: "audio/ogg", ext: "ogg" },
};
export const AUDIO_ACCEPT = ".mp3,.m4a,.aac,.ogg,.webm,audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/webm";

/** What kind of recording this is, by its type or else by its name; null when it's one we can't take. */
export function audioKind(type: string, name = "") {
  const known = KINDS[type.split(";")[0].trim().toLowerCase()];
  if (known) return known;
  const ext = name.split(".").pop()?.toLowerCase();
  return Object.values(KINDS).find((k) => k.ext === ext) ?? null;
}

/** What to record in: AAC first, which every browser plays; Opus where that can't be written. */
export function recordingType() {
  return (
    ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    ) ?? ""
  );
}

/** "0:07", "12:30". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** How long a file plays, read by the browser; rejects when it can't be played at all. */
export function measureAudio(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    const timer = window.setTimeout(() => reject(new Error("timeout")), 15_000);
    const finish = (seconds: number) => {
      window.clearTimeout(timer);
      audio.removeAttribute("src");
      resolve(seconds);
    };
    audio.preload = "metadata";
    audio.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("unreadable"));
    };
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) return finish(audio.duration);
      // recordings made in a browser don't say how long they are until you've been to the end
      audio.ondurationchange = () => Number.isFinite(audio.duration) && finish(audio.duration);
      audio.currentTime = 1e7;
    };
    audio.src = url;
  });
}

/** One voice at a time: whatever else is playing on the page stops. */
export function quietOthers(playing: HTMLAudioElement) {
  for (const other of document.querySelectorAll("audio")) if (other !== playing) other.pause();
}
