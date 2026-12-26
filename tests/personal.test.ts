import { removeSpace } from "./own-space";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { Rating } from "ts-fsrs";
import { convertBackup } from "../lib/study/legacy-import";
import { applyLegacy, switchLegacy } from "../lib/study/legacy-store";
import { listNotes, rulesFor, savePersonal, activeWords } from "../lib/study/personal-store";
import { buildDeck, dayFormatter } from "../lib/study/review";
import { submission } from "../lib/study/logic";
import { catalogFor, historyFor, submit } from "../lib/study/store";
import { backupDue, defaults } from "../lib/study/settings";
import {
  applyAnswer,
  boxForInterval,
  emptySrs,
  gradeFor,
  gradeForAccuracy,
  type Srs,
} from "../lib/study/srs";
import { mentions, parseWords, wordCardOf, wordMarkdown, wordTopic, type Word } from "../lib/study/words";
import { parseContent } from "../lib/study/content";
import { missingBefore, searchLessons } from "../lib/study/search";
import type { Summary } from "../lib/study/types";

after(removeSpace);

const zone = "Asia/Ho_Chi_Minh";
const dayOf = dayFormatter(zone);
const ms = (iso: string) => Date.parse(iso);

/* TC-22 */
const at = (day: string) => day + "T03:00:00.000Z";
const right = { correct: true, hinted: false };
test("Leitner giữ luật cũ: đúng sớm không đổi hạn, đúng hạn lên hộp, sai về hộp 1", () => {
  let s = applyAnswer(emptySrs("2026-12-01"), right, "2026-12-01", at("2026-12-01"), "leitner");
  assert.deepEqual([s.box, s.dueOn, s.correct], [1, "2026-12-02", 1]);
  const early = applyAnswer(s, right, "2026-12-01", at("2026-12-01"), "leitner");
  assert.deepEqual([early.box, early.dueOn, early.correct], [1, "2026-12-02", 2]);
  s = applyAnswer(s, right, "2026-12-02", at("2026-12-02"), "leitner");
  assert.deepEqual([s.box, s.dueOn], [2, "2026-12-05"]);
  const hinted = applyAnswer(s, { correct: true, hinted: true }, "2026-12-05", at("2026-12-05"), "leitner");
  assert.deepEqual([hinted.box, hinted.dueOn], [2, "2026-12-05"]);
  s = applyAnswer({ ...s, box: 5, dueOn: "2026-12-10" }, right, "2026-12-10", at("2026-12-10"), "leitner");
  assert.deepEqual([s.box, s.dueOn], [5, "2027-01-09"]);
  s = applyAnswer(s, { correct: false, hinted: false }, "2026-12-11", at("2026-12-11"), "leitner");
  assert.deepEqual([s.box, s.dueOn, s.masteredAt], [1, "2026-12-12", undefined]);
});
test("FSRS chấm theo gợi ý và tốc độ, ranh giới chép 84/85/97/98/100", () => {
  assert.equal(gradeFor({ correct: false, hinted: false }), Rating.Again);
  assert.equal(gradeFor({ correct: true, hinted: true }), Rating.Hard);
  assert.equal(gradeFor({ ...right, ms: 7001, length: 5 }), Rating.Hard);
  assert.equal(gradeFor({ ...right, ms: 7000, length: 5 }), Rating.Good);
  assert.equal(gradeFor({ ...right, ms: 2749, length: 5 }), Rating.Easy);
  assert.equal(gradeFor({ ...right, ms: 2749, length: 5, choice: true }), Rating.Good);
  // No speed for Chinese: never Hard or Easy because of the input method.
  assert.equal(gradeFor({ ...right, length: 1 }), Rating.Good);
  assert.deepEqual(
    [84, 85, 97, 98, 100].map((n) => gradeForAccuracy(n)),
    [Rating.Again, Rating.Hard, Rating.Hard, Rating.Good, Rating.Easy],
  );
  assert.equal(gradeForAccuracy(100, true), Rating.Hard);
  assert.deepEqual([1, 2, 3, 6, 7, 13, 14, 29, 30].map(boxForInterval), [1, 1, 2, 2, 3, 3, 4, 4, 5]);
  const old: Srs = { box: 3, correct: 4, wrong: 1, dueOn: "2026-12-10", lastSeenOn: "2026-12-03", stability: 9, difficulty: 5, reps: 5, lapses: 1, fsrsState: 2, scheduledDays: 7, lastReviewOn: "2026-12-03" };
  const run = (a: object, day: string) =>
    applyAnswer(old, { ...right, length: 5, ...a }, day, at(day), "fsrs");
  assert.equal(run({}, "2026-12-09").dueOn, "2026-12-10");
  assert.ok(run({ ms: 1000 }, "2026-12-10").scheduledDays! > run({ ms: 5000 }, "2026-12-10").scheduledDays!);
  const again = run({ correct: false }, "2026-12-10");
  assert.equal(again.lapses, 2);
  assert.ok(again.dueOn < run({}, "2026-12-10").dueOn);
});

