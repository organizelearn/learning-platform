import { fold } from "../types";
import type { Word } from "../words";

/**
 * Nhập thông minh (offline, không phụ thuộc thư viện ngoài):
 * đọc danh sách từ lộn xộn — cột đảo, phiên âm /IPA/, loại từ (n), câu ví dụ,
 * dòng chỉ có từ tiếng Anh, dòng Anh/Việt xen kẽ (copy từ flashcard), bảng Excel không header.
 */
export interface SmartRow {
  term: string;
  meaning: string;
  pronunciation?: string;
  partOfSpeech?: string;
  context?: string;
  contextVi?: string;
  group?: string;
  emoji?: string;
  cefr?: Word["cefr"];
  tags?: string[];
}

export interface SmartParseResult {
  rows: SmartRow[];
  errors: string[];
  needsMeaning: number;
}

const VI_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const IPA_CHARS = /[əɪʊʃʒθðŋæɑɔɜʌɒˈˌːɚɝɐɛɡʔɹɾʧʤ]/;
const LATIN_RE = /[A-Za-z]/;
const BULLET = /^\s*(?:[-*•·▪▸–—]+|\d+[.)\]])\s+/;
const STRONG_SEPARATORS = ["\t", " - ", " – ", " — ", " = ", " | ", "|", ": ", "=", ":"];
const MARK = "\u0001";

export const hasVietnamese = (s: string) => VI_RE.test(s);
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const stripQuotes = (s: string) => s.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();

function isIpaCell(s: string): boolean {
  const t = s.trim();
  if (/^\/[^/]+\/$/.test(t)) return IPA_CHARS.test(t) || !/\s/.test(t);
  if (/^\[[^\]]+\]$/.test(t)) return IPA_CHARS.test(t);
  return false;
}

const POS_ALIASES: Record<string, string> = {
  n: "n",
  noun: "n",
  "danh từ": "n",
  v: "v",
  vt: "v",
  verb: "v",
  "động từ": "v",
  adj: "adj",
  a: "adj",
  adjective: "adj",
  "tính từ": "adj",
  adv: "adv",
  adverb: "adv",
  "trạng từ": "adv",
  "phó từ": "adv",
  prep: "prep",
  preposition: "prep",
  "giới từ": "prep",
  pron: "pron",
  pronoun: "pron",
  "đại từ": "pron",
  conj: "conj",
  conjunction: "conj",
  "liên từ": "conj",
  phr: "phr",
  phrase: "phr",
  "phrasal verb": "phr",
  idiom: "idiom",
  "cụm từ": "phr",
  "cụm động từ": "phr",
  "thành ngữ": "idiom",
};

