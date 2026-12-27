import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "../lib/db";
import { restoreTables, readTables } from "../lib/study/backup";
import { blankCard, cardsFrom, choiceFrom, deckMarkdown, deckProblems, deckTopic, draftFrom, fillFrom, forSuggest, mergeDecks, SUGGEST_LIMIT, type Deck } from "../lib/study/deck";
import { listDecks, readDeck, studyCatalog } from "../lib/study/deck-store";
import { drawQuestions } from "../lib/study/exam-store";
import { submission } from "../lib/study/logic";
import { gameFor, personalInput, savePersonal } from "../lib/study/personal-store";
import { buildDeck } from "../lib/study/review";
import { historyFor, submit } from "../lib/study/store";
import { suggest, suggestInput, suggestReady } from "../lib/study/suggest";
import { lostAnswers } from "../lib/study/sync";
import { openDrafts } from "../desktop/drafts.mjs";
import { startDatabase } from "./account/database";

const owner = "owner-deck", actor = { demo: false as const, owner };
type Db = ReturnType<typeof createClient>;
const clients: Db[] = [];
const work = mkdtempSync(path.join(tmpdir(), "study-deck-"));
async function empty(id = owner) {
  const db = createClient(await startDatabase());
  clients.push(db);
  await db.user.create({ data: { id, email: id + "@example.test", name: id, emailVerified: true } });
  (globalThis as unknown as { base: Db }).base = db;
  return db;
}
let db: Db;
let service: Server;
const asked: { headers: Record<string, unknown>; body: string }[] = [];
let answer: (n: number) => { status: number; body: unknown } | "hang";
const message = (value: unknown, stop_reason = "end_turn") => ({
  status: 200,
  body: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: JSON.stringify(value) }], stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } },
});
before(async () => {
  db = await empty();
  // Stands in for the AI service and keeps every byte that it receives.
  service = createServer((request, reply) => {
    let body = "";
    request.on("data", (d) => (body += d));
    request.on("end", () => {
      asked.push({ headers: request.headers, body });
      const now = answer(asked.length);
      if (now === "hang") return;
      reply.writeHead(now.status, { "content-type": "application/json" });
      reply.end(JSON.stringify(now.body));
    });
  });
  await new Promise<void>((done) => service.listen(0, "127.0.0.1", done));
});
after(async () => {
  service.closeAllConnections();
  service.close();
  await Promise.all(clients.map((c) => c.$disconnect()));
  rmSync(work, { recursive: true, force: true });
  setImmediate(() => process.exit());
});

const snippet = "FIFO — nhập trước, xuất trước\n- LIFO: nhập sau, xuất trước\n2. **SKU** - mã hàng\nDòng này không phải thẻ\nFIFO — lặp lại";
function sample(): Deck {
  const deck = draftFrom(snippet, "Xuất kho");
  return { ...deck, questions: [choiceFrom(deck.cards[0], deck.cards)!, fillFrom(deck.cards[1]), choiceFrom(deck.cards[2], deck.cards)!] };
}
const save = (key: string, baseVersion: number, value: Deck, extra: object = {}) =>
  savePersonal(actor, personalInput.parse({ op: "deck", id: randomUUID(), key, baseVersion, owner, value, ...extra })) as Promise<{ version: number }>;

test("Bộ bài · Mẫu tạo thẻ, điền khuyết và trắc nghiệm từ đoạn đã chọn, không cần AI", () => {
  assert.deepEqual(cardsFrom(snippet).map((c) => [c.term, c.meaning]), [["FIFO", "nhập trước, xuất trước"], ["LIFO", "nhập sau, xuất trước"], ["SKU", "mã hàng"]]);
  const deck = sample();
  assert.deepEqual(deckProblems(deck), []);
  const [choice, fill] = deck.questions;
  assert.ok(choice.choices!.includes("nhập trước, xuất trước") && choice.answer === "nhập trước, xuất trước" && new Set(choice.choices).size === 3);
  assert.deepEqual([fill.prompt, fill.answer], ["____: nhập sau, xuất trước", "LIFO"]);
  assert.equal(fillFrom({ ...blankCard(), term: "kho", meaning: "nơi chứa", context: "Trong Kho có hàng" }).prompt, "Trong ____ có hàng");
  assert.equal(choiceFrom(deck.cards[0], [deck.cards[0]]), undefined);
  // A passage without such lines still gives something to edit.
  assert.equal(draftFrom("Một câu thường.", "x").cards[0].meaning, "Một câu thường.");
  const texts = (d: Partial<Deck>) => deckProblems({ ...deck, ...d }).map((p) => p.text).join(" ");
  assert.match(texts({ title: " " }), /Đặt tên/);
  assert.match(texts({ cards: [], questions: [] }), /ít nhất/);
  assert.match(texts({ questions: [{ ...fill, prompt: "không có chỗ trống" }] }), /chỗ trống/);
  assert.match(texts({ questions: [{ ...choice, choices: ["A", "A "], answer: "A" }] }), /trùng nhau/);
  assert.match(texts({ questions: [{ ...choice, answer: "khác" }] }), /đáp án đúng/);
});

