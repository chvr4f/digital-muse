import "server-only";
import { AiError, type AiProvider, type AiRequest, type AiTask } from "./types";

/**
 * Groq's free tier, through its OpenAI-style endpoint. Each model has its own daily
 * request quota; Groq doesn't keep prompts or images by default.
 */
const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

const MODELS: Record<AiTask, () => string> = {
  vision: () => process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b",
  text: () => process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-120b",
};

/** "14m24s", "2.5s", "1h2m", "350ms" → milliseconds. */
export function parseDuration(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds * 1000;
  let ms = 0;
  let matched = false;
  for (const [, n, unit] of value.matchAll(/([\d.]+)(ms|h|m|s)/g)) {
    matched = true;
    ms += Number(n) * (unit === "h" ? 3_600_000 : unit === "m" ? 60_000 : unit === "s" ? 1000 : 1);
  }
  return matched && Number.isFinite(ms) ? ms : undefined;
}

function body(req: AiRequest, model: string) {
  if (req.task === "vision") {
    // the vision model writes cleaner JSON when it's asked in words than when it's constrained
    return {
      model,
      messages: [
        {
          role: "system",
          content: `${req.system}\n\nReply with one JSON object matching this JSON Schema, and nothing else:\n${JSON.stringify(req.schema.json)}`,
        },
        {
          role: "user",
          content: [
            { type: "text", text: req.prompt },
            ...(req.image ? [{ type: "image_url", image_url: { url: `data:${req.image.mime};base64,${req.image.base64}` } }] : []),
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: req.maxTokens,
      temperature: 0.4,
    };
  }
  return {
    model,
    messages: [
      { role: "system", content: req.system },
      { role: "user", content: req.prompt },
    ],
    response_format: { type: "json_schema", json_schema: { name: req.schema.name, strict: true, schema: req.schema.json } },
    // short thinking, and only the answer comes back
    reasoning_effort: "low",
    include_reasoning: false,
    max_completion_tokens: req.maxTokens,
    temperature: 0.6,
  };
}

export const groq: AiProvider = {
  name: "groq",
  configured: () => Boolean(process.env.GROQ_API_KEY),
  model: (task) => MODELS[task](),
  async complete(req, signal) {
    const model = MODELS[req.task]();
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(body(req, model)),
        signal,
        cache: "no-store",
      });
    } catch (error) {
      throw new AiError("unavailable", undefined, `groq: ${(error as Error).name}`);
    }

    if (res.status === 429) {
      const wait = parseDuration(res.headers.get("retry-after")) ?? 60_000;
      throw new AiError("resting", wait, "groq: 429");
    }
    if (res.status === 401 || res.status === 403) {
      console.error(`AI: Groq refused the key (${res.status}). Check GROQ_API_KEY.`);
      throw new AiError("off", undefined, `groq: ${res.status}`);
    }

    const json = (await res.json().catch(() => null)) as {
      choices?: { message?: { content?: string | null }; finish_reason?: string }[];
      error?: { code?: string; message?: string };
    } | null;

    if (!res.ok) {
      // the model wrote something that isn't the JSON asked for
      if (res.status === 400 && json?.error?.code === "json_validate_failed") throw new AiError("unreadable", undefined, "groq: json");
      console.error(`AI: Groq answered ${res.status} for ${model}: ${json?.error?.message ?? "no message"}`);
      throw new AiError("unavailable", undefined, `groq: ${res.status}`);
    }

    const choice = json?.choices?.[0];
    const text = choice?.message?.content;
    if (!text || choice?.finish_reason === "length") throw new AiError("unreadable", undefined, "groq: empty or cut off");

    const left = res.headers.get("x-ratelimit-remaining-requests");
    const restMs = left === "0" ? (parseDuration(res.headers.get("x-ratelimit-reset-requests")) ?? 60_000) : undefined;
    return { text, restMs };
  },
};
