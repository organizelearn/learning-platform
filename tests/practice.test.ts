import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { grade, submission, type Catalog } from "../lib/study/logic";
import {
  advance,
  checkTyping,
  diff,
  hint,
  isDone,
  report,
  sessions,
  startSession,
  weakCards,
  type SessionState,
} from "../lib/study/practice";
import type { PracticeDetail, Receipt, Submission } from "../lib/study/types";

const card = (term: string, pronunciation = "", context = term) => ({
  id: "vocab-x",
  version: 1,
  term,
  meaning: "nghĩa",
  pronunciation,
  context,
});
const detail = (extra: Partial<PracticeDetail> = {}): PracticeDetail => ({
  session: "s",
  mode: "recall",
  phase: "test",
  hinted: false,
  ms: 6000,
  ...extra,
});
let clock = 0;
const answer = (
  state: SessionState,
  topicId: string,
  phase: PracticeDetail["phase"],
  correct: boolean,
  extra: Partial<PracticeDetail> = {},
) =>
  ({
    id: randomUUID(),
    topicId,
    kind: "practice",
    at: new Date(++clock * 1000).toISOString(),
    correct,
    answer: "reception desk",
    response: correct ? "reception desk" : "reception",
    practice: detail({
      session: state.id,
      phase,
      ...(state.answered.length ? {} : { start: { topics: state.topics, copy: state.queue[0].phase === "copy" } }),
      ...extra,
    }),
  }) as Receipt;