test("Gợi ý · Đoạn gửi đi không còn đường dẫn máy", () => {
  const raw = String.raw`Xem C:\Users\Ten Rieng\Bai hoc\ghi chu.md rồi \\may-chu\chung\tep.pdf và file:///D:/rieng/a.md hoặc D:/kho/bi mat/x.txt. FIFO là 1:2, xem https://example.org/a`;
  const clean = forSuggest(raw);
  assert.doesNotMatch(clean, /Users|Ten Rieng|ghi chu|may-chu|tep\.pdf|rieng|bi mat|x\.txt/);
  assert.match(clean, /FIFO là 1:2, xem https:\/\/example\.org\/a/);
});

test("Bộ bài · Hai máy cùng sửa: ghép theo mã, giữ bản của tôi khi cả hai sửa một chỗ", () => {
  const base = sample();
  const [a, b, c] = base.cards;
  const mine = { ...base, title: "Tên của tôi", cards: [{ ...a, meaning: "của tôi" }, b, c, { ...blankCard(), term: "mới", meaning: "tôi thêm" }] };
  const theirs = { ...base, cards: [{ ...a, meaning: "của máy kia" }, { ...b, meaning: "máy kia sửa" }], questions: base.questions.slice(1) };
  const { value, both } = mergeDecks(base, mine, theirs);
  assert.equal(value.title, "Tên của tôi");
  assert.deepEqual(value.cards.map((x) => x.meaning), ["của tôi", "máy kia sửa", "tôi thêm"]);
  assert.equal(value.questions.length, 2);
  assert.deepEqual(both, ["Thẻ FIFO"]);
  // Without a common version nothing is dropped.
  assert.equal(mergeDecks(undefined, mine, theirs).value.cards.length, 4);
});

