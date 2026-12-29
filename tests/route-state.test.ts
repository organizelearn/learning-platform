import assert from "node:assert/strict";
import test from "node:test";
import { parseHash, toHash, type RouteState } from "../app/hoc/route-state";

test("Địa chỉ · Mọi màn hình ghi ra rồi đọc lại như cũ", () => {
  const states: RouteState[] = [
    { view: "today" },
    { view: "plan" },
    { view: "today", session: true },
    ...(["due", "typing", "skills"] as const).map((tab) => ({ view: "practice" as const, tab })),
    ...(["lessons", "decks", "words", "notes", "drafts"] as const).map((tab) => ({ view: "library" as const, tab })),
    { view: "library", tab: "lessons", track: "TOEIC" },
    { view: "library", tab: "lessons", track: "Kiến thức" },
    { view: "library", tab: "lessons", track: "Tiếng Anh" },
    { view: "library", tab: "lessons", track: "TOEIC", level: "550", status: "new", max: 15, tag: "a&b=c" },
    { view: "library", tab: "lessons", track: "Kiến thức", status: "done" },
    { view: "library", tab: "lessons", max: 60 },
    { view: "practice", tab: "typing", topic: "topic-zh-hsk-01-02" },
    { view: "practice", tab: "typing", topic: "a/b?c=d&e%#", run: true },
    { view: "practice", tab: "skills", run: true },
    { view: "report", tab: "exams", run: true },
    { view: "lesson", topicId: "topic-queue", mode: "practice", run: true },
    ...(["overview", "exams", "history"] as const).map((tab) => ({ view: "report" as const, tab })),
    ...(["learning", "device"] as const).map((tab) => ({ view: "settings" as const, tab })),
    { view: "lesson", topicId: "topic-zh-hsk-01-02" },
    { view: "lesson", topicId: "topic-queue", mode: "order" },
    { view: "lesson", topicId: "topic-queue", mode: "practice" },
    { view: "lesson", topicId: "a/b?c=d&e%#" },
  ];
  for (const state of states) assert.deepEqual(parseHash(toHash(state)), state, toHash(state));
  assert.equal(new Set(states.map(toHash)).size, states.length);
});

test("Địa chỉ · Số trang ở danh sách dài, trang 1 không ghi ra, số hỏng về trang 1", () => {
  const states: RouteState[] = [
    ...(["lessons", "decks", "words", "notes"] as const).map((tab) => ({ view: "library" as const, tab, page: 3 })),
    ...(["due", "typing"] as const).map((tab) => ({ view: "practice" as const, tab, page: 2 })),
    { view: "report", tab: "history", page: 12 },
    { view: "library", tab: "lessons", track: "TOEIC", page: 2 },
    { view: "library", tab: "lessons", track: "Kiến thức", page: 2 },
  ];
  for (const state of states) assert.deepEqual(parseHash(toHash(state)), state, toHash(state));
  assert.equal(toHash({ view: "library", tab: "words", page: 3 }), "#library/words?page=3");
  assert.equal(toHash({ view: "library", tab: "words", page: 1 }), "#library/words");
  for (const page of ["0", "1", "-1", "x", "2.5", ""])
    assert.deepEqual(parseHash("#library/words?page=" + page), { view: "library", tab: "words" }, page);
  assert.deepEqual(parseHash("#report/overview?page=2"), { view: "report", tab: "overview" });
});

test("Địa chỉ · Dạng ngắn mở tab đầu tiên", () => {
  assert.deepEqual(parseHash(""), { view: "today" });
  assert.deepEqual(parseHash("#today"), { view: "today" });
  assert.deepEqual(parseHash("#practice"), { view: "practice", tab: "due" });
  assert.deepEqual(parseHash("#practice/due"), { view: "practice", tab: "due" });
  assert.deepEqual(parseHash("#practice/typing"), { view: "practice", tab: "typing" });
  assert.deepEqual(parseHash("#lesson/topic-queue?mode=practice"), { view: "lesson", topicId: "topic-queue", mode: "practice" });
  assert.deepEqual(parseHash("#lesson/topic-queue?mode=khong-co"), { view: "lesson", topicId: "topic-queue" });
  assert.deepEqual(parseHash("#library"), { view: "library", tab: "lessons" });
  assert.deepEqual(parseHash("#report"), { view: "report", tab: "overview" });
  assert.deepEqual(parseHash("#settings"), { view: "settings", tab: "learning" });
});

test("Địa chỉ · Liên kết cũ vẫn mở đúng, từ đang tra không quay lại địa chỉ", () => {
  assert.deepEqual(parseHash("#kien-thuc"), { view: "library", tab: "lessons", track: "Kiến thức" });
  assert.deepEqual(parseHash("#tra=make%20up%20for"), { view: "library", tab: "words", lookup: "make up for" });
  assert.deepEqual(parseHash("#tra=%E4%BD%A0%E5%A5%BD%20%26%20%23"), { view: "library", tab: "words", lookup: "你好 & #" });
  const long = parseHash("#tra=" + "a".repeat(500));
  assert.equal(long.view === "library" && long.lookup?.length, 120);
  assert.equal(toHash({ view: "library", tab: "words", lookup: "bí mật" }), "#library/words");
});

test("Địa chỉ · Hỏng hoặc không biết thì về Hôm nay", () => {
  for (const hash of ["#tra=%E0%A4%A", "#tra=", "#lesson", "#lesson/", "#lesson/%E0%A4%A", "#lesson/a/b", "#khong-co", "#practice/khong-co", "#library/khong-co", "#settings/x", "#report/x", "#plan/x", "#/", "#?a=b"])
    assert.deepEqual(parseHash(hash), { view: "today" }, hash);
});

test("Địa chỉ · Tab cũ Xếp câu & Trò chơi mở Kỹ năng & Trò chơi", () => {
  assert.deepEqual(parseHash("#practice/more"), { view: "practice", tab: "skills" });
});

test("Địa chỉ · Bộ lọc hỏng bị bỏ qua, từ khóa tìm không bao giờ có trong địa chỉ", () => {
  assert.deepEqual(parseHash("#library?status=x&max=7&level=550"), { view: "library", tab: "lessons" });
  assert.deepEqual(parseHash("#library/words?track=TOEIC&status=new"), { view: "library", tab: "words" });
  assert.deepEqual(parseHash("#library?q=bi-mat&query=bi-mat"), { view: "library", tab: "lessons" });
  assert.deepEqual(parseHash("#practice/due?topic=x"), { view: "practice", tab: "due" });
  assert.deepEqual(parseHash("#today/khong-co"), { view: "today" });
});
