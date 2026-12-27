"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dailySeries, srsBoxDistribution } from "@/lib/study/analytics/series";
import type { Dashboard } from "@/lib/study/types";

const RANGES = [14, 30, 90] as const;

export function AnalyticsCharts({ data }: { data: Dashboard }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const series = useMemo(() => dailySeries(data, range), [data, range]);
  const boxes = useMemo(() => srsBoxDistribution(data), [data]);
  const xInterval = range <= 14 ? 0 : range <= 30 ? 3 : 9;
  const totalNew = series.reduce((a, d) => a + d.newItems, 0);
  const totalPracticed = series.reduce((a, d) => a + d.practiced, 0);

  return (
    <section className="sh-gap" aria-label="Biểu đồ học tập">
      <div className="sh-heading">
        <h2>Biểu đồ tiến bộ</h2>
        <div className="sh-choicebar" role="group" aria-label="Khoảng ngày biểu đồ">
          {RANGES.map((r) => (
            <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>
              {r} ngày
            </button>
          ))}
        </div>
      </div>

      <div className="sh-cards">
        <div className="sh-box">
          <strong>Mục mới mỗi ngày</strong>
          <small style={{ display: "block", color: "var(--muted-foreground)", marginBottom: 10 }}>
            {totalNew} mục mới trong {range} ngày
          </small>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 6, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={xInterval} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [`${v ?? 0} mục mới`, "Mới"]} />
                <Bar dataKey="newItems" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sh-box">
          <strong>Lượt luyện mỗi ngày</strong>
          <small style={{ display: "block", color: "var(--muted-foreground)", marginBottom: 10 }}>
            {totalPracticed} lượt trong {range} ngày
          </small>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 6, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={xInterval} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [`${v ?? 0} lượt`, "Luyện"]} />
                <Bar dataKey="practiced" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sh-box">
          <strong>Độ chính xác gõ (%)</strong>
          <small style={{ display: "block", color: "var(--muted-foreground)", marginBottom: 10 }}>
            Tỉ lệ gõ đúng theo ngày
          </small>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 6, right: 12, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={xInterval} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [v == null ? "Chưa có" : `${v}%`, "Chính xác"]} />
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sh-box">
          <strong>Tốc độ gõ tiếng Anh (WPM)</strong>
          <small style={{ display: "block", color: "var(--muted-foreground)", marginBottom: 10 }}>
            Số từ (5 ký tự) mỗi phút
          </small>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 6, right: 12, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={xInterval} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => [v == null ? "Chưa có" : `${v} WPM`, "Tốc độ"]} />
                <Line
                  type="monotone"
                  dataKey="wpm"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="sh-box sh-gap">
        <div className="sh-heading" style={{ marginBottom: 8 }}>
          <div>
            <strong>Phân bố thẻ theo 5 hộp ôn tập</strong>
            <small style={{ display: "block", color: "var(--muted-foreground)" }}>
              Hộp 1–3 đang học · Hộp 4–5 (khoảng ôn từ 14 ngày) tính là đã thuộc
            </small>
          </div>
        </div>
        <div style={{ width: "100%", height: 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={boxes} margin={{ top: 6, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v) => [`${v ?? 0} thẻ`, "Số lượng"]} />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {boxes.map((b) => (
                  <Cell key={b.box} fill={b.mastered ? "#10b981" : "var(--primary)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
