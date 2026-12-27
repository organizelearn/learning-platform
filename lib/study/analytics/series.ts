import { diff, isTyped, matched } from "../practice";
import { addDays, buildDeck, dayFormatter } from "../review";
import { cardItems, langOf, type Dashboard, type Receipt } from "../types";

export interface DailyPoint {
  date: string;
  label: string;
  newItems: number;
  practiced: number;
  accuracy: number | null;
  wpm: number | null;
}

export interface BoxBucket {
  box: number;
  label: string;
  count: number;
  mastered: boolean;
}

export interface HeatmapCell {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface WeekStats {
  start: string;
  end: string;
  newItems: number;
  practiced: number;
  minutes: number;
  activeDays: number;
  wpm: number | null;
  accuracy: number | null;
  hardCards: { cardId: string; term: string; wrong: number }[];
}

export interface WeeklyReport {
  week: WeekStats;
  previous: WeekStats;
}

const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

const isGradedPractice = (e: Receipt) =>
  !e.pending &&
  ((e.kind === "practice" && e.practice?.phase === "test" && isTyped(e.practice.mode)) || e.kind === "typing");

/** Chuỗi thống kê theo ngày cho 14 / 30 / 90 ngày gần nhất. */
export function dailySeries(
  data: Pick<Dashboard, "events" | "today" | "timezone">,
  rangeDays: number,
): DailyPoint[] {
  const dayOf = dayFormatter(data.timezone);
  const days = Array.from({ length: rangeDays }, (_, i) => addDays(data.today, i - (rangeDays - 1)));
  const byDay = new Map<
    string,
    { newItems: Set<string>; practiced: number; ok: number; total: number; enChars: number; enMs: number }
  >();
  for (const d of days)
    byDay.set(d, { newItems: new Set(), practiced: 0, ok: 0, total: 0, enChars: 0, enMs: 0 });

  const firstSeen = new Map<string, string>();
  for (const e of [...data.events].reverse()) {
    if (e.pending || e.replaces) continue;
    const key = e.cardId ?? e.topicId;
    if (!firstSeen.has(key)) firstSeen.set(key, dayOf(e.at));
  }
  for (const [key, day] of firstSeen) {
    byDay.get(day)?.newItems.add(key);
  }

  for (const e of data.events) {
    if (e.pending || e.replaces) continue;
    const bucket = byDay.get(dayOf(e.at));
    if (!bucket) continue;
    if (isGradedPractice(e) || e.kind === "recall" || e.kind === "quiz" || e.kind === "passage") {
      bucket.practiced++;
    }
    if (isGradedPractice(e)) {
      bucket.total++;
      if (e.correct) bucket.ok++;
      if (langOf(e.track) === "en" && e.practice && e.practice.ms > 0) {
        const chars = matched(diff(e.answer ?? "", e.response ?? ""));
        if (chars > 0) {
          bucket.enChars += chars;
          bucket.enMs += e.practice.ms;
        }
      }
    }
  }

  return days.map((date) => {
    const b = byDay.get(date)!;
    return {
      date,
      label: shortDate(date),
      newItems: b.newItems.size,
      practiced: b.practiced,
      accuracy: b.total > 0 ? Math.round((100 * b.ok) / b.total) : null,
      wpm: b.enMs >= 1000 && b.enChars > 0 ? Math.round((b.enChars / 5 / b.enMs) * 60_000) : null,
    };
  });
}

/** Phân bố thẻ đã ôn vào 5 hộp SRS theo khoảng ôn (1 / 3 / 7 / 14 / 30+ ngày). Hộp 4–5 = Đã thuộc. */
export function srsBoxDistribution(
  data: Pick<Dashboard, "items" | "words" | "events" | "today" | "timezone" | "rules">,
): BoxBucket[] {
  const { due, later } = buildDeck(cardItems(data), data.events, data.today, data.timezone, data.rules);
  const counts = [0, 0, 0, 0, 0];
  for (const d of [...due, ...later]) {
    const iv = d.state?.interval ?? 0;
    const box = iv >= 30 ? 5 : iv >= 14 ? 4 : iv >= 7 ? 3 : iv >= 3 ? 2 : 1;
    counts[box - 1]++;
  }
  return counts.map((count, i) => ({
    box: i + 1,
    label: `Hộp ${i + 1}`,
    count,
    mastered: i + 1 >= 4,
  }));
}

/** Ma trận heatmap hoạt động 16 tuần gần nhất (112 ngày, kết thúc ở hôm nay). */
export function activityHeatmap(
  data: Pick<Dashboard, "events" | "today" | "timezone">,
  weeks = 16,
): HeatmapCell[] {
  const dayOf = dayFormatter(data.timezone);
  const totalDays = weeks * 7;
  const counts = new Map<string, number>();
  const start = addDays(data.today, -(totalDays - 1));
  for (const e of data.events) {
    if (e.pending || e.replaces) continue;
    const d = dayOf(e.at);
    if (d < start || d > data.today) continue;
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  return Array.from({ length: totalDays }, (_, i) => {
    const date = addDays(start, i);
    const count = counts.get(date) ?? 0;
    const level: HeatmapCell["level"] =
      count === 0 ? 0 : count <= 3 ? 1 : count <= 10 ? 2 : count <= 25 ? 3 : 4;
    return { date, count, level };
  });
}

/** Thứ Hai của tuần chứa ngày YYYY-MM-DD (tuần Việt Nam: T2 → CN). */
export function startOfWeek(day: string): string {
  const wd = new Date(day + "T00:00:00Z").getUTCDay(); // 0=Sun..6=Sat
  const offset = wd === 0 ? -6 : 1 - wd;
  return addDays(day, offset);
}

function summarizeWeek(
  data: Pick<Dashboard, "events" | "timezone">,
  start: string,
  end: string,
  firstSeen: Map<string, string>,
): WeekStats {
  const dayOf = dayFormatter(data.timezone);
  let newItems = 0;
  for (const day of firstSeen.values()) {
    if (day >= start && day <= end) newItems++;
  }
  const active = new Set<string>();
  let practiced = 0;
  let totalMs = 0;
  let ok = 0;
  let total = 0;
  let enChars = 0;
  let enMs = 0;
  const wrongMap = new Map<string, { term: string; wrong: number }>();

  for (const e of data.events) {
    if (e.pending || e.replaces) continue;
    const d = dayOf(e.at);
    if (d < start || d > end) continue;
    active.add(d);
    if (e.kind === "practice" && e.practice) totalMs += e.practice.ms;
    if (e.kind === "passage" && e.passage) totalMs += e.passage.ms;
    if (isGradedPractice(e) || e.kind === "recall" || e.kind === "quiz" || e.kind === "passage") {
      practiced++;
    }
    if (isGradedPractice(e)) {
      total++;
      if (e.correct) ok++;
      else {
        const id = e.cardId ?? e.topicId;
        const cur = wrongMap.get(id) ?? { term: e.answer ?? e.title, wrong: 0 };
        cur.wrong++;
        wrongMap.set(id, cur);
      }
      if (langOf(e.track) === "en" && e.practice && e.practice.ms > 0) {
        const chars = matched(diff(e.answer ?? "", e.response ?? ""));
        if (chars > 0) {
          enChars += chars;
          enMs += e.practice.ms;
        }
      }
    }
  }

  return {
    start,
    end,
    newItems,
    practiced,
    minutes: Math.round(totalMs / 60_000),
    activeDays: active.size,
    wpm: enMs >= 1000 && enChars > 0 ? Math.round((enChars / 5 / enMs) * 60_000) : null,
    accuracy: total > 0 ? Math.round((100 * ok) / total) : null,
    hardCards: [...wrongMap.entries()]
      .map(([cardId, v]) => ({ cardId, ...v }))
      .sort((a, b) => b.wrong - a.wrong)
      .slice(0, 6),
  };
}

/** Tổng kết tuần (`weekOffset = 0` là tuần này, `-1` là tuần trước) kèm tuần liền trước để so sánh delta. */
export function weeklyReport(
  data: Pick<Dashboard, "events" | "today" | "timezone">,
  weekOffset = 0,
): WeeklyReport {
  const dayOf = dayFormatter(data.timezone);
  const firstSeen = new Map<string, string>();
  for (const e of [...data.events].reverse()) {
    if (e.pending || e.replaces) continue;
    const key = e.cardId ?? e.topicId;
    if (!firstSeen.has(key)) firstSeen.set(key, dayOf(e.at));
  }
  const monday = addDays(startOfWeek(data.today), weekOffset * 7);
  const sunday = addDays(monday, 6);
  const prevMonday = addDays(monday, -7);
  const prevSunday = addDays(monday, -1);
  return {
    week: summarizeWeek(data, monday, sunday, firstSeen),
    previous: summarizeWeek(data, prevMonday, prevSunday, firstSeen),
  };
}
