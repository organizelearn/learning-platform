import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parseDocument } from "yaml";
import { z } from "zod";
import type { Catalog, Entry } from "./logic";
import type { Path } from "./plan";
import { extractLines, type Passage } from "./passage";
import { skillsOf, type Track } from "./types";

// Error codes of the import contract in the content repository.
export type Code =
  | "FORMAT"
  | "REQUIRED"
  | "VALUE"
  | "DUPLICATE_ID"
  | "REF"
  | "CYCLE"
  | "ORDER"
  | "SCHEMA"
  | "VERSION"
  | "KIND"
  | "MISSING_FILE";
export type Issue = {
  path: string;
  id?: string;
  field?: string;
  code: Code;
  level: "error" | "warning";
  hint: string;
};
type Problem = Omit<Issue, "path" | "level">;

const text = z.string().trim().min(1);
const id = z
  .string()
  .max(80)
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const unique = (list: unknown[]) => new Set(list).size === list.length;
// Approved by the author. A lesson without them keeps every other way to practise.
// An empty list means there is no data yet.
const words = z.array(text.max(120)).max(50).refine(unique, "Có mục lặp");
const common = z.object({
  schemaVersion: z.literal(1),
  version: z.number().int().positive(),
  id,
  title: text.max(160),
  status: z.enum(["draft", "published", "retired"]),
  lang: z.enum(["vi", "en", "zh"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  source: z.union([z.literal("self"), z.url({ protocol: /^https$/ })]),
  // Compared with tomorrow in UTC, so an evening in Vietnam is never "the future".
  reviewedAt: z.iso
    .date()
    .refine((d) => Date.parse(d) <= Date.now() + 86_400_000, "Ngày ở tương lai"),
  tags: z.array(slug).min(1).max(10).refine(unique, "Có mục lặp"),
});
const child = common.extend({ topicId: id });
const schema = z.discriminatedUnion("kind", [
  common.extend({
    kind: z.literal("topic"),
    prerequisites: z.array(id).refine(unique, "Có mục lặp"),
    minutes: z.number().int().min(1).max(240),
    goalKeys: z.array(slug).refine(unique, "Có mục lặp"),
    "x-keyword": text.optional(),
    "x-subject": text.max(80).optional(),
    "x-color": z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    "x-materials": z.record(text, text).optional(),
  }),
  child.extend({
    kind: z.literal("vocabulary"),
    term: text,
    meaning: text,
    context: text,
    "x-pronunciation": text.optional(),
    "x-translation": text.optional(),
    "x-family": words.optional(),
    "x-synonyms": words.optional(),
    "x-collocations": words.optional(),
    "x-cloze": text.regex(/_{3,}/, "Cần chỗ trống ____").optional(),
  }),
  child.extend({
    kind: z.literal("quiz"),
    prompt: text,
    choices: z.array(text).min(2).max(6),
    answer: text,
    explanation: text,
    "x-skill": z.enum(["reading", "grammar", "error", "listening"]).optional(),
    "x-listen": text.max(2000).optional(),
  }),
  child.extend({
    kind: z.literal("lab"),
    steps: z.array(text).min(1),
    checks: z.array(text).min(1),
    minutes: z.number().int().min(1).max(240),
  }),
  common.extend({
    kind: z.literal("learning-path"),
    sequence: z.array(id).min(1).refine(unique, "Có mục lặp"),
    goalKeys: z.array(slug).min(1).refine(unique, "Có mục lặp"),
    minutes: z.number().int().min(1).max(1440),
  }),
]);

export type Metadata = z.infer<typeof schema>;
const known = new Map(
  schema.options.map((o) => [o.shape.kind.value as string, new Set(Object.keys(o.shape))]),
);
const missing = (value: unknown, at: PropertyKey[]) =>
  at.reduce<unknown>((v, k) => (v as Record<PropertyKey, unknown>)?.[k], value) === undefined;

// Reads one file and reports every problem in it instead of stopping at the first.
export function inspectContent(raw: string): {
  metadata?: Metadata;
  body: string;
  id?: string;
  problems: Problem[];
} {
  const problems: Problem[] = [];
  const add = (code: Code, hint: string, field?: string) =>
    problems.push({ code, hint, ...(field ? { field } : {}) });
  const match = /^---\n([\s\S]*?)\n---\n+([\s\S]*\S[\s\S]*)$/.exec(
    raw.replace(/\r\n/g, "\n").normalize("NFC"),
  );
  if (!match) {
    add("FORMAT", "Thiếu phần đầu giữa hai dòng --- hoặc thân bài trống");
    return { body: "", problems };
  }
  const body = match[2];
  let value: Record<string, unknown> = {};
  try {
    const yaml = parseDocument(match[1], { schema: "core", uniqueKeys: true });
    if (yaml.errors.length || yaml.warnings.length)
      throw Error((yaml.errors[0] ?? yaml.warnings[0]).message.split("\n")[0]);
    value = yaml.toJS({ maxAliasCount: 0 });
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error("cần một mapping");
  } catch (e) {
    add("FORMAT", "YAML không hợp lệ: " + (e as Error).message);
    return { body, problems };
  }
  const id = typeof value.id === "string" ? value.id : undefined;
  if (value.schemaVersion !== undefined && value.schemaVersion !== 1)
    add("SCHEMA", "Chỉ đọc được schemaVersion 1", "schemaVersion");
  for (const key of Object.keys(value))
    if (!key.startsWith("x-") && known.get(String(value.kind))?.has(key) === false)
      add("FORMAT", "Khóa lạ, khóa mở rộng phải bắt đầu bằng x-", key);
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path.join(".");
      if (field === "schemaVersion" && value.schemaVersion !== undefined) continue;
      if (missing(value, issue.path)) add("REQUIRED", "Bổ sung trường này", field);
      else add("VALUE", "Giá trị không đúng: " + issue.message, field);
    }
    return { id, body, problems };
  }
  // Unknown extension keys stay in the payload and its fingerprint.
  const metadata = { ...value, ...parsed.data } as Metadata;
  if (metadata.kind === "topic" && (!metadata.id.startsWith("topic-") || metadata.id.startsWith("topic-word-")))
    add("VALUE", "ID bài học cần bắt đầu bằng topic- và không dùng topic-word- của từ riêng", "id");
  if (body.split("\n")[0].trim() !== "# " + metadata.title)
    add("VALUE", "Dòng # đầu tiên phải trùng title", "title");
  if (metadata.kind === "quiz") {
    if (!unique(metadata.choices)) add("VALUE", "Lựa chọn bị trùng", "choices");
    if (!metadata.choices.includes(metadata.answer))
      add("VALUE", "Đáp án phải là toàn văn một lựa chọn", "answer");
    if ((metadata["x-skill"] === "listening") !== !!metadata["x-listen"])
      add("VALUE", "Câu nghe cần cả x-skill: listening và x-listen", "x-listen");
  }
  if (
    metadata.kind === "vocabulary" &&
    !metadata.context.toLowerCase().includes(metadata.term.toLowerCase())
  )
    add("VALUE", "Câu phải chứa từ khóa", "context");
  return { metadata, id, body, problems };
}
export function parseContent(raw: string) {
  const { metadata, body, problems } = inspectContent(raw);
  const [first] = problems;
  if (!metadata || first)
    throw Error([first?.code, first?.field, first?.hint].filter(Boolean).join(" · "));
  return { metadata, body };
}

