import { createRoot } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { lookupBuiltInWord, lookupCefr, lookupExamWord } from "../../lib/study/packs";
import {
  buildGroupClassifier,
  FALLBACK_GROUP,
  reasonLabel,
} from "../../lib/study/vocab/classify";
import {
  explainWordWithGemini,
  geminiErrorMessage,
  type AiExplanation,
} from "../../lib/study/vocab/gemini";
import {
  autofillRows,
  isAbort,
  lookupDictionaryCached,
  type DictEntry,
  type LookupRow,
} from "../../lib/study/vocab/lookup";
import {
  parseWordnetFile,
  type WordnetFile,
  type WordnetTopics,
} from "../../lib/study/vocab/wordnet";
import type { Saved, Word } from "../../lib/study/words";

type QuickConfig = { geminiApiKey: string; speechRate: number };
type QuickBridge = {
  getText: () => Promise<string>;
  onText: (cb: (text: string) => void) => () => void;
  hide: () => Promise<void>;
  openStudy: (hash?: string) => Promise<void>;
  getConfig: () => Promise<QuickConfig>;
  setConfig: (patch: Partial<QuickConfig>) => Promise<QuickConfig>;
  getNotebook: () => Promise<{ ok: boolean; words?: Saved<Word>[]; error?: string }>;
  saveWord: (word: Word) => Promise<{ ok: boolean; error?: string }>;
  saveNote: (note: { title: string; body: string; tags: string[] }) => Promise<{ ok: boolean; error?: string }>;
  getWordnet: () => Promise<WordnetFile | null>;
};

const api = (window as unknown as { quickApi: QuickBridge }).quickApi;
const CUSTOM_GROUP = "__custom__";

function pickTerm(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "")
    .slice(0, 80);
}

