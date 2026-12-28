import assert from "node:assert/strict";
import { test } from "node:test";
import { compile, listScopes, scan } from "../lib/study/content";
import { groupName, sourceIds, typingGroups } from "../lib/study/typing-groups";
import { cardIdsOf } from "../lib/study/types";
import { packEntries } from "../lib/study/packs";
import { filterWords, noFilter, pickWords, topicProgress, wordsFor, wordStates } from "../lib/study/topics";
import { cardsOf, type Dashboard, type Receipt } from "../lib/study/types";

const { lesson } = packEntries(["basic"])[0];
const { item } = lesson;
const cards = cardsOf(lesson);
let clock = 0;
const event = (n: number, day: string, more: Partial<Receipt>) =>
  ({ id: String(++clock), topicId: item.id, cardId: cards[n].id, at: `${day}T01:00:${String(clock % 60).padStart(2, "0")}Z`, ...more }) as Receipt;
const typed = (n: number, day: string, correct: boolean, phase: "copy" | "test" = "test") => {
  const session = "s" + clock;
  return event(n, day, {
    kind: "practice", correct, response: "x",
    practice: { session, mode: phase === "copy" ? "copy" : "recall", phase, hinted: false, ms: 1, start: { topics: [item.id], cards: [cards[n].id], copy: phase === "copy" } },
  });
};
const recall = (n: number, day: string) => event(n, day, { kind: "recall", response: "remember" });
const board = (events: Receipt[]) => ({
  items: [item], words: [], rules: {}, timezone: "Asia/Ho_Chi_Minh", today: "2026-12-27",
  events: events.toSorted((a, b) => b.at.localeCompare(a.at)),
}) as unknown as Dashboard;

test("Chủ đề · Chép chưa tính là đã học, đến hạn và đã thuộc theo lịch ôn", () => {
  const stateOf = wordStates(board([
    typed(0, "2026-12-26", true, "copy"),
    typed(1, "2026-12-26", true),
    typed(2, "2026-12-26", false),
    // One day in the row: due the next day.
    typed(3, "2026-12-20", true), recall(3, "2026-12-20"),
    // Four days in a row: fourteen days until the next one.
    typed(4, "2026-12-01", true), ...["01", "05", "10", "20"].map((d) => recall(4, "2026-12-" + d)),
  ]));
  assert.deepEqual(topicProgress(item, stateOf), { total: 20, learned: 3, mastered: 1, due: 1 });
  const ids = (status: "new" | "learned" | "due" | "weak") => filterWords(cards, stateOf, { ...noFilter, status }).map((c) => cards.indexOf(c));
  assert.deepEqual([ids("learned"), ids("due"), ids("weak")], [[1, 3, 4], [3], [2]]);
  assert.equal(ids("new").length, 17);
  assert.deepEqual(wordsFor("due", cards, stateOf), [cards[3]]);
  // New words first when learning. When remembering, words already met, then new ones, and mastered ones last.
  assert.ok(!pickWords("topic", cards, stateOf, 17).some((c) => stateOf(c.id).learned));
  assert.deepEqual(pickWords("recall", cards, stateOf, 4).map((c) => cards.indexOf(c)), [3, 2, 1, 5]);
  assert.equal(pickWords("recall", cards, stateOf, 20).at(-1), cards[4]);
});

test("Chủ đề · Phiên ngắn đi hết các từ rồi mới lặp lại, bộ lọc gộp và tìm không dấu", () => {
  const first = pickWords("copy", cards, wordStates(board([])), 10);
  assert.deepEqual(first, cards.slice(0, 10));
  const stateOf = wordStates(board(first.map((_, n) => typed(n, "2026-12-26", true, "copy"))));
  assert.deepEqual(pickWords("copy", cards, stateOf, 10), cards.slice(10));
  assert.equal(pickWords("copy", cards, stateOf, Infinity).length, 20);
  assert.deepEqual(filterWords(cards, stateOf, { ...noFilter, query: cards[5].term.toUpperCase() })[0], cards[5]);
  const { cefr, partOfSpeech } = cards[0];
  for (const c of filterWords(cards, stateOf, { ...noFilter, cefr: cefr!, pos: partOfSpeech! }))
    assert.deepEqual([c.cefr, c.partOfSpeech], [cefr, partOfSpeech]);
});

test("Luyện gõ · gom đúng thẻ giáo trình, giữ bài nguồn và tách gói riêng", () => {
  const root=process.env.STUDY_CONTENT_ROOT || "../kowledge-base";
  const aliases=scan(root,listScopes(root,true)).sources.flatMap(({metadata:m})=>m.kind==="topic" ? Object.values(m["x-materials"] ?? {}):[]);
  assert.equal(new Set(aliases).size,720);
  const items=compile(root,true).entries.map(e=>e.lesson.item);
  const courses=items.filter(i=>["IELTS","HSK","TOEIC"].includes(i.track));
  const grouped=typingGroups(items);
  const ids=grouped.flatMap(cardIdsOf);
  assert.equal(ids.length,276);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(ids.toSorted(),courses.flatMap(cardIdsOf).toSorted());
  for(const group of grouped) {
    assert.ok(!items.some(i=>i.id===group.id));
    cardIdsOf(group).forEach((id,index)=>{
      const origin=courses.find(s=>s.id===sourceIds(group)[index]);
      assert.ok(origin && cardIdsOf(origin).includes(id));
      assert.deepEqual([origin.track,origin.level,groupName(id)],[group.track,group.level,group.title]);
    });
  }
  assert.equal(typingGroups([item])[0],item);
  assert.equal(groupName("vocab-en-toeic-225-01"),"Văn phòng");
  assert.equal(groupName("vocab-en-toeic-225-04"),"Văn phòng");
});