function read(root: string, relative: string) {
  let file = root;
  for (const part of relative.split("/")) {
    if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))
      throw Error("Đường dẫn không hợp lệ");
    file = path.join(file, part);
    if (lstatSync(file).isSymbolicLink())
      throw Error("Không đọc liên kết hệ thống");
  }
  const stat = lstatSync(file);
  if (!stat.isFile() || !file.endsWith(".md")) throw Error("Không phải tệp Markdown");
  if (stat.size > 262144) throw Error("Tệp vượt 256 KiB");
  return readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

// Only the instructional part of source files is sent. Do not follow links or embed answer sheets.
function reading(s: string) {
  return s
    .split("\n")
    .filter((l) => !l.startsWith("# ") && !l.trim().startsWith("["))
    .join("\n")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

export type Scope = { folder: string; track: Track; level: string };
// One content file as it was read, with the text of the files it names in x-materials.
export type Source = {
  path: string;
  scope: Scope;
  metadata: Metadata;
  body: string;
  materials: Record<string, string>;
  digest: string;
};
const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const ordered = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(ordered)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
            .map(([k, v]) => [k, ordered(v)]),
        )
      : value;
// Neither the path nor the commit is part of it, so moving a file changes nothing.
export const fingerprint = (s: Pick<Source, "metadata" | "body" | "materials">) =>
  sha(
    JSON.stringify([
      ordered(s.metadata),
      s.body,
      Object.entries(s.materials)
        .map(([role, text]) => [role, sha(text)])
        .sort(),
    ]),
  );