/* TC-01, TC-22 */
const old = {
  app: "LearnAndType",
  version: 1,
  exportedAt: ms("2026-12-20T05:00:00Z"),
  topics: [{ id: "t1", name: "Từ của tôi", isBuiltIn: false }],
  words: [
    { id: "w1", topicId: "t1", word: "bank", meaningVi: "ngân hàng", ipa: "/bæŋk/", partOfSpeech: "n", emoji: "🏦", example: "The bank opens at nine.", exampleVi: "Ngân hàng mở lúc chín giờ.", isBuiltIn: false, createdAt: 1 },
    { id: "w2", topicId: "t1", word: "bank", meaningVi: "bờ sông", ipa: "/bæŋk/", partOfSpeech: "n", emoji: "", example: "We sat on the bank.", exampleVi: "", isBuiltIn: false, createdAt: 1 },
  ],
  images: [],
  progress: [
    { wordId: "w1", topicId: "t1", box: 3, status: "learning", correct: 4, wrong: 1, lastSeenAt: ms("2026-12-19T03:00:00Z"), nextReviewAt: ms("2026-12-29T17:00:00Z"), firstLearnedAt: ms("2026-12-01T03:00:00Z"), masteredAt: null, stability: 9.5, difficulty: 5, reps: 5, lapses: 1, fsrsState: 2, scheduledDays: 11, lastReviewAt: ms("2026-12-19T03:00:00Z") },
  ],
  sessions: [{ id: 1, kind: "lesson", startedAt: 5, endedAt: 6 }],
  attempts: [1, 2, 3].map((id) => ({ id, sessionId: 1, wordId: id === 3 ? "w2" : "w1", topicId: "t1", mode: "recall", correct: id !== 2, hinted: false, errors: 0, durationMs: 900, at: ms("2026-12-19T03:00:00Z") + id })),
  notes: [{ id: "n1", title: "Từ nhiều nghĩa", body: "Xem [[bank]].", tags: ["từ"], links: ["w:bank"], pinned: true, createdAt: 5, updatedAt: 6 }],
};
const legacyActor = { demo: true as const, space: "legacy" };
test("TC-01 · Nhập hai lần vẫn 2 thẻ và 3 lượt, tệp gốc không đổi, ẩn rồi hiện lại được", async () => {
  const raw = JSON.stringify(old);
  const before = createHash("sha256").update(raw).digest("hex");
  const convert = () => convertBackup(raw, "may-nha", dayOf);
  const first = convert();
  assert.deepEqual(first.held, []);
  for (const t of Object.values(first.tables)) assert.equal(t.source, t.matched + t.held);
  // Session 1, attempt 1 and note 1 are different things.
  assert.equal(new Set(first.archive.map.map((m) => m.newId)).size, first.archive.map.length);
  assert.deepEqual(await applyLegacy(legacyActor, first), { added: 3, known: 0, attempts: 3 });
  assert.deepEqual(await applyLegacy(legacyActor, convert()), { added: 0, known: 3, attempts: 3 });
  const words = await activeWords(legacyActor);
  assert.deepEqual(words.map((w) => w.value.meaning).sort(), ["bờ sông", "ngân hàng"]);
  assert.equal(words[0].value.term, words[1].value.term);
  assert.equal((await listNotes(legacyActor)).length, 1);
  assert.equal(createHash("sha256").update(raw).digest("hex"), before);
  assert.equal(await switchLegacy(legacyActor, "may-nha", true), 3);
  assert.equal((await activeWords(legacyActor)).length, 0);
  assert.equal(await switchLegacy(legacyActor, "may-nha", false), 3);
  assert.equal((await activeWords(legacyActor)).length, 2);
  // A later export only adds what is new. History that changed is refused.
  const later = structuredClone(old);
  later.attempts.push({ ...later.attempts[0], id: 4 });
  assert.equal((await applyLegacy(legacyActor, convertBackup(JSON.stringify(later), "may-nha", dayOf))).attempts, 4);
  later.attempts[0].correct = false;
  await assert.rejects(applyLegacy(legacyActor, convertBackup(JSON.stringify(later), "may-nha", dayOf)), /khác với lần nhập trước/);
});
test("TC-01 · Tham chiếu thiếu bị cách ly và chặn nhập, từ điển của gói cũ bổ sung được", async () => {
  const lost = structuredClone(old);
  lost.attempts.push({ ...lost.attempts[0], id: 9, wordId: "animals:cat" });
  const held = convertBackup(JSON.stringify(lost), "may-nha", dayOf);
  assert.deepEqual(held.held.map((h) => [h.kind, h.oldId]), [["attempt", "9"]]);
  assert.deepEqual(held.tables.attempts, { source: 4, matched: 3, held: 1 });
  await assert.rejects(applyLegacy({ demo: true, space: "held" }, held), /chưa khớp/);
  assert.equal((await activeWords({ demo: true, space: "held" })).length, 0);
  const cat = { ...old.words[0], id: "animals:cat", topicId: "animals", word: "cat", meaningVi: "con mèo" };
  const dog = { ...cat, id: "animals:dog" };
  const full = convertBackup(JSON.stringify(lost), "may-nha", dayOf, [cat, dog]);
  assert.deepEqual(full.held, []);
  // Only the shipped word that was used.
  assert.equal(full.words.length, 3);
  // Four optional tables may be absent in an older export.
  const { notes: _, ...without } = old;
  void _;
  assert.equal(convertBackup(JSON.stringify(without), "may-nha", dayOf).notes.length, 0);
});

