import { z } from "zod";
import { DECK_LIMIT, deckProblems, READING_LIMIT } from "./deck";

// Apart from the store, because the list of all personal inputs is built while the stores still load.
const text = (max: number) => z.string().trim().min(1).max(max);
const part = (kind: string) => z.string().regex(new RegExp(`^${kind}-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`));
const words = z.array(text(120)).max(12).optional();
const deckValue = z
  .object({
    title: text(160),
    lang: z.enum(["vi", "en", "zh"]),
    reading: z.string().max(READING_LIMIT),
    tags: z.array(text(40)).max(9).optional(),
    cards: z.array(
      z.object({
        id: part("card"),
        term: text(120),
        meaning: text(500),
        pronunciation: z.string().trim().max(160).optional(),
        context: z.string().trim().max(600).optional(),
        wordFamily: words,
        synonyms: words,
        collocations: words,
        cloze: z.string().trim().max(600).optional(),
      }).strict(),
    ).max(DECK_LIMIT),
    questions: z.array(
      z.object({
        id: part("ask"),
        type: z.enum(["choice", "fill"]),
        prompt: text(1000),
        choices: z.array(text(500)).max(6).optional(),
        answer: text(500),
        explanation: z.string().trim().max(1000).optional(),
        skill: z.enum(["reading", "grammar", "error", "listening"]).optional(),
        listen: z.string().trim().max(2000).optional(),
      }).strict(),
    ).max(DECK_LIMIT),
    archived: z.boolean().optional(),
  })
  .strict()
  .refine((d) => !deckProblems(d).length);
export const deckInput = z
  .object({
    op: z.literal("deck"),
    id: z.uuid(),
    baseVersion: z.number().int().min(0),
    key: z.uuid(),
    // Whose deck this is, as the machine that wrote it knows. Another account must not receive it.
    owner: z.string().max(100),
    value: deckValue,
  })
  .strict();
export type DeckInput = z.infer<typeof deckInput>;