const base = "content/languages";
export function listScopes(root: string, demo: boolean): Scope[] {
  const scopes: Scope[] = [];
  for (const [lang, track] of [
    ["en", "TOEIC"],
    ["en", "IELTS"],
    ["zh", "HSK"],
  ] as const) {
    const folder = base + "/" + lang + "/" + track.toLowerCase();
    if (!existsSync(path.join(root, folder))) continue;
    const names = readdirSync(path.join(root, folder), { withFileTypes: true })
      .filter((f) => f.isDirectory())
      .map((f) => f.name);
    for (const level of names) scopes.push({ folder: folder + "/" + level, track, level });
  }
  // The folder is the import boundary. Subject labels remain editable in Markdown.
  function visit(folder: string) {
    const entries = readdirSync(path.join(root, folder), { withFileTypes: true });
    if (entries.some((f) => !f.name.startsWith(".") && f.name.endsWith(".md"))) {
      scopes.push({ folder, track: "Kiến thức", level: folder.split("/").at(-1)! });
    }
    for (const entry of entries) {
      if (entry.isDirectory() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name))
        visit(folder + "/" + entry.name);
    }
  }
  if (existsSync(path.join(root, "content/knowledge")) &&
      lstatSync(path.join(root, "content")).isDirectory() &&
      lstatSync(path.join(root, "content/knowledge")).isDirectory())
    visit("content/knowledge");
  if (demo && existsSync(path.join(root, "examples"))) scopes.push({ folder: "examples", track: "FIFO", level: "Demo" });
  return scopes.sort(byScope);
}
const programmes: Track[] = ["TOEIC", "IELTS", "HSK", "Kiến thức", "FIFO"];
const byScope = (a: Scope, b: Scope) =>
  programmes.indexOf(a.track) - programmes.indexOf(b.track) ||
  Number(b.level.startsWith("to-")) - Number(a.level.startsWith("to-")) ||
  a.level.localeCompare(b.level, "en", { numeric: true }) ||
  a.folder.localeCompare(b.folder, "en");

const folders: Record<string, string> = {
  lesson: "topics",
  answers: "answers",
  academic: "academic",
  general: "general-training",
};
// Reads whole folders. Problems are collected, nothing is thrown for a bad file.
export function scan(root: string, scopes: Scope[]) {
  const sources: Source[] = [];
  const issues: Issue[] = [];
  for (const scope of scopes) {
    const error = (path: string, code: Code, hint: string, extra: Partial<Issue> = {}) =>
      issues.push({ path, code, hint, level: "error", ...extra });
    const files = readdirSync(path.join(root, scope.folder)).filter((x) => !x.startsWith(".") && x.endsWith(".md"));
    if (files.length > 100) {
      error(scope.folder, "FORMAT", "Mỗi thư mục tối đa 100 tệp");
      continue;
    }
    let bytes = 0;
    for (const file of files) {
      const source = scope.folder + "/" + file;
      let raw: string;
      try {
        raw = read(root, source);
      } catch (e) {
        error(source, "FORMAT", (e as Error).message);
        continue;
      }
      bytes += Buffer.byteLength(raw);
      const { metadata, body, id, problems } = inspectContent(raw);
      issues.push(
        ...problems.map((p) => ({ path: source, ...(id ? { id } : {}), ...p, level: "error" as const })),
      );
      if (!metadata) continue;
      if (scope.track === "Kiến thức" && metadata.kind === "topic" && !body.split("\n").slice(1).join("\n").trim()) {
        error(source, "REQUIRED", "Thêm nội dung bên dưới tiêu đề.", { id, field: "body" });
        continue;
      }
      const materials: Record<string, string> = {};
      const wanted = metadata.kind === "topic" ? (metadata["x-materials"] ?? {}) : {};
      if (scope.track === "Kiến thức" && Object.keys(wanted).length) {
        error(source, "VALUE", "Viết bài trực tiếp trong Markdown, x-materials chỉ dành cho giáo trình ngoại ngữ.", { id, field: "x-materials" });
        continue;
      }
      for (const [role, file] of Object.entries(wanted)) {
        // Overview and review files are not part of a lesson.
        const folder = folders[role];
        if (!folder) continue;
        const field = "x-materials." + role;
        if (
          !file.startsWith(scope.track === "HSK" ? "chinese/" : "english/") ||
          !file.includes("/" + folder + "/")
        ) {
          error(source, "VALUE", "Sai vai trò tệp " + file, { id, field });
          continue;
        }
        try {
          materials[role] = reading(read(root, file));
        } catch {
          error(source, "REF", "Không đọc được tệp " + file, { id, field });
        }
      }
      const record = { metadata, body, materials };
      sources.push({ path: source, scope, ...record, digest: fingerprint(record) });
    }
    if (bytes > 2 * 1024 * 1024) error(scope.folder, "FORMAT", "Mỗi lô tối đa 2 MiB");
  }
  sources.sort((a, b) => a.path.localeCompare(b.path));
  const seen = new Map<string, string>();
  for (const { path, metadata: { id } } of sources) {
    if (seen.has(id))
      issues.push({ path, id, field: "id", code: "DUPLICATE_ID", level: "error", hint: "Trùng với " + seen.get(id) });
    else seen.set(id, path);
  }
  return { sources, issues };
}

