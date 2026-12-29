import { useState } from "react";
import { ArrowRight, ChevronRight, CircleCheckBig, Clock3, History, RotateCcw, Sparkles } from "lucide-react";
import { startOfWeek, weeklyReport } from "@/lib/study/analytics/series";
import type { Revision } from "@/lib/study/plan";
import type { SmartFlow } from "@/lib/study/session-flow";
import { motivation } from "@/lib/study/skills";
import { placeOf, type Dashboard, type Summary, type Track } from "@/lib/study/types";
import Activity from "./activity";
import Agenda from "./agenda";
import FirstSteps from "./first-steps";
import { Badge, LessonList } from "./lesson-list";
import type { RouteState } from "./route-state";
import { canResume, flowOf, type Sitting } from "./session-store";
import { stepNames } from "./smart-session";
import { WeeklySummary } from "./weekly-summary";

const names: Partial<Record<Track, string>> = {
  TOEIC: "Tiếng Anh công sở",
  IELTS: "Tiếng Anh học thuật",
  HSK: "Tiếng Trung",
  "Tiếng Anh": "Tiếng Anh bổ sung & gói có sẵn",
  "Tiếng Trung": "Tiếng Trung bổ sung",
  "Kiến thức": "Các lĩnh vực của tôi",
  FIFO: "Ví dụ kỹ thuật",
};
const WEEKLY = "studyhub:weekly-seen";
const LESSONS: RouteState = { view: "library", tab: "lessons" };
const REVIEW: RouteState = { view: "practice", tab: "due" };

function about(step: SmartFlow["steps"][number]) {
  if (step.kind === "review")
    return `${step.cardIds.length}${step.totalDue > step.cardIds.length ? "/" + step.totalDue : ""} thẻ`;
  if (step.kind === "mistakes") return `${step.questions.length + step.cardIds.length} mục sai ở lần gần nhất`;
  return step.fromPlan ? "Bài tiếp theo trong lộ trình" : placeOf(step.item);
}

