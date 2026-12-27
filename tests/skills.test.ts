import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { deckInput } from "../lib/study/deck-input";
import { deckMarkdown, deckProblems, type Deck } from "../lib/study/deck";
import { deckEntry } from "../lib/study/deck-store";
import { buildCatalog, inspectContent } from "../lib/study/content";
import { grade } from "../lib/study/logic";
import { advance, checkTyping, choicesFor, isDone, mask, report, startSession, weakCards } from "../lib/study/practice";
import { buildDeck } from "../lib/study/review";
import { buildReport } from "../lib/study/report";
import { langOfCards, mistakes, motivation, weakLessons } from "../lib/study/skills";
import { firstTests } from "../lib/study/srs";
import { typingSpeed } from "../lib/study/settings";
import { langOf, questionsIn, type Card, type Dashboard, type PracticeDetail, type Receipt, type Submission } from "../lib/study/types";

const uuid = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const card = (n: number, term: string, meaning: string, more: Partial<Card> = {}): Card =>
  ({ id: "card-" + uuid(n), version: 1, term, meaning, pronunciation: "", context: `We ${term} it.`, ...more });
const decide = card(1, "decide", "quyết định", { wordFamily: ["decision", "decisive"], synonyms: ["determine"], collocations: ["decide on"] });
const settle = card(2, "determine", "xác định", { synonyms: ["decide", "establish"], wordFamily: ["determination"] });
const store = card(3, "store", "lưu trữ", { wordFamily: ["storage"], synonyms: ["keep"], cloze: "Please ____ the boxes." });
const plain = card(4, "ship", "gửi hàng");
const cards = [decide, settle, store, plain];
const deck: Deck = {
  title: "Bộ kỹ năng", lang: "en", reading: "We decide and store.",
  cards: cards.map((c) => ({ id: c.id, term: c.term, meaning: c.meaning, context: c.context, wordFamily: c.wordFamily, synonyms: c.synonyms, collocations: c.collocations, cloze: c.cloze })),
  questions: [
    { id: "ask-" + uuid(1), type: "choice", prompt: "What do we do?", choices: ["decide", "sleep"], answer: "decide" },
    { id: "ask-" + uuid(2), type: "choice", prompt: "He go home.", choices: ["He", "go", "home"], answer: "go", explanation: "goes", skill: "error" },
    { id: "ask-" + uuid(3), type: "choice", prompt: "What was said?", choices: ["one", "two"], answer: "two", skill: "listening", listen: "Number two." },
    { id: "ask-" + uuid(4), type: "fill", prompt: "We ____ it.", answer: "store" },
  ],
};
const key = uuid(9);
const entry = deckEntry({ key: "deck:" + key, version: 1, value: JSON.parse(JSON.stringify(deck)) });
const { item } = entry.lesson;
const digest = "a".repeat(64);
let count = 0;
const answer = (body: Partial<Submission> & Pick<Submission, "kind">, at: string) =>
  grade({ digest, entries: [entry] }, { id: randomUUID(), topicId: item.id, digest, deckVersion: 1, occurredAt: at, ...body }, true, new Date("2026-12-27T12:00:00Z"));
const detail = (mode: PracticeDetail["mode"], more: Partial<PracticeDetail> = {}): PracticeDetail => ({ session: uuid(100 + count), mode, phase: "test", hinted: false, ms: 900, ...more });
const practise = (mode: PracticeDetail["mode"], c: Card, response: string, at: string) => {
  ++count;
  return answer({ kind: "practice", cardId: c.id, response, practice: detail(mode, { start: { topics: [item.id], cards: [c.id], copy: false } }) }, at);
};
const board = (events: Receipt[], more: Partial<Dashboard> = {}) => ({
  demo: false, owner: "o", digest, timezone: "Asia/Ho_Chi_Minh", today: "2026-12-27", items: [item], words: [], rules: {},
  settings: { timezone: "Asia/Ho_Chi_Minh", backupDays: 0, games: false, drafts: false },
  events: [...events].sort((a, b) => b.at.localeCompare(a.at)), ...more,
}) as unknown as Dashboard;

