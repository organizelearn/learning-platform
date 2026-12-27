"use client";

import { useMemo } from "react";
import { Keyboard, RotateCcw } from "lucide-react";
import { MISTAKE_INFO, mistakeReport } from "@/lib/study/analytics/mistakes";
import type { Dashboard } from "@/lib/study/types";

export function MistakeAnalysis({
  data,
  onPracticeCards,
}: {
  data: Dashboard;
  onPracticeCards?: (cardIds: string[]) => void;
}) {
  const report = useMemo(
    () => mistakeReport(data.events, data.today, data.timezone, 90),
    [data.events, data.today, data.timezone],
  );

  if (!report.total && !report.keys.length) return null;

  return (
    <section className="sh-box sh-gap" aria-label="Phân tích lỗi gõ tiếng Anh">
      <div className="sh-heading" style={{ marginBottom: 8 }}>
        <div>
          <h2>Phân tích lỗi gõ (90 ngày gần nhất)</h2>
          <small style={{ color: "var(--muted-foreground)" }}>
            Phân loại {report.total} lượt gõ tiếng Anh bị sai thành 10 nhóm chính tả &amp; các phím hay gõ nhầm
          </small>
        </div>
      </div>

      {report.groups.length > 0 && (
        <ul className="sh-list sh-rows">
          {report.groups.map((g) => {
            const info = MISTAKE_INFO[g.kind];
            return (
              <li key={g.kind}>
                <span>
                  <strong>
                    {info.label} · {g.count} lần
                  </strong>
                  <small>{info.hint}</small>
                  {g.example && (
                    <small style={{ display: "block" }}>
                      Gần nhất: gõ <code>{g.example.typed || "(trống)"}</code> thay vì{" "}
                      <strong>{g.example.expected}</strong>
                    </small>
                  )}
                </span>
                {onPracticeCards && g.cardIds.length > 0 && (
                  <button
                    type="button"
                    className="sh-search"
                    onClick={() => onPracticeCards(g.cardIds)}
                  >
                    <RotateCcw size={14} /> Luyện {g.cardIds.length} từ
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {report.keys.length > 0 && (
        <div className="sh-gap">
          <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <Keyboard size={15} /> Top cặp phím hay gõ nhầm
          </strong>
          <div className="sh-chips">
            {report.keys.map((k) => (
              <span
                key={`${k.expected}>${k.typed}`}
                className="sh-demo"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {k.expected || "∅"} → {k.typed} ({k.count})
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
