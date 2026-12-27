import { modeNames } from "./practice";
import { cardIdsOf, langOf, questionsIn, wordLists, type QuestionKind, type Summary } from "./types";

// What the lessons have for each way of practising, and what an author would have to write for the rest.
export type Coverage = {
  id: string;
  name: string;
  have: number;
  unit: string;
  // How many cards or lessons have nothing for it.
  lacking: number;
  of: "thẻ" | "bài";
  // The file to start from, in the content repository, and the field that matters in it.
  template: string;
  field?: string;
};
const questions: [QuestionKind, string, string?][] = [
  ["reading", "Đọc hiểu"],
  ["fill", "Điền từ còn thiếu", "context"],
  ["grammar", "Ngữ pháp", "x-skill: grammar"],
  ["error", "Tìm lỗi", "x-skill: error"],
  ["listening", "Nghe hiểu", "x-skill: listening, x-listen"],
];
const sum = (items: Summary[], count: (i: Summary) => number) => items.reduce((n, i) => n + count(i), 0);

export function coverage(items: Summary[]): Coverage[] {
  // Subjects are read in Vietnamese and have no words to relate, hear or copy.
  const spoken = items.filter((i) => langOf(i.track) !== "vi");
  const chinese = spoken.length > 0 && spoken.every((i) => langOf(i.track) === "zh");
  const vocabulary = !spoken.length ? "templates/vocabulary.md" : `templates/knowledge/vocabulary-${chinese ? "zh" : "en"}.md`;
  const cards = (i: Summary) => cardIdsOf(i).length;
  const perLesson = (list: Summary[], count: (i: Summary) => number, row: Pick<Coverage, "id" | "name" | "unit" | "template" | "field">): Coverage =>
    ({ ...row, have: sum(list, count), lacking: list.filter((i) => !count(i)).length, of: "bài" });
  return [
    perLesson(items, cards, { id: "cards", name: "Thẻ từ", unit: "thẻ", template: vocabulary }),
    ...(spoken.length ? wordLists.map((key): Coverage => {
      const have = sum(spoken, (i) => i.skills?.[key] ?? 0);
      return {
        id: key, name: modeNames[key], have, unit: "thẻ", lacking: sum(spoken, cards) - have, of: "thẻ",
        template: vocabulary, field: "x-" + (key === "wordFamily" ? "family" : key),
      };
    }) : []),
    ...questions.filter(([kind]) => spoken.length || kind !== "listening").map(([kind, name, field]) =>
      perLesson(kind === "listening" ? spoken : items, (i) => questionsIn(i, kind), { id: kind, name, unit: "câu", template: kind === "fill" ? vocabulary : "templates/quiz.md", field })),
    ...(spoken.length ? [perLesson(spoken, (i) => i.lines ?? 0, { id: "lines", name: "Nghe chép và xếp câu", unit: "câu", template: "templates/knowledge/passage.md" })] : []),
    perLesson(items, (i) => i.labs?.length ?? 0, { id: "labs", name: "Thực hành", unit: "bài thực hành", template: "templates/lab.md" }),
  ];
}
