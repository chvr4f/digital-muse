import "server-only";
import { AiError, type AiProvider } from "./types";

/**
 * AI_PROVIDER=fake: answers from the request's data, without the network, so tests don't
 * spend the free quota. AI_FAKE_MODE=resting | unavailable | garbled makes it fail that way;
 * brief-rest asks for a 2-second wait on every other call, like a free quota short of tokens.
 */
type Piece = { ref: string; title: string | null; tags: string[] };

let calls = 0;

export const fake: AiProvider = {
  name: "fake",
  configured: () => true,
  model: (task) => `fake-${task}`,
  async complete(req, signal) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    if (signal.aborted) throw new AiError("unavailable");

    const mode = process.env.AI_FAKE_MODE;
    if (mode === "resting") throw new AiError("resting", 90_000);
    if (mode === "unavailable") throw new AiError("unavailable");
    if (mode === "garbled") return { text: "not json" };
    if (mode === "brief-rest" && calls++ % 2 === 0) throw new AiError("resting", 2000);

    if (req.kind === "label") {
      // a junk name and a repeat, to show they're cleaned out
      return {
        text: JSON.stringify({
          title: "Harbour in Morning Light",
          medium: "oil on Canvas",
          tags: ["Harbour", "morning light", "blue", "Monet", "calm", "harbour", "boats", "reflections"],
        }),
      };
    }

    const { pieces } = req.data as { pieces: Piece[] };
    if (req.kind === "intro") {
      return {
        text: JSON.stringify({
          intro: `${pieces.length} works share this room, and each one answers the piece beside it. Look for the colours that travel from wall to wall. Monet would have liked it. Take your time by the back wall, where the largest pieces hang.`,
        }),
      };
    }
    const label = (p: Piece) => p.title ?? "This untitled piece";
    if (req.kind === "notes") {
      return { text: JSON.stringify({ notes: pieces.map((p) => ({ ref: p.ref, note: `${label(p)}, in its place in the sequence.` })) }) };
    }

    // theme: pieces that share a first tag go together
    const groups = new Map<string, string[]>();
    for (const p of pieces) {
      const name = p.tags[0] ? `${p.tags[0][0].toUpperCase()}${p.tags[0].slice(1)}` : "Open questions";
      groups.set(name, [...(groups.get(name) ?? []), p.ref]);
    }
    return {
      text: JSON.stringify({
        themes: [...groups].map(([name, refs]) => ({ name, refs })),
        notes: pieces.map((p) => ({ ref: p.ref, note: `${label(p)} keeps company with its theme.` })),
      }),
    };
  },
};
