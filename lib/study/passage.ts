import { diffTokens, type Piece } from "./practice";

export type Branch = "lesson" | "academic" | "general";
// `vi` only when the source card has a checked translation of exactly this sentence.
export type Line = { text: string; vi?: string };
export type Passage = { branch: Branch; lines: Line[] };
export type PassageDetail = {
  branch: Branch;
  // copy: type it as shown. listen: type what is read aloud. vi: into Vietnamese. back: out of it.
  task: "copy" | "listen" | "vi" | "back" | "order";
  index: number;
  ms: number;
  hinted: boolean;
  // Open translations are judged by the reader, never by comparing with one sample.
  self?: "good" | "again";
};
export const branchNames: Record<Branch, string> = {
  lesson: "Bài chung",
  academic: "Academic",
  general: "General Training",
};
export const taskNames: Record<PassageDetail["task"], string> = {
  copy: "Chép câu",
  listen: "Nghe chép",
  vi: "Dịch sang tiếng Việt",
  back: "Dịch từ tiếng Việt",
  order: "Xếp câu",
};
export const isOpen = (task: PassageDetail["task"]) =>
  task === "vi" || task === "back";

const han = /\p{Script=Han}/u;
const vietnamese = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

// Sentences quoted in the reading section, without speaker labels, headings or markup.
export function extractLines(markdown: string, chinese: boolean): Line[] {
  const lines: Line[] = [];
  const seen = new Set<string>();
  let reading = false;
  for (const raw of markdown.split("\n")) {
    if (/^#{1,3} /.test(raw)) reading = /^## Đọc/.test(raw);
    if (!reading || !raw.startsWith(">")) continue;
    const text = raw
      .replace(/^>\s*/, "")
      .replace(/^\*\*[^*]{1,24}[:：]\*\*\s*/, "")
      .trim();
    // A line that is only a bold title.
    if (/^\*\*[^*]+\*\*$/.test(text)) continue;
    const plain = text
      .replace(/[*_`~]/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    for (const { segment } of new Intl.Segmenter(chinese ? "zh" : "en", {
      granularity: "sentence",
    }).segment(plain)) {
      const sentence = segment.trim();
      if (
        sentence.length < 2 ||
        seen.has(sentence) ||
        han.test(sentence) !== chinese ||
        vietnamese.test(sentence)
      )
        continue;
      seen.add(sentence);
      lines.push({ text: sentence });
    }
  }
  return lines;
}

// English is compared by word, Chinese by character: Chinese has no spaces to split on.
// Punctuation is ignored, apart from apostrophes and hyphens inside words.
export function compareLine(expected: string, typed: string, chinese: boolean) {
  const clean = (s: string) =>
    s.normalize("NFC").replace(/(?!['’-])[\p{P}\p{S}]/gu, " ");
  const split = (s: string) =>
    chinese
      ? [...clean(s).replace(/\s+/g, "")]
      : clean(s).split(/\s+/).filter(Boolean);
  const runs = diffTokens(split(expected), split(typed));
  const count = (type?: Piece["type"]) =>
    runs.reduce((n, r) => n + (!type || r.type === type ? r.tokens.length : 0), 0);
  return {
    pieces: runs.map(({ type, tokens }): Piece => ({
      type,
      text: tokens.join(chinese ? "" : " "),
    })),
    accuracy: count() ? Math.round((100 * count("ok")) / count()) : 0,
  };
}