test("DB trống chưa công bố kho Git · Bộ v1, học khi mất mạng, lên v2 rồi gửi: chấm theo v1, một dòng", async () => {
  assert.equal(await db.studyEdition.count(), 0);
  const key = randomUUID(), topicId = deckTopic(key);
  const v1 = sample();
  const input = personalInput.parse({ op: "deck", id: randomUUID(), key, baseVersion: 0, owner, value: v1 });
  // The answer to the first send was lost: the same operation gives the same deck.
  const sent = await Promise.all([savePersonal(actor, input), savePersonal(actor, input)]);
  assert.deepEqual(sent[0], sent[1]);
  assert.equal((await listDecks(actor)).length, 1);
  assert.equal(await db.studyDoc.count(), 1);

  const catalog = await studyCatalog(actor);
  const { lesson } = catalog.entries[0];
  assert.deepEqual([lesson.item.id, lesson.item.deckVersion, lesson.item.questionCount, lesson.item.fills, lesson.cards!.length], [topicId, 1, 3, 1, 3]);
  assert.ok(!JSON.stringify(lesson.questions).includes('"answer"'));
  const [choice, fill] = v1.questions;
  const say = (extra: object) => submission.parse({ id: randomUUID(), topicId, digest: catalog.digest, deckVersion: 1, occurredAt: "2026-12-20T02:00:00.000Z", ...extra });
  const queue = [
    say({ kind: "complete" }),
    say({ kind: "quiz", questionId: choice.id, response: choice.answer }),
    say({ kind: "quiz", questionId: fill.id, response: " lifo " }),
    say({ kind: "recall", cardId: v1.cards[1].id, response: "remember" }),
  ];
  // Meanwhile the deck gets another right answer and another gap.
  const other = choice.choices!.find((c) => c !== choice.answer)!;
  const v2: Deck = { ...v1, questions: [{ ...choice, answer: other }, { ...fill, answer: "KHAC" }, v1.questions[2]] };
  assert.equal((await save(key, 1, v2)).version, 2);
  for (const q of queue) await submit(actor, q);
  const again = await Promise.all([queue[1], queue[1]].map((q) => submit(actor, q)));
  assert.deepEqual([again[0].correct, again[0].answer, again[0].deckVersion, again[0].version], [true, choice.answer, 1, 1]);
  const events = await historyFor(actor);
  assert.deepEqual(events.map((e) => [e.kind, e.correct]).sort(), [["complete", undefined], ["quiz", true], ["quiz", true], ["recall", undefined]]);
  const rows = await db.studyEvent.findMany();
  assert.equal(rows.length, 4);
  assert.equal(new Set(rows.map((r) => r.digest)).size, 1);
  assert.equal(await db.studyEdition.count(), 1);
  // The deck changed, the reading did not: v2 needs no second confirmation and is graded as v2.
  const now = await submit(actor, submission.parse({ ...queue[1], id: randomUUID(), occurredAt: undefined, deckVersion: 2 }));
  assert.deepEqual([now.correct, now.answer, now.version], [false, other, 2]);
  const same = await submit(actor, submission.parse({ ...queue[1], id: randomUUID(), questionId: v1.questions[2].id, response: v1.questions[2].answer, deckVersion: 2 }));
  assert.equal(same.version, 1, "câu không đổi giữ phiên bản cũ");
  await assert.rejects(submit(actor, { ...queue[1], deckVersion: 2 }), { status: 409 });
  await assert.rejects(submit(actor, submission.parse({ ...queue[1], id: randomUUID(), deckVersion: 9 })), { status: 404 });
  assert.equal(submission.safeParse({ ...queue[1], deckVersion: undefined }).success, false);
  assert.equal(submission.safeParse({ ...queue[1], topicId: "topic-queue" }).success, false);
  assert.deepEqual(lostAnswers([events.find((e) => e.id === queue[1].id)!], [])[0], queue[1]);
  const { later } = buildDeck((await studyCatalog(actor)).entries.map((e) => e.lesson.item), await historyFor(actor), "2026-12-20", "Asia/Ho_Chi_Minh");
  assert.deepEqual(later.map((d) => [d.cardId, d.state!.dueOn]), [[v1.cards[1].id, "2026-12-21"]]);
  // A mock exam takes the choices and leaves the gaps out.
  const part = { id: randomUUID(), name: "P", weight: 100, required: true, topics: [topicId], questions: 9 };
  assert.equal(drawQuestions({ parts: [part] } as never, await studyCatalog(actor), "s").questions.length, 2);

  // The whole study part moves to a new database with its relations.
  const copy = await readTables(db, owner);
  const next = await empty();
  await restoreTables(next, owner, copy);
  assert.equal((await submit(actor, queue[1])).answer, choice.answer);
  assert.equal(await next.studyEvent.count(), 6);
  (globalThis as unknown as { base: Db }).base = db;
});

test("Bộ bài · Hai máy sửa cùng phiên bản thì bị từ chối, sai chủ không lưu và không đọc được", async () => {
  const key = randomUUID();
  const value = sample();
  await save(key, 0, value);
  await save(key, 1, { ...value, title: "Máy A" });
  await assert.rejects(save(key, 1, { ...value, title: "Máy B" }), { status: 409 });
  assert.deepEqual([(await readDeck(actor, key)).title, (await readDeck(actor, key)).version], ["Máy A", 2]);
  await assert.rejects(save(key, 2, value, { owner: "nguoi-khac" }), { status: 403 });
  await assert.rejects(readDeck({ demo: false, owner: "nguoi-khac" }, key), { status: 404 });
  assert.equal(personalInput.safeParse({ op: "deck", id: randomUUID(), key, baseVersion: 2, owner, value: { ...value, sourcePath: "C:/x" } }).success, false);
  assert.equal(personalInput.safeParse({ op: "deck", id: randomUUID(), key, baseVersion: 2, owner, value: { ...value, title: "" } }).success, false);
  // Put away: out of the lessons, still there for old answers.
  await save(key, 2, { ...value, archived: true });
  assert.ok(!(await studyCatalog(actor)).entries.some((e) => e.lesson.item.id === deckTopic(key)));
});

