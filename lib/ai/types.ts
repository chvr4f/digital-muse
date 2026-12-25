/** Vision reads an image; text writes from data. Each has its own model and quota. */
export type AiTask = "vision" | "text";

/** What a request is for, so the fake provider can answer it in tests. */
export type AiKind = "label" | "notes" | "theme" | "intro";

export type AiRequest = {
  kind: AiKind;
  task: AiTask;
  system: string;
  prompt: string;
  /** The facts the prompt carries, as data (the fake provider answers from these). */
  data: unknown;
  image?: { mime: string; base64: string };
  /** JSON Schema of the answer: providers that can, hold the model to it. */
  schema: { name: string; json: Record<string, unknown> };
  maxTokens: number;
};

/**
 * Why there's no answer. off: no provider or key. resting: the free quota is used up for
 * now. unavailable: the service failed or timed out. unreadable: the answer wasn't usable.
 */
export type AiReason = "off" | "resting" | "unavailable" | "unreadable";

export class AiError extends Error {
  constructor(
    readonly reason: AiReason,
    readonly retryAfterMs?: number,
    detail?: string,
  ) {
    super(detail ?? reason);
    this.name = "AiError";
  }
}

export type AiReply = {
  text: string;
  /** Set when the provider says this model's quota is spent: no point asking again before then. */
  restMs?: number;
};

export type AiProvider = {
  name: string;
  configured(): boolean;
  model(task: AiTask): string;
  complete(req: AiRequest, signal: AbortSignal): Promise<AiReply>;
};
