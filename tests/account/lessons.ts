import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { compile } from "../../lib/study/content";
import type { Catalog } from "../../lib/study/logic";

// An invented lesson with two cards and three questions, next to the real ones.
export const MANY = { id: "topic-nhieu", title: "Bài thử nhiều thẻ" };
const common = { schemaVersion: 1, version: 1, lang: "vi", level: "beginner", source: "self", reviewedAt: "2026-12-26", status: "published", tags: ["thu"] };
const parts = [
  { ...MANY, kind: "topic", prerequisites: [], goalKeys: [], minutes: 5 },
  ...["FIFO", "LIFO"].map((term) => ({
    id: "vocab-thu-" + term.toLowerCase(), topicId: MANY.id, kind: "vocabulary", title: term, term,
    meaning: "nghĩa của " + term, context: `Hàng đợi kiểu ${term} trong ví dụ thử.`,
  })),
  ...["a", "b", "c"].map((x) => ({
    id: "quiz-thu-" + x, topicId: MANY.id, kind: "quiz", title: "Câu " + x, prompt: `Câu hỏi thử ${x}?`,
    choices: ["Đáp án a", "Đáp án b", "Đáp án c"], answer: "Đáp án " + x, explanation: "Giải thích " + x,
  })),
];
export function withLessons(catalog: Catalog): Catalog {
  const root = mkdtempSync(path.join(tmpdir(), "study-lessons-"));
  try {
    mkdirSync(path.join(root, "examples"));
    for (const p of parts)
      writeFileSync(
        path.join(root, "examples", p.id + ".md"),
        "---\n" + Object.entries({ ...common, ...p }).map(([k, v]) => k + ": " + JSON.stringify(v)).join("\n") + `\n---\n\n# ${p.title}\n\nNội dung thử.\n`,
      );
    const entries = [...catalog.entries, ...compile(root, true).entries];
    return { ...catalog, entries, digest: createHash("sha256").update(JSON.stringify(entries)).digest("hex") };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