const typed = async (actor: { demo: true; space: string }, topicId: string, response: string) => {
  const { digest } = await catalogFor(actor);
  return submit(actor, submission.parse({
    id: randomUUID(), topicId, digest, kind: "practice", response,
    practice: { session: randomUUID(), mode: "recall", phase: "test", hinted: false, ms: 4000, start: { topics: [topicId], copy: false } },
  }));
};
test("TC-22 · Gõ đúng sớm rồi hủy đổi thuật toán: giữ hạn và trạng thái cũ, vẫn có lượt luyện", async () => {
  const words = await activeWords(legacyActor);
  const word = words.find((w) => w.value.meaning === "ngân hàng")!;
  const items = words.map((w) => wordCardOf(w).item);
  const state = async () => {
    const { rules, version } = await rulesFor(legacyActor, words);
    const deck = buildDeck(items, await historyFor(legacyActor), "2026-12-26", zone, rules);
    return { version, card: [...deck.due, ...deck.fresh, ...deck.later].find((d) => d.item.id === wordTopic(word.key))!.state! };
  };
  const before = await state();
  assert.deepEqual([before.card.algorithm, before.card.dueOn, before.card.srs!.box], ["keep", "2026-12-30", 3]);
  const answer = await typed(legacyActor, wordTopic(word.key), "Bank");
  assert.equal(answer.correct, true);
  assert.equal(answer.cardId, "word-" + word.key);
  // Cancelling the preview sends nothing.
  assert.deepEqual(await state(), before);
  assert.equal((await historyFor(legacyActor)).length, 1);

  // Choosing FSRS keeps the date too: the early answer is practice only.
  await savePersonal(legacyActor, { op: "rules", id: randomUUID(), baseVersion: 0, algorithm: "fsrs", cards: ["word-" + word.key] });
  const chosen = await state();
  assert.deepEqual([chosen.card.algorithm, chosen.card.dueOn, chosen.card.srs!.box], ["fsrs", "2026-12-30", 3]);
  assert.equal(chosen.card.srs!.stability, 9.5);
  // Undo gives the untouched snapshot back.
  await savePersonal(legacyActor, { op: "undo-rules", id: randomUUID(), baseVersion: 1 });
  assert.deepEqual((await state()).card, before.card);
});

