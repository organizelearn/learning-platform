import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { compile, listScopes, parseContent } from "../lib/study/content";
import { previewImport } from "../lib/study/import";
import { searchLessons } from "../lib/study/search";
import { recentActivity } from "../lib/study/activity";
import {
  checkCorrection,
  grade,
  replay,
  submission,
} from "../lib/study/logic";
import {
  completedTopics,
  fold,
  normalizeTyping,
  termPattern,
  type Receipt,
} from "../lib/study/types";
import {
  addDays,
  buildDeck,
  dayFormatter,
  recallsByCard,
  schedule,
} from "../lib/study/review";
import { inspectBackup } from "../lib/study/legacy";

const root = resolve(process.env.STUDY_CONTENT_ROOT || "../kowledge-base");
test("Mẫu chung tạo bài từ tệp ngoài, tìm không dấu và duyệt độc lập với demo", (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), "study-knowledge-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of ["scripts/new-topic.mjs", "templates/knowledge.md"]) {
    mkdirSync(resolve(dir, file.split("/")[0]));
    copyFileSync(resolve(root, file), resolve(dir, file));
  }
  const raw = "---\nstatus: published\n---\n# Ghi chú\n\n[1, 2]\n\n| A | B |\n|---|---|\n| 1 | 2 |";
  writeFileSync(resolve(dir, "input.md"), raw);
  const run = () => execFileSync(process.execPath, [
    "scripts/new-topic.mjs", "Địa lý", "Đọc bản đồ", "--from", "input.md",
    "--source", "https://example.org/map",
  ], { cwd: dir, stdio: "pipe" });
  run();
  const file = resolve(dir, "content/knowledge/dia-ly/topic-dia-ly-doc-ban-do.md");
  const draft = readFileSync(file, "utf8");
  assert.throws(run, /đã tồn tại/);
  assert.equal(readFileSync(file, "utf8"), draft);
  const [scope] = listScopes(dir, false);
  assert.equal(scope.folder, "content/knowledge/dia-ly");
  const { lesson } = compile(dir, true).entries[0];
  assert.equal(lesson.item.draft, true);
  assert.equal(lesson.item.level, "Địa lý");
  assert.equal(lesson.item.color, "#0E6B57");
  assert.equal(lesson.source, "https://example.org/map");
  assert.ok(lesson.reading.includes(raw));
  assert.ok(!lesson.reading.startsWith("# Đọc bản đồ"));
  assert.equal(searchLessons([lesson.item], { track: "Kiến thức", query: "dia ly" }).length, 1);
  assert.equal(grade(compile(dir, true), {
    id: randomUUID(), digest: compile(dir, true).digest, topicId: lesson.item.id, kind: "complete",
  }, false).track, "Kiến thức");
  assert.equal(compile(dir, false).entries.length, 0);
  assert.equal(previewImport(dir, [scope], undefined, "a").drafts, 1);
  writeFileSync(file, draft.replace('status: "draft"', 'status: "published"'));
  const preview = previewImport(dir, [scope], undefined, "b");
  assert.equal(preview.counts.new, 1);
  assert.equal(preview.catalog?.entries[0].lesson.item.draft, false);
  assert.throws(() => parseContent(draft.replace("#0E6B57", "red")), /x-color/);
  writeFileSync(file, draft.split("## Mục tiêu")[0]);
  assert.throws(() => compile(dir, true), /body/);
});
const catalog = compile(root, true);
const topicId = "topic-queue";
const data = {
  id: randomUUID(),
  topicId,
  digest: catalog.digest,
  kind: "complete",
} as const;
const question = {
  ...data,
  id: randomUUID(),
  kind: "quiz",
  response: "A",
} as const;

test("Bảy ngày theo giờ tài khoản · đếm mỗi bài một lần, bỏ lượt sửa và ngày ngoài khoảng", () => {
  const event = grade(catalog, data, false);
  const at = "2026-12-20T17:00:00Z";
  const week = recentActivity({
    timezone: "Asia/Ho_Chi_Minh", today: "2026-12-27",
    events: [
      { ...event, at: "2026-12-20T16:59:59Z", topicId: "topic-out" },
      { ...event, at },
      { ...event, at, kind: "recall" },
      { ...event, at: "2026-12-23T10:00:00Z", kind: "recall", replaces: event.id },
      { ...event, at: "2026-12-27T16:59:59Z" },
      { ...event, at: "2026-12-27T17:00:00Z", kind: "recall" },
    ],
  });
  assert.deepEqual([week.active, week.lessons, week.reviews], [2, 1, 1]);
  assert.deepEqual(week.calendar.filter((day) => day.studied).map((day) => day.date), ["2026-12-21", "2026-12-27"]);
});

