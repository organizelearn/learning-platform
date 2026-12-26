import { useMemo } from "react";
import { ArrowUpRight, Check, BookOpenCheck, Layers } from "lucide-react";
import { recentActivity } from "@/lib/study/activity";
import type { Dashboard } from "@/lib/study/types";

export default function Activity({ data, report }: { data: Dashboard; report: () => void }) {
  const { calendar, active, lessons, reviews } = useMemo(() => recentActivity(data), [data]);
  return (
    <section className="sh-weekly" aria-label="Hoạt động 7 ngày qua">
      <div>
        <h2>7 ngày qua</h2>
        <button className="sh-link" onClick={report}>Chi tiết <ArrowUpRight size={16} /></button>
      </div>
      <p><b>{active}</b> / 7 ngày có học</p>
      <ol>
        {calendar.map(({ date, studied }) => {
          const day = new Date(date + "T00:00:00Z").getUTCDay();
          const label = date.slice(5).split("-").reverse().join("/") + (studied ? " đã học" : " chưa học");
          return (
            <li key={date} aria-label={label} title={label} aria-current={date === data.today ? "date" : undefined}>
              {day ? "T" + (day + 1) : "CN"}
              <span data-active={studied}>{studied ? <Check size={16} strokeWidth={3} /> : date.slice(-2)}</span>
            </li>
          );
        })}
      </ol>
      <div className="sh-week-total">
        <span><BookOpenCheck size={16} /> {lessons} bài đã học</span>
        <span><Layers size={16} /> {reviews} lượt ôn</span>
      </div>
    </section>
  );
}