test("Bộ bài · Xuất Markdown v1 vượt qua bộ kiểm của kowledge-base", async (t) => {
  const tool = path.resolve(process.env.STUDY_CONTENT_ROOT || "../kowledge-base", "scripts/validate-content.mjs");
  const { validate } = await import(pathToFileURL(tool).href);
  const deck: Deck = { ...sample(), title: 'Tên có "ngoặc" và: dấu', reading: "", tags: ["Kho hàng"] };
  deck.cards[0].context = "Kho dùng FIFO mỗi ngày";
  const key = randomUUID();
  const { folder, files } = deckMarkdown(key, deck, "2026-12-26");
  const dir = path.join(work, "content/knowledge", folder);
  mkdirSync(dir, { recursive: true });
  for (const f of files) writeFileSync(path.join(dir, f.name), f.text);
  const { issues, docs } = validate(work, { now: "2026-12-26" });
  assert.deepEqual(issues, []);
  assert.deepEqual(docs.map((d: { meta: { kind: string } }) => d.meta.kind).sort(), ["quiz", "quiz", "topic", "vocabulary", "vocabulary", "vocabulary", "vocabulary"]);
  t.diagnostic(files.length + " tệp");
});

test("Desktop · Nháp bền, mất phản hồi gửi lại cùng mã, hai máy cùng sửa phải chọn, sai chủ không gửi", async () => {
  // The real stores behind the same questions and answers as the study server.
  let who = owner, mode: "ok" | "off" | "lost" = "off";
  const sent: { id: string; body: string }[] = [];
  const send = async (query: string, body?: { op: string }) => {
    if (mode === "off") throw Error("offline");
    const me = { demo: false as const, owner: who };
    try {
      if (query === "?decks") return { status: 200, body: { owner: who, demo: false, ai: false, decks: await listDecks(me) } };
      if (query.startsWith("?deck=")) return { status: 200, body: JSON.parse(JSON.stringify(await readDeck(me, query.slice(6)))) };
      const raw = JSON.stringify(body);
      sent.push({ id: JSON.parse(raw).id, body: raw });
      const saved = await savePersonal(me, personalInput.parse(JSON.parse(raw)));
      // Stored, but the answer never arrives.
      if (mode === "lost") throw Object.assign(Error("lost"), { lost: true });
      return { status: 200, body: saved };
    } catch (e) {
      if ((e as { lost?: boolean }).lost) throw e;
      return { status: (e as { status?: number }).status ?? 400, body: { error: (e as Error).message } };
    }
  };
  const hub = (name: string) => path.join(work, name);
  type Drafts = Awaited<ReturnType<typeof openDrafts>>;
  const one = (d: Drafts, key: string) => d.list().decks.find((r) => r.key === key)!;
  const count = async () => (await listDecks(actor)).length;
  const before = await count();
  const source = { snippet, sourceDocId: "tep-rieng", headingContext: "C:/Users/rieng" };
  let a = await openDrafts(hub("a"), { send });
  const key = await a.create(sample(), source);
  assert.equal(one(a, key).state, "draft");
  await a.approve(key, sample());
  await a.sync();
  assert.deepEqual([one(a, key).state, await count()], ["waiting", before]);
  await a.close();

  // Reopened: still waiting. The first send is stored but its answer is lost.
  a = await openDrafts(hub("a"), { send });
  mode = "lost";
  await a.sync();
  assert.deepEqual([one(a, key).state, await count()], ["waiting", before + 1]);
  // Edited and approved again before the answer is known: the old operation still goes first, unchanged.
  const second = { ...a.read(key).value, title: "Tên thứ hai" };
  await a.close();
  a = await openDrafts(hub("a"), { send });
  await a.approve(key, second);
  await a.sync();
  mode = "ok";
  await a.sync();
  assert.deepEqual([one(a, key).state, one(a, key).version, await count()], ["synced", 2, before + 1]);
  assert.ok(sent.length >= 3 && sent[0].id === sent[1].id && sent[0].body === sent[1].body && sent.at(-1)!.id !== sent[0].id);
  assert.ok(!sent.some((s) => /tep-rieng|Users|sourceDocId|snippet/.test(s.body)), "nguồn nằm lại trên máy");

  // A second machine takes the deck and both change the same version.
  const b = await openDrafts(hub("b"), { send });
  await b.sync(true);
  assert.deepEqual(b.list().elsewhere.filter((d: { key: string }) => d.key === key).map((d: { title: string }) => d.title), ["Tên thứ hai"]);
  await b.pull(key);
  const base = b.read(key).value;
  await b.approve(key, { ...base, title: "Tên của máy B" });
  await b.sync();
  assert.equal(one(b, key).version, 3);
  await a.approve(key, { ...second, cards: second.cards.slice(1) });
  await a.sync();
  assert.equal(one(a, key).state, "conflict");
  assert.equal((await readDeck(actor, key)).title, "Tên của máy B");
  assert.equal(a.read(key).value.cards.length, 2, "bản sửa của tôi còn nguyên");
  await assert.rejects(a.approve(key, second), /cách ghép/);
  const { value, theirs, synced } = a.read(key);
  await a.resolve(key, "both", mergeDecks(synced.value, value, theirs.value).value);
  assert.deepEqual([one(a, key).state, (await readDeck(actor, key)).version], ["draft", 3]);
  await a.approve(key, a.read(key).value);
  await a.sync();
  const joined = await readDeck(actor, key);
  assert.deepEqual([joined.version, joined.title, joined.value.cards.length], [4, "Tên của máy B", 2]);
  // Not approved on B, so taking the newer version has to ask there too. "Mine" means what is on screen.
  await b.save(key, { ...b.read(key).value, reading: "đang sửa" });
  await b.pull(key);
  assert.equal(one(b, key).state, "conflict");
  await b.resolve(key, "mine", b.read(key).value);
  await b.sync();
  assert.deepEqual([(await readDeck(actor, key)).value.reading, one(b, key).state], ["đang sửa", "synced"]);

  // Someone else signs in: nothing of the owner goes to that account.
  await db.user.create({ data: { id: "nguoi-khac", email: "khac@example.test", name: "khac", emailVerified: true } });
  who = "nguoi-khac";
  await b.approve(key, { ...b.read(key).value, title: "Không được gửi" });
  await b.sync();
  assert.deepEqual([one(b, key).state, one(b, key).code, (await listDecks({ demo: false, owner: who })).length], ["error", "owner", 0]);
  who = owner;
  await b.sync(true);
  assert.deepEqual([one(b, key).state, (await readDeck(actor, key)).title], ["synced", "Không được gửi"]);
  await assert.rejects(b.drop(key), /Cất bộ bài/);

  // One broken file does not take the others with it.
  const spare = await b.create(sample());
  await b.close();
  const file = path.join(hub("b"), "drafts", key + ".json");
  writeFileSync(file, readFileSync(file, "utf8").slice(0, 50));
  writeFileSync(path.join(hub("b"), "drafts", randomUUID() + ".json"), "{");
  const c = await openDrafts(hub("b"), { send });
  assert.deepEqual([c.list().broken, c.list().decks.length], [1, 2]);
  await c.drop(spare);
  await c.close();
  assert.ok(!readdirSync(path.join(hub("b"), "drafts")).some((n) => n.startsWith(spare)));
  await a.close();
});

