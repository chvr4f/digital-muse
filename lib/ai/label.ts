import "server-only";
import { z } from "zod";
import { cleanMedium, cleanTags, cleanTitle } from "./clean";
import { AiError, generateJson, jsonSchema } from "./index";

/** What the model is asked for. */
const answer = z.object({ title: z.string(), medium: z.string(), tags: z.array(z.string()) });

export type LabelSuggestion = { title: string | null; medium: string | null; tags: string[] };

const SYSTEM = `You help an artist write the wall label for one of their own works, shown in the image. Look only at the image.
Return:
- title: an original title of 2 to 6 words, in title case, about what is seen or felt. Never reuse the title of an existing artwork.
- medium: the likely medium and support as a museum label puts it, such as "Oil on canvas", "Watercolour on paper", "Digital painting", "Charcoal on paper" or "Photograph". If unsure, give your best guess.
- tags: 4 to 6 lowercase tags of one or two words each: subject, mood, colour, technique or style. No repeats.
Never name an artist, a real person, a brand or an existing artwork in any field.`;

/** A title, medium and tags for an image; tags the piece already has aren't suggested again. */
export async function suggestLabel(image: { mime: string; base64: string }, existingTags: string[]): Promise<LabelSuggestion> {
  const raw = await generateJson(
    {
      kind: "label",
      task: "vision",
      system: SYSTEM,
      prompt: "Suggest a wall label for this piece.",
      data: {},
      image,
      schema: { name: "label", json: jsonSchema(answer) },
      maxTokens: 300,
    },
    answer,
  );
  const suggestion = {
    title: cleanTitle(raw.title),
    medium: cleanMedium(raw.medium),
    tags: cleanTags(raw.tags, 6, existingTags),
  };
  if (!suggestion.title && !suggestion.medium && suggestion.tags.length === 0) throw new AiError("unreadable");
  return suggestion;
}