test("Từ vựng · Chỉ dùng dữ liệu đã duyệt, không đưa từ cũng đúng làm lựa chọn sai, thẻ thiếu dữ liệu vẫn luyện dạng khác", () => {
  const meaning = choicesFor(decide, "meaning", cards, "s")!;
  assert.ok(meaning.includes("quyết định") && new Set(meaning).size === meaning.length);
  for (const seed of ["a", "b", "c", "d"]) {
    const family = choicesFor(decide, "wordFamily", cards, seed)!;
    assert.equal(family.filter((c) => ["decision", "decisive"].includes(c)).length, 1);
    assert.ok(!family.includes("determination"), "từ của thẻ đồng nghĩa không bị coi là sai");
    assert.ok(!choicesFor(store, "synonyms", cards, seed)!.includes("store"));
  }
  assert.deepEqual(choicesFor(decide, "meaning", cards, "s"), meaning, "cùng phiên cho cùng thứ tự");
  assert.equal(choicesFor(plain, "wordFamily", cards, "s"), undefined);
  // Nothing to choose from: any approved answer can be typed.
  assert.equal(choicesFor(decide, "collocations", cards, "s"), undefined);
  for (const [typed, ok] of [["Decisive", true], ["decision", true], ["decide", false]] as const)
    assert.equal(checkTyping(decide, detail("wordFamily"), typed), ok);
  assert.throws(() => practise("wordFamily", plain, "shipping", "2026-12-27T01:00:00Z"), { status: 409 });
  assert.equal(practise("recall", plain, "ship", "2026-12-27T01:00:00Z").correct, true);
  assert.equal(mask(store), "Please ____ the boxes.");
  assert.equal(mask(plain), "We ______ it.");
});

test("Lịch ôn · Dạng chọn từ và chép không đổi lịch của thẻ, chọn sai thì gặp lại mà không phải gõ", () => {
  const rules = { [decide.id]: { algorithm: "leitner" as const, asOf: "2026-12-01T00:00:00Z" } };
  const read = answer({ kind: "complete", deckVersion: 1 }, "2026-12-20T01:00:00Z");
  const state = (events: Receipt[]) => {
    const all = buildDeck([item], [...events, read], "2026-12-27", "Asia/Ho_Chi_Minh", rules);
    return JSON.stringify([...all.due, ...all.fresh, ...all.later].map((d) => [d.cardId, d.state]).sort());
  };
  const before = state([]);
  const chosen = [practise("meaning", decide, "lưu trữ", "2026-12-26T01:00:00Z"), practise("synonyms", decide, "determine", "2026-12-26T02:00:00Z")];
  assert.deepEqual(chosen.map((e) => e.correct), [false, true]);
  assert.equal(firstTests(chosen).size, 0);
  assert.equal(state(chosen), before);
  assert.notEqual(state([practise("recall", decide, "decide", "2026-12-26T03:00:00Z")]), before, "gõ nhớ vẫn đổi lịch như cũ");
  assert.equal(buildReport(board([...chosen, read]), [item.id], "", "2026-12-27").typing.total, 0);
  assert.deepEqual([...weakCards([chosen[0], read])], [decide.id]);

  let s = startSession(uuid(500), "meaning", [item.id], false, "2026-12-26T01:00:00Z", [decide.id]);
  const send = (response: string) => (s = advance(s, answer({ kind: "practice", cardId: decide.id, response, practice: { ...detail("meaning"), session: s.id } }, "2026-12-26T01:00:00Z")));
  send("lưu trữ");
  assert.deepEqual([s.correcting, s.queue.length], [undefined, 1]);
  send("quyết định");
  assert.deepEqual([isDone(s), report(s, false).speed, report(s, false).hard], [true, null, [decide.id]]);
});

test("Câu theo kỹ năng · Đếm từng dạng, chấm từng câu, làm đúng thì ra khỏi nhóm lỗi", () => {
  assert.deepEqual((["reading", "fill", "error", "listening", "grammar"] as const).map((k) => questionsIn(item, k)), [1, 1, 1, 1, 0]);
  assert.deepEqual(item.skills, { wordFamily: 3, synonyms: 3, collocations: 1, error: 1, listening: 1 });
  assert.deepEqual([langOf("HSK"), langOf("Kiến thức"), langOf("TOEIC"), langOf("Tiếng Trung")], ["zh", "vi", "en", "zh"]);
  const quiz = (n: number, response: string, at: string) => answer({ kind: "quiz", questionId: "ask-" + uuid(n), response }, at);
  const read = answer({ kind: "complete" }, "2026-12-26T00:00:00Z");
  const first = [read, quiz(2, "He", "2026-12-26T01:00:00Z"), quiz(3, "one", "2026-12-26T01:01:00Z"), quiz(4, "Store", "2026-12-26T01:02:00Z"), practise("recall", store, "sotre", "2026-12-26T01:03:00Z")];
  const wrong = mistakes(board(first), "en");
  assert.deepEqual(wrong.questions.map((q) => q.kind).sort(), ["error", "listening"]);
  assert.deepEqual(wrong.cards, [store.id]);
  assert.deepEqual(mistakes(board(first), "zh"), { cards: [], questions: [], lines: [] });
  assert.deepEqual(weakLessons(board(first), "en").map(({ wrong, total }) => [wrong, total]), [[3, 4]]);
  const later = [...first, quiz(2, "go", "2026-12-27T01:00:00Z")];
  assert.deepEqual(mistakes(board(later), "en").questions.map((q) => q.kind), ["listening"]);
});

