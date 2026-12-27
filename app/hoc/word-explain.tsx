"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import {
  geminiErrorMessage,
  type AiExplanation,
} from "@/lib/study/vocab/gemini";
import { explainVocab } from "./gemini-client";
import { useLocalPrefs, useServerGeminiReady } from "./typing-prefs";

export function WordExplain({
  word,
  pos,
  meaningVi,
}: {
  word: string;
  pos?: string;
  meaningVi?: string;
}) {
  const { geminiApiKey } = useLocalPrefs();
  const serverGemini = useServerGeminiReady();
  const hasGemini = !!geminiApiKey.trim() || serverGemini;
  const [ai, setAi] = useState<AiExplanation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!hasGemini) return;
    setLoading(true);
    setError("");
    try {
      const res = await explainVocab({ word, pos, meaningVi }, geminiApiKey);
      setAi(res);
    } catch (e) {
      setError(geminiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  if (!hasGemini) {
    return (
      <small style={{ color: "var(--muted-foreground)" }}>
        Cấu hình GEMINI_API_KEY trong file .env hoặc nhập key trong Cài đặt để bật giải thích sâu bằng AI.
      </small>
    );
  }

  return (
    <div style={{ marginTop: 8 }}>
      {!ai && (
        <button
          type="button"
          className="sh-search"
          disabled={loading}
          onClick={() => void run()}
        >
          <Sparkles size={15} /> {loading ? "Đang giải thích…" : "Giải thích sâu bằng Gemini AI"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {ai && (
        <div className="sh-box" style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={15} /> Giải thích từ “{word}”
          </strong>
          {ai.senses.length > 0 && (
            <ul className="sh-changes" style={{ margin: 0 }}>
              {ai.senses.map((s, i) => (
                <li key={i}>
                  <strong>
                    {s.pos && `(${s.pos}) `}
                    {s.meaningVi}
                  </strong>
                  {s.explanationVi && ` — ${s.explanationVi}`}
                  {s.example && (
                    <div style={{ marginTop: 2, fontSize: 13 }}>
                      <em>{s.example}</em>
                      {s.exampleVi && ` (${s.exampleVi})`}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {ai.usage && (
            <div>
              <strong>Cách dùng:</strong> {ai.usage}
            </div>
          )}
          {ai.collocations.length > 0 && (
            <div>
              <strong>Cụm từ hay đi cùng:</strong>{" "}
              {ai.collocations.map((c) => `${c.en} (${c.vi})`).join(" · ")}
            </div>
          )}
          {ai.family.length > 0 && (
            <div>
              <strong>Họ từ:</strong>{" "}
              {ai.family.map((f) => `${f.word}${f.pos ? ` (${f.pos})` : ""}: ${f.meaningVi}`).join(" · ")}
            </div>
          )}
          {ai.confusables.length > 0 && (
            <div>
              <strong>Dễ nhầm:</strong>{" "}
              {ai.confusables.map((c) => `${c.word} — ${c.differenceVi}`).join(" | ")}
            </div>
          )}
          {ai.mistakes.length > 0 && (
            <div>
              <strong>Lỗi hay gặp:</strong> {ai.mistakes.join("; ")}
            </div>
          )}
          {ai.mnemonic && (
            <div>
              <strong>Mẹo nhớ:</strong> {ai.mnemonic}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