// References, cycles and the order of paths among the files that would be active together.
export function checkLinks(sources: Source[]): Issue[] {
  const issues: Issue[] = [];
  const byId = new Map(sources.map((s) => [s.metadata.id, s]));
  const reported = new Set<string>();
  for (const { path, metadata: m } of sources) {
    const error = (code: Code, field: string, hint: string) =>
      issues.push({ path, id: m.id, field, code, level: "error", hint });
    const topic = (id: string, field: string) => {
      const kind = byId.get(id)?.metadata.kind;
      if (kind !== "topic")
        error("REF", field, kind ? id + " không phải chủ đề" : "Thiếu chủ đề " + id);
    };
    if ("topicId" in m) topic(m.topicId, "topicId");
    if (m.kind === "topic") {
      m.prerequisites.forEach((id) => topic(id, "prerequisites"));
      // Follow the arrows back to this topic. One report per cycle.
      const walk = (id: string, trail: string[]): string[] | undefined => {
        const next = byId.get(id)?.metadata;
        if (next?.kind !== "topic") return undefined;
        for (const p of next.prerequisites) {
          if (p === m.id) return [...trail, p];
          if (trail.includes(p)) continue;
          const found = walk(p, [...trail, p]);
          if (found) return found;
        }
        return undefined;
      };
      const cycle = walk(m.id, [m.id]);
      const key = cycle && [...new Set(cycle)].sort().join();
      if (key && !reported.has(key)) {
        reported.add(key);
        error("CYCLE", "prerequisites", cycle.join(" → "));
      }
    }
    if (m.kind === "learning-path") {
      const before = new Set<string>();
      for (const id of m.sequence) {
        const step = byId.get(id)?.metadata;
        if (!step || step.kind === "learning-path")
          error("REF", "sequence", "Thiếu bài " + id);
        else {
          const needs = step.kind === "topic" ? step.prerequisites : [step.topicId];
          const late = needs.find((n) => !before.has(n));
          if (late) error("ORDER", "sequence", `${id} phải đứng sau ${late}`);
        }
        before.add(id);
      }
    }
  }
  return issues;
}
export const describeIssue = (i: Issue) =>
  [i.path, i.field, i.code, i.hint].filter(Boolean).join(" · ");

const face = (c: Extract<Metadata, { kind: "vocabulary" }>) => ({
  id: c.id,
  version: c.version,
  term: c.term,
  meaning: c.meaning,
  context: c.context,
  pronunciation: c["x-pronunciation"] ?? "",
  ...(c["x-family"]?.length && { wordFamily: c["x-family"] }),
  ...(c["x-synonyms"]?.length && { synonyms: c["x-synonyms"] }),
  ...(c["x-collocations"]?.length && { collocations: c["x-collocations"] }),
  ...(c["x-cloze"] && { cloze: c["x-cloze"] }),
});
const ask = (q: Extract<Metadata, { kind: "quiz" }>) => ({
  id: q.id,
  version: q.version,
  prompt: q.prompt,
  choices: q.choices,
  ...(q["x-skill"] && { skill: q["x-skill"] }),
  ...(q["x-listen"] && { listen: q["x-listen"] }),
});

