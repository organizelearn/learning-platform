import { lemmaCandidates } from "./extract";

/**
 * Chủ đề theo WordNet 3.1 (offline): ~70 nghìn từ / cụm 2 chữ → id chủ đề mẫu (classify.ts).
 * Tải lười từ `/study-data/wordnet-topics.json` trên web hoặc qua loader tùy chọn trên Electron/test.
 */
export type WordnetTopics = ReadonlyMap<string, string>;

export interface WordnetFile {
  c: string[];
  w: Record<string, number>;
}

export function parseWordnetFile(data: WordnetFile): WordnetTopics {
  const m = new Map<string, string>();
  for (const [word, i] of Object.entries(data.w)) {
    const t = data.c[i];
    if (t) m.set(word, t);
  }
  return m;
}

let loading: Promise<WordnetTopics> | null = null;

/** Tải một lần từ `/study-data/wordnet-topics.json` (hoặc loader tùy chỉnh trên desktop). */
export function loadWordnetTopics(
  loader?: () => Promise<WordnetFile>,
): Promise<WordnetTopics> {
  if (!loading) {
    const run = loader
      ? loader()
      : fetch("/study-data/wordnet-topics.json").then((r) => {
          if (!r.ok) throw new Error("Không tải được WordNet.");
          return r.json() as Promise<WordnetFile>;
        });
    loading = run.then(parseWordnetFile);
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

export interface WordnetHit {
  topic: string;
  exact: boolean;
}

/** Chủ đề của từ: nguyên dạng → dạng gốc (số nhiều, -ed, -ing) → chữ cuối của cụm nhiều chữ. */
export function wordnetTopicOf(map: WordnetTopics, word: string): WordnetHit | null {
  const w = word.trim().toLowerCase().replace(/\s+/g, " ");
  if (!w) return null;
  const direct = map.get(w);
  if (direct) return { topic: direct, exact: true };
  const parts = w.split(" ");
  if (parts.length === 1 || parts.length === 2) {
    const head = parts.slice(0, -1).join(" ");
    for (const base of lemmaCandidates(parts[parts.length - 1])) {
      const t = map.get(head ? `${head} ${base}` : base);
      if (t) return { topic: t, exact: true };
    }
  }
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    for (const cand of [last, ...lemmaCandidates(last)]) {
      const t = map.get(cand);
      if (t) return { topic: t, exact: false };
    }
  }
  return null;
}
