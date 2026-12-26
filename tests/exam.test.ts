import { removeSpace } from "./own-space";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  blueprint,
  checkBlueprint,
  describeBlueprint,
  labStatus,
  scoreRun,
  type Blueprint,
} from "../lib/study/exam";
import { compareLine, extractLines } from "../lib/study/passage";
import { orderText, orderWords, scoreOrder, suggestOrder, wordBank } from "../lib/study/order";
import { grade, replay, submission, type Catalog } from "../lib/study/logic";
import { buildReport, percent, readiness, scopeTopics } from "../lib/study/report";
import type { Dashboard, Receipt, Summary } from "../lib/study/types";
import type { ExamInput, OpenRun } from "../lib/study/exam-store";

const item = (id: string, extra: Partial<Summary> = {}): Summary =>
  ({
    id: "topic-" + id,
    title: id,
    track: "IELTS",
    level: "4.0-4.5",
    keyword: id,
    minutes: 30,
    revision: "r-" + id,
    version: 1,
    quiz: false,
    ...extra,
  }) as Summary;
let clock = Date.parse("2026-12-20T01:00:00Z");
const event = (topicId: string, extra: Partial<Receipt>): Receipt =>
  ({
    id: randomUUID(),
    topicId: "topic-" + topicId,
    revision: "r-" + topicId,
    version: 1,
    digest: "d",
    kind: "complete",
    at: new Date((clock += 60_000)).toISOString(),
    ...extra,
  }) as Receipt;
const dashboard = (extra: Partial<Dashboard>): Dashboard =>
  ({
    today: "2026-12-26",
    timezone: "Asia/Ho_Chi_Minh",
    items: [],
    events: [],
    exams: [],
    runs: [],
    ...extra,
  }) as Dashboard;
const outline = (extra: Partial<Blueprint> = {}): Blueprint => ({
  name: "Kỳ thi",
  organisation: "Tổ chức",
  code: "X-1",
  source: "https://example.com/syllabus",
  effectiveOn: "2026-01-01",
  type: "mixed",
  minutes: 30,
  parts: [
    { id: randomUUID(), name: "A", weight: 60, required: true, topics: ["topic-a"], questions: 2 },
    { id: randomUUID(), name: "B", weight: 40, required: true, topics: ["topic-b"], questions: 2 },
  ],
  ...extra,
});

test("TC-13 · Phủ 1/2, nhớ 2/3, quiz lần đầu tách khỏi làm lại, trục trống không thành 0%", () => {
  const items = [item("a"), item("b")];
  const recall = (response: string, at: string) =>
    event("a", { kind: "recall", cardId: "vocab-a", response, at } as Partial<Receipt>);
  const events = [
    event("a", {}),
    recall("remember", "2026-12-21T02:00:00Z"),
    recall("forgot", "2026-12-22T02:00:00Z"),
    recall("remember", "2026-12-23T02:00:00Z"),
    event("a", { kind: "quiz", correct: false, at: "2026-12-21T03:00:00Z" }),
    event("a", { kind: "quiz", correct: true, at: "2026-12-21T04:00:00Z" }),
  ].reverse();
  const r = buildReport(
    dashboard({ items, events }),
    ["topic-a", "topic-b"],
    "2026-12-01",
    "2026-12-26",
  );
  assert.deepEqual(r.coverage, { value: 1, total: 2 });
  assert.equal(percent(r.coverage), "50%");
  assert.equal(r.recall.value, 2);
  assert.equal(r.recall.total, 3);
  assert.equal(percent(r.recall), "66,7%");
  assert.deepEqual(r.quizFirst, { value: 0, total: 1 });
  assert.deepEqual(r.quizAgain, { value: 1, total: 1 });
  assert.equal(percent(r.lab), null);
  assert.equal(percent(r.typing), null);
  assert.deepEqual(r.missing, ["topic-b"]);
  // Nothing at all: every axis is empty instead of zero.
  const none = buildReport(dashboard({}), [], "2026-12-01", "2026-12-26");
  for (const axis of [none.coverage, none.recall, none.quizFirst, none.lab])
    assert.equal(percent(axis), null);
});

