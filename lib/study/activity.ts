import { addDays, dayFormatter } from "./review";
import type { Dashboard } from "./types";

// Count distinct lessons, but keep each review. A correction isn't another review.
export function recentActivity({ today, timezone, events }: Pick<Dashboard, "today" | "timezone" | "events">) {
  const dayOf = dayFormatter(timezone);
  const days = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const active = new Set<string>();
  const lessons = new Set<string>();
  let reviews = 0;
  for (const e of events) {
    if (e.replaces) continue;
    const date = dayOf(e.at);
    if (date < days[0] || date > today) continue;
    active.add(date);
    if (e.kind === "complete") lessons.add(e.topicId);
    if (e.kind === "recall") reviews++;
  }
  return {
    calendar: days.map((date) => ({ date, studied: active.has(date) })),
    active: active.size,
    lessons: lessons.size,
    reviews,
  };
}
