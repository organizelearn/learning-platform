import { createRoot } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ExternalLink, Keyboard, Lightbulb, Plus, Sparkles, StickyNote, TriangleAlert, Volume2, X } from "lucide-react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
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
import { useDark } from "./dark";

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

const ring = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";
const field = "rounded-lg border border-input bg-background px-2.5 py-1.5 " + ring;
const main = "inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-default disabled:opacity-50 " + ring;
const plain = "inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-input px-2.5 py-1.5 hover:bg-accent disabled:cursor-default disabled:opacity-50 " + ring;
const ghost = "inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground " + ring;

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
  const dark = useDark();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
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
    <div className="flex h-full flex-col bg-background text-foreground">
      <div className="drag-bar flex items-center justify-between border-b bg-card px-3.5 py-2 text-sm">
        <span className="flex items-center gap-2 font-semibold"><Keyboard className="size-4 text-primary" aria-hidden /> Tra nhanh · Study Hub</span>
        <div className="no-drag flex items-center gap-1">
          <button
            type="button"
            className={ghost}
            onClick={() => void api.openStudy(`#tra=${encodeURIComponent(row.term || term)}`)}
            title="Mở trong Study Hub"
          >
            Mở app <ExternalLink className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            className={ghost}
            onClick={() => void api.hide()}
            title="Đóng (Esc)"
            aria-label="Đóng"
          >
            <X className="size-4" aria-hidden />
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
            aria-label="Từ cần tra"
            placeholder="Copy từ tiếng Anh rồi nhấn phím tắt, hoặc gõ…"
            spellCheck={false}
            className={field + " min-w-0 flex-1 text-sm"}
          />
          <button
            type="submit"
            className={main + " text-sm"}
          >
            Tra
          </button>
          {row.term && (
            <button
              type="button"
              className={plain}
              title="Ghi chú nhanh"
              aria-label="Ghi chú nhanh"
              aria-expanded={noteOpen}
              onClick={() => {
                setNoteBody(
                  `[[${row.term}]] — ${row.meaning}${row.context ? `\n\n> ${row.context}` : ""}\n`,
                );
                setNoteOpen((v) => !v);
              }}
            >
              <StickyNote className="size-4" aria-hidden />
            </button>
          )}
        </form>

        {noteOpen && (
          <div className="mt-2.5 rounded-lg border bg-card p-2.5">
            <textarea
              rows={3}
              aria-label="Nội dung ghi chú"
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              className={field + " w-full text-xs"}
            />
            <div className="mt-1.5 flex justify-end gap-1.5">
              <button
                type="button"
                className={plain + " text-xs"}
                onClick={() => setNoteOpen(false)}
              >
                Hủy
              </button>
              <button
                type="button"
                className={main + " text-xs"}
                onClick={() => void saveQuickNote()}
              >
                Lưu ghi chú
              </button>
            </div>
          </div>
        )}
        {noteMsg && <p role="status" className={"mt-1.5 text-xs " + (noteOpen ? "text-destructive" : "text-success")}>{noteMsg}</p>}

        {status === "idle" && (
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Bôi đen từ tiếng Anh ở bất kỳ ứng dụng nào, nhấn <b>Ctrl+C</b> rồi bấm phím tắt tra nhanh.
          </p>
        )}
        {status === "loading" && (
          <p className="mt-6 text-center text-sm text-muted-foreground">Đang tra “{row.term}”…</p>
        )}

        {(status === "done" || status === "notfound" || status === "offline") && (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-baseline gap-2">
              {row.emoji && <span className="text-xl">{row.emoji}</span>}
              <span className="font-display text-2xl font-bold">{row.term}</span>
              {row.pronunciation && <span className="text-sm text-muted-foreground">{row.pronunciation}</span>}
              {row.partOfSpeech && <span className="text-xs text-muted-foreground">({row.partOfSpeech})</span>}
              <div className="ml-auto flex items-center gap-1">
                {(["us", "uk"] as const).map((acc) =>
                  dict?.audio[acc] ? (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => void new Audio(dict.audio[acc]!).play().catch(() => undefined)}
                      className={ghost + " border font-semibold"}
                      title={`Nghe giọng ${acc.toUpperCase()} thật`}
                    >
                      {acc.toUpperCase()}
                    </button>
                  ) : null,
                )}
                <button
                  type="button"
                  onClick={() => speakWord(row.term, config.speechRate)}
                  className={ghost}
                  title="Nghe phát âm"
                  aria-label="Nghe phát âm"
                >
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            {(cefr || examEntry?.exams.length || builtinEntry) && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {cefr && (
                  <span className="rounded bg-accent px-1.5 py-0.5 font-semibold text-accent-foreground">
                    {cefr}
                  </span>
                )}
                {examEntry?.exams.map((ex) => (
                  <span
                    key={ex}
                    className="rounded bg-muted px-1.5 py-0.5 font-semibold text-muted-foreground"
                  >
                    {ex.toUpperCase()}
                  </span>
                ))}
                {builtinEntry && (
                  <span className="text-muted-foreground">· Cơ bản: {builtinEntry.topicName}</span>
                )}
              </div>
            )}

            {existing.length > 0 && (
              <div className="rounded-lg border border-success/40 bg-success/10 p-2 text-xs">
                <Check className="mr-1 inline size-3.5 text-success" aria-hidden />Đã có trong Từ của tôi:{" "}
                {existing.map((w) => `${w.value.meaning}${w.value.group ? ` (${w.value.group})` : ""}`).join(" · ")}
              </div>
            )}

            {status === "notfound" && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><TriangleAlert className="size-3.5 shrink-0" aria-hidden /> Không thấy trong từ điển. Bạn có thể tự nhập nghĩa bên dưới.</p>
            )}
            {status === "offline" && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><TriangleAlert className="size-3.5 shrink-0" aria-hidden /> Đang mất mạng hoặc hết lượt dịch. Tự nhập nghĩa để lưu.</p>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Nghĩa tiếng Việt</span>
              <input
                value={row.meaning}
                onChange={(e) => setRow({ ...row, meaning: e.target.value })}
                className={field + " w-full text-sm"}
              />
            </label>

            {row.context && (
              <div className="rounded-lg bg-muted p-2.5 text-xs">
                <div className="font-medium">{row.context}</div>
                {row.contextVi && <div className="mt-0.5 text-muted-foreground">{row.contextVi}</div>}
              </div>
            )}

            {dict && dict.senses.length > 0 && (
              <details className="rounded-lg border bg-card p-2 text-xs">
                <summary className="cursor-pointer font-medium">Nghĩa tiếng Anh ({dict.senses.length} loại từ)</summary>
                <div className="mt-1.5 space-y-1.5">
                  {dict.senses.map((s, i) => (
                    <div key={i}>
                      <strong className="text-primary uppercase">{s.pos}</strong>
                      <ul className="ml-4 list-disc space-y-0.5">
                        {s.definitions.slice(0, 2).map((d, j) => (
                          <li key={j}>{d.definition}</li>
                        ))}
                      </ul>
                      {s.synonyms.length > 0 && (
                        <div className="mt-0.5 text-muted-foreground">Đồng nghĩa: {s.synonyms.slice(0, 5).join(", ")}</div>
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
                  className={plain + " text-xs font-medium text-primary"}
                >
                  <Sparkles className="size-3.5" aria-hidden /> {aiBusy ? "Đang giải thích…" : "Giải thích sâu bằng Gemini"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setShowKeyForm((v) => !v)}
                className={ghost + " underline"}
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
                  aria-label="Gemini API key"
                  placeholder="Gemini API key (chỉ lưu trên máy này)…"
                  className={field + " min-w-0 flex-1 text-xs"}
                />
                <button
                  type="button"
                  onClick={async () => {
                    const next = await api.setConfig({ geminiApiKey: keyDraft.trim() });
                    setConfig(next);
                    setShowKeyForm(false);
                  }}
                  className={main + " text-xs"}
                >
                  Lưu
                </button>
              </div>
            )}
            {aiError && <p className="text-xs text-destructive">{aiError}</p>}
            {ai && (
              <div className="space-y-1.5 rounded-lg border bg-card p-2.5 text-xs">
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
        <div className="border-t bg-card p-3">
          {savedGroup ? (
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 font-medium text-success"><Check className="size-3.5" aria-hidden /> Đã thêm vào nhóm “{savedGroup}”</span>
              <button
                type="button"
                className={plain}
                onClick={() => void api.openStudy(`#tra=${encodeURIComponent(row.term)}`)}
              >
                Xem trong Study Hub
              </button>
            </div>
          ) : (
            <>
              {suggestion && (
                <div className="mb-2 rounded-lg bg-accent px-2.5 py-1.5 text-xs text-accent-foreground">
                  <Lightbulb className="mr-1 inline size-3.5" aria-hidden />Gợi ý: <b>{suggestion.group}</b> {suggestion.isNew ? "(nhóm mới)" : ""} ·{" "}
                  <span className="text-muted-foreground">{reasonLabel(suggestion.reason, suggestion.isNew)}</span>
                </div>
              )}
              <div className="flex gap-1.5">
                <select
                  aria-label="Nhóm"
                  value={selectedGroup || suggestion?.group || FALLBACK_GROUP}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className={field + " min-w-0 flex-1 text-xs"}
                >
                  {groupOptions.map((o) => (
                    <option key={o.group} value={o.group}>
                      {o.group}
                      {o.group === suggestion?.group ? " (gợi ý)" : ""}
                      {o.isNew ? " (mới)" : ""}
                    </option>
                  ))}
                  <option value={CUSTOM_GROUP}>Nhập nhóm mới…</option>
                </select>
                <button
                  type="button"
                  disabled={saving || !row.meaning.trim() || !activeGroup}
                  onClick={() => void saveWord()}
                  className={main + " text-xs"}
                >
                  {saving ? "Đang lưu…" : <><Plus className="size-3.5" aria-hidden /> Thêm</>}
                </button>
              </div>
              {selectedGroup === CUSTOM_GROUP && (
                <input
                  value={customGroup}
                  onChange={(e) => setCustomGroup(e.target.value)}
                  aria-label="Tên nhóm mới"
                  placeholder="Tên nhóm mới…"
                  className={field + " mt-1.5 w-full text-xs"}
                />
              )}
              {!notebookOnline && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Cần mở Study Hub (và đăng nhập nếu dùng bản có tài khoản) để lưu 1 chạm.
                </p>
              )}
              {saveError && <p className="mt-1 text-xs text-destructive">{saveError}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<QuickPopup />);