test("Ba chương trình, hai nhánh IELTS, không công bố FIFO", () => {
  const entries = catalog.entries;
  for (const track of ["HSK", "TOEIC", "IELTS"]) {
    assert.ok(
      entries.some(
        (x) => x.lesson.item.track === track && x.lesson.card && x.key,
      ),
    );
  }
  assert.ok(entries.some((x) => x.lesson.academic && x.lesson.general));
  const real = compile(root, false);
  assert.equal(
    real.entries.some((x) => x.lesson.item.track === "FIFO"),
    false,
  );
  assert.equal(compile(root, true).digest, catalog.digest);
});
test("Từ chối YAML trùng khóa, sai H1 hoặc đáp án", () => {
  const raw = readFileSync(resolve(root, "examples/quiz-first.md"), "utf8");
  assert.equal(parseContent(raw).metadata.kind, "quiz");
  assert.throws(() =>
    parseContent(raw.replace("version: 1", "version: 1\nversion: 2")),
  );
  assert.throws(() => parseContent(raw.replace("# Phần tử", "# Một phần tử")));
  assert.throws(() => parseContent(raw.replace('answer: "A"', 'answer: "Z"')));
});
test("Phải đọc trước, đúng bản, đúng lựa chọn, không nhận điểm tự khai", () => {
  assert.throws(() => grade(catalog, question, false));
  assert.throws(() => grade(catalog, { ...question, digest: "old" }, true));
  assert.throws(() => grade(catalog, { ...question, response: "D" }, true));
  assert.equal(
    submission.safeParse({ ...question, correct: true }).success,
    false,
  );
  assert.equal(submission.safeParse({ ...data, id: "../x" }).success, false);
  assert.equal(grade(catalog, question, true).correct, true);
  assert.equal(
    grade(catalog, { ...question, response: "B" }, true).correct,
    false,
  );
});
test("Lặp cùng lượt trả biên nhận cũ, đổi nội dung báo lỗi", () => {
  const receipt = grade(catalog, question, true);
  assert.equal(replay(receipt, question), receipt);
  assert.throws(() => replay(receipt, { ...question, response: "B" }));
});
test("Tiến độ còn khi đổi kho nhưng bài đọc giữ nguyên", () => {
  const event = grade(catalog, data, false);
  const items = catalog.entries.map((e) => e.lesson.item);
  assert.ok(completedTopics(items, [{ ...event, digest: "old" }]).has(topicId));
  assert.equal(completedTopics(items, [{ ...event, revision: "old" }]).size, 0);
});
test("Tìm bỏ dấu, chấm giữ dấu và phân biệt chữ Hán", () => {
  assert.equal(fold("Hàng đợi nǐ hǎo"), "hang doi ni hao");
  assert.equal(normalizeTyping(" I’M    here "), "i'm here");
  assert.notEqual(normalizeTyping("hǎo"), "hao");
  const typing = {
    ...data,
    topicId: "topic-zh-hsk-01-01",
    kind: "typing",
    response: "你好",
  } as const;
  assert.equal(grade(catalog, typing, true).correct, true);
  assert.equal(
    grade(catalog, { ...typing, response: "您好" }, true).correct,
    false,
  );
});
test("Chỉ kiểm kê backup v1, phát hiện bản ghi thiếu, trùng, sai phiên bản", () => {
  const fixture = {
    app: "LearnAndType",
    version: 1,
    exportedAt: 1,
    topics: [],
    words: [],
    images: [],
    progress: [{ wordId: "private" }],
    sessions: [],
    attempts: [{ id: 1, sessionId: 7, wordId: "private" }],
  };
  const result = inspectBackup(fixture);
  assert.equal(result.missing.words, 1);
  assert.equal(result.missing.sessions, 1);
  assert.equal(result.counts.notes, 0);
  assert.ok(!JSON.stringify(result).includes("private"));
  assert.throws(() => inspectBackup({ ...fixture, version: 2 }));
  assert.throws(() => inspectBackup({ ...fixture, topics: [{}, {}] }));
  assert.throws(() =>
    inspectBackup({ ...fixture, topics: [{ id: "a" }, { id: "a" }] }),
  );
});

const zone = "Asia/Ho_Chi_Minh";
const dayOf = dayFormatter(zone);
function recall(
  at: string,
  response: "remember" | "forget",
  extra: { topicId?: string; replaces?: string } = {},
) {
  const input = { ...data, id: randomUUID(), kind: "recall", response, ...extra };
  return grade(
    catalog,
    submission.parse(input),
    true,
    new Date(at.includes("T") ? at : at + "T09:00:00+07:00"),
  );
}
const card = "vocab-enqueue";
const stateOf = (events: Receipt[]) =>
  schedule(recallsByCard(events).get(card) ?? [], dayOf);