test("Chép không tính là nhớ, sai rồi gõ sửa vẫn là một lỗi lần đầu và có một lượt luyện lại", () => {
  let s = startSession("s", "recall", ["topic-a"], true, "2026-12-26T00:00:00Z");
  s = advance(s, answer(s, "topic-a", "copy", true));
  assert.equal(report(s, false).tested, 0);
  s = advance(s, answer(s, "topic-a", "test", false));
  assert.equal(s.correcting, "topic-a");
  assert.deepEqual(s.queue.map((q) => [q.topicId, q.retries]), [["topic-a", 1]]);
  s = advance(s, answer(s, "topic-a", "correction", true));
  assert.equal(s.correcting, undefined);
  s = advance(s, answer(s, "topic-a", "test", true));
  assert.ok(isDone(s));
  const r = report(s, false);
  assert.deepEqual([r.tested, r.firstTry, r.hard], [1, 0, ["topic-a"]]);
  // 14 + 9 + 14 + 14 right characters in 24 seconds.
  assert.equal(r.speed, Math.round((51 / 5 / 24) * 60));
  assert.equal(report(startSession("s", "recall", ["topic-a"], false, ""), false).speed, null);
});
test("Thẻ luôn sai kết thúc sau lượt gốc và ba lần luyện lại, quay lại sau tối đa ba thẻ khác", () => {
  const topics = ["a", "b", "c", "d", "e", "f"].map((x) => "topic-" + x);
  let s = startSession("s", "recall", topics, false, "");
  assert.deepEqual(startSession("s", "recall", topics, false, "").queue, s.queue);
  const bad = s.queue[0].topicId;
  s = advance(s, answer(s, bad, "test", false));
  s = advance(s, answer(s, bad, "correction", true));
  assert.equal(s.queue.findIndex((q) => q.topicId === bad), 3);
  let tries = 1;
  while (!isDone(s)) {
    const { topicId } = s.queue[0];
    if (topicId === bad) ++tries;
    s = advance(s, answer(s, topicId, "test", topicId !== bad));
    if (s.correcting) s = advance(s, answer(s, topicId, "correction", true));
  }
  assert.equal(tries, 4);
  assert.deepEqual(report(s, false).hard, [bad]);
  // Rebuilt from the saved answers alone, in any order.
  const events = s.answered.toReversed();
  assert.ok(isDone(sessions(events)[0]));
  assert.deepEqual([...weakCards(events)], [bad]);
  const half = sessions(s.answered.slice(0, 3).toReversed())[0];
  assert.equal(half.queue.length, 5);
  assert.deepEqual(half.queue, s.answered.slice(0, 3).reduce(advance, startSession("s", "recall", topics, false, "")).queue);
});
test("Chủ đề một từ chỉ hoàn tất khi tự gõ đúng, kể cả sau nhiều lần sai", () => {
  let state = startSession("s", "topic", ["topic-a"], true, "", ["vocab-a"]);
  const submit = (correct: boolean) => {
    const receipt = answer(state, "topic-a", state.queue[0].phase, correct, {
      mode: "topic",
      start: state.answered.length ? undefined : { topics: state.topics, cards: state.cards, copy: true },
    });
    state = advance(state, { ...receipt, cardId: "vocab-a" });
  };
  submit(true);
  assert.equal(report(state, false).tested, 0);
  for (let i = 0; i < 5; i++) {
    submit(false);
    assert.equal(state.correcting, undefined);
    assert.equal(state.queue[0].phase, "test");
  }
  submit(true);
  assert.ok(isDone(sessions(state.answered.toReversed())[0]));
  assert.equal(report(state, false).firstTry, 0);
});
test("Chép từ chỉ có pha chép, có số liệu tổng kết và không nói gì về trí nhớ", () => {
  const topics = ["topic-a", "topic-a"], cards = ["vocab-a", "vocab-b"];
  // Copying is the whole session, whatever the switch says.
  assert.deepEqual(startSession("s", "copy", topics, false, "", cards).queue.map((q) => [q.cardId, q.phase]), [["vocab-a", "copy"], ["vocab-b", "copy"]]);
  let s = startSession("s", "copy", topics, true, "", cards);
  for (const [i, correct] of [false, true].entries())
    s = advance(s, { ...answer(s, "topic-a", "copy", correct, { mode: "copy", ...(i ? {} : { start: { topics, cards, copy: true } }) }), cardId: cards[i] });
  assert.ok(isDone(s));
  const r = report(s, false);
  assert.deepEqual([r.tested, r.firstTry, r.hard], [2, 1, ["vocab-a"]]);
  assert.ok(r.speed);
  const events = s.answered.toReversed();
  assert.ok(isDone(sessions(events)[0]));
  assert.equal(weakCards(events).size, 0);
});
test("Hai máy nộp cùng một bước thì giữ cả hai lượt, vị trí chỉ tiến một lần", () => {
  let s = startSession("s", "recall", ["topic-a", "topic-b"], false, "");
  const first = s.queue[0].topicId;
  s = advance(s, answer(s, first, "test", true));
  s = advance(s, answer(s, first, "test", true));
  assert.equal(s.queue.length, 1);
  assert.equal(s.answered.length, 2);
});
test("Chấm Anh, Hán và Pinyin đúng quy tắc, không nhận biến điệu hoặc phím nihao", () => {
  assert.ok(checkTyping(card("O’clock – desk"), detail(), " o'clock  - DESK "));
  assert.ok(!checkTyping(card("IELTS"), detail({ exact: true }), "ielts"));
  const hello = card("你好", "nǐ hǎo");
  assert.ok(checkTyping(hello, detail(), "你好"));
  assert.ok(!checkTyping(hello, detail(), "nihao"));
  const p = detail({ mode: "pinyin" });
  assert.ok(checkTyping(hello, p, "Nǐhǎo"));
  assert.ok(!checkTyping(hello, p, "ní hǎo"));
  assert.ok(!checkTyping(hello, p, "ni hao"));
  assert.ok(!checkTyping(card("女", "nǚ"), p, "nǔ"));
  assert.deepEqual(diff("你好吗", "你吗呢"), [
    { type: "ok", text: "你" },
    { type: "missing", text: "好" },
    { type: "ok", text: "吗" },
    { type: "extra", text: "呢" },
  ]);
  assert.equal(hint("你好", ""), "你");
  assert.equal(hint("desk", "dx"), "de");
});
test("Máy chủ tự chấm lượt gõ và từ chối dữ liệu lạ", () => {
  const digest = "a".repeat(64);
  const catalog: Catalog = {
    digest,
    entries: [
      {
        lesson: {
          item: { id: "topic-a", title: "A", track: "TOEIC", level: "1", number: 1, keyword: "", minutes: 5, version: 1, quiz: false, revision: "r", cardId: "vocab-x" },
          reading: "",
          card: card("desk", "", "a desk"),
        },
      },
    ],
  };
  const input: Submission = {
    id: randomUUID(),
    topicId: "topic-a",
    digest,
    kind: "practice",
    response: "dask",
    practice: detail({ session: randomUUID() }),
  };
  assert.ok(submission.safeParse(input).success);
  assert.ok(!submission.safeParse({ ...input, practice: undefined }).success);
  assert.ok(!submission.safeParse({ ...input, kind: "quiz" }).success);
  const r = grade(catalog, input, true);
  assert.deepEqual([r.correct, r.answer, r.cardId], [false, "desk", "vocab-x"]);
  assert.throws(() => grade(catalog, input, false), /đã đọc/);
  // Naming the card is enough to practise it before the lesson is read, and for nothing else.
  const modes = ["topic", "copy", "recall", "listen", "cloze", "meaning"] as const;
  for (const mode of modes) {
    const phase = mode === "copy" ? "copy" : "test";
    const named: Submission = { ...input, cardId: "vocab-x", practice: detail({ session: randomUUID(), mode, phase }) };
    assert.ok(submission.safeParse(named).success, mode);
    assert.equal(grade(catalog, named, false).cardId, "vocab-x", mode);
    assert.throws(() => grade(catalog, { ...named, cardId: undefined }, false), /đã đọc/, mode);
  }
  assert.throws(() => grade(catalog, { ...input, cardId: "vocab-x", kind: "recall", response: "remember", practice: undefined }, false), /đã đọc/);
  const copy = (extra: Partial<PracticeDetail>) =>
    submission.safeParse({ ...input, cardId: "vocab-x", practice: detail({ session: randomUUID(), mode: "copy", phase: "copy", ...extra }) }).success;
  assert.deepEqual([copy({}), copy({ phase: "test" }), copy({ hinted: true })], [true, false, false]);
  assert.throws(
    () => grade(catalog, { ...input, practice: detail({ mode: "pinyin" }) }, true),
    /Pinyin/,
  );
});
