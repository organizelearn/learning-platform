import { test } from "node:test";
import assert from "node:assert/strict";
import { ankiTsv, deckNotes, wordNotes } from "../lib/study/anki";
import { coverage } from "../lib/study/coverage";
import type { Deck } from "../lib/study/deck";
import { personalInput } from "../lib/study/personal-store";
import { fits } from "../lib/study/practice";
import { isTerm, sentenceAround } from "../lib/study/select";
import type { Summary } from "../lib/study/types";
import { wordsToCsv } from "../lib/study/vocab/smart-parse";
import { listFrom, parseWords, wordCardOf, wordMarkdown, type Word } from "../lib/study/words";

const key = "11111111-2222-4333-8444-555555555555";
const word: Word = {
  lang: "en", term: "decide", meaning: "quyết định", group: "Đời sống", context: "They decide today.",
  wordFamily: ["decision", "decisive"], synonyms: ["choose"], collocations: ["decide on a plan"], cloze: "They ____ today.",
};

test("Từ riêng · Họ từ, đồng nghĩa, cụm từ và câu điền khuyết thành dạng bài của thẻ", () => {
  const { item, card } = wordCardOf({ key, version: 2, at: "", value: word });
  assert.deepEqual(item.skills, { wordFamily: 1, synonyms: 1, collocations: 1 });
  assert.ok(fits(card, "wordFamily") && fits(card, "synonyms") && fits(card, "collocations"));
  assert.equal(card.cloze, "They ____ today.");
  const bare = wordCardOf({ key, version: 1, at: "", value: { lang: "en", term: "tree", meaning: "cây", wordFamily: [] } });
  assert.ok(!("skills" in bare.item) && !("wordFamily" in bare.card) && !fits(bare.card, "wordFamily"));

  const input = (value: object) => personalInput.safeParse({ op: "word", id: key, key, baseVersion: 1, value }).success;
  assert.ok(input(word));
  assert.ok(!input({ ...word, cloze: "Không có chỗ trống" }));
  assert.ok(!input({ ...word, synonyms: Array.from({ length: 13 }, (_, i) => "w" + i) }));
  assert.deepEqual(listFrom(" decision;decisive, decision ;; "), ["decision", "decisive"]);

  // Out to a table and back, nothing is lost.
  const [row] = parseWords(wordsToCsv([word]), "en", []);
  assert.deepEqual(row.value, word);
  assert.match(wordMarkdown(word, key, "2026-12-27").text, /x-family: \["decision","decisive"\][\s\S]*x-cloze: "They ____ today\."/);
});

test("Anki · Mã ghi chú giữ nguyên, ký tự đặc biệt không phá cột, câu nghe được bỏ", () => {
  const tsv = ankiTsv("Study Hub::Từ\tcủa tôi", wordNotes([{ key, value: { ...word, meaning: 'a < b\t"c"\ndòng hai', tags: ["công sở::hop"] } }]));
  const lines = tsv.trimEnd().split("\n");
  assert.deepEqual(lines.slice(0, 5), ["#separator:tab", "#html:true", "#guid column:1", "#tags column:4", "#deck:Study Hub::Từ của tôi"]);
  assert.equal(lines.length, 6);
  const [id, front, back, tags] = lines[5].split("\t");
  assert.equal(lines[5].split("\t").length, 4);
  assert.equal(id, "studyhub-word-" + key);
  assert.equal(front, "decide");
  assert.ok(back.startsWith("a &lt; b &quot;c&quot;<br>dòng hai<br>They decide today."));
  assert.equal(tags, "Đời_sống công_sở:hop");
  const deck: Deck = {
    title: "Bộ thử", lang: "en", reading: "", cards: [{ id: "card-1", term: "store", meaning: "lưu trữ" }],
    questions: [
      { id: "ask-1", type: "choice", prompt: "Where?", choices: ["Here", "There"], answer: "Here" },
      { id: "ask-2", type: "choice", prompt: "What?", choices: ["One", "Two"], answer: "One", skill: "listening", listen: "One." },
    ],
  };
  assert.deepEqual(deckNotes(deck).map((n) => [n.id, n.front]), [["studyhub-card-1", "store"], ["studyhub-ask-1", "Where?\nA. Here\nB. There"]]);
});

test("Độ phủ dữ liệu · Đếm theo dạng, chỉ ra phần thiếu và đúng mẫu soạn", () => {
  const item = (id: string, more: Partial<Summary>): Summary =>
    ({ id, title: id, track: "TOEIC", level: "225", number: 1, keyword: "", minutes: 5, version: 1, quiz: false, revision: "r", ...more });
  const items = [
    item("a", { cardId: "c1", cardIds: ["c1", "c2"], quiz: true, questionCount: 3, fills: 1, skills: { wordFamily: 1, grammar: 1 }, lines: 4 }),
    item("b", {}),
    item("c", { track: "Kiến thức", quiz: true }),
  ];
  const by = Object.fromEntries(coverage(items).map((r) => [r.id, r]));
  assert.deepEqual([by.cards.have, by.cards.lacking, by.cards.of], [2, 2, "bài"]);
  assert.deepEqual([by.wordFamily.have, by.wordFamily.lacking, by.wordFamily.of, by.wordFamily.field], [1, 1, "thẻ", "x-family"]);
  assert.deepEqual([by.reading.have, by.reading.lacking], [2, 1]);
  assert.deepEqual([by.listening.have, by.listening.lacking], [0, 2]);
  assert.deepEqual([by.lines.have, by.lines.lacking], [4, 1]);
  assert.equal(by.cards.template, "templates/knowledge/vocabulary-en.md");
  assert.equal(coverage([item("z", { track: "HSK" })])[0].template, "templates/knowledge/vocabulary-zh.md");
  assert.deepEqual(coverage([items[2]]).map((r) => r.id), ["cards", "reading", "fill", "grammar", "error", "labs"]);
});

test("Chọn chữ trong bài · Lấy đúng câu chứa từ, từ đứng riêng thì không có câu", () => {
  assert.equal(sentenceAround("We store  goods. They decide today! Bye.", "decide"), "They decide today!");
  assert.equal(sentenceAround("你好。我是学生。", "学生"), "我是学生。");
  assert.equal(sentenceAround("visitor pass", "visitor pass"), "");
  assert.ok(isTerm("decide on a plan") && !isTerm("one two three four five six seven eight nine"));
});