/** One thing to do now. Everything below it is a way around that choice. */
export default function Today({ data, courses, completed, flow, sitting, hero, due, begin, resume, go, open, savePlan, refresh }: {
  data: Dashboard;
  courses: Track[];
  completed: Set<string>;
  flow: SmartFlow;
  sitting?: Sitting;
  // The lesson to go on with.
  hero?: Summary;
  due: number;
  begin: (flow: SmartFlow) => void;
  resume: () => void;
  go: (to: RouteState) => void;
  open: (item: Summary) => void;
  savePlan: (plan: Revision) => void;
  refresh: () => void;
}) {
  const [weeklySeen, setWeeklySeen] = useState(() => {
    try {
      return window.localStorage.getItem(WEEKLY) ?? "";
    } catch {
      // Storage is not allowed here.
      return "";
    }
  });
  const { items, events } = data;
  const { streak, goal, done } = motivation(data);
  const date = new Date(data.today + "T00:00:00Z").toLocaleDateString("vi-VN", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long",
  });
  const half = canResume(sitting, data) ? { at: sitting.at, steps: flowOf(sitting, data).steps } : undefined;
  // An empty sitting of today is what a finished one leaves behind.
  const finished = !!sitting && sitting.owner === data.owner && sitting.day === data.today && !sitting.steps.length;
  const enough = finished || (!!goal && done >= goal);
  const week = startOfWeek(data.today);
  const last = weeklySeen === week ? undefined : weeklyReport(data, -1);

  // Programmes that are under way, the latest one first. Before the first lesson all of them are a choice.
  const recent = [...new Set(events.map((e) => e.topicId))].flatMap((id) => items.find((i) => i.id === id) ?? []);
  const count = (t: Track) => {
    const set = items.filter((i) => i.track === t);
    return { track: t, total: set.length, done: set.filter((i) => completed.has(i.id)).length };
  };
  const rank = (t: Track) => {
    const at = recent.findIndex((i) => i.track === t);
    return at < 0 ? Infinity : at;
  };
  const started = courses.map(count)
    .filter(({ track, total, done }) => done < total && (done > 0 || rank(track) < Infinity))
    .sort((a, b) => (rank(a.track) === rank(b.track) ? 0 : rank(a.track) - rank(b.track)))
    .slice(0, 3);
  const shown = started.length ? started : courses.map(count);

  return (
    <>
      <div className="sh-heading">
        <div>
          <p className="sh-date">{date}</p>
          <h1>Hôm nay</h1>
        </div>
      </div>
      <section className="sh-hero sh-today-hero" data-state={half ? "half" : enough ? "enough" : undefined}>
        <div className="sh-kicker">
          {half ? <History size={16} /> : enough ? <CircleCheckBig size={16} /> : <Sparkles size={16} />}
          {half ? "Đang học dở" : finished ? "Đã xong phiên hôm nay" : enough ? "Đã đạt mục tiêu hôm nay" : `Chuỗi ${streak} ngày`}
          {goal ? ` · Hôm nay ${done}/${goal} mục` : ""}
        </div>
        <h2>Phiên học hôm nay</h2>
        {half ? (
          <>
            <p>Bước {half.at + 1}/{half.steps.length} · {stepNames[half.steps[half.at].kind]}: {half.steps[half.at].title}</p>
            <button className="sh-primary" onClick={resume}>
              Tiếp tục phiên <ArrowRight size={18} />
            </button>
            {flow.steps.length > 0 && (
              <div className="sh-hero-links">
                <button onClick={() => begin(flow)}><RotateCcw size={14} aria-hidden /> Bắt đầu lại từ đầu</button>
              </div>
            )}
          </>
        ) : (
          <>
            <p>
              {flow.summary}
              {flow.steps.length > 0 && (
                <>
                  {" "}
                  <span className="sh-flow-time"><Clock3 size={15} /> ~{flow.totalMinutes} phút</span>
                </>
              )}
            </p>
            {flow.steps.length > 0 ? (
              <>
                <ol className="sh-flow-preview" aria-label="Các chặng của phiên">
                  {flow.steps.map((step) => (
                    <li key={step.kind}>
                      <strong>{step.title}</strong>
                      <small>{about(step)} · {step.minutes} phút</small>
                    </li>
                  ))}
                </ol>
                <button className="sh-primary" onClick={() => begin(flow)}>
                  {enough ? "Học thêm một phiên" : "Bắt đầu phiên hôm nay"} <ArrowRight size={18} />
                </button>
              </>
            ) : (
              <button className="sh-primary" onClick={() => go(LESSONS)}>
                Chọn bài để học thêm <ArrowRight size={18} />
              </button>
            )}
            <div className="sh-hero-links">
              {hero && !completed.has(hero.id) && <button onClick={() => open(hero)}>Chỉ mở bài: {hero.title}</button>}
              {due > 0 && <button onClick={() => go(REVIEW)}>Chỉ ôn thẻ</button>}
            </div>
          </>
        )}
      </section>
      <div className="sh-today">
        <div>
          <FirstSteps data={data} go={{
            path: () => go({ view: "plan" }),
            lesson: () => (hero ? open(hero) : go(LESSONS)),
            word: () => go({ view: "library", tab: "words" }),
            goal: () => go({ view: "settings", tab: "learning" }),
          }} />
          {data.plan && (
            <Agenda
              key={data.today}
              data={data}
              quiet={flow.steps.length > 0}
              save={savePlan}
              refresh={refresh}
              open={open}
              review={() => go(REVIEW)}
              edit={() => go({ view: "plan" })}
            />
          )}
          <div className="sh-section">
            <h2>{started.length ? "Học tiếp" : "Chọn chương trình"}</h2>
            <button onClick={() => go(LESSONS)}>
              Xem tất cả <ArrowRight size={16} />
            </button>
          </div>
          <div className="sh-courses">
            {shown.map(({ track, total, done }) => (
              <button className="sh-course" data-track={track} key={track} onClick={() => go({ view: "library", tab: "lessons", track })}>
                <div>
                  <Badge track={track} />
                  <span>
                    <strong>{track}</strong>
                    <small>{names[track]}</small>
                  </span>
                  <ChevronRight size={18} />
                </div>
                <progress max={total} value={done} data-done={done === total || undefined} aria-label={track} />
                <div>
                  <small>{done}/{total} bài</small>
                  <small>{Math.round((100 * done) / total)}%</small>
                </div>
              </button>
            ))}
          </div>
          {recent.length > 0 && <LessonList lessons={recent.slice(0, 3)} completed={completed} open={open} />}
        </div>
        <aside aria-label="Tuần này">
          <Activity data={data} report={() => go({ view: "report", tab: "overview" })} setGoal={() => go({ view: "settings", tab: "learning" })} />
          {last && last.week.practiced > 0 && (
            <WeeklySummary
              report={last}
              title="Tổng kết tuần trước"
              onDismiss={() => {
                setWeeklySeen(week);
                try {
                  window.localStorage.setItem(WEEKLY, week);
                } catch {
                  // Ignore restricted storage
                }
              }}
            />
          )}
        </aside>
      </div>
    </>
  );
}
