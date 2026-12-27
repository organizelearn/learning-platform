/**
 * Gemini AI cục bộ (API key lưu trên máy người dùng, không gửi lên Study Hub hay vào file backup):
 * - Phân loại từ vào nhóm chủ đề;
 * - Ước lượng CEFR;
 * - Giải thích sâu từ vựng (nghĩa, cách dùng, collocations, họ từ, từ dễ nhầm, lỗi người Việt, mẹo nhớ).
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-flash-latest",
] as const;
const BATCH_SIZE = 40;
const TIMEOUT_MS = 20_000;
const ROUNDS = 2;
const RETRY_DELAY_MS = 2_000;
const NONE = "none";

let preferredModel: string | null = null;
export function resetGeminiState(): void {
  preferredModel = null;
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export interface AiTopicOption {
  key: string;
  label: string;
}

export interface AiWord {
  word: string;
  meaningVi: string;
  definitions?: readonly string[];
}

export interface GeminiOptions {
  apiKey: string;
  signal?: AbortSignal;
  fetch?: FetchFn;
  models?: readonly string[];
  sleep?: (ms: number) => Promise<void>;
}

export type GeminiErrorKind = "auth" | "quota" | "unavailable" | "bad-response";

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly kind: GeminiErrorKind,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

export function geminiErrorMessage(e: unknown): string {
  if (e instanceof GeminiError) {
    switch (e.kind) {
      case "auth":
        return "Gemini API key không hợp lệ hoặc không có quyền — kiểm tra lại trong Cài đặt.";
      case "quota":
        return "Đã hết hạn mức Gemini (quota) — thử lại sau.";
      case "unavailable":
        return "Gemini đang quá tải hoặc không kết nối được — thử lại sau.";
      default:
        return "Gemini trả về kết quả không đọc được.";
    }
  }
  return e instanceof Error ? e.message : String(e);
}

async function callModel(model: string, body: unknown, opts: GeminiOptions): Promise<string> {
  const f: FetchFn = opts.fetch ?? ((u, init) => fetch(u, init));
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await f(`${ENDPOINT}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": opts.apiKey },
      body: JSON.stringify(body),
      signal: opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout,
    });
  } catch (e) {
    if (opts.signal?.aborted) throw e;
    throw new GeminiError("network", "unavailable");
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    const text = await res.text().catch(() => "");
    if (res.status !== 400 || /API[_ ]KEY|api key|PERMISSION|UNAUTHENTICATED/i.test(text)) {
      throw new GeminiError("auth", "auth");
    }
    throw new GeminiError(`bad request: ${text.slice(0, 200)}`, "bad-response");
  }
  if (res.status === 429) throw new GeminiError("quota", "quota");
  if (res.status === 404 || res.status >= 500) throw new GeminiError(`HTTP ${res.status}`, "unavailable");
  if (!res.ok) throw new GeminiError(`HTTP ${res.status}`, "bad-response");
  const data = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  } | null;
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new GeminiError("empty", "bad-response");
  return text;
}

const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });

async function generate(body: unknown, opts: GeminiOptions): Promise<string> {
  const base = opts.models ?? GEMINI_MODELS;
  const order =
    preferredModel && base.includes(preferredModel)
      ? [preferredModel, ...base.filter((m) => m !== preferredModel)]
      : [...base];
  const sleep = opts.sleep ?? ((ms: number) => defaultSleep(ms, opts.signal));
  let last: unknown = null;
  for (let round = 0; round < ROUNDS; round++) {
    if (round > 0) {
      await sleep(RETRY_DELAY_MS * round);
      if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    }
    for (const model of order) {
      try {
        const text = await callModel(model, body, opts);
        preferredModel = model;
        return text;
      } catch (e) {
        if (opts.signal?.aborted || (e instanceof GeminiError && e.kind === "auth")) throw e;
        last = e;
      }
    }
  }
  throw last ?? new GeminiError("no model", "unavailable");
}

export async function classifyWithGemini(
  words: readonly AiWord[],
  topics: readonly AiTopicOption[],
  opts: GeminiOptions,
): Promise<(string | null)[]> {
  if (!opts.apiKey.trim()) throw new GeminiError("no key", "auth");
  if (!words.length || !topics.length) return words.map(() => null);
  const ids = topics.map((_, i) => `t${i}`);
  const topicList = topics.map((t, i) => `${ids[i]}: ${t.label}`).join("\n");
  const out: (string | null)[] = [];
  for (let start = 0; start < words.length; start += BATCH_SIZE) {
    const batch = words.slice(start, start + BATCH_SIZE);
    const body = {
      systemInstruction: {
        parts: [
          {
            text:
              "You sort English vocabulary (with Vietnamese meanings) into learning topics. " +
              "For each word pick the single topic id that best fits its meaning. " +
              `Use "${NONE}" only when no topic is a reasonable fit. Topics:\n${topicList}`,
          },
        ],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: JSON.stringify(
                batch.map((w, i) => ({
                  i,
                  word: w.word,
                  meaning: w.meaningVi,
                  ...(w.definitions?.length ? { definitions: w.definitions.slice(0, 2) } : {}),
                })),
              ),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: { i: { type: "INTEGER" }, topic: { type: "STRING", enum: [...ids, NONE] } },
            required: ["i", "topic"],
          },
        },
      },
    };
    const text = await generate(body, { ...opts, apiKey: opts.apiKey.trim() });
    let arr: unknown;
    try {
      arr = JSON.parse(text);
    } catch {
      throw new GeminiError("json", "bad-response");
    }
    if (!Array.isArray(arr)) throw new GeminiError("not array", "bad-response");
    const res: (string | null)[] = Array.from({ length: batch.length }, () => null);
    for (const item of arr as { i?: unknown; topic?: unknown }[]) {
      const i = typeof item?.i === "number" ? item.i : -1;
      const m = typeof item?.topic === "string" ? /^t(\d+)$/.exec(item.topic) : null;
      if (i < 0 || i >= batch.length || !m) continue;
      const t = topics[Number(m[1])];
      if (t) res[i] = t.key;
    }
    out.push(...res);
  }
  return out;
}

export async function testGeminiKey(apiKey: string, fetchFn?: FetchFn): Promise<void> {
  const r = await classifyWithGemini(
    [{ word: "verdict", meaningVi: "phán quyết" }],
    [
      { key: "law", label: "Law & society" },
      { key: "food", label: "Food & drink" },
    ],
    { apiKey, fetch: fetchFn },
  );
  if (r.length !== 1) throw new GeminiError("test", "bad-response");
}

export interface AiExplanation {
  senses: { pos: string; meaningVi: string; explanationVi: string; example: string; exampleVi: string }[];
  usage: string;
  collocations: { en: string; vi: string }[];
  family: { word: string; pos: string; meaningVi: string }[];
  confusables: { word: string; differenceVi: string }[];
  mistakes: string[];
  mnemonic: string;
}

export interface ExplainInput {
  word: string;
  pos?: string;
  meaningVi?: string;
  definitions?: readonly string[];
}

const STR = { type: "STRING" } as const;
const EXPLAIN_SCHEMA = {
  type: "OBJECT",
  properties: {
    senses: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { pos: STR, meaningVi: STR, explanationVi: STR, example: STR, exampleVi: STR },
        required: ["pos", "meaningVi", "explanationVi", "example", "exampleVi"],
      },
    },
    usage: STR,
    collocations: { type: "ARRAY", items: { type: "OBJECT", properties: { en: STR, vi: STR }, required: ["en", "vi"] } },
    family: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { word: STR, pos: STR, meaningVi: STR }, required: ["word", "pos", "meaningVi"] },
    },
    confusables: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { word: STR, differenceVi: STR }, required: ["word", "differenceVi"] },
    },
    mistakes: { type: "ARRAY", items: STR },
    mnemonic: STR,
  },
  required: ["senses", "usage", "collocations", "family", "confusables", "mistakes", "mnemonic"],
};

const clip = (v: unknown, max = 400): string =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";

function objects<T>(v: unknown, max: number, pick: (o: Record<string, unknown>) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const r = pick(item as Record<string, unknown>);
    if (r) out.push(r);
    if (out.length >= max) break;
  }
  return out;
}

export function parseExplanation(text: string): AiExplanation {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    throw new GeminiError("json", "bad-response");
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) throw new GeminiError("not object", "bad-response");
  const d = o as Record<string, unknown>;
  const res: AiExplanation = {
    senses: objects(d.senses, 4, (s) => {
      const meaningVi = clip(s.meaningVi, 120);
      return meaningVi
        ? {
            pos: clip(s.pos, 20),
            meaningVi,
            explanationVi: clip(s.explanationVi),
            example: clip(s.example, 200),
            exampleVi: clip(s.exampleVi, 200),
          }
        : null;
    }),
    usage: clip(d.usage),
    collocations: objects(d.collocations, 8, (c) => {
      const en = clip(c.en, 80);
      return en ? { en, vi: clip(c.vi, 120) } : null;
    }),
    family: objects(d.family, 8, (f) => {
      const word = clip(f.word, 40);
      return word ? { word, pos: clip(f.pos, 20), meaningVi: clip(f.meaningVi, 120) } : null;
    }),
    confusables: objects(d.confusables, 4, (c) => {
      const word = clip(c.word, 40);
      const differenceVi = clip(c.differenceVi);
      return word && differenceVi ? { word, differenceVi } : null;
    }),
    mistakes: (Array.isArray(d.mistakes) ? d.mistakes : []).map((m) => clip(m)).filter(Boolean).slice(0, 4),
    mnemonic: clip(d.mnemonic),
  };
  if (!res.senses.length) throw new GeminiError("no senses", "bad-response");
  return res;
}

const explainCache = new Map<string, AiExplanation>();
export function clearExplainCache(): void {
  explainCache.clear();
}

export async function explainWordWithGemini(input: ExplainInput, opts: GeminiOptions): Promise<AiExplanation> {
  if (!opts.apiKey.trim()) throw new GeminiError("no key", "auth");
  const key = input.word.trim().toLowerCase();
  const hit = explainCache.get(key);
  if (hit) return hit;
  const body = {
    systemInstruction: {
      parts: [
        {
          text:
            "You are an English teacher for Vietnamese learners (TOEIC / IELTS). Explain the given English word so the learner " +
            "truly understands and remembers it. Write every explanation in natural Vietnamese; keep example sentences in English " +
            'with a Vietnamese translation. Give the 1-4 most common senses (most common first), the key grammar pattern(s) in "usage", ' +
            "3-6 common collocations, the word family (other parts of speech), 1-3 easily confused words with the difference, " +
            "1-3 typical mistakes Vietnamese learners make, and one short memorable mnemonic. Use short part-of-speech labels (n, v, adj, adv, phr).",
        },
      ],
    },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: JSON.stringify({
              word: input.word.trim(),
              ...(input.pos ? { pos: input.pos } : {}),
              ...(input.meaningVi?.trim() ? { meaning: input.meaningVi.trim() } : {}),
              ...(input.definitions?.length ? { definitions: input.definitions.slice(0, 2) } : {}),
            }),
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.3, responseMimeType: "application/json", responseSchema: EXPLAIN_SCHEMA },
  };
  const res = parseExplanation(await generate(body, { ...opts, apiKey: opts.apiKey.trim() }));
  explainCache.set(key, res);
  return res;
}
