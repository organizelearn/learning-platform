"use client";

import type { WeeklyReport } from "@/lib/study/analytics/series";

const fmtDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

function Delta({ current, previous, unit = "" }: { current: number | null; previous: number | null; unit?: string }) {
  if (current === null || previous === null) return null;
  const diff = current - previous;
  if (diff === 0) return <small>không đổi</small>;
  const color = diff > 0 ? "#10b981" : "#e11d48";
  return (
    <small style={{ color }}>
      {diff > 0 ? `+${diff}` : diff}
      {unit} so với tuần trước
    </small>
  );
}

export function WeeklySummary({
  report,
  title,
  onDismiss,
}: {
  report: WeeklyReport;
  title?: string;
  onDismiss?: () => void;
}) {
  const { week, previous } = report;
  const range = `${fmtDate(week.start)} – ${fmtDate(week.end)}`;
  return (
    <section className="sh-box sh-gap" aria-label={title ?? "Tổng kết tuần"}>
      <div className="sh-heading" style={{ marginBottom: 10 }}>
        <div>
          <h2>{title ?? "Tổng kết tuần này"}</h2>
          <small style={{ color: "var(--muted-foreground)" }}>{range} · so với tuần trước</small>
        </div>
        {onDismiss && (
          <button type="button" className="sh-link" onClick={onDismiss}>
            Đã xem ✕
          </button>
        )}
      </div>
      <dl className="sh-facts">
        <div>
          <dt>Mục mới</dt>
          <dd>{week.newItems}</dd>
          <Delta current={week.newItems} previous={previous.newItems} />
        </div>
        <div>
          <dt>Lượt luyện</dt>
          <dd>{week.practiced}</dd>
          <Delta current={week.practiced} previous={previous.practiced} />
        </div>
        <div>
          <dt>Ngày có học</dt>
          <dd>{week.activeDays}/7</dd>
          <Delta current={week.activeDays} previous={previous.activeDays} unit=" ngày" />
        </div>
        <div>
          <dt>Thời gian gõ</dt>
          <dd>{week.minutes} phút</dd>
          <Delta current={week.minutes} previous={previous.minutes} unit=" phút" />
        </div>
        <div>
          <dt>Tốc độ TB</dt>
          <dd>{week.wpm === null ? "—" : `${week.wpm} WPM`}</dd>
          <Delta current={week.wpm} previous={previous.wpm} unit=" WPM" />
        </div>
        <div>
          <dt>Chính xác</dt>
          <dd>{week.accuracy === null ? "—" : `${week.accuracy}%`}</dd>
          <Delta current={week.accuracy} previous={previous.accuracy} unit="%" />
        </div>
      </dl>
      {week.hardCards.length > 0 && (
        <p style={{ marginTop: 10, marginBottom: 0, fontSize: 13 }}>
          <strong>Hay sai tuần này:</strong>{" "}
          {week.hardCards.map((c, i) => (
            <span key={c.cardId}>
              {i > 0 && " · "}
              <b>{c.term}</b> ({c.wrong} lần)
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