// The lessons that readers see, from files that passed every check.
export function buildCatalog(sources: Source[]): Catalog {
  const entries: Entry[] = [];
  const paths: Path[] = [];
  const byId = new Map(sources.map((s) => [s.metadata.id, s.metadata]));
  const scopes = [...new Map(sources.map((s) => [s.scope.folder, s.scope])).values()].sort(byScope);
  for (const { folder, track, level } of scopes) {
    // By ID, so renaming a file does not move its lesson.
    const docs = sources
      .filter((s) => s.scope.folder === folder)
      .sort((a, b) => (a.metadata.id < b.metadata.id ? -1 : 1));
    const knowledge = track === "Kiến thức";
    const label = knowledge ? level : level.replace("to-", "Đến ").replace(/^0(?=\d)/, "");
    for (const { metadata: m } of docs) {
      if (m.kind !== "learning-path") continue;
      const steps = m.sequence.map((key) => byId.get(key)!);
      paths.push({
        id: m.id,
        version: m.version,
        title: m.title,
        track,
        level: label,
        // Cards and quizzes are practised inside their topic, so only topics become steps.
        topics: steps.filter((s) => s.kind === "topic").map((s) => s.id),
        skipped: steps.filter((s) => s.kind === "lab").map((s) => s.title),
      });
    }
    let count = 0;
    for (const { metadata: m, body, materials } of docs) {
      if (m.kind !== "topic") continue;
      const parts = sources
        .map((d) => d.metadata)
        .filter((c) => "topicId" in c && c.topicId === m.id);
      // By ID, so the first card stays the first one when files are renamed.
      const first = (a: Metadata, b: Metadata) => (a.id < b.id ? -1 : 1);
      const cards = parts.filter((c) => c.kind === "vocabulary").sort(first);
      const questions = parts.filter((c) => c.kind === "quiz").sort(first);
      const labs = parts.filter((c) => c.kind === "lab");
      const [card] = cards,
        [q] = questions;
      const chinese = track === "HSK";
      const article = {
        // Keep code fences, headings and tables intact. The reader disables raw HTML, links and images.
        reading: knowledge ? body.slice(body.indexOf("\n") + 1).trim() : materials.lesson ?? reading(body),
        academic: materials.academic,
        general: materials.general,
      };
      const passages: Passage[] = [];
      for (const [branch, body] of [
        ["lesson", article.reading],
        ["academic", article.academic],
        ["general", article.general],
      ] as const) {
        const lines = body && !knowledge && track !== "FIFO" ? extractLines(body, chinese) : [];
        // The sentences of the cards are the only ones with a checked translation.
        for (const own of branch === "lesson" && !knowledge && track !== "FIFO" ? cards : []) {
          const line = lines.find((l) => l.text === own.context);
          if (line) line.vi = own["x-translation"];
          else lines.push({ text: own.context, vi: own["x-translation"] });
        }
        if (lines.length) passages.push({ branch, lines });
      }
      const revision = createHash("sha256")
        .update(JSON.stringify([m.id, m.version, m.title, article]))
        .digest("hex");
      entries.push({
        lesson: {
          item: {
            id: m.id,
            title: m.title,
            version: m.version,
            revision,
            track,
            level: knowledge ? (m["x-subject"] ?? label) : label,
            ...(knowledge && { color: m["x-color"], difficulty: m.level, draft: m.status === "draft" }),
            number: ++count,
            minutes: m.minutes,
            keyword: m["x-keyword"] ?? card?.term ?? "",
            quiz: !!q,
            cardId: card?.id,
            // Nothing is added to a lesson with one card and one question, so its catalog stays the same.
            ...(cards.length > 1 && { cardIds: cards.map((c) => c.id), terms: cards.map((c) => c.term) }),
            ...(questions.length > 1 && { questionCount: questions.length }),
            ...skillsOf(cards.map(face), questions.map(ask)),
            prerequisites: m.prerequisites,
            tags: m.tags,
            labs: labs.map((l) => ({
              id: l.id,
              title: l.title,
              minutes: l.minutes,
            })),
            lines: passages.reduce((n, p) => n + p.lines.length, 0),
          },
          ...article,
          source: m.source,
          reviewedAt: m.reviewedAt,
          labs: labs.map(({ id, version, title, minutes, steps, checks }) => ({
            id,
            version,
            title,
            minutes,
            steps,
            checks,
          })),
          passages,
          sheet: !!materials.answers,
          card: card && face(card),
          question: q && ask(q),
          ...(cards.length > 1 && { cards: cards.map(face) }),
          ...(questions.length > 1 && { questions: questions.map(ask) }),
        },
        key: q && { answer: q.answer, explanation: q.explanation },
        ...(questions.length > 1 && {
          keys: Object.fromEntries(questions.map((x) => [x.id, { answer: x.answer, explanation: x.explanation }])),
        }),
        sheet: materials.answers,
      });
    }
  }
  const digest = createHash("sha256")
    .update(JSON.stringify({ entries, paths }))
    .digest("hex");
  return { digest, entries, paths };
}

// Everything at once, for the demo and the tests. Stops at the first problem.
export function compile(root: string, demo: boolean): Catalog {
  const { sources, issues } = scan(root, listScopes(root, demo));
  const active = sources.filter(
    ({ metadata: { status } }) => status === "published" || (demo && status === "draft"),
  );
  const [first] = [...issues, ...checkLinks(active)];
  if (first) throw Error(describeIssue(first));
  return buildCatalog(active);
}