test("Lượt thêm sau, lượt chờ gửi và bản nội dung cũ không làm sai mẫu số", () => {
  const items = [item("a", { revision: "r2" }), item("b")];
  const events = [
    event("a", {}),
    event("b", { pending: true }),
    // Before the period: a first attempt, so the one inside is a retry.
    event("a", { kind: "quiz", correct: true, at: "2026-11-01T00:00:00Z" }),
    event("a", { kind: "quiz", correct: true, at: "2026-12-25T00:00:00Z" }),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const r = buildReport(
    dashboard({ items, events }),
    ["topic-a", "topic-b"],
    "2026-12-01",
    "2026-12-26",
  );
  assert.deepEqual(r.coverage, { value: 0, total: 2 });
  assert.deepEqual(r.outdated, ["topic-a"]);
  assert.deepEqual(r.missing, ["topic-b"]);
  assert.equal(r.waiting, 1);
  assert.equal(r.quizFirst.total, 0);
  assert.equal(r.quizAgain.total, 1);
});

test("TC-14 · Trọng số phải đúng 100%, chỉ nhận nguồn https, bản mới nêu rõ phần đổi", () => {
  const items = [item("a"), item("b")];
  const one = outline();
  assert.ok(blueprint.safeParse(one).success);
  assert.ok(!blueprint.safeParse({ ...one, source: "http://example.com" }).success);
  assert.ok(!blueprint.safeParse({ ...one, source: "javascript:alert(1)" }).success);
  assert.deepEqual(checkBlueprint(one, items), []);
  const [a, b] = one.parts;
  assert.match(
    checkBlueprint({ ...one, parts: [a, { ...b, weight: 30 }] }, items)[0],
    /90%/,
  );
  // Thirds written with two decimals still have to add up.
  assert.equal(
    checkBlueprint(
      { ...one, parts: [33.33, 33.33, 33.34].map((weight) => ({ ...a, id: randomUUID(), weight })) },
      items,
    ).length,
    0,
  );
  assert.match(
    checkBlueprint({ ...one, parts: [{ ...a, topics: ["topic-gone"] }, b] }, items)[0],
    /không còn trong kho/,
  );
  const text = describeBlueprint(
    one,
    { ...one, parts: [{ ...a, weight: 50 }, { ...b, weight: 50 }] },
    (id) => id,
  );
  assert.deepEqual(text, ["“A”: 60% → 50%", "“B”: 40% → 50%"]);
});

test("TC-14 · Hai đề cương chung một bài: bài học một lần, mỗi mục tiêu tính riêng", () => {
  const items = [item("a"), item("b"), item("c")];
  const goals = [randomUUID(), randomUUID()];
  const exam = (goalId: string, topics: string[]) => ({
    key: randomUUID(),
    version: 1,
    at: "",
    value: outline({
      goalId,
      parts: [{ ...outline().parts[0], weight: 100, topics }],
    }),
  });
  const data = dashboard({
    items,
    events: [event("a", {})],
    exams: [
      exam(goals[0], ["topic-a", "topic-b"]),
      exam(goals[1], ["topic-a", "topic-b", "topic-c"]),
    ],
  });
  const coverage = goals.map(
    (g) =>
      buildReport(data, scopeTopics(data, "goal:" + g), "2026-01-01", data.today)
        .coverage,
  );
  assert.deepEqual(coverage, [
    { value: 1, total: 2 },
    { value: 1, total: 3 },
  ]);
});

test("TC-15 · Điểm theo trọng số, câu trống tính sai, thiếu phần bắt buộc thì chưa có tổng", () => {
  const q = (id: string, partId: string) => ({
    id, partId, topicId: "t", quizId: id, version: 1, prompt: id, choices: ["x", "y"],
  });
  const key = Object.fromEntries(["1", "2", "3", "4"].map((k) => [k, { answer: "x" }]));
  const parts = [
    { id: "p", name: "P", weight: 75, required: true },
    { id: "r", name: "R", weight: 25, required: true },
  ];
  const questions = [q("1", "p"), q("2", "p"), q("3", "r"), q("4", "r")];
  // P 1/2, R 2/2: 37.5 + 25.
  assert.equal(
    scoreRun({ parts, questions, answers: { 1: "x", 3: "x", 4: "x" } }, key).score,
    63,
  );
  const half = questions.slice(0, 2);
  assert.equal(scoreRun({ parts, questions: half, answers: {} }, key).score, null);
  const optional = [parts[0], { ...parts[1], required: false }];
  assert.equal(
    scoreRun({ parts: optional, questions: half, answers: { 1: "x" } }, key).score,
    50,
  );
});

const lesson = {
  item: item("a", { labs: [{ id: "lab-a", title: "Lab", minutes: 10 }] }),
  question: undefined,
  labs: [{ id: "lab-a", version: 3, title: "Lab", minutes: 10, steps: ["s"], checks: ["1", "2"] }],
  passages: [
    { branch: "academic", lines: [{ text: "Sales fell slightly." }] },
    { branch: "general", lines: [{ text: "Could you help me?", vi: "Bạn giúp tôi được không?" }] },
  ],
};
const digest = "d".repeat(64);
const catalog = { digest, entries: [{ lesson }] } as unknown as Catalog;
const send = (extra: object) =>
  submission.parse({ id: randomUUID(), topicId: "topic-a", digest, ...extra });

test("TC-16 · Lab chỉ đạt khi mọi mục đạt, giữ mọi lần thử, điểm quiz cao không thay thực hành", () => {
  const attempt = (checks: boolean[]) =>
    grade(catalog, send({ kind: "lab", lab: { id: "lab-a", checks } }), true);
  const failed = { ...attempt([true, false]), at: "2026-12-21T00:00:00Z" };
  const passed = { ...attempt([true, true]), at: "2026-12-22T00:00:00Z" };
  assert.equal(failed.correct, false);
  assert.equal(failed.version, 3);
  assert.equal(labStatus([], "lab-a"), "none");
  assert.equal(labStatus([failed], "lab-a"), "failed");
  assert.equal(labStatus([passed, failed], "lab-a"), "passed");
  assert.throws(() => attempt([true]), /đã đổi/);
  assert.throws(
    () => replay(failed, send({ id: failed.id, kind: "lab", lab: { id: "lab-a", checks: [true, true] } })),
    /./,
  );

  const exam = {
    key: randomUUID(),
    version: 2,
    at: "",
    value: outline({ parts: [{ ...outline().parts[0], weight: 100 }] }),
  };
  const run = {
    id: "r", version: 1, examKey: exam.key, examVersion: 2, name: "", startedAt: "", deadline: "",
    finishedAt: "x", score: 95, wrong: 0, total: 4,
  };
  const data = dashboard({ items: [lesson.item], events: [failed], exams: [exam], runs: [run] });
  const signs = readiness(data, exam);
  assert.match(signs.theory!, /95%, chưa khai báo mức đạt/);
  assert.equal(signs.practical, "Đạt 0/1 bài thực hành, 1 bài chưa đạt");
  // A score of an older syllabus version is not used for the new one.
  assert.match(
    readiness({ ...data, runs: [{ ...run, examVersion: 1 }] }, exam).theory!,
    /chưa có điểm thi thử/,
  );
});

test("TC-21 · Hai nhánh có lịch sử riêng, bản dịch khác mẫu không bị chấm sai", () => {
  const passage = (extra: object) => ({ branch: "academic", task: "copy", index: 0, ms: 1, hinted: false, ...extra });
  const copy = grade(
    catalog,
    send({ kind: "passage", response: "Sales fell sharply", passage: passage({}) }),
    true,
  );
  assert.equal(copy.correct, false);
  // sales, fell, and one word wrong each way.
  assert.equal(copy.accuracy, 50);
  assert.equal(
    grade(catalog, send({ kind: "passage", response: "sales fell slightly", passage: passage({}) }), true).accuracy,
    100,
  );
  const open = grade(
    catalog,
    send({
      kind: "passage",
      response: "Nhờ bạn một tay nhé?",
      passage: passage({ branch: "general", task: "vi", self: "good" }),
    }),
    true,
  );
  assert.equal(open.correct, undefined);
  assert.equal(open.accuracy, undefined);
  assert.equal(open.answer, "Bạn giúp tôi được không?");
  assert.equal(open.topicId, copy.topicId);
  assert.notEqual(open.passage!.branch, copy.passage!.branch);
  // A translation needs the reader's own verdict, a copy must not carry one.
  const parse = (p: object) =>
    submission.safeParse({ id: randomUUID(), topicId: "topic-a", digest, kind: "passage", response: "x", passage: passage(p) }).success;
  assert.ok(!parse({ task: "vi" }));
  assert.ok(!parse({ task: "copy", self: "good" }));
  // No checked Vietnamese sentence, so it cannot be translated back.
  assert.throws(
    () => grade(catalog, send({ kind: "passage", response: "x", passage: passage({ task: "back", self: "good" }) }), true),
    /không còn/,
  );
});

test("TC-21 · Xếp câu giữ từ lặp, số và dấu nối, gợi ý chỉ thêm một ô", () => {
  const words = orderWords("Don't re-enter the hall, the fee is 4,900.");
  assert.deepEqual(words, ["Don't", "re-enter", "the", "hall", "the", "fee", "is", "4,900"]);
  for (const text of ["你好吗？", "你好！", "我叫安，是汉语学生。", "A B A.", orderText(words)]) {
    const source = orderWords(text);
    const bank = wordBank(source, "test");
    assert.notDeepEqual(bank, source);
    assert.deepEqual(bank.toSorted(), source.toSorted());
    assert.equal(scoreOrder(text, orderText(source)), 100);
    let picked: number[] = [];
    for (let i = 0; i < bank.length; i++) {
      picked = suggestOrder(source, bank, picked);
      assert.equal(new Set(picked).size, i + 1);
      assert.equal(bank[picked[i]], source[i]);
    }
  }
  assert.deepEqual(suggestOrder(["A", "B", "C"], ["C", "A", "B"], [1, 0]), [1, 2]);
  assert.deepEqual(orderWords("哈！哈哈。"), []);
  assert.equal(scoreOrder("你好吗？", "你好好"), undefined);
  assert.equal(scoreOrder("你好吗？", "好你吗"), 33);
});

test("TC-21 · Máy chủ kiểm số ô và thứ tự theo câu gốc, giữ cờ gợi ý khi gửi lại", () => {
  const input = (response: string) => send({
    kind: "passage", response,
    passage: { branch: "academic", task: "order", index: 0, ms: 1250, hinted: true },
  });
  const right = input("Sales fell slightly");
  const receipt = grade(catalog, right, true);
  assert.equal(receipt.correct, true);
  assert.equal(receipt.answer, "Sales fell slightly.");
  assert.equal(receipt.passage?.hinted, true);
  assert.equal(replay(receipt, right), receipt);
  assert.throws(() => grade(catalog, right, false), /xác nhận/);
  assert.throws(() => grade(catalog, input("Sales fell"), true), /dùng đủ/);
  assert.throws(() => grade(catalog, input("Sales fell fell"), true), /dùng đủ/);
  const wrong = grade(catalog, input("Sales slightly fell"), true);
  assert.equal(wrong.accuracy, 33);
  assert.equal(wrong.correct, false);
});

test("Tách câu đọc: bỏ tiêu đề và nhãn người nói, so chữ Hán theo từng chữ", () => {
  const markdown = [
    "## Nghe", "> Not this one.",
    "## Đọc", "> **Office directory**  ", "> **A:** Mai works here. She greets *guests*.",
    "> Câu tiếng Việt này bỏ qua.", "## Viết", "> Nor this.",
  ].join("\n");
  assert.deepEqual(
    extractLines(markdown, false).map((l) => l.text),
    ["Mai works here.", "She greets guests."],
  );
  assert.deepEqual(
    extractLines("## Đọc\n> **A：** 你好！我叫**安**。", true).map((l) => l.text),
    ["你好！", "我叫安。"],
  );
  const r = compareLine("我叫安。", "我叫林", true);
  assert.equal(r.accuracy, 50);
  assert.deepEqual(r.pieces[0], { type: "ok", text: "我叫" });
  assert.equal(compareLine("Don't stop.", "dont stop", false).accuracy < 100, true);
});

// The rest uses the real store of the local trial, in a folder of its own.
after(removeSpace);
test("TC-15 · Hết giờ và nộp lại vẫn một điểm, khóa đáp án không lộ, phân loại lỗi không đổi điểm", async () => {
  const { saveExam, readRun, listExams, listRuns } = await import("../lib/study/exam-store");
  const { docVersions } = await import("../lib/study/docs");
  const actor = { demo: true as const, space: "exam" };
  const save = async (input: ExamInput) => (await saveExam(actor, input)) as OpenRun;
  const topics = [
    "topic-en-toeic-225-01", "topic-en-ielts-to-3-5-01", "topic-zh-hsk-01-01", "topic-queue",
  ];
  const key = randomUUID();
  const value = outline({
    type: "theory",
    minutes: 1,
    parts: [{ id: randomUUID(), name: "Tất cả", weight: 100, required: true, topics, questions: 4 }],
  });
  await saveExam(actor, { op: "blueprint", id: randomUUID(), key, baseVersion: 0, value });
  await assert.rejects(
    saveExam(actor, { op: "blueprint", id: randomUUID(), key, baseVersion: 0, value }),
    /đã đổi/,
  );
  await saveExam(actor, {
    op: "blueprint", id: randomUUID(), key, baseVersion: 1, value: { ...value, name: "Bản hai" },
  });
  assert.equal((await listExams(actor))[0].version, 2);
  assert.deepEqual(
    (await docVersions<Blueprint>(actor, "exam:" + key)).map((d) => d.value.name),
    ["Bản hai", "Kỳ thi"],
  );

  const start = { op: "start" as const, id: randomUUID(), exam: key, version: 2 };
  const opened = await save(start);
  assert.equal(opened.questions.length, 4);
  assert.equal((await save(start)).questions[0].id, opened.questions[0].id);
  assert.ok(!JSON.stringify(opened).includes("explanation"));
  assert.ok(!JSON.stringify(await readRun(actor, opened.id)).includes("explanation"));
  const right: Record<string, string> = {
    "topic-en-toeic-225-01": "A visitor pass",
    "topic-en-ielts-to-3-5-01": "Trẻ sống với ông bà",
    "topic-zh-hsk-01-01": "林",
    "topic-queue": "A",
  };
  const [one, two, three] = opened.questions;
  const wrong = three.choices.find((c) => c !== right[three.topicId])!;
  const answer = (answers: Record<string, string>) =>
    save({ op: "answer", id: randomUUID(), run: opened.id, answers });
  // Parallel choices from two tabs are all kept.
  await Promise.all([
    answer({ [one.id]: right[one.topicId] }),
    answer({ [two.id]: right[two.topicId] }),
    answer({ [three.id]: wrong }),
  ]);
  await assert.rejects(answer({ [one.id]: "không có" }), /không có trong đề/);
  assert.equal(Object.keys((await readRun(actor, opened.id)).answers).length, 3);

  // The clock passes the deadline. A choice sent afterwards does not count.
  const real = Date.now;
  const RealDate = Date;
  const later = Date.parse(opened.deadline) + 5000;
  globalThis.Date = class extends RealDate {
    constructor(...args: [] | [number]) {
      super(...((args.length ? args : [later]) as [number]));
    }
    static now = () => later;
  } as DateConstructor;
  try {
    const four = opened.questions[3];
    const closed = await answer({ [four.id]: right[four.topicId] });
    assert.equal(closed.result!.score, 50);
    assert.equal(closed.result!.timedOut, true);
    const again = await save({
      op: "finish", id: randomUUID(), run: opened.id, answers: { [four.id]: right[four.topicId] },
    });
    assert.equal(again.result!.score, 50);
    assert.equal(again.version, closed.version);
  } finally {
    globalThis.Date = RealDate;
    Date.now = real;
  }
  const labelled = await save({
    op: "label", id: randomUUID(), run: opened.id, question: three.id, label: "reading",
  });
  assert.equal(labelled.result!.score, 50);
  assert.equal(labelled.labels![three.id], "reading");
  const [summary] = await listRuns(actor);
  assert.equal(summary.wrong, 2);
  assert.equal(summary.score, 50);
});
