import { z } from "zod";
import type { Path } from "./plan";
import { compareLine, isOpen } from "./passage";
import { scoreOrder } from "./order";
import { answerOf, checkTyping, fits, isTyped } from "./practice";
import { DECK_LIMIT, isDeckTopic } from "./deck";
import {
  cardsOf,
  isChinese,
  kindOfQuestion,
  normalizeTyping,
  questionsOf,
  sameJson,
  type Lesson,
  type Receipt,
  type Submission,
} from "./types";

export type Entry = {
  lesson: Lesson;
  // Of the first question. `keys` has every one by ID, when there are several.
  key?: Key;
  keys?: Record<string, Key>;
  sheet?: string;
};
type Key = { answer: string; explanation: string };
export const keyOf = (entry: Entry, questionId: string): Key | undefined =>
  entry.keys?.[questionId] ??
  (entry.lesson.question?.id === questionId ? entry.key : undefined);
export type Catalog = { digest: string; entries: Entry[]; paths?: Path[] };

const topicId = z
  .string()
  .regex(/^topic-[a-z0-9-]+$/)
  .max(80);
const part = z.string().regex(/^[a-z][a-z0-9-]*$/).max(80);
const practice = z
  .object({
    session: z.string().uuid(),
    mode: z.enum(["topic", "copy", "recall", "cloze", "listen", "pinyin", "meaning", "wordFamily", "synonyms", "collocations"]),
    phase: z.enum(["copy", "test", "correction"]),
    hinted: z.boolean(),
    ms: z.number().int().min(0).max(3_600_000),
    exact: z.boolean().optional(),
    wrongKeys: z.array(z.string().regex(/^.{0,4}>.{1,4}$/)).max(50).optional(),
    start: z
      .object({
        topics: z.array(topicId).min(1).max(DECK_LIMIT),
        cards: z.array(part).max(DECK_LIMIT).optional(),
        copy: z.boolean(),
      })
      .strict()
      .refine((s) => !s.cards || s.cards.length === s.topics.length)
      .optional(),
  })
  .strict()
  .refine((p) => {
    if (p.mode === "copy" && (p.hinted || p.phase !== "copy" || p.start?.copy === false)) return false;
    if (p.mode !== "topic") return (p.start?.topics.length ?? 0) <= 50;
    if (p.hinted || p.phase === "correction") return false;
    return !p.start || (p.start.copy && !!p.start.cards && p.phase === "copy");
  });

