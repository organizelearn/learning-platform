"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FolderTree, Newspaper, Sparkles, Upload } from "lucide-react";
import type { PersonalInput } from "@/lib/study/personal-store";
import { lookupCefr } from "@/lib/study/packs";
import { buildGroupClassifier, FALLBACK_GROUP } from "@/lib/study/vocab/classify";
import { extractVocab } from "@/lib/study/vocab/extract";
import { geminiErrorMessage } from "@/lib/study/vocab/gemini";
import { autofillRows, needsLookup, type FillStatus } from "@/lib/study/vocab/lookup";
import { parseSmart } from "@/lib/study/vocab/smart-parse";
import { loadWordnetTopics, type WordnetTopics } from "@/lib/study/vocab/wordnet";
import { parseWords, rowNames, senseKey, type Word } from "@/lib/study/words";
import { classifyVocab } from "./gemini-client";
import { useLocalPrefs, useServerGeminiReady } from "./typing-prefs";
import { useSubmit } from "./use-submit";

type ReviewRow = {
  key: string;
  value: Word;
  status: "new" | "new-sense" | "duplicate" | "no-meaning" | "wrong-lang";
  existing?: string[];
  use: boolean;
  lookupStatus?: FillStatus | "pending";
  definitions?: string[];
};

function judgeRow(
  value: Word,
  senses: Set<string>,
  terms: Map<string, string[]>,
): Pick<ReviewRow, "status" | "existing"> {
  const han = /\p{Script=Han}/u.test(value.term);
  if (!value.term.trim() || han !== (value.lang === "zh")) return { status: "wrong-lang" };
  if (!value.meaning.trim()) return { status: "no-meaning" };
  const sKey = senseKey(value);
  if (senses.has(sKey)) return { status: "duplicate" };
  const tKey = `${value.lang}\n${value.term.trim().toLowerCase()}`;
  const existing = terms.get(tKey);
  return existing ? { status: "new-sense", existing } : { status: "new" };
}

