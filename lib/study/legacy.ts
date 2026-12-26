import { z } from "zod";

const id = z.string().trim().min(1);
const number = z.number().int().positive();
const entities = z.array(z.object({ id }));
const word = z.object({ wordId: id });
const text = z.object({ textId: id });
const attempt = z.object({ id: number, sessionId: number });
const backup = z.object({
  version: z.literal(1),
  app: z.literal("LearnAndType"),
  exportedAt: number,
  topics: entities,
  words: z.array(z.object({ id, topicId: id })),
  images: entities,
  sessions: z.array(z.object({ id: number })),
  attempts: z.array(attempt.extend(word.shape)),
  progress: z.array(word),
  texts: entities.default([]),
  textAttempts: z.array(attempt.extend(text.shape)).default([]),
  textProgress: z.array(text).default([]),
  notes: entities.default([]),
});

// Index only the fields needed for an inventory. Never import or print the actual backup.
export function inspectBackup(data: unknown) {
  const tables = backup.parse(data);
  const {
    topics,
    words,
    images,
    progress,
    sessions,
    attempts,
    texts,
    textAttempts,
    textProgress,
    notes,
  } = tables;
  const counts: Record<string, number> = {};
  function index<T extends string | number>(name: string, ids: T[]) {
    const values = new Set(ids);
    counts[name] = values.size;
    if (values.size !== ids.length) throw Error("Trùng khóa " + name);
    return values;
  }
  const topicIds = index(
    "topics",
    topics.map((x) => x.id),
  );
  const wordIds = index(
    "words",
    words.map((x) => x.id),
  );
  const textIds = index(
    "texts",
    texts.map((x) => x.id),
  );
  const sessionIds = index(
    "sessions",
    sessions.map((x) => x.id),
  );
  index(
    "progress",
    progress.map((x) => x.wordId),
  );
  index(
    "textProgress",
    textProgress.map((x) => x.textId),
  );
  index(
    "attempts",
    attempts.map((x) => x.id),
  );
  index(
    "textAttempts",
    textAttempts.map((x) => x.id),
  );
  index(
    "images",
    images.map((x) => x.id),
  );
  index(
    "notes",
    notes.map((x) => x.id),
  );
  const missing = {
    topics: new Set(words.map((x) => x.topicId).filter((k) => !topicIds.has(k)))
      .size,
    words: new Set(
      [...progress, ...attempts]
        .map((x) => x.wordId)
        .filter((k) => !wordIds.has(k)),
    ).size,
    texts: new Set(
      [...textProgress, ...textAttempts]
        .map((x) => x.textId)
        .filter((k) => !textIds.has(k)),
    ).size,
    sessions: new Set(
      [...attempts, ...textAttempts]
        .map((x) => x.sessionId)
        .filter((k) => !sessionIds.has(k)),
    ).size,
  };
  return { counts, missing };
}