/* TC-23 */
test("TC-23 · Hai nghĩa thành hai ID, dòng lặp bị bỏ, ghi chú gắn đúng một nghĩa", async () => {
  const actor = { demo: true as const, space: "words" };
  const rows = parseWords(
    "từ,nghĩa,phiên âm,ví dụ\nbank,ngân hàng,/bæŋk/,\"The bank, on Main St, opens at nine.\"\nbank,bờ sông,,We sat on the bank.\nBank,Ngân hàng\nriver,\n银行,ngân hàng",
    "en",
    [],
  );
  assert.deepEqual(rows.map((r) => r.status), ["new", "new-sense", "duplicate", "no-meaning", "wrong-lang"]);
  assert.equal(rows[0].value.context, "The bank, on Main St, opens at nine.");
  assert.deepEqual(rows.map((r) => r.line), [2, 3, 4, 5, 6]);
  const picked = rows.slice(0, 2).map((r) => ({ key: randomUUID(), value: r.value }));
  const input = { op: "words" as const, id: randomUUID(), rows: picked };
  await savePersonal(actor, input);
  await savePersonal(actor, input);
  const words = await activeWords(actor);
  assert.equal(words.length, 2);
  await assert.rejects(
    savePersonal(actor, { ...input, id: randomUUID(), rows: [{ key: randomUUID(), value: rows[2].value }] }),
    /đã có/,
  );
  // Pasting the same list again finds everything known.
  assert.deepEqual(parseWords("bank - ngân hàng\nbank - bờ sông", "en", words.map((w) => w.value)).map((r) => r.status), ["duplicate", "duplicate"]);

  const river = words.find((w) => w.value.meaning === "bờ sông")!;
  await savePersonal(actor, {
    op: "note", id: randomUUID(), baseVersion: 0, key: randomUUID(),
    value: { title: "Bờ", body: "Khác [[bank]]", tags: [], pinned: false, links: [{ id: wordTopic(river.key) }] },
  });
  const [note] = await listNotes(actor);
  assert.deepEqual(note.value.links, [{ id: wordTopic(river.key) }]);
  const list = words.map((w) => ({ key: w.key, ...w.value }));
  // The written name fits both, so it is reported instead of guessed.
  assert.equal(mentions(note.value.body, list, [])[0].targets.length, 2);
  assert.equal(mentions(`[[id:${wordTopic(river.key)}]]`, list, [])[0].targets.length, 1);
  assert.equal(mentions("[[note:bờ]]", [], [{ key: "n", title: "Bờ" }])[0].targets[0].id, "note:n");

  // Nothing is published. An export is always a draft that the content reader accepts.
  assert.ok(!(await catalogFor(actor)).entries.some((e) => e.lesson.item.personal));
  const md = wordMarkdown(river.value as Word, river.key, "2026-12-26");
  assert.equal(parseContent(md.text).metadata.status, "draft");
});
test("Danh sách tiếng Trung, bảng dán từ Excel và dấu gạch", () => {
  const zh = parseWords("你好\txin chào\tnǐ hǎo\n谢谢\tcảm ơn", "zh", []);
  assert.deepEqual(zh.map((r) => [r.value.term, r.value.meaning, r.value.pronunciation, r.status]), [
    ["你好", "xin chào", "nǐ hǎo", "new"],
    ["谢谢", "cảm ơn", undefined, "new"],
  ]);
  assert.equal(parseWords("well-known - nổi tiếng", "en", [])[0].value.term, "well-known");
  assert.equal(parseWords("", "en", []).length, 0);
});

test("TC-18 · Bỏ lỡ hai kỳ chỉ nhắc một lần, tắt thì không nhắc", () => {
  const on = { ...defaults(zone), backupDays: 7 };
  assert.equal(backupDue(on, "2026-12-01T03:00:00Z", undefined, "2026-12-26", dayOf), true);
  assert.equal(backupDue(on, "2026-12-01T03:00:00Z", "2026-12-26", "2026-12-26", dayOf), false);
  assert.equal(backupDue(on, "2026-12-20T03:00:00Z", undefined, "2026-12-26", dayOf), false);
  assert.equal(backupDue(on, undefined, undefined, "2026-12-26", dayOf), true);
  assert.equal(backupDue(defaults(zone), undefined, undefined, "2026-12-26", dayOf), false);
});

test("TC-06 · Xếp khớp cả tiêu đề, rồi tiền tố, rồi chuỗi con. Thiếu bài trước thì chặn xác nhận", () => {
  const item = (id: string, title: string, extra = {}) =>
    ({ id, title, keyword: "", track: "TOEIC", level: "225", tags: ["van-phong"], ...extra }) as Summary;
  const items = [
    item("c", "Quản lý hàng đợi"),
    item("b", "Hàng đợi FIFO"),
    item("a", "Hàng đợi"),
    item("d", "Hàng đợi ưu tiên", { prerequisites: ["a", "b"], tags: ["nang-cao"] }),
  ];
  const ids = (filter: Parameters<typeof searchLessons>[1]) =>
    searchLessons(items, filter).map((i) => i.id);
  assert.deepEqual(ids({ query: "hang doi" }), ["a", "b", "d", "c"]);
  assert.deepEqual(ids({ query: "" }), ["c", "b", "a", "d"]);
  assert.deepEqual(ids({ query: "hang doi", tag: "nang-cao" }), ["d"]);
  assert.deepEqual(missingBefore(items[3], items, new Set(["a"])).map((i) => i.id), ["b"]);
});