export function SmartImport({
  known,
  start,
  done,
}: {
  known: Word[];
  start: string;
  done: () => void;
}) {
  const prefs = useLocalPrefs();
  const serverGemini = useServerGeminiReady();
  const hasGemini = !!prefs.geminiApiKey.trim() || serverGemini;
  const [tab, setTab] = useState<"list" | "passage">("list");
  const [text, setText] = useState(start);
  const [lang, setLang] = useState<Word["lang"]>("en");
  const [defaultGroup, setDefaultGroup] = useState("");
  const [autoClassify, setAutoClassify] = useState(false);
  const [rows, setRows] = useState<ReviewRow[]>();
  const [parseNotes, setParseNotes] = useState<string[]>([]);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMsg, setLookupMsg] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [wordnet, setWordnet] = useState<WordnetTopics>();
  const abortRef = useRef<AbortController | null>(null);
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(done, "?my");

  useEffect(() => {
    let alive = true;
    loadWordnetTopics()
      .then((wn) => alive && setWordnet(wn))
      .catch(() => undefined);
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, []);

  const existingGroups = useMemo(
    () => [...new Set(known.map((w) => w.group?.trim() ?? "").filter(Boolean))],
    [known],
  );
  const classifier = useMemo(
    () =>
      buildGroupClassifier({
        existingGroups,
        existingWords: known,
        fallback: defaultGroup.trim() || FALLBACK_GROUP,
        wordnet,
      }),
    [existingGroups, known, defaultGroup, wordnet],
  );
  const groupOptions = useMemo(() => classifier.allOptions(), [classifier]);

  const { knownSenses, knownTerms } = useMemo(() => {
    const senses = new Set<string>();
    const terms = new Map<string, string[]>();
    for (const w of known) {
      senses.add(senseKey(w));
      const tk = `${w.lang}\n${w.term.trim().toLowerCase()}`;
      terms.set(tk, [...(terms.get(tk) ?? []), w.meaning]);
    }
    return { knownSenses: senses, knownTerms: terms };
  }, [known]);

  function rejudgeAll(list: ReviewRow[]): ReviewRow[] {
    const senses = new Set(knownSenses);
    const terms = new Map<string, string[]>();
    for (const [k, v] of knownTerms) terms.set(k, [...v]);
    return list.map((r) => {
      const judged = judgeRow(r.value, senses, terms);
      const valid = judged.status === "new" || judged.status === "new-sense";
      if (valid) {
        senses.add(senseKey(r.value));
        const tk = `${r.value.lang}\n${r.value.term.trim().toLowerCase()}`;
        terms.set(tk, [...(terms.get(tk) ?? []), r.value.meaning]);
      }
      return {
        ...r,
        ...judged,
        use: valid ? r.use || judged.status === "new" : false,
      };
    });
  }

  async function runLookup(targetRows: ReviewRow[], classifyMode: boolean) {
    if (lang !== "en") return;
    const indices = targetRows
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => needsLookup(r.value) || (classifyMode && !r.definitions?.length));
    if (!indices.length) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setLookupBusy(true);
    setLookupMsg(`Đang tra ${indices.length} từ…`);
    let doneCount = 0;
    const summary = await autofillRows(
      indices.map(({ r }) => r.value),
      {
        signal: ac.signal,
        onResult: (res) => {
          doneCount++;
          const rowIdx = indices[res.index].i;
          setLookupMsg(`Đang tra từ (${doneCount}/${indices.length})…`);
          setRows((prev) => {
            if (!prev) return prev;
            const copy = [...prev];
            const cur = copy[rowIdx];
            if (!cur) return prev;
            const nextVal: Word = {
              ...cur.value,
              ...res.patch,
              ...(res.patch.cefr
                ? { cefr: res.patch.cefr }
                : !cur.value.cefr
                  ? { cefr: lookupCefr(res.patch.term ?? cur.value.term) }
                  : {}),
            };
            if (classifyMode && !nextVal.group) {
              nextVal.group = classifier.suggest({
                word: nextVal.term,
                meaningVi: nextVal.meaning,
                example: nextVal.context,
                definitions: res.definitions ?? cur.definitions,
              }).group;
            }
            copy[rowIdx] = {
              ...cur,
              value: nextVal,
              lookupStatus: res.status,
              definitions: res.definitions ?? cur.definitions,
            };
            return rejudgeAll(copy);
          });
        },
      },
    );
    if (!summary.aborted) {
      setLookupBusy(false);
      if (summary.quota) setLookupMsg("Hết lượt dịch MyMemory miễn phí hôm nay — bạn có thể tự nhập nghĩa các ô trống.");
      else if (summary.networkErrors) setLookupMsg(`Có ${summary.networkErrors} từ lỗi mạng khi tra.`);
      else setLookupMsg("Đã tra xong từ còn thiếu.");
    }
  }

  function applyAutoClassify(list: ReviewRow[], enabled: boolean): ReviewRow[] {
    if (!enabled) return list;
    return list.map((r) => {
      if (r.value.lang !== "en") return r;
      const g = classifier.suggest({
        word: r.value.term,
        meaningVi: r.value.meaning,
        example: r.value.context,
        definitions: r.definitions,
        group: r.value.group,
      }).group;
      return { ...r, value: { ...r.value, group: g } };
    });
  }

  function startReview() {
    setLookupMsg("");
    setAiError("");
    if (lang === "zh") {
      const parsed = parseWords(text, "zh", known, defaultGroup.trim());
      setParseNotes([]);
      setRows(
        parsed.map((r) => ({
          key: crypto.randomUUID(),
          value: r.value,
          status: r.status,
          existing: r.existing,
          use: r.status === "new",
        })),
      );
      return;
    }

    if (tab === "passage") {
      const exclude = new Set(known.filter((w) => w.lang === "en").map((w) => w.term.toLowerCase()));
      const candidates = extractVocab(text, { exclude, max: 60 });
      setParseNotes(
        candidates.length
          ? [`Đã trích ${candidates.length} từ đáng học từ đoạn văn (bỏ qua từ cơ bản, tên riêng và từ đã có).`]
          : ["Không tìm thấy từ mới đáng học trong đoạn văn này."],
      );
      const initial: ReviewRow[] = candidates.map((c) => ({
        key: crypto.randomUUID(),
        value: {
          lang: "en",
          term: c.word,
          meaning: "",
          context: c.sentence,
          group: defaultGroup.trim() || undefined,
          cefr: lookupCefr(c.word),
        },
        status: "no-meaning",
        use: false,
      }));
      const classified = applyAutoClassify(rejudgeAll(initial), autoClassify);
      setRows(classified);
      void runLookup(classified, autoClassify);
      return;
    }

    const res = parseSmart(text);
    setParseNotes(res.errors.slice(0, 8));
    const hasCsvGroup = res.rows.some((r) => !!r.group);
    const useClassify = autoClassify || hasCsvGroup;
    if (hasCsvGroup) setAutoClassify(true);
    const initial: ReviewRow[] = res.rows.map((r) => ({
      key: crypto.randomUUID(),
      value: {
        lang: "en",
        term: r.term,
        meaning: r.meaning,
        pronunciation: r.pronunciation,
        partOfSpeech: r.partOfSpeech,
        context: r.context,
        contextVi: r.contextVi,
        group: r.group || defaultGroup.trim() || undefined,
        emoji: r.emoji,
        cefr: r.cefr ?? lookupCefr(r.term),
        tags: r.tags,
      },
      status: "new",
      use: true,
    }));
    const prepared = applyAutoClassify(rejudgeAll(initial), useClassify);
    setRows(prepared);
    void runLookup(prepared, useClassify);
  }

  async function runGeminiClassify() {
    if (!rows || !hasGemini) return;
    const targets = rows
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => r.value.lang === "en" && (!r.value.group || r.value.group === FALLBACK_GROUP));
    if (!targets.length) return;
    setAiBusy(true);
    setAiError("");
    try {
      const options = groupOptions.map((o) => ({ key: o.group, label: o.group }));
      const picks = await classifyVocab(
        targets.map(({ r }) => ({
          word: r.value.term,
          meaningVi: r.value.meaning,
          definitions: r.definitions,
        })),
        options,
        prefs.geminiApiKey,
      );
      setRows((prev) => {
        if (!prev) return prev;
        const copy = [...prev];
        picks.forEach((group, idx) => {
          if (group) {
            const at = targets[idx].i;
            copy[at] = { ...copy[at], value: { ...copy[at].value, group } };
          }
        });
        return copy;
      });
    } catch (e) {
      setAiError(geminiErrorMessage(e));
    } finally {
      setAiBusy(false);
    }
  }

  function updateRow(key: string, patch: Partial<Word>) {
    setRows((old) => {
      if (!old) return old;
      const next = old.map((r) => (r.key === key ? { ...r, value: { ...r.value, ...patch } } : r));
      return rejudgeAll(next);
    });
  }

  const picked = rows?.filter((r) => r.use && (r.status === "new" || r.status === "new-sense")) ?? [];

  if (!rows) {
    return (
      <form
        className="sh-box sh-form"
        onSubmit={(e) => {
          e.preventDefault();
          startReview();
        }}
      >
        <div className="sh-heading" style={{ marginBottom: 4 }}>
          <h2>✨ Nhập thông minh</h2>
          <div className="sh-choicebar" role="group" aria-label="Kiểu nhập">
            <button type="button" aria-pressed={tab === "list"} onClick={() => setTab("list")}>
              Danh sách từ
            </button>
            <button
              type="button"
              aria-pressed={tab === "passage"}
              onClick={() => {
                setLang("en");
                setTab("passage");
              }}
            >
              <Newspaper size={15} /> Trích từ đoạn văn
            </button>
          </div>
        </div>
        <p>
          {tab === "list"
            ? "Dán danh sách lộn xộn (từ - nghĩa, nghĩa | từ, chỉ từ tiếng Anh, dòng Anh/Việt xen kẽ, bảng Excel hoặc CSV). Từ tiếng Anh còn thiếu nghĩa/IPA sẽ được tự tra."
            : "Dán bài báo, email hoặc phụ đề tiếng Anh. Hệ thống tự lọc từ đáng học, lấy câu chứa từ làm ví dụ và tra nghĩa/IPA."}
        </p>
        <div className="sh-fields">
          <label>
            Ngôn ngữ
            <select
              className="sh-input"
              value={lang}
              disabled={tab === "passage"}
              onChange={(e) => setLang(e.target.value as Word["lang"])}
            >
              <option value="en">Tiếng Anh</option>
              <option value="zh">Tiếng Trung</option>
            </select>
          </label>
          <label>
            Nhóm mặc định (không bắt buộc)
            <input
              className="sh-input"
              maxLength={60}
              placeholder="VD: Văn phòng"
              value={defaultGroup}
              onChange={(e) => setDefaultGroup(e.target.value)}
            />
          </label>
        </div>
        {lang === "en" && (
          <label className="sh-check">
            <input
              type="checkbox"
              checked={autoClassify}
              onChange={(e) => setAutoClassify(e.target.checked)}
            />{" "}
            Tự phân loại từ vào nhiều nhóm chủ đề (WordNet + 21 chủ đề mẫu)
          </label>
        )}
        <label>
          {tab === "list" ? "Danh sách từ" : "Đoạn văn tiếng Anh"}
          <textarea
            className="sh-input"
            rows={7}
            required
            value={text}
            placeholder={
              tab === "list"
                ? "laptop - máy tính xách tay\nmeeting (n) /ˈmiːtɪŋ/: cuộc họp\nnegotiate, deadline, invoice"
                : "Dán đoạn văn, bài báo hoặc phụ đề tiếng Anh vào đây…"
            }
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="sh-start">
          <button className="sh-primary">Xem trước & Tra từ</button>
          <label className="sh-search sh-file">
            <Upload size={15} /> Mở file (.csv, .tsv, .txt)
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file && file.size < 2_000_000) setText(await file.text());
              }}
            />
          </label>
          <button type="button" className="sh-search" onClick={done}>
            Đóng
          </button>
        </div>
      </form>
    );
  }

  return (
    <section className="sh-box">
      <div className="sh-heading">
        <h2>Xem lại {rows.length} từ</h2>
        <div className="sh-start" style={{ marginTop: 0 }}>
          {lang === "en" && (
            <button
              type="button"
              className="sh-search"
              disabled={lookupBusy}
              onClick={() => void runLookup(rows, autoClassify)}
            >
              {lookupBusy ? "Đang tra…" : "✨ Tra từ còn thiếu"}
            </button>
          )}
          {lang === "en" && (
            <button
              type="button"
              className="sh-search"
              onClick={() => {
                const next = !autoClassify;
                setAutoClassify(next);
                if (next) setRows((old) => (old ? applyAutoClassify(old, true) : old));
              }}
            >
              <FolderTree size={15} /> {autoClassify ? "Đang phân loại nhóm" : "Tự phân loại nhóm"}
            </button>
          )}
          {lang === "en" && hasGemini && (
            <button
              type="button"
              className="sh-search"
              disabled={aiBusy}
              onClick={() => void runGeminiClassify()}
            >
              <Sparkles size={15} /> {aiBusy ? "AI đang phân loại…" : "Phân loại bằng Gemini"}
            </button>
          )}
        </div>
      </div>

      {lookupMsg && <p role="status">{lookupMsg}</p>}
      {aiError && <p role="alert">{aiError}</p>}
      {parseNotes.length > 0 && (
        <ul className="sh-changes">
          {parseNotes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      <ul className="sh-list sh-rows">
        {rows.map((r) => (
          <li key={r.key} style={{ alignItems: "flex-start" }}>
            <input
              type="checkbox"
              aria-label={`Lấy ${r.value.term}`}
              checked={r.use}
              disabled={busy || !!pending || !["new", "new-sense"].includes(r.status)}
              onChange={(e) =>
                setRows(rows.map((x) => (x.key === r.key ? { ...x, use: e.target.checked } : x)))
              }
            />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <strong>
                  {r.value.emoji ? `${r.value.emoji} ` : ""}
                  {r.value.term || "(trống)"}
                </strong>
                {r.value.pronunciation && <small>{r.value.pronunciation}</small>}
                {r.value.partOfSpeech && <small>({r.value.partOfSpeech})</small>}
                {r.value.cefr && <span className="sh-demo">{r.value.cefr}</span>}
                <small style={{ color: "var(--muted-foreground)" }}>
                  {rowNames[r.status]}
                  {r.existing ? `: ${r.existing.join(", ")}` : ""}
                </small>
              </div>
              <div className="sh-fields">
                <input
                  className="sh-input"
                  aria-label={`Nghĩa của ${r.value.term}`}
                  placeholder="Nghĩa tiếng Việt…"
                  value={r.value.meaning}
                  onChange={(e) => updateRow(r.key, { meaning: e.target.value })}
                />
                <input
                  className="sh-input"
                  aria-label={`Nhóm của ${r.value.term}`}
                  list="sh-smart-groups"
                  placeholder="Nhóm chủ đề…"
                  value={r.value.group ?? ""}
                  onChange={(e) => updateRow(r.key, { group: e.target.value || undefined })}
                />
              </div>
              {r.value.context && (
                <small style={{ color: "var(--muted-foreground)" }}>Ví dụ: {r.value.context}</small>
              )}
            </div>
          </li>
        ))}
      </ul>
      <datalist id="sh-smart-groups">
        {groupOptions.map((o) => (
          <option key={o.group} value={o.group} />
        ))}
      </datalist>

      {picked.length > 500 && <p role="alert">Mỗi lần thêm tối đa 500 từ.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button
          className="sh-primary"
          disabled={busy || (!pending && (!picked.length || picked.length > 500))}
          onClick={() =>
            void send({
              op: "words",
              rows: picked.map(({ key, value }) => ({ key, value })),
            })
          }
        >
          {busy ? "Đang lưu…" : pending ? "Gửi lại" : `Thêm ${picked.length} từ`}
        </button>
        <button
          type="button"
          className="sh-search"
          disabled={busy}
          onClick={() => {
            abortRef.current?.abort();
            setLookupBusy(false);
            setRows(undefined);
          }}
        >
          Sửa danh sách
        </button>
      </div>
    </section>
  );
}
