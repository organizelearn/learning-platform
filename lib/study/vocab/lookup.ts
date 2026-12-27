import { lookupBuiltInWord, lookupExamWord } from "../packs";
import { termPattern } from "../types";
import { lemmaCandidates } from "./extract";

/**
 * Tự điền thông tin cho từ tiếng Anh khi nhập hoặc tra nhanh:
 * 1. Kho offline có sẵn (360 từ cơ bản + 1.356 từ TOEIC/IELTS/Idioms);
 * 2. dictionaryapi.dev — IPA (ưu tiên US), loại từ, câu ví dụ, đồng/trái nghĩa, file audio thật US/UK;
 * 3. MyMemory — nghĩa tiếng Việt (miễn phí, không cần key, có hạn mức mỗi ngày).
 */
export const DICT_URL = "https://api.dictionaryapi.dev/api/v2/entries/en/";
export const TRANSLATE_URL = "https://api.mymemory.translated.net/get";

export class QuotaError extends Error {
  constructor() {
    super("Hết lượt dịch miễn phí hôm nay.");
    this.name = "QuotaError";
  }
}

export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NetworkError";
  }
}

type FetchFn = (url: string, init?: { signal?: AbortSignal }) => Promise<Response>;

export interface LookupOptions {
  fetch?: FetchFn;
  signal?: AbortSignal;
}

export interface DictSense {
  pos: string;
  definitions: { definition: string; example?: string }[];
  synonyms: string[];
  antonyms: string[];
}

export interface DictEntry {
  word: string;
  ipa: string;
  partOfSpeech: string;
  example: string;
  definitions: string[];
  senses: DictSense[];
  audio: { us?: string; uk?: string };
}

export interface LookupRow {
  term: string;
  meaning: string;
  pronunciation?: string;
  partOfSpeech?: string;
  emoji?: string;
  context?: string;
  contextVi?: string;
  cefr?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
}

export function isAbort(e: unknown): boolean {
  return (e as { name?: string } | null)?.name === "AbortError";
}

const FETCH_TIMEOUT_MS = 10_000;

async function getJson(url: string, opts: LookupOptions): Promise<{ status: number; data: unknown }> {
  const f: FetchFn = opts.fetch ?? ((u, init) => fetch(u, init));
  let res: Response;
  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  try {
    res = await f(url, { signal: opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout });
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new NetworkError("Không kết nối được máy chủ.");
  }
  if (res.status === 404 || res.status === 403 || res.status === 429) return { status: res.status, data: null };
  if (!res.ok) throw new NetworkError(`Máy chủ báo lỗi ${res.status}.`);
  try {
    return { status: res.status, data: await res.json() };
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new NetworkError("Phản hồi không hợp lệ.");
  }
}

const POS_MAP: Record<string, string> = {
  noun: "n",
  verb: "v",
  adjective: "adj",
  adverb: "adv",
  preposition: "prep",
  pronoun: "pron",
  conjunction: "conj",
};

interface ApiEntry {
  word?: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech?: string;
    definitions?: { definition?: string; example?: string; synonyms?: string[]; antonyms?: string[] }[];
    synonyms?: string[];
    antonyms?: string[];
  }[];
}