export const submission = z
  .object({
    id: z.string().uuid(),
    topicId,
    digest: z.string().regex(/^[a-f0-9]{64}$/),
    kind: z.enum(["complete", "quiz", "typing", "recall", "practice", "passage", "lab"]),
    response: z.string().min(1).max(1000).optional(),
    cardId: part.optional(),
    questionId: part.optional(),
    deckVersion: z.number().int().positive().optional(),
    replaces: z.string().uuid().optional(),
    occurredAt: z.iso.datetime().optional(),
    practice: practice.optional(),
    passage: z
      .object({
        branch: z.enum(["lesson", "academic", "general"]),
        task: z.enum(["copy", "listen", "vi", "back", "order"]),
        index: z.number().int().min(0).max(500),
        ms: z.number().int().min(0).max(3_600_000),
        hinted: z.boolean(),
        self: z.enum(["good", "again"]).optional(),
      })
      .strict()
      .refine((p) => isOpen(p.task) === !!p.self)
      .optional(),
    lab: z
      .object({
        id: z.string().max(80),
        checks: z.array(z.boolean()).min(1).max(50),
        note: z.string().max(2000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((x) =>
    x.kind === "complete" || x.kind === "lab"
      ? x.response === undefined : !!x.response?.trim(),
  )
  .refine((x) =>
    (["practice", "passage", "lab"] as const).every(
      (k) => (x.kind === k) === !!x[k],
    ),
  )
  .refine((x) => !x.cardId || ["recall", "practice", "typing"].includes(x.kind))
  .refine((x) => x.practice?.mode !== "topic" || !!x.cardId)
  .refine((x) => !x.questionId || x.kind === "quiz")
  .refine((x) => isDeckTopic(x.topicId) === (x.deckVersion !== undefined))
  .refine((x) =>
    x.kind === "recall"
      ? x.response === "remember" || x.response === "forget"
      : x.replaces === undefined,
  );

export class StudyError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// What the answer itself said, without what the server added while grading.
export const submitted = (r: Receipt) =>
  r.named ? { cardId: r.cardId, questionId: r.questionId } : {};
export function replay(previous: Receipt, input: Submission) {
  const { cardId, questionId }: Pick<Submission, "cardId" | "questionId"> = submitted(previous);
  if (
    cardId !== input.cardId ||
    questionId !== input.questionId ||
    previous.deckVersion !== input.deckVersion ||
    previous.id !== input.id ||
    previous.topicId !== input.topicId ||
    previous.digest !== input.digest ||
    previous.kind !== input.kind ||
    previous.response !== input.response ||
    previous.replaces !== input.replaces ||
    previous.occurredAt !== input.occurredAt ||
    !sameJson(previous.practice, input.practice) ||
    !sameJson(previous.passage, input.passage) ||
    !sameJson(previous.lab, input.lab)
  ) {
    throw new StudyError("Mã lượt đã được dùng cho dữ liệu khác.", 409);
  }
  return previous;
}

// Corrections add an event. The first answer is never edited.
export function checkCorrection(
  input: Submission,
  target: Receipt | undefined,
  replaced: boolean,
) {
  if (!target || target.kind !== "recall" || target.topicId !== input.topicId)
    throw new StudyError("Không tìm thấy lượt ôn cần sửa.", 404);
  // An old page that does not name the card would correct the first one instead.
  if ((target.named || input.cardId) && target.cardId !== input.cardId)
    throw new StudyError("Lượt này thuộc thẻ khác trong bài. Hãy tải lại trang.", 409);
  if (replaced)
    throw new StudyError("Lượt này đã được sửa. Hãy làm mới để xem.", 409);
}

export function grade(
  catalog: Catalog,
  input: Submission,
  completed: boolean,
  now = new Date(),
): Receipt {
  if (input.digest !== catalog.digest)
    throw new StudyError("Nội dung đã đổi. Hãy mở lại bài.", 409);
  const entry = catalog.entries.find((e) => e.lesson.item.id === input.topicId);
  if (!entry) throw new StudyError("Không tìm thấy bài.", 404);
  const { item } = entry.lesson;
  const cards = cardsOf(entry.lesson),
    questions = questionsOf(entry.lesson);
  const card = input.cardId ? cards.find((c) => c.id === input.cardId) : cards[0];
  const question = input.questionId
    ? questions.find((q) => q.id === input.questionId)
    : questions[0];
  if ((input.cardId && !card) || (input.questionId && !question))
    throw new StudyError("Thẻ hoặc câu hỏi này không còn trong bài. Hãy mở lại bài.", 409);
  const at = input.occurredAt ? new Date(input.occurredAt) : now;
  if (at.getTime() > now.getTime() + 300_000)
    throw new StudyError("Giờ trên thiết bị đang nhanh. Hãy chỉnh lại đồng hồ.");
  const receipt: Receipt = {
    ...input,
    track: item.track,
    title: item.title,
    version: item.version,
    revision: item.revision,
    at: at.toISOString(),
    ...(input.cardId || input.questionId ? { named: true } : {}),
    ...(input.occurredAt ? { receivedAt: now.toISOString() } : {}),
  };
  if (input.kind === "complete") {
    if (item.personal) throw new StudyError("Từ riêng không có bài để xác nhận.");
    return receipt;
  }
  // Words can be practised before the lesson is read, as long as the answer names its card.
  const namedPractice = input.kind === "practice" && !!input.cardId;
  if (!completed && !namedPractice)
    throw new StudyError("Hãy xác nhận đã đọc bài trước khi luyện.");
  if (input.kind === "recall" && card)
    return { ...receipt, version: card.version, cardId: card.id };
  if (input.kind === "lab") {
    const lab = entry.lesson.labs?.find((l) => l.id === input.lab!.id);
    if (!lab || lab.checks.length !== input.lab!.checks.length)
      throw new StudyError("Bài thực hành đã đổi. Hãy mở lại.", 409);
    return {
      ...receipt,
      version: lab.version,
      correct: input.lab!.checks.every(Boolean),
    };
  }
  if (input.kind === "passage") {
    const { branch, task, index } = input.passage!;
    const line = entry.lesson.passages?.find((p) => p.branch === branch)
      ?.lines[index];
    if (!line || (task === "back" && !line.vi))
      throw new StudyError("Câu này không còn trong bài.", 409);
    const answer = task === "vi" ? line.vi : line.text;
    if (isOpen(task)) return { ...receipt, ...(answer ? { answer } : {}) };
    if (task === "order") {
      const accuracy = scoreOrder(line.text, input.response!);
      if (accuracy === undefined)
        throw new StudyError("Hãy dùng đủ các từ của câu này, mỗi ô một lần.");
      return { ...receipt, answer, accuracy, correct: accuracy === 100 };
    }
    const { accuracy } = compareLine(
      line.text,
      input.response!,
      isChinese(item.track),
    );
    return { ...receipt, answer, accuracy, correct: accuracy === 100 };
  }
  if (input.kind === "practice" && card) {
    const { mode } = input.practice!;
    if (mode === "pinyin" && !(isChinese(item.track) && card.pronunciation))
      throw new StudyError("Thẻ này chưa có Pinyin.");
    if (!isTyped(mode) && !fits(card, mode))
      throw new StudyError("Thẻ này chưa có dữ liệu cho dạng luyện này.", 409);
    return {
      ...receipt,
      version: card.version,
      cardId: card.id,
      correct: checkTyping(card, input.practice!, input.response!),
      answer: answerOf(card, mode),
    };
  }
  if (input.kind === "typing" && card) {
    return {
      ...receipt,
      correct: normalizeTyping(input.response!) === normalizeTyping(card.term),
      answer: card.term,
    };
  }
  const key = question && keyOf(entry, question.id);
  if (input.kind === "quiz" && key) {
    const fill = question.type === "fill";
    if (fill || question.choices.includes(input.response!))
      return {
        ...receipt,
        version: question.version,
        questionId: question.id,
        skill: kindOfQuestion(question),
        correct: fill
          ? normalizeTyping(input.response!) === normalizeTyping(key.answer)
          : input.response === key.answer,
        ...key,
      };
  }
  throw new StudyError("Lựa chọn không hợp lệ.");
}
