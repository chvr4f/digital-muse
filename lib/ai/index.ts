import "server-only";
import { z } from "zod";
import { fake } from "./fake";
import { groq } from "./groq";
import { AiError, type AiProvider, type AiReason, type AiRequest, type AiTask } from "./types";

export { AiError } from "./types";
export type { AiReason, AiTask } from "./types";

const TIMEOUT_MS = 20_000;
/** A free quota that's short of tokens for a few seconds is waited out once, not shown to the member. */
const SHORT_WAIT_MS = 10_000;

/** The one place the provider is chosen: AI_PROVIDER=groq (default) | fake | off. */
function provider(): AiProvider | null {
  const name = (process.env.AI_PROVIDER ?? "groq").trim().toLowerCase();
  const chosen = name === "groq" ? groq : name === "fake" ? fake : null;
  return chosen?.configured() ? chosen : null;
}

/** model → when it may be asked again (this server's memory; a restart forgets it). */
const restingUntil = new Map<string, number>();

/** Whether a request for this task could be made now, before anything is spent on it. */
export function aiStatus(task: AiTask): { ok: true } | { ok: false; reason: "off" | "resting"; retryAfterMs?: number } {
  const p = provider();
  if (!p) return { ok: false, reason: "off" };
  const until = restingUntil.get(`${p.name}:${p.model(task)}`) ?? 0;
  const wait = until - Date.now();
  return wait > 0 ? { ok: false, reason: "resting", retryAfterMs: wait } : { ok: true };
}

export function aiEnabled() {
  return provider() !== null;
}

/** JSON Schema for a plain zod object, as providers take it. */
export function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

/**
 * Asks the provider and checks the answer against the schema. Throws AiError; the caller
 * turns its reason into a sentence with aiMessage.
 */
export async function generateJson<T>(req: AiRequest, schema: z.ZodType<T>): Promise<T> {
  const p = provider();
  if (!p) throw new AiError("off");
  const status = aiStatus(req.task);
  if (!status.ok) throw new AiError(status.reason, status.retryAfterMs);

  const key = `${p.name}:${p.model(req.task)}`;
  const ask = async () => {
    try {
      return await p.complete(req, AbortSignal.timeout(TIMEOUT_MS));
    } catch (error) {
      const wait = error instanceof AiError && error.reason === "resting" ? (error.retryAfterMs ?? Infinity) : Infinity;
      if (wait > SHORT_WAIT_MS) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait + 250));
      return p.complete(req, AbortSignal.timeout(TIMEOUT_MS));
    }
  };
  try {
    const reply = await ask();
    if (reply.restMs) restingUntil.set(key, Date.now() + reply.restMs);

    let parsed: unknown;
    try {
      // some models wrap JSON in a code fence
      parsed = JSON.parse(reply.text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
    } catch {
      throw new AiError("unreadable", undefined, "not JSON");
    }
    const result = schema.safeParse(parsed);
    if (!result.success) throw new AiError("unreadable", undefined, "wrong shape");
    return result.data;
  } catch (error) {
    if (error instanceof AiError) {
      if (error.reason === "resting") restingUntil.set(key, Date.now() + (error.retryAfterMs ?? 60_000));
      throw error;
    }
    throw new AiError("unavailable", undefined, (error as Error)?.name);
  }
}

/** The reason as a sentence for the member. */
export function aiMessage(reason: AiReason, retryAfterMs?: number): string {
  switch (reason) {
    case "off":
      return "AI help isn't switched on here yet.";
    case "resting": {
      const minutes = Math.ceil((retryAfterMs ?? 60_000) / 60_000);
      const when = minutes <= 1 ? "in a minute" : minutes < 60 ? `in about ${minutes} minutes` : "later today";
      return `The curator is resting. Try again ${when}.`;
    }
    case "unavailable":
      return "The curator couldn't be reached just now. Try again in a moment.";
    case "unreadable":
      return "The curator's answer came back muddled. Try again.";
  }
}