test("TC-09 · Nhớ ngày 1, 2 rồi Quên ngày 5 cho hạn 2, 5, 6", () => {
  const events = [recall("2026-12-01", "remember")];
  assert.equal(events[0].cardId, card);
  assert.equal(events[0].correct, undefined);
  assert.equal(stateOf(events)?.dueOn, "2026-12-02");
  events.unshift(recall("2026-12-02", "remember"));
  assert.equal(stateOf(events)?.dueOn, "2026-12-05");
  events.unshift(recall("2026-12-05", "forget"));
  assert.equal(stateOf(events)?.dueOn, "2026-12-06");
  assert.equal(stateOf(events)?.streak, 0);
  assert.equal(recallsByCard(events).get(card)?.length, 3);
});
test("Khoảng ôn 1, 3, 7, 14, 30 rồi giữ 30 ngày, qua năm mới", () => {
  const events: Receipt[] = [];
  let day = "2026-12-01";
  const gaps = [1, 3, 7, 14, 30, 30].map((expected) => {
    events.push(recall(day, "remember"));
    const state = stateOf(events)!;
    assert.equal(state.dueOn, addDays(day, expected));
    day = state.dueOn;
    return state.interval;
  });
  assert.deepEqual(gaps, [1, 3, 7, 14, 30, 30]);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
test("Chỉ lượt cuối trong ngày địa phương đổi hạn, ranh giới nửa đêm", () => {
  const same = [
    recall("2026-12-01T00:10:00+07:00", "remember"),
    recall("2026-12-01T23:50:00+07:00", "remember"),
  ];
  assert.equal(stateOf(same)?.streak, 1);
  const night = [...same, recall("2026-12-02T00:10:00+07:00", "remember")];
  assert.equal(stateOf(night)?.streak, 2);
  assert.equal(stateOf(night.toReversed())?.dueOn, "2026-12-05");
  const last = [...same, recall("2026-12-01T23:55:00+07:00", "forget")];
  assert.equal(stateOf(last)?.streak, 0);
  assert.equal(stateOf(last)?.dueOn, "2026-12-02");
});
test("Sửa lượt tính lại hạn từ ngày gốc và giữ cả hai bản ghi", () => {
  const first = recall("2026-12-01", "remember");
  const second = recall("2026-12-02", "forget");
  const fix = recall("2026-12-09", "remember", { replaces: second.id });
  const events = [fix, second, first];
  assert.deepEqual(stateOf(events), {
    streak: 2,
    interval: 3,
    last: "2026-12-02",
    dueOn: "2026-12-05",
  });
  const again = recall("2026-12-10", "forget", { replaces: fix.id });
  assert.equal(stateOf([again, ...events])?.dueOn, "2026-12-03");
  assert.equal(recallsByCard([again, ...events]).get(card)?.length, 2);
});
test("Từ chối sửa sai lượt, sửa hai lần và tự đánh giá lạ", () => {
  const target = recall("2026-12-01", "remember");
  const fix = {
    ...data,
    id: randomUUID(),
    kind: "recall",
    response: "forget",
    replaces: target.id,
  } as const;
  checkCorrection(fix, target, false);
  assert.throws(() => checkCorrection(fix, undefined, false));
  assert.throws(() => checkCorrection(fix, target, true));
  assert.throws(() =>
    checkCorrection({ ...fix, topicId: "topic-other" }, target, false),
  );
  assert.throws(() => checkCorrection(fix, grade(catalog, data, false), false));
  assert.throws(() => grade(catalog, fix, false));
  assert.throws(() =>
    replay(grade(catalog, fix, true), { ...fix, replaces: undefined }),
  );
  assert.equal(submission.safeParse(fix).success, true);
  assert.equal(submission.safeParse({ ...fix, response: "A" }).success, false);
  assert.equal(
    submission.safeParse({ ...question, replaces: target.id }).success,
    false,
  );
});
test("Danh sách ôn chỉ gồm bài đã học, quá hạn lâu xếp trước, thẻ độc lập", () => {
  const items = catalog.entries.map((e) => e.lesson.item);
  const [a, b, c] = ["topic-queue", "topic-zh-hsk-01-01", "topic-zh-hsk-01-02"];
  const events = [a, b, c].map((topicId) =>
    grade(catalog, { ...data, topicId }, false),
  );
  const deck = (today: string, extra: Receipt[] = []) => {
    const result = buildDeck(items, [...events, ...extra], today, zone);
    const ids = (list: { item: { id: string } }[]) => list.map((x) => x.item.id);
    return [ids(result.due), ids(result.fresh).sort(), ids(result.later)];
  };
  assert.deepEqual(deck("2026-12-10"), [[], [a, b, c].sort(), []]);
  const recalls = [
    recall("2026-12-08", "forget"),
    recall("2026-12-05", "forget", { topicId: b }),
  ];
  assert.deepEqual(deck("2026-12-08", recalls), [[b], [c], [a]]);
  assert.deepEqual(deck("2026-12-09", recalls), [[b, a], [c], []]);
  assert.deepEqual(buildDeck(items, recalls, "2026-12-09", zone).due, []);
  // Reading the topic again after a content change is not needed to keep its due date.
  events[0] = { ...events[0], revision: "old" };
  assert.deepEqual(deck("2026-12-09", recalls)[0], [b, a]);
});
test("Mọi thẻ có ID riêng và từ nằm trong câu ngữ cảnh", () => {
  const cards = catalog.entries.flatMap((e) => e.lesson.card ?? []);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const c of cards)
    assert.ok(c.context.split(termPattern(c.term)).length > 1, c.id);
});