function speakWord(text: string, rate = 0.95) {
  if (!window.speechSynthesis || !text.trim()) return;
  const u = new SpeechSynthesisUtterance(text);
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("en"));
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else {
    u.lang = "en-US";
  }
  u.rate = rate;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function QuickPopup() {
  const [term, setTerm] = useState("");
  const [row, setRow] = useState<LookupRow>({ term: "", meaning: "" });
  const [definitions, setDefinitions] = useState<string[]>([]);
  const [dict, setDict] = useState<DictEntry | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "notfound" | "offline">("idle");
  const [myWords, setMyWords] = useState<Saved<Word>[]>([]);
  const [notebookOnline, setNotebookOnline] = useState(false);
  const [wordnet, setWordnet] = useState<WordnetTopics>();
  const [config, setConfig] = useState<QuickConfig>({ geminiApiKey: "", speechRate: 0.95 });
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [keyDraft, setKeyDraft] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [customGroup, setCustomGroup] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedGroup, setSavedGroup] = useState("");
  const [saveError, setSaveError] = useState("");
  const [ai, setAi] = useState<AiExplanation | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteBody, setNoteBody] = useState("");
  const [noteMsg, setNoteMsg] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadNotebook = () => {
    void api.getNotebook().then((r) => {
      setNotebookOnline(r.ok);
      if (r.ok && r.words) setMyWords(r.words);
    });
  };

  useEffect(() => {
    void api.getConfig().then((c) => {
      setConfig(c);
      setKeyDraft(c.geminiApiKey);
    });
    void api.getWordnet().then((raw) => {
      if (raw) setWordnet(parseWordnetFile(raw));
    });
    loadNotebook();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void api.hide();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      abortRef.current?.abort();
    };
  }, []);

  const existing = useMemo(() => {
    const q = row.term.trim().toLowerCase();
    if (!q) return [];
    return myWords.filter((w) => w.value.term.trim().toLowerCase() === q);
  }, [myWords, row.term]);

  const examEntry = useMemo(
    () => (row.term ? lookupExamWord(row.term) : undefined),
    [row.term],
  );
  const builtinEntry = useMemo(
    () => (row.term ? lookupBuiltInWord(row.term) : undefined),
    [row.term],
  );

  const existingGroups = useMemo(
    () => [...new Set(myWords.map((w) => w.value.group?.trim() ?? "").filter(Boolean))],
    [myWords],
  );
  const classifier = useMemo(
    () =>
      buildGroupClassifier({
        existingGroups,
        fallback: FALLBACK_GROUP,
        wordnet,
      }),
    [existingGroups, wordnet],
  );
  const suggestion = useMemo(
    () =>
      row.term
        ? classifier.suggest({
            word: row.term,
            meaningVi: row.meaning,
            example: row.context,
            definitions,
          })
        : null,
    [classifier, row.term, row.meaning, row.context, definitions],
  );
  const groupOptions = useMemo(() => classifier.allOptions(), [classifier]);

  const activeGroup =
    selectedGroup === CUSTOM_GROUP
      ? customGroup.trim()
      : selectedGroup || suggestion?.group || FALLBACK_GROUP;

  async function lookup(raw: string) {
    abortRef.current?.abort();
    const word = pickTerm(raw);
    setTerm(word || raw);
    setSavedGroup("");
    setSaveError("");
    setSelectedGroup("");
    setCustomGroup("");
    setDefinitions([]);
    setDict(null);
    setAi(null);
    setAiError("");
    setNoteOpen(false);
    setNoteMsg("");
    loadNotebook();
    if (!word) {
      setRow({ term: "", meaning: "" });
      setStatus("idle");
      return;
    }
    const base: LookupRow = { term: word, meaning: "", cefr: lookupCefr(word) };
    setRow(base);
    setStatus("loading");
    const ac = new AbortController();
    abortRef.current = ac;
    const out: { row: LookupRow; status: "done" | "notfound" | "offline"; entry?: DictEntry } = {
      row: base,
      status: "notfound",
    };
    try {
      const summary = await autofillRows([base], {
        signal: ac.signal,
        onResult: (r) => {
          out.row = { ...base, ...r.patch };
          out.entry = r.entry;
          if (r.definitions) setDefinitions(r.definitions);
          out.status =
            r.status === "builtin" || r.status === "online"
              ? "done"
              : r.status === "error"
                ? "offline"
                : "notfound";
        },
      });
      if (summary.aborted) return;
      if (summary.networkErrors > 0 && out.status !== "done") out.status = "offline";
    } catch (e) {
      if (isAbort(e)) return;
      out.status = "offline";
    }
    setRow(out.row);
    setStatus(out.status);
    if (out.entry) {
      setDict(out.entry);
    } else if (out.status === "done") {
      // Background dictionary fetch to enrich US/UK real audio & English senses
      void lookupDictionaryCached(out.row.term, { signal: ac.signal })
        .then((e) => {
          if (!ac.signal.aborted && e) setDict(e);
        })
        .catch(() => undefined);
    }
  }

  useEffect(() => {
    void api.getText().then((t) => void lookup(t));
    const off = api.onText((t) => {
      void lookup(t);
      inputRef.current?.focus();
    });
    return off;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveWord() {
    if (!row.term.trim() || !row.meaning.trim() || !activeGroup) return;
    setSaving(true);
    setSaveError("");
    const res = await api.saveWord({
      lang: "en",
      term: row.term.trim(),
      meaning: row.meaning.trim(),
      pronunciation: row.pronunciation?.trim() || undefined,
      partOfSpeech: row.partOfSpeech?.trim() || undefined,
      context: row.context?.trim() || undefined,
      contextVi: row.contextVi?.trim() || undefined,
      emoji: row.emoji?.trim() || undefined,
      cefr: row.cefr ?? examEntry?.cefr ?? lookupCefr(row.term),
      group: activeGroup,
    });
    setSaving(false);
    if (res.ok) {
      setSavedGroup(activeGroup);
      loadNotebook();
    } else {
      setSaveError(res.error || "Không lưu được từ. Hãy kiểm tra Study Hub đang mở và đã đăng nhập.");
    }
  }

  async function runAi() {
    if (!row.term.trim() || !config.geminiApiKey.trim()) return;
    setAiBusy(true);
    setAiError("");
    try {
      const res = await explainWordWithGemini(
        { word: row.term, pos: row.partOfSpeech, meaningVi: row.meaning, definitions },
        { apiKey: config.geminiApiKey },
      );
      setAi(res);
    } catch (e) {
      setAiError(geminiErrorMessage(e));
    } finally {
      setAiBusy(false);
    }
  }

  async function saveQuickNote() {
    if (!noteBody.trim()) return;
    const res = await api.saveNote({
      title: `Từ: ${row.term}`,
      body: noteBody.trim(),
      tags: ["từ vựng"],
    });
    if (res.ok) {
      setNoteMsg("Đã lưu vào sổ tay Ghi chú.");
      setNoteOpen(false);
    } else {
      setNoteMsg(res.error || "Không lưu được ghi chú.");
    }
  }

  const cefr = row.cefr ?? examEntry?.cefr ?? lookupCefr(row.term);

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="drag-bar flex items-center justify-between border-b border-slate-200 px-3.5 py-2 text-sm dark:border-slate-800">
        <span className="font-semibold">⌨️ Tra nhanh · Study Hub</span>
        <div className="no-drag flex items-center gap-1">
          <button
            type="button"
            className="cursor-pointer rounded px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => void api.openStudy(`#tra=${encodeURIComponent(row.term || term)}`)}
            title="Mở trong Study Hub"
          >
            Mở app ↗
          </button>
          <button
            type="button"
            className="cursor-pointer rounded px-2 py-0.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => void api.hide()}
            title="Đóng (Esc)"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(term);
          }}
        >
          <input
            ref={inputRef}
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Copy từ tiếng Anh rồi nhấn phím tắt, hoặc gõ…"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Tra
          </button>
          {row.term && (
            <button
              type="button"
              className="cursor-pointer rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              title="Ghi chú nhanh"
              onClick={() => {
                setNoteBody(
                  `[[${row.term}]] — ${row.meaning}${row.context ? `\n\n> ${row.context}` : ""}\n`,
                );
                setNoteOpen((v) => !v);
              }}
            >
              🗒️
            </button>
          )}
        </form>

        {noteOpen && (
          <div className="mt-2.5 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
            <textarea
              rows={3}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              className="w-full rounded border border-slate-300 p-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="mt-1.5 flex justify-end gap-1.5">
              <button
                type="button"
                className="cursor-pointer rounded border border-slate-300 px-2.5 py-1 text-xs"
                onClick={() => setNoteOpen(false)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="cursor-pointer rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white"
                onClick={() => void saveQuickNote()}
              >
                Lưu ghi chú
              </button>
            </div>
          </div>
        )}
        {noteMsg && <p className="mt-1.5 text-xs text-emerald-600">{noteMsg}</p>}

        {status === "idle" && (
          <p className="mt-8 text-center text-sm text-slate-500">
            Bôi đen từ tiếng Anh ở bất kỳ ứng dụng nào, nhấn <b>Ctrl+C</b> rồi bấm phím tắt tra nhanh.
          </p>
        )}
        {status === "loading" && (
          <p className="mt-6 text-center text-sm text-slate-500">Đang tra “{row.term}”…</p>
        )}

        {(status === "done" || status === "notfound" || status === "offline") && (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-baseline gap-2">
              {row.emoji && <span className="text-xl">{row.emoji}</span>}
              <span className="text-2xl font-bold">{row.term}</span>
              {row.pronunciation && <span className="text-sm text-slate-500">{row.pronunciation}</span>}
              {row.partOfSpeech && <span className="text-xs text-slate-500">({row.partOfSpeech})</span>}
              <div className="ml-auto flex items-center gap-1">
                {(["us", "uk"] as const).map((acc) =>
                  dict?.audio[acc] ? (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => void new Audio(dict.audio[acc]!).play().catch(() => undefined)}
                      className="cursor-pointer rounded border border-slate-200 px-1.5 py-0.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      title={`Nghe giọng ${acc.toUpperCase()} thật`}
                    >
                      {acc.toUpperCase()}
                    </button>
                  ) : null,
                )}
                <button
                  type="button"
                  onClick={() => speakWord(row.term, config.speechRate)}
                  className="cursor-pointer rounded px-1.5 py-0.5 text-base hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Nghe phát âm"
                >
                  🔊
                </button>
              </div>
            </div>

            {(cefr || examEntry?.exams.length || builtinEntry) && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {cefr && (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 font-semibold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                    {cefr}
                  </span>
                )}
                {examEntry?.exams.map((ex) => (
                  <span
                    key={ex}
                    className="rounded bg-violet-100 px-1.5 py-0.5 font-semibold text-violet-700 dark:bg-violet-900/50 dark:text-violet-300"
                  >
                    {ex.toUpperCase()}
                  </span>
                ))}
                {builtinEntry && (
                  <span className="text-slate-500">· Cơ bản: {builtinEntry.topicName}</span>
                )}
              </div>
            )}

            {existing.length > 0 && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                ✅ Đã có trong Từ của tôi:{" "}
                {existing.map((w) => `${w.value.meaning}${w.value.group ? ` (${w.value.group})` : ""}`).join(" · ")}
              </div>
            )}

            {status === "notfound" && (
              <p className="text-xs text-amber-600">Không thấy trong từ điển. Bạn có thể tự nhập nghĩa bên dưới.</p>
            )}
            {status === "offline" && (
              <p className="text-xs text-amber-600">Đang mất mạng hoặc hết lượt dịch. Tự nhập nghĩa để lưu.</p>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-500">Nghĩa tiếng Việt</span>
              <input
                value={row.meaning}
                onChange={(e) => setRow({ ...row, meaning: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            {row.context && (
              <div className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/70">
                <div className="font-medium text-slate-700 dark:text-slate-200">{row.context}</div>
                {row.contextVi && <div className="mt-0.5 text-slate-500">{row.contextVi}</div>}
              </div>
            )}

            {dict && dict.senses.length > 0 && (
              <details className="rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800">
                <summary className="cursor-pointer font-medium">Nghĩa tiếng Anh ({dict.senses.length} loại từ)</summary>
                <div className="mt-1.5 space-y-1.5">
                  {dict.senses.map((s, i) => (
                    <div key={i}>
                      <strong className="uppercase text-indigo-600 dark:text-indigo-400">{s.pos}</strong>
                      <ul className="ml-4 list-disc space-y-0.5 text-slate-600 dark:text-slate-300">
                        {s.definitions.slice(0, 2).map((d, j) => (
                          <li key={j}>{d.definition}</li>
                        ))}
                      </ul>
                      {s.synonyms.length > 0 && (
                        <div className="mt-0.5 text-slate-500">Đồng nghĩa: {s.synonyms.slice(0, 5).join(", ")}</div>
                      )}
                    </div>
                  ))}
                </div>
              </details>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {config.geminiApiKey ? (
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void runAi()}
                  className="cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  {aiBusy ? "Đang giải thích…" : "✨ Giải thích sâu bằng Gemini"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setShowKeyForm((v) => !v)}
                className="cursor-pointer text-xs text-slate-500 underline"
              >
                {config.geminiApiKey ? "Đổi Gemini key" : "Nhập Gemini key để giải thích AI"}
              </button>
            </div>

            {showKeyForm && (
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="Gemini API key (chỉ lưu trên máy này)…"
                  className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const next = await api.setConfig({ geminiApiKey: keyDraft.trim() });
                    setConfig(next);
                    setShowKeyForm(false);
                  }}
                  className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-xs text-white dark:bg-slate-200 dark:text-slate-900"
                >
                  Lưu
                </button>
              </div>
            )}
            {aiError && <p className="text-xs text-rose-600">{aiError}</p>}
            {ai && (
              <div className="space-y-1.5 rounded-lg border border-indigo-200 bg-indigo-50/40 p-2.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/30">
                {ai.senses.map((s, i) => (
                  <div key={i}>
                    <b>
                      {s.pos ? `(${s.pos}) ` : ""}
                      {s.meaningVi}
                    </b>
                    : {s.explanationVi}
                  </div>
                ))}
                {ai.usage && (
                  <div>
                    <b>Cách dùng:</b> {ai.usage}
                  </div>
                )}
                {ai.collocations.length > 0 && (
                  <div>
                    <b>Cụm từ:</b> {ai.collocations.map((c) => `${c.en} (${c.vi})`).join(" · ")}
                  </div>
                )}
                {ai.mnemonic && (
                  <div>
                    <b>Mẹo nhớ:</b> {ai.mnemonic}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {row.term && status !== "loading" && (
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {savedGroup ? (
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-emerald-600">✅ Đã thêm vào nhóm “{savedGroup}”</span>
              <button
                type="button"
                className="cursor-pointer rounded border border-slate-300 px-2 py-1"
                onClick={() => void api.openStudy(`#tra=${encodeURIComponent(row.term)}`)}
              >
                Xem trong Study Hub
              </button>
            </div>
          ) : (
            <>
              {suggestion && (
                <div className="mb-2 rounded-lg border border-indigo-200 bg-indigo-50/60 px-2.5 py-1.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/30">
                  💡 Gợi ý: <b>{suggestion.group}</b> {suggestion.isNew ? "(nhóm mới)" : ""} ·{" "}
                  <span className="text-slate-500">{reasonLabel(suggestion.reason, suggestion.isNew)}</span>
                </div>
              )}
              <div className="flex gap-1.5">
                <select
                  value={selectedGroup || suggestion?.group || FALLBACK_GROUP}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {groupOptions.map((o) => (
                    <option key={o.group} value={o.group}>
                      {o.group}
                      {o.group === suggestion?.group ? " ★" : ""}
                      {o.isNew ? " (mới)" : ""}
                    </option>
                  ))}
                  <option value={CUSTOM_GROUP}>＋ Nhập nhóm mới…</option>
                </select>
                <button
                  type="button"
                  disabled={saving || !row.meaning.trim() || !activeGroup}
                  onClick={() => void saveWord()}
                  className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving ? "Đang lưu…" : "＋ Thêm"}
                </button>
              </div>
              {selectedGroup === CUSTOM_GROUP && (
                <input
                  value={customGroup}
                  onChange={(e) => setCustomGroup(e.target.value)}
                  placeholder="Tên nhóm mới…"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              )}
              {!notebookOnline && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Cần mở Study Hub (và đăng nhập nếu dùng bản có tài khoản) để lưu 1 chạm.
                </p>
              )}
              {saveError && <p className="mt-1 text-xs text-rose-600">{saveError}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<QuickPopup />);
