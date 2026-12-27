"use client";

import { useEffect, useMemo, useState } from "react";
import { FolderTree, Sparkles } from "lucide-react";
import { lookupCefr } from "@/lib/study/packs";
import type { PersonalInput } from "@/lib/study/personal-store";
import { buildGroupClassifier, FALLBACK_GROUP } from "@/lib/study/vocab/classify";
import { geminiErrorMessage } from "@/lib/study/vocab/gemini";
import { loadWordnetTopics, type WordnetTopics } from "@/lib/study/vocab/wordnet";
import type { Saved, Word } from "@/lib/study/words";
import { classifyVocab } from "./gemini-client";
import { useLocalPrefs, useServerGeminiReady } from "./typing-prefs";
import { useSubmit } from "./use-submit";

type Proposal = {
  word: Saved<Word>;
  group: string;
  cefr?: Word["cefr"];
  use: boolean;
};

export function WordReclassify({
  words,
  done,
}: {
  words: Saved<Word>[];
  done: (saved: boolean) => void;
}) {
  const { geminiApiKey } = useLocalPrefs();
  const serverGemini = useServerGeminiReady();
  const hasGemini = !!geminiApiKey.trim() || serverGemini;
  const [wordnet, setWordnet] = useState<WordnetTopics>();
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const { busy, error, send } = useSubmit<PersonalInput, unknown>(() => done(true), "?my");

  useEffect(() => {
    let alive = true;
    loadWordnetTopics()
      .then((wn) => alive && setWordnet(wn))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const english = useMemo(() => words.filter((w) => w.value.lang === "en"), [words]);
  const existingGroups = useMemo(
    () =>
      [...new Set(english.map((w) => w.value.group?.trim() ?? "").filter((g) => g && g !== FALLBACK_GROUP))],
    [english],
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
  const options = useMemo(() => classifier.allOptions(), [classifier]);

  const initial = useMemo<Proposal[]>(() => {
    const scope = onlyUnassigned
      ? english.filter((w) => !w.value.group?.trim() || w.value.group.trim() === FALLBACK_GROUP)
      : english;
    return scope.map((w) => {
      const guess = classifier.suggest({
        word: w.value.term,
        meaningVi: w.value.meaning,
        example: w.value.context,
      });
      const cefr = w.value.cefr ?? lookupCefr(w.value.term);
      const changed = guess.group !== (w.value.group ?? "") || cefr !== w.value.cefr;
      return { word: w, group: guess.group, cefr, use: changed && guess.group !== FALLBACK_GROUP };
    });
  }, [english, onlyUnassigned, classifier]);

  const [rows, setRows] = useState<Proposal[]>(initial);
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setRows(initial);
  }

  async function runGemini() {
    if (!hasGemini) return;
    const targets = rows.map((r, i) => ({ r, i })).filter(({ r }) => !r.group || r.group === FALLBACK_GROUP);
    if (!targets.length) return;
    setAiBusy(true);
    setAiError("");
    try {
      const picks = await classifyVocab(
        targets.map(({ r }) => ({ word: r.word.value.term, meaningVi: r.word.value.meaning })),
        options.map((o) => ({ key: o.group, label: o.group })),
        geminiApiKey,
      );
      setRows((old) => {
        const copy = [...old];
        picks.forEach((group, idx) => {
          if (group) {
            const at = targets[idx].i;
            copy[at] = { ...copy[at], group, use: true };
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

  const picked = rows.filter(
    (r) => r.use && (r.group !== (r.word.value.group ?? "") || r.cefr !== r.word.value.cefr),
  );

  return (
    <section className="sh-box sh-gap">
      <div className="sh-heading">
        <h2>
          <FolderTree size={20} style={{ display: "inline", marginRight: 6 }} />
          Phân loại lại từ vựng
        </h2>
        {hasGemini && (
          <button type="button" className="sh-search" disabled={aiBusy} onClick={() => void runGemini()}>
            <Sparkles size={15} /> {aiBusy ? "AI đang phân loại…" : "Dùng Gemini cho từ chưa rõ"}
          </button>
        )}
      </div>
      <label className="sh-check">
        <input
          type="checkbox"
          checked={onlyUnassigned}
          onChange={(e) => setOnlyUnassigned(e.target.checked)}
        />{" "}
        Chỉ xét từ chưa có nhóm hoặc ở nhóm “{FALLBACK_GROUP}”
      </label>
      {aiError && <p role="alert">{aiError}</p>}
      {!rows.length ? (
        <p>Tất cả từ tiếng Anh của bạn đều đã có nhóm rõ ràng.</p>
      ) : (
        <ul className="sh-list sh-rows" style={{ maxHeight: 360, overflowY: "auto" }}>
          {rows.map((r, i) => (
            <li key={r.word.key}>
              <input
                type="checkbox"
                checked={r.use}
                onChange={(e) =>
                  setRows(rows.map((x, idx) => (idx === i ? { ...x, use: e.target.checked } : x)))
                }
              />
              <span style={{ flex: 1 }}>
                <strong>{r.word.value.term}</strong>
                <small>
                  {r.word.value.meaning}
                  {r.cefr ? ` · ${r.cefr}` : ""}
                </small>
              </span>
              <input
                className="sh-input"
                style={{ width: 210 }}
                list="sh-reclassify-groups"
                value={r.group}
                onChange={(e) =>
                  setRows(rows.map((x, idx) => (idx === i ? { ...x, group: e.target.value, use: true } : x)))
                }
              />
            </li>
          ))}
        </ul>
      )}
      <datalist id="sh-reclassify-groups">
        {options.map((o) => (
          <option key={o.group} value={o.group} />
        ))}
      </datalist>
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button
          className="sh-primary"
          disabled={busy || !picked.length}
          onClick={() =>
            void send({
              op: "reclassify",
              updates: picked.slice(0, 500).map((r) => ({
                key: r.word.key,
                baseVersion: r.word.version,
                group: r.group.trim() || undefined,
                ...(r.cefr ? { cefr: r.cefr } : {}),
              })),
            })
          }
        >
          {busy ? "Đang cập nhật…" : `Cập nhật ${picked.length} từ`}
        </button>
        <button type="button" className="sh-search" disabled={busy} onClick={() => done(false)}>
          Đóng
        </button>
      </div>
    </section>
  );
}