test("Nháp · Bấm Đồng bộ đúng lúc lượt trước đang hỏng thì vẫn có thêm một lượt gửi", async () => {
  const ids: string[] = [];
  let fail: (() => void) | undefined;
  const send = async (query: string, body?: { id: string }) => {
    if (!body) return { status: 200, body: { owner, decks: [] } };
    ids.push(body.id);
    if (ids.length === 1) await new Promise<void>((_, no) => (fail = () => no(Error("đứt"))));
    return { status: 200, body: { version: 1 } };
  };
  const d = await openDrafts(path.join(work, "press"), { send });
  const key = await d.create(sample());
  await d.approve(key, sample());
  while (!fail) await new Promise((r) => setTimeout(r, 5));
  const pressed = [d.sync(true), d.sync(true)];
  fail();
  await Promise.all(pressed);
  assert.deepEqual([ids.length, new Set(ids).size, d.list().decks[0].state], [2, 1, "synced"]);
  await d.close();
});

test("Trò chơi · Gửi lại cùng mã không nhân đôi điểm, giữ kỷ lục riêng từng ngôn ngữ", async () => {
  const fast = { op: "speed" as const, id: randomUUID(), baseVersion: 0, lang: "en" as const, right: 10, wrong: 2, chars: 100, ms: 60_000 };
  const first = await savePersonal(actor, fast);
  assert.deepEqual(first, { version: 1, plays: 1, xp: 46, best: { en: { speed: 20, accuracy: 83 } } });
  assert.deepEqual(await savePersonal(actor, fast), first);
  await savePersonal(actor, { ...fast, id: randomUUID(), baseVersion: 1, right: 0, wrong: 3, chars: 0 });
  await savePersonal(actor, { op: "game", id: randomUUID(), baseVersion: 2, pairs: 6, misses: 0 });
  const { version, ...game } = await gameFor(actor);
  assert.deepEqual([version, game], [3, { plays: 3, xp: 76, best: { en: { speed: 20, accuracy: 83 } } }]);
});