export function normalizePos(token: string): string | undefined {
  const parts = token
    .toLowerCase()
    .replace(/^\(|\)$/g, "")
    .split(/[/,;&]/)
    .map((p) => p.replace(/\./g, " ").trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (!parts.length) return undefined;
  const mapped = parts.map((p) => POS_ALIASES[p]);
  return mapped.every(Boolean) ? mapped[0] : undefined;
}

function isEnglishSentence(s: string): boolean {
  const t = s.trim();
  if (!t || hasVietnamese(t) || !LATIN_RE.test(t)) return false;
  const n = wordCount(t);
  return n >= 6 || (n >= 3 && /[.!?]["')\]]?$/.test(t));
}

type CellKind = "empty" | "ipa" | "pos" | "en" | "enSentence" | "vi" | "viSentence" | "other";

function cellKind(c: string): CellKind {
  const t = c.trim();
  if (!t) return "empty";
  if (isIpaCell(t)) return "ipa";
  if (normalizePos(t)) return "pos";
  const n = wordCount(t);
  const ends = /[.!?]["')\]]?$/.test(t);
  if (hasVietnamese(t)) return (ends && n >= 3) || n >= 8 ? "viSentence" : "vi";
  if (!LATIN_RE.test(t)) return "other";
  return (ends && n >= 3) || n >= 6 ? "enSentence" : "en";
}

function noSeparator(s: string): boolean {
  return !STRONG_SEPARATORS.some((sep) => s.includes(sep));
}

function isEnglishHead(s: string): boolean {
  const t = s.split(MARK).join(" ").trim();
  return t !== "" && LATIN_RE.test(t) && !hasVietnamese(t) && noSeparator(s) && !t.includes(",");
}

function takeIpa(text: string): { start: number; end: number; value: string } | null {
  const re = /(^|[\s(])(\/[^/\n]{1,60}\/|\[[^\]\n]{1,60}\])(?=$|[\s),.:;=|–—-])/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const token = m[2];
    const ok = token.startsWith("[") ? IPA_CHARS.test(token) : IPA_CHARS.test(token) || !/\s/.test(token);
    if (ok) {
      const start = m.index + m[1].length;
      return { start, end: start + token.length, value: token };
    }
  }
  return null;
}

const POS_ABBR = /^([^\u0001]*?[A-Za-z][^\u0001]*?)\s+(n|v|adj|adv|prep|pron|conj|phr)\.(?=\s|$)/i;

function takePos(text: string): { start: number; end: number; value: string } | null {
  const re = /\(([^()\n]{1,24})\)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const value = normalizePos(m[1]);
    if (!value) continue;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    if (isEnglishHead(before) || after.split(MARK).join("").trim() === "") {
      return { start: m.index, end: m.index + m[0].length, value };
    }
  }
  const a = POS_ABBR.exec(text);
  if (a && isEnglishHead(a[1])) {
    const start = a[0].length - a[2].length - 1;
    return { start, end: a[0].length, value: normalizePos(a[2])! };
  }
  return null;
}

function extractInline(line: string) {
  let text = line;
  let ipa = "";
  let pos = "";
  const i = takeIpa(text);
  if (i) {
    ipa = i.value;
    text = text.slice(0, i.start) + MARK + text.slice(i.end);
  }
  const p = takePos(text);
  if (p) {
    pos = p.value;
    text = text.slice(0, p.start) + MARK + text.slice(p.end);
  }
  return { text, ipa, pos };
}

function splitLine(line: string): string[] {
  for (const sep of ["\t", " - ", " – ", " — ", " = ", " | ", "|", ": ", "=", ":"]) {
    const idx = line.indexOf(sep);
    if (idx > 0) {
      if (sep === "\t" || sep === "|") return line.split(sep).map((s) => s.trim());
      return [line.slice(0, idx).trim(), line.slice(idx + sep.length).trim()];
    }
  }
  const comma = line.indexOf(",");
  if (comma > 0) return [line.slice(0, comma).trim(), line.slice(comma + 1).trim()];
  return [line.trim()];
}

function splitMarked(text: string): string[] {
  const at = text.indexOf(MARK);
  if (at >= 0) {
    const head = text.slice(0, at);
    const tail = text.slice(at).split(MARK).join(" ");
    if (isEnglishHead(head) && tail.trim()) return [head, tail.replace(/^[\s:=|,\-–—]+/, "")];
  }
  return splitLine(text.split(MARK).join(" ").replace(/ {2,}/g, " "));
}

function splitExample(meaning: string): [string, string] {
  const parts = splitLine(meaning);
  if (parts.length >= 2) {
    const rest = parts.slice(1).join(" ").trim();
    if (parts[0].trim() && isEnglishSentence(rest)) return [parts[0].trim(), rest];
  }
  return [meaning.trim(), ""];
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n") {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else if (c !== "\r") {
      cell += c;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const HEADERS = new Map<string, keyof SmartRow>();
for (const [field, names] of Object.entries({
  term: "word,term,tu,tu vung,tieng anh,tieng trung,chu han,english,simplified",
  meaning: "meaning,meaningvi,nghia,nghia tieng viet,tieng viet",
  pronunciation: "ipa,pinyin,phien am,pronunciation",
  context: "example,context,sentence,cau,vi du,cau vi du",
  contextVi: "examplevi,translation,dich cau,ban dich",
  partOfSpeech: "pos,partofspeech,loai tu",
  group: "group,topic,nhom,chu de,category,danh muc",
  emoji: "emoji,icon",
  cefr: "cefr,level,cap do",
  tags: "tags,nhan",
})) {
  for (const name of names.split(",")) HEADERS.set(fold(name), field as keyof SmartRow);
}

const CEFR_SET = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);

function detectHeaderDelimiter(firstLine: string): string | null {
  for (const d of ["\t", ",", ";", "|"]) {
    const cells = parseDelimited(firstLine, d)[0] ?? [];
    if (cells.length < 2) continue;
    const mapped = cells.map((c) => HEADERS.get(fold(c)));
    if (mapped.includes("term") && (mapped.includes("meaning") || mapped.filter(Boolean).length >= 2)) {
      return d;
    }
  }
  return null;
}

function detectTable(text: string, lines: string[]): string[][] | null {
  const share = (ch: string) => lines.filter((l) => l.includes(ch)).length / lines.length;
  const plainEnglish = !lines.some((l) => hasVietnamese(l) || IPA_CHARS.test(l));
  for (const delimiter of ["\t", ";", "|", ","]) {
    if (share(delimiter) < (delimiter === "\t" ? 0.6 : 0.9)) continue;
    if (plainEnglish && (delimiter === "," || delimiter === ";")) continue;
    const rows = parseDelimited(text, delimiter);
    if (!rows.length) continue;
    if (delimiter === "\t") return rows;
    const counts = new Map<number, number>();
    rows.forEach((r) => counts.set(r.length, (counts.get(r.length) ?? 0) + 1));
    const [len, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (len >= (delimiter === "," ? 3 : 2) && n / rows.length >= 0.9) return rows;
  }
  return null;
}

function majorityKind(cells: string[]): CellKind {
  const counts = new Map<CellKind, number>();
  for (const c of cells) {
    const k = cellKind(c);
    if (k !== "empty") counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let best: CellKind = "empty";
  let max = 0;
  counts.forEach((n, k) => {
    if (n > max) {
      best = k;
      max = n;
    }
  });
  return best;
}

function collect(errors: string[]) {
  const rows: SmartRow[] = [];
  const seen = new Set<string>();
  return {
    rows,
    add(line: number, row: SmartRow) {
      const term = row.term.trim();
      if (!term) {
        errors.push(`Dòng ${line}: thiếu từ, đã bỏ qua.`);
        return;
      }
      const key = `${term.toLowerCase()}\n${row.meaning.trim().toLowerCase()}`;
      if (seen.has(key)) {
        errors.push(`Dòng ${line}: trùng "${term}", đã bỏ qua.`);
        return;
      }
      seen.add(key);
      rows.push({
        term,
        meaning: row.meaning.trim(),
        ...(row.pronunciation?.trim() ? { pronunciation: row.pronunciation.trim() } : {}),
        ...(row.partOfSpeech?.trim() ? { partOfSpeech: row.partOfSpeech.trim() } : {}),
        ...(row.context?.trim() ? { context: row.context.trim() } : {}),
        ...(row.contextVi?.trim() ? { contextVi: row.contextVi.trim() } : {}),
        ...(row.group?.trim() ? { group: row.group.trim() } : {}),
        ...(row.emoji?.trim() ? { emoji: row.emoji.trim() } : {}),
        ...(row.cefr ? { cefr: row.cefr } : {}),
        ...(row.tags?.length ? { tags: row.tags } : {}),
      });
    },
  };
}

export function parseSmart(input: string): SmartParseResult {
  const text = input.replace(/^\uFEFF/, "").normalize("NFC");
  const raw = text.split(/\r?\n/);
  const first = raw.find((l) => l.trim() !== "");
  if (first === undefined) return { rows: [], errors: [], needsMeaning: 0 };

  const errors: string[] = [];
  const c = collect(errors);

  const headerDelim = detectHeaderDelimiter(first);
  if (headerDelim) {
    const table = parseDelimited(text, headerDelim);
    const cols = table[0].map((cell) => HEADERS.get(fold(cell)));
    for (let idx = 1; idx < table.length; idx++) {
      const r = table[idx];
      const item: SmartRow = { term: "", meaning: "" };
      cols.forEach((field, ci) => {
        const val = (r[ci] ?? "").trim();
        if (!field || !val) return;
        if (field === "tags") item.tags = val.split(/[;,]/).map((t) => t.trim()).filter(Boolean);
        else if (field === "cefr") {
          const up = val.toUpperCase();
          if (CEFR_SET.has(up)) item.cefr = up as Word["cefr"];
        } else if (field === "partOfSpeech") {
          item.partOfSpeech = normalizePos(val) ?? val;
        } else {
          (item as unknown as Record<string, unknown>)[field] = val;
        }
      });
      c.add(idx + 1, item);
    }
    return { rows: c.rows, errors, needsMeaning: c.rows.filter((r) => !r.meaning).length };
  }

  const lines = raw.flatMap((l, i) => (l.trim() ? [{ no: i + 1, text: l.replace(BULLET, "") }] : []));
  const table = detectTable(text, lines.map((l) => l.text));
  if (table) {
    const width = Math.max(...table.map((r) => r.length));
    const kinds = Array.from({ length: width }, (_, col) => majorityKind(table.map((r) => r[col] ?? "")));
    const used = new Set<number>();
    const pick = (...want: CellKind[]) => {
      for (const k of want) {
        const i = kinds.findIndex((kind, idx) => kind === k && !used.has(idx));
        if (i >= 0) {
          used.add(i);
          return i;
        }
      }
      return -1;
    };
    let wordCol = pick("en");
    if (wordCol < 0) wordCol = pick("other", "vi", "enSentence");
    const meaningCol = pick("vi", "viSentence", "en");
    const ipaCol = pick("ipa");
    const posCol = pick("pos");
    const exampleCol = pick("enSentence");
    const exampleViCol = pick("viSentence");
    const extraVi = kinds.flatMap((k, i) => (k === "vi" && !used.has(i) ? [i] : []));
    table.forEach((r, idx) => {
      const cell = (i: number) => (i >= 0 ? stripQuotes(r[i] ?? "") : "");
      let word = cell(wordCol);
      let meaning = [cell(meaningCol), ...extraVi.map(cell)].filter(Boolean).join(", ");
      if (hasVietnamese(word) && meaning && !hasVietnamese(meaning)) [word, meaning] = [meaning, word];
      const inline = extractInline(word);
      word = stripQuotes(inline.text.split(MARK).join(" "));
      c.add(idx + 1, {
        term: word,
        meaning,
        pronunciation: cell(ipaCol) || inline.ipa,
        partOfSpeech: (cell(posCol) && normalizePos(cell(posCol))) || inline.pos,
        context: cell(exampleCol),
        contextVi: cell(exampleViCol),
      });
    });
    return { rows: c.rows, errors, needsMeaning: c.rows.filter((r) => !r.meaning).length };
  }

  // Alternating EN/VI lines (flashcard paste)
  const docHasVi = lines.some((l) => hasVietnamese(l.text));
  if (docHasVi && lines.length >= 2 && lines.every((l) => noSeparator(l.text))) {
    const vi = lines.map((l) => hasVietnamese(l.text));
    for (const enFirst of [true, false]) {
      let pairs = 0;
      let ok = 0;
      for (let i = 0; i + 1 < lines.length; i += 2) {
        pairs++;
        if (enFirst ? !vi[i] && vi[i + 1] : vi[i] && !vi[i + 1]) ok++;
      }
      if (pairs > 0 && ok / pairs >= 0.8) {
        for (let i = 0; i < lines.length; i += 2) {
          const [en, vn] = enFirst ? [lines[i], lines[i + 1]] : [lines[i + 1], lines[i]];
          if (!en) {
            errors.push(`Dòng ${lines[i].no}: không thấy từ tiếng Anh đi kèm, đã bỏ qua.`);
            continue;
          }
          const inline = extractInline(en.text);
          c.add(en.no, {
            term: stripQuotes(inline.text.split(MARK).join(" ")),
            meaning: vn?.text.trim() ?? "",
            pronunciation: inline.ipa,
            partOfSpeech: inline.pos,
          });
        }
        return { rows: c.rows, errors, needsMeaning: c.rows.filter((r) => !r.meaning).length };
      }
    }
  }

  // Line-by-line parsing
  const parsed: { line: number; left: string; right: string; extra: string[]; ipa: string; pos: string }[] = [];
  for (const { no, text: lineText } of lines) {
    const inline = extractInline(lineText);
    const parts = splitMarked(inline.text).map((p) => p.split(MARK).join(" ").trim());
    const [left = "", right = "", ...extra] = parts;
    if (!docHasVi && noSeparator(inline.text) && /[,;]/.test(inline.text)) {
      const many = inline.text
        .split(MARK)
        .join(" ")
        .split(/[,;]/)
        .map(stripQuotes)
        .filter(Boolean);
      if (many.every((w) => wordCount(w) <= 4)) {
        many.forEach((w) => parsed.push({ line: no, left: w, right: "", extra: [], ipa: "", pos: "" }));
        continue;
      }
    }
    parsed.push({ line: no, left, right, extra, ipa: inline.ipa, pos: inline.pos });
  }

  let swapped = 0;
  let normal = 0;
  for (const p of parsed) {
    if (!p.right) continue;
    const l = hasVietnamese(p.left);
    const r = hasVietnamese(p.right);
    if (l && !r) swapped++;
    if (!l && r) normal++;
  }
  const docSwap = swapped > normal;

  for (const p of parsed) {
    let { left, right } = p;
    if (right) {
      const l = hasVietnamese(left);
      const r = hasVietnamese(right);
      if ((l && !r) || (docSwap && l === r)) [left, right] = [right, left];
    }
    left = stripQuotes(left);
    if (!left) {
      errors.push(`Dòng ${p.line}: không thấy từ, đã bỏ qua.`);
      continue;
    }
    if (!right) {
      if (hasVietnamese(left)) {
        errors.push(`Dòng ${p.line}: không thấy từ tiếng Anh, đã bỏ qua.`);
        continue;
      }
      if (wordCount(left) > 6 || left.length > 60) {
        errors.push(`Dòng ${p.line}: dòng quá dài — nếu là đoạn văn, hãy dùng tab "Trích từ đoạn văn".`);
        continue;
      }
    }
    let ipa = p.ipa;
    let example = "";
    for (const x of p.extra) {
      if (!ipa && isIpaCell(x)) ipa = x.trim();
      else if (!example && isEnglishSentence(x)) example = x.trim();
    }
    let meaning = right;
    if (!example) [meaning, example] = splitExample(right);
    c.add(p.line, { term: left, meaning, pronunciation: ipa, partOfSpeech: p.pos, context: example });
  }
  return { rows: c.rows, errors, needsMeaning: c.rows.filter((r) => !r.meaning).length };
}

function csvCell(s: string | undefined): string {
  const v = s ?? "";
  return /[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
}

/** Xuất danh sách từ cá nhân thành CSV UTF-8 có BOM (mở thẳng Excel không lỗi font tiếng Việt). */
export function wordsToCsv(words: readonly Word[]): string {
  const header = ["word", "meaning", "ipa", "partOfSpeech", "group", "cefr", "emoji", "example", "exampleVi", "tags", "family", "synonyms", "collocations", "cloze"];
  const lines = [
    header.join(","),
    ...words.map((w) =>
      [
        w.term,
        w.meaning,
        w.pronunciation,
        w.partOfSpeech,
        w.group,
        w.cefr,
        w.emoji,
        w.context,
        w.contextVi,
        w.tags?.join("; "),
        w.wordFamily?.join("; "),
        w.synonyms?.join("; "),
        w.collocations?.join("; "),
        w.cloze,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  return "\uFEFF" + lines.join("\r\n");
}
