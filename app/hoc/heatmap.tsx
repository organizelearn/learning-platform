"use client";

import { useMemo } from "react";
import { activityHeatmap } from "@/lib/study/analytics/series";
import type { Dashboard } from "@/lib/study/types";

const OPACITIES = [0, 0.25, 0.48, 0.72, 1] as const;

export function Heatmap16({ data }: { data: Dashboard }) {
  const cells = useMemo(() => activityHeatmap(data, 16), [data]);
  const activeDays = cells.filter((c) => c.count > 0).length;
  const total = cells.reduce((n, c) => n + c.count, 0);

  return (
    <section className="sh-box sh-gap" aria-label="Bản đồ nhiệt 16 tuần qua">
      <div className="sh-heading" style={{ marginBottom: 8 }}>
        <div>
          <h2>Hoạt động 16 tuần qua</h2>
          <small style={{ color: "var(--muted-foreground)" }}>
            {activeDays}/112 ngày có học · {total.toLocaleString("vi-VN")} lượt
          </small>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--muted-foreground)" }}>
          <span>Ít</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span
              key={lv}
              style={{
                width: 12,
                height: 12,
                borderRadius: 3,
                background: lv === 0 ? "var(--muted)" : "var(--primary)",
                opacity: lv === 0 ? 1 : OPACITIES[lv],
                display: "inline-block",
              }}
            />
          ))}
          <span>Nhiều</span>
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateRows: "repeat(7, 14px)",
          gridAutoFlow: "column",
          gridAutoColumns: "14px",
          gap: 4,
          overflowX: "auto",
          paddingBottom: 4,
        }}
      >
        {cells.map((c) => (
          <span
            key={c.date}
            title={`${c.date}: ${c.count} lượt`}
            aria-label={`${c.date}: ${c.count} lượt`}
            style={{
              width: 14,
              height: 14,
              borderRadius: 3,
              background: c.level === 0 ? "var(--muted)" : "var(--primary)",
              opacity: c.level === 0 ? 1 : OPACITIES[c.level],
              outline: c.date === data.today ? "2px solid var(--foreground)" : undefined,
              outlineOffset: 1,
            }}
          />
        ))}
      </div>
    </section>
  );
}