function uniqueWords(list: readonly (string | undefined)[], exclude: string, max = 8): string[] {
  const seen = new Set([exclude.toLowerCase()]);
  const out: string[] = [];
  for (const raw of list) {
    const s = raw?.trim();
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

function parseSenses(meanings: NonNullable<ApiEntry["meanings"]>, word: string): DictSense[] {
  const byPos = new Map<string, DictSense & { raw: { syn: string[]; ant: string[] } }>();
  for (const m of meanings) {
    const name = m.partOfSpeech?.trim().toLowerCase() ?? "";
    const pos = POS_MAP[name] ?? name;
    let s = byPos.get(pos);
    if (!s) byPos.set(pos, (s = { pos, definitions: [], synonyms: [], antonyms: [], raw: { syn: [], ant: [] } }));
    for (const d of m.definitions ?? []) {
      const definition = d.definition?.trim();
      if (definition && s.definitions.length < 4) {
        const example = d.example?.trim();
        s.definitions.push(example ? { definition, example } : { definition });
      }
      s.raw.syn.push(...(d.synonyms ?? []));
      s.raw.ant.push(...(d.antonyms ?? []));
    }
    s.raw.syn.push(...(m.synonyms ?? []));
    s.raw.ant.push(...(m.antonyms ?? []));
  }
  return [...byPos.values()]
    .map(({ raw, ...s }) => ({
      ...s,
      synonyms: uniqueWords(raw.syn, word),
      antonyms: uniqueWords(raw.ant, word),
    }))
    .filter((s) => s.definitions.length > 0);
}

export function parseDictionary(data: unknown, fallbackWord: string): DictEntry | null {
  const entries = (Array.isArray(data) ? data : []) as ApiEntry[];
  if (entries.length === 0) return null;
  const word = entries[0].word?.trim() || fallbackWord;
  const phonetics = entries.flatMap((e) => e.phonetics ?? []).filter((p) => p.text?.trim());
  let ipa =
    phonetics.find((p) => /-us\.mp3$/i.test(p.audio ?? ""))?.text ??
    entries.find((e) => e.phonetic?.trim())?.phonetic ??
    phonetics[0]?.text ??
    "";
  ipa = ipa.trim();
  if (ipa && !/^[/[]/.test(ipa)) ipa = `/${ipa}/`;
  const meanings = entries.flatMap((e) => e.meanings ?? []);
  let partOfSpeech = "";
  for (const m of meanings) {
    const pos = POS_MAP[m.partOfSpeech?.toLowerCase() ?? ""];
    if (pos) {
      partOfSpeech = pos;
      break;
    }
  }
  if (!partOfSpeech && /\s/.test(word)) partOfSpeech = "phr";
  const defs = meanings.flatMap((m) => m.definitions ?? []);
  const pat = termPattern(word);
  const example = defs.map((d) => d.example?.trim() ?? "").find((ex) => ex && pat.test(ex)) ?? "";
  const definitions = defs
    .map((d) => d.definition?.trim() ?? "")
    .filter(Boolean)
    .slice(0, 5);
  const audios = entries.flatMap((e) => e.phonetics ?? []).map((p) => p.audio?.trim() ?? "");
  const audio: DictEntry["audio"] = {};
  const us = audios.find((a) => /-us\.mp3$/i.test(a));
  const uk = audios.find((a) => /-uk\.mp3$/i.test(a));
  if (us) audio.us = us;
  if (uk) audio.uk = uk;
  return { word, ipa, partOfSpeech, example, definitions, senses: parseSenses(meanings, word), audio };
}

export async function lookupDictionary(word: string, opts: LookupOptions = {}): Promise<DictEntry | null> {
  const w = word.trim().toLowerCase();
  const lemmas = /\s/.test(w) ? [] : lemmaCandidates(w);
  const tries = [w, ...lemmas].slice(0, 4);
  let inflected: DictEntry | null = null;
  for (const t of tries) {
    const { status, data } = await getJson(DICT_URL + encodeURIComponent(t), opts);
    if (status === 403 || status === 429) throw new NetworkError("Từ điển đang giới hạn số lần tra, hãy thử lại sau.");
    if (status === 404) continue;
    const entry = parseDictionary(data, t);
    if (!entry) continue;
    if (t === w && !entry.ipa && lemmas.length > 0) {
      inflected = entry;
      continue;
    }
    return inflected?.partOfSpeech ? { ...entry, partOfSpeech: inflected.partOfSpeech } : entry;
  }
  return inflected;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function cleanTranslation(source: string, raw: string, allowSame = false): string {
  let t = decodeEntities(raw).normalize("NFC").trim().replace(/[.。]+$/, "").trim();
  if (!t || (!allowSame && t.toLowerCase() === source.trim().toLowerCase())) return "";
  if (source === source.toLowerCase()) {
    t = t === t.toUpperCase() ? t.toLowerCase() : t.charAt(0).toLowerCase() + t.slice(1);
  }
  return t;
}

interface MyMemoryResponse {
  responseData?: { translatedText?: string };
  responseStatus?: number | string;
  quotaFinished?: boolean;
}

export async function translateVi(
  text: string,
  opts: LookupOptions & { allowSame?: boolean } = {},
): Promise<string> {
  const url = `${TRANSLATE_URL}?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent("en|vi")}`;
  const { status, data } = await getJson(url, opts);
  if (status === 403 || status === 429) throw new QuotaError();
  const d = (data ?? {}) as MyMemoryResponse;
  const translated = d.responseData?.translatedText ?? "";
  const code = Number(d.responseStatus);
  if (d.quotaFinished || code === 403 || code === 429 || /MYMEMORY WARNING/i.test(translated)) throw new QuotaError();
  if (code !== 200) return "";
  return cleanTranslation(text, translated, opts.allowSame);
}

export type FillStatus = "builtin" | "online" | "notfound" | "error";

export interface FillResult {
  index: number;
  status: FillStatus;
  patch: Partial<LookupRow>;
  definitions?: string[];
  entry?: DictEntry;
}

export interface AutofillOptions extends LookupOptions {
  concurrency?: number;
  onResult?: (r: FillResult) => void;
}

export interface AutofillSummary {
  quota: boolean;
  networkErrors: number;
  aborted: boolean;
}

export function needsLookup(row: Pick<LookupRow, "term" | "meaning" | "pronunciation">): boolean {
  return !!row.term.trim() && (!row.meaning.trim() || !(row.pronunciation ?? "").trim());
}

function onlyEmpty(row: LookupRow, data: Partial<LookupRow>): Partial<LookupRow> {
  const patch: Partial<LookupRow> = {};
  for (const k of ["meaning", "pronunciation", "partOfSpeech", "emoji", "context", "contextVi"] as const) {
    const v = data[k]?.trim();
    if (v && !(row[k] ?? "").trim()) patch[k] = v;
  }
  if (data.cefr && !row.cefr) patch.cefr = data.cefr;
  return patch;
}

const dictCache = new Map<string, DictEntry | null>();
const transCache = new Map<string, string>();

export function clearLookupCache(): void {
  dictCache.clear();
  transCache.clear();
}

export async function lookupDictionaryCached(word: string, opts: LookupOptions = {}): Promise<DictEntry | null> {
  const key = word.trim().toLowerCase();
  if (dictCache.has(key)) return dictCache.get(key)!;
  const entry = await lookupDictionary(word, opts);
  dictCache.set(key, entry);
  return entry;
}

function offlineEntry(word: string): { patch: Partial<LookupRow>; definitions?: string[] } | null {
  const b = lookupBuiltInWord(word);
  if (b) {
    return {
      patch: {
        meaning: b.meaningVi,
        pronunciation: b.ipa,
        partOfSpeech: b.partOfSpeech,
        emoji: b.emoji,
        context: b.example,
        contextVi: b.exampleVi,
      },
      ...(b.definition ? { definitions: [b.definition] } : {}),
    };
  }
  const ex = lookupExamWord(word);
  if (ex) {
    return {
      patch: {
        meaning: ex.meaningVi,
        pronunciation: ex.ipa,
        partOfSpeech: ex.pos,
        context: ex.example,
        contextVi: ex.exampleVi,
        cefr: ex.cefr,
      },
      ...(ex.definition ? { definitions: [ex.definition] } : {}),
    };
  }
  return null;
}

interface FillState {
  quota: boolean;
  networkErrors: number;
}

async function fillOne(row: LookupRow, state: FillState, opts: LookupOptions): Promise<Omit<FillResult, "index">> {
  const word = row.term.trim();
  const off = offlineEntry(word);
  if (off) return { status: "builtin", patch: onlyEmpty(row, off.patch), definitions: off.definitions };

  let failed = false;
  let entry: DictEntry | null = null;
  const key = word.toLowerCase();
  try {
    entry = await lookupDictionaryCached(word, opts);
  } catch (e) {
    if (isAbort(e)) throw e;
    failed = true;
  }

  const head = entry && entry.word.toLowerCase() !== key && !row.meaning.trim() ? entry.word : null;
  const headOff = head ? offlineEntry(head) : null;
  if (head && headOff) {
    return {
      status: "builtin",
      patch: { term: head, ...onlyEmpty(row, headOff.patch) },
      definitions: headOff.definitions,
      ...(entry ? { entry } : {}),
    };
  }

  let meaning = row.meaning.trim();
  if (!meaning && !state.quota) {
    const source = head ?? word;
    const tkey = source.toLowerCase();
    try {
      let t = transCache.get(tkey);
      if (t === undefined) {
        t = await translateVi(source, { ...opts, allowSame: true });
        transCache.set(tkey, t);
      }
      meaning = !entry && t.toLowerCase() === source.toLowerCase() ? "" : t;
    } catch (e) {
      if (isAbort(e)) throw e;
      if (e instanceof QuotaError) state.quota = true;
      else failed = true;
    }
  }

  if (failed) state.networkErrors++;
  const patch = onlyEmpty(row, {
    meaning,
    pronunciation: entry?.ipa,
    partOfSpeech: entry?.partOfSpeech || (/\s/.test(word) ? "phr" : ""),
    context: entry?.example,
  });
  if (head) patch.term = head;
  const found = !!entry || !!meaning;
  return {
    status: found ? "online" : failed ? "error" : "notfound",
    patch,
    ...(entry?.definitions.length ? { definitions: entry.definitions } : {}),
    ...(entry ? { entry } : {}),
  };
}

export async function autofillRows(
  rows: readonly LookupRow[],
  opts: AutofillOptions = {},
): Promise<AutofillSummary> {
  const state: FillState = { quota: false, networkErrors: 0 };
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < rows.length) {
      if (opts.signal?.aborted) return;
      const index = next++;
      let result: Omit<FillResult, "index">;
      try {
        result = await fillOne(rows[index], state, opts);
      } catch (e) {
        if (isAbort(e)) return;
        state.networkErrors++;
        result = { status: "error", patch: {} };
      }
      if (opts.signal?.aborted) return;
      opts.onResult?.({ index, ...result });
    }
  };
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(opts.concurrency ?? 3, rows.length)) }, worker),
  );
  return { ...state, aborted: !!opts.signal?.aborted };
}