test("Gợi ý AI · Tắt khi thiếu khóa, chỉ gửi đoạn đã chọn, lỗi và hủy không tính là gợi ý, có hạn mức", async () => {
  delete process.env.STUDY_AI_KEY;
  assert.equal(suggestReady(actor), false);
  await assert.rejects(suggest(actor, "FIFO"), { status: 409 });
  process.env.STUDY_AI_KEY = "khoa-thu";
  process.env.STUDY_AI_URL = "http://127.0.0.1:" + (service.address() as AddressInfo).port;
  assert.equal(suggestReady(actor), true);
  assert.equal(suggestReady({ demo: true }), false);
  answer = () => message({
    cards: [{ term: "FIFO", meaning: "nhập trước, xuất trước", pronunciation: null, context: null }, { term: "", meaning: "hỏng", pronunciation: null, context: null }],
    questions: [
      { type: "fill", prompt: "____ là nhập trước, xuất trước", choices: [], answer: "FIFO", explanation: "Theo đoạn" },
      { type: "choice", prompt: "Sai", choices: ["A", "B"], answer: "C", explanation: "" },
    ],
  });
  const got = await suggest(actor, "FIFO — nhập trước, xuất trước. Nguồn C:\\Users\\rieng\\so tay.md");
  assert.deepEqual([got.cards.length, got.questions.length], [1, 1]);
  assert.equal(asked.length, 1);
  const { system, messages, ...rest } = JSON.parse(asked[0].body);
  assert.deepEqual(messages, [{ role: "user", content: "FIFO — nhập trước, xuất trước. Nguồn [đường dẫn]" }]);
  assert.equal(typeof system, "string");
  assert.deepEqual(Object.keys(rest).sort(), ["fallbacks", "max_tokens", "model", "output_config"]);
  // Nothing about the owner, the machine or the history, in the body or the headers.
  const all = JSON.stringify(asked[0]);
  for (const secret of [owner, "example.test", "Users", "so tay", "Xuất kho", "topic-deck", process.cwd().replaceAll("\\", "/")]) assert.ok(!all.includes(secret), secret);
  assert.equal(suggestInput.safeParse({ text: "x".repeat(SUGGEST_LIMIT + 1) }).success, false);
  assert.equal(suggestInput.safeParse({ text: "x", history: [] }).success, false);
  await suggest(actor, "FIFO");

  for (const bad of [{ status: 401, body: { type: "error", error: { type: "authentication_error", message: "x" } } }, message({}, "refusal"), message("không phải danh sách")]) {
    answer = () => bad;
    await assert.rejects(suggest(actor, "FIFO"), { status: 502 });
  }
  answer = () => "hang";
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 100);
  await assert.rejects(suggest(actor, "FIFO", stop.signal), { status: 502 });
  // Six used so far. Parallel requests cannot slip past the count in the database.
  answer = () => message({ cards: [], questions: [] });
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => suggest(actor, "FIFO")));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 14);
  assert.ok(results.every((r) => r.status === "fulfilled" || r.reason.status === 429));
  await db.$executeRaw`UPDATE "rateLimit" SET "lastRequest" = "lastRequest" - 3600001`;
  await suggest(actor, "FIFO");
});