test("Luyện lại từ sai · Ngôn ngữ lấy từ thẻ, lẫn hai thứ tiếng thì chạy phần nhiều hơn", () => {
  const own = (id: string, track: string) => ({ item: { ...item, id: "word:" + id, track, cardId: id, cardIds: undefined }, card: plain });
  const data = { items: [item], words: [own("nihao", "Tiếng Trung"), own("xiexie", "Tiếng Trung"), own("bank", "Tiếng Anh")] } as unknown as Dashboard;
  assert.deepEqual(langOfCards(data, ["nihao"]), { lang: "zh", ids: ["nihao"], left: 0 });
  assert.deepEqual(langOfCards(data, ["bank", "nihao", "xiexie", "nihao"]), { lang: "zh", ids: ["nihao", "xiexie"], left: 1 });
  assert.equal(langOfCards(data, ["không còn"]), undefined);
});

test("Động lực · Ngày theo múi giờ tài khoản, làm lại hay gửi lại không cộng thêm, thử thách tuần cần đủ mục tiêu", () => {
  const quiz = (n: number, at: string) => answer({ kind: "quiz", questionId: "ask-" + uuid(n), response: n === 4 ? "store" : "go" }, at);
  // 17:30 UTC is already the next morning in Vietnam.
  const events = [quiz(2, "2026-12-24T17:30:00Z"), quiz(2, "2026-12-26T02:00:00Z"), quiz(2, "2026-12-26T17:30:00Z"), quiz(2, "2026-12-27T03:00:00Z"), quiz(4, "2026-12-27T03:10:00Z")];
  const settings = { timezone: "Asia/Ho_Chi_Minh", backupDays: 0, games: false, drafts: false, dailyGoal: 2 };
  const vn = motivation(board(events, { settings }));
  assert.deepEqual(vn, { streak: 3, best: 3, done: 2, goal: 2, week: 1 });
  assert.equal(motivation(board(events, { settings, timezone: "UTC" })).streak, 2);
  assert.equal(motivation(board([...events, events[4]], { settings })).done, 2, "cùng một lượt không tính hai lần");
  // Nothing yet today: yesterday still counts, a missed day does not.
  assert.equal(motivation(board(events, { settings, today: "2026-12-28" })).streak, 3);
  assert.equal(motivation(board(events, { settings, today: "2026-12-29" })).streak, 0);
  assert.deepEqual([typingSpeed(250, 60_000, "en"), typingSpeed(30, 30_000, "zh")], [50, 60]);
});

test("Hợp đồng · Trường mới là tùy chọn, bộ cũ giữ nguyên, xuất Markdown đọc lại được", () => {
  const input = (value: unknown) => deckInput.safeParse({ op: "deck", id: uuid(1), baseVersion: 0, key, owner: "o", value: JSON.parse(JSON.stringify(value)) });
  assert.ok(input(deck).success);
  const old = { ...deck, cards: deck.cards.map(({ id, term, meaning }) => ({ id, term, meaning })), questions: deck.questions.filter((q) => !q.skill) };
  assert.ok(input(old).success);
  assert.equal(deckEntry({ key: "deck:" + key, version: 1, value: old }).lesson.item.skills, undefined);
  assert.ok(!input({ ...deck, questions: [{ ...deck.questions[2], listen: undefined }] }).success);
  assert.ok(!input({ ...deck, cards: [{ ...deck.cards[0], synonyms: [""] }] }).success);
  assert.match(deckProblems({ ...deck, cards: [{ ...deck.cards[0], cloze: "không có chỗ trống" }] })[0].text, /chỗ trống/);

  const { files } = deckMarkdown(key, deck, "2026-12-26");
  const sources = files.map(({ name, text }) => {
    const { metadata, body, problems } = inspectContent(text.replace('status: "draft"', 'status: "published"'));
    assert.deepEqual(problems, [], name);
    return { path: name, scope: { folder: "x", track: "TOEIC" as const, level: "x" }, metadata: metadata!, body, materials: {}, digest };
  });
  const [{ lesson }] = buildCatalog(sources as never).entries;
  assert.deepEqual(lesson.cards!.find((c) => c.term === "decide")!.wordFamily, ["decision", "decisive"]);
  assert.equal(lesson.questions!.find((q) => q.skill === "listening")!.listen, "Number two.");
  assert.deepEqual(lesson.item.skills, { wordFamily: 3, synonyms: 3, collocations: 1, error: 1, listening: 1 });
  const bad = inspectContent(files.find((f) => f.text.includes("x-listen"))!.text.replace(/x-listen: .*\n/, ""));
  assert.deepEqual(bad.problems.map((p) => p.field), ["x-listen"]);
});
