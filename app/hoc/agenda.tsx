import { useState } from "react";
import { ArrowRight, Check, Undo2 } from "lucide-react";
import {
  shortDay,
  titles,
  type PlanInput,
  type Revision,
  type Task,
} from "@/lib/study/plan";
import { dayFormatter } from "@/lib/study/review";
import { agendaKeys, buildAgenda, minutesOn } from "@/lib/study/schedule";
import {
  completedTopics,
  type Dashboard,
  type Summary,
} from "@/lib/study/types";
import { useSubmit } from "./use-submit";

export default function Agenda({
  data,
  save,
  refresh,
  open,
  review,
  edit,
}: {
  data: Dashboard;
  save: (r: Revision) => void;
  refresh: () => void;
  open: (item: Summary) => void;
  review: () => void;
  edit: () => void;
}) {
  const { items, events, today, timezone } = data;
  const { plan, version, op } = data.plan!;
  const saved = plan.agenda?.date === today ? plan.agenda : undefined;
  const [minutes, setMinutes] = useState<number>();
  const { pending, busy, error, send, reset } = useSubmit<PlanInput, Revision>(
    save,
    "?plan",
  );
  const title = titles(items);
  const dayOf = dayFormatter(timezone);
  const completed = completedTopics(items, events);
  const reviewed = new Set(
    events
      .filter((e) => e.kind === "recall" && dayOf(e.at) === today)
      .map((e) => e.topicId),
  );
  const budget = minutes ?? minutesOn(plan, today);
  const next = buildAgenda({ ...data, plan, minutes: budget });
  // A lesson with several cards is done when none of them is due any more.
  const left = new Set(
    [...next.agenda.items, ...next.agenda.deferred]
      .filter((t) => t.kind === "review" && items.some((i) => i.id === t.id && i.cardIds))
      .map((t) => t.id),
  );
  const done = (t: Task) =>
    t.kind === "review" ? reviewed.has(t.id) && !left.has(t.id) : completed.has(t.id);
  const preview = !saved || minutes !== undefined;
  const shown = preview ? next.agenda : saved;
  const kept = new Set(next.agenda.items.map((t) => t.kind + t.id));
  // Only what the new budget pushes out of a day that was already confirmed.
  const dropped =
    saved && preview
      ? saved.items.filter((t) => !done(t) && !kept.has(t.kind + t.id))
      : [];
  const label = (t: Task) =>
    (t.kind === "review" ? "Ôn thẻ: " : "") + title(t.id);
  const spent = shown.items.reduce((sum, t) => sum + t.minutes, 0);

  async function apply() {
    const result = await send({
      op: "agenda",
      baseVersion: version,
      date: today,
      minutes: budget,
      expected: agendaKeys(next.agenda),
    });
    if (result) setMinutes(undefined);
    else refresh();
  }

  return (
    <section className="sh-box sh-agenda" aria-label="Lịch hôm nay">
      <div className="sh-agendahead">
        <h2>{preview ? "Đề xuất cho hôm nay" : "Lịch hôm nay"}</h2>
        <label>
          Số phút{" "}
          <input
            type="number"
            className="sh-input"
            min={0}
            max={1440}
            value={budget}
            disabled={!!pending}
            onChange={(e) => {
              const n = Math.round(Number(e.target.value));
              if (n >= 0 && n <= 1440) setMinutes(n);
            }}
          />
        </label>
      </div>
      <p>
        {preview ? "Dự kiến " : "Đã xếp "}{spent} phút trong {shown.budget} phút
        {shown.used > 0 && ` · đã học khoảng ${shown.used} phút khi xếp lịch`}
      </p>
      {!shown.items.length && (
        <p>
          {shown.used >= shown.budget && shown.budget > 0
            ? "Bạn đã đạt mục tiêu thời gian hôm nay."
            : "Chưa có bài phù hợp với thời gian còn lại."}{" "}
          <button className="sh-link" onClick={edit}>
            Mở lộ trình
          </button>
        </p>
      )}
      <ul className="sh-tasks">
        {shown.items.map((t) => (
          <li key={t.kind + t.id}>
            <button
              onClick={() => {
                const item = items.find((i) => i.id === t.id);
                if (t.kind === "review") review();
                else if (item) open(item);
              }}
            >
              <span>
                <strong>{label(t)}</strong>
                <small>
                  {t.minutes} phút · {t.reason}
                </small>
              </span>
              {done(t) ? (
                <span className="sh-finished">
                  <Check size={15} /> Xong
                </span>
              ) : (
                <ArrowRight size={16} />
              )}
            </button>
          </li>
        ))}
      </ul>
      {dropped.length > 0 && (
        <p>
          Sẽ bỏ khỏi hôm nay: {dropped.map((t) => `“${label(t)}”`).join(", ")}.
        </p>
      )}
      {shown.deferred.length > 0 && (
        <details>
          <summary>Để lại sau: {shown.deferred.length} việc</summary>
          <ul className="sh-changes">
            {shown.deferred.slice(0, 20).map((t) => (
              <li key={t.kind + t.id}>
                {label(t)} · {t.reason}.{" "}
                {t.suggest
                  ? `Gần nhất có chỗ ngày ${shortDay(t.suggest)}.`
                  : "Chưa có chỗ trong 7 ngày tới."}
              </li>
            ))}
          </ul>
        </details>
      )}
      {next.warnings.map((w) => (
        <p key={w}>{w}</p>
      ))}
      {preview &&
        next.blockers.map((b) => (
          <p key={b} role="alert">
            {b}
          </p>
        ))}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        {(preview || pending) && (
          <button
            className="sh-primary"
            disabled={busy || (!pending && next.blockers.length > 0)}
            onClick={apply}
          >
            {busy ? "Đang lưu…" : pending ? "Gửi lại" : "Áp dụng lịch này"}
          </button>
        )}
        {minutes !== undefined && (
          <button
            className="sh-search"
            disabled={busy}
            onClick={() => {
              reset();
              setMinutes(undefined);
              if (error) refresh();
            }}
          >
            Hủy
          </button>
        )}
        {!preview && !pending && op === "agenda" && version > 1 && (
          <button
            className="sh-link"
            disabled={busy}
            onClick={async () => {
              const result = await send({
                op: "restore",
                baseVersion: version,
                version: version - 1,
              });
              if (!result) refresh();
            }}
          >
            <Undo2 size={15} /> Hoàn tác lần xếp lịch
          </button>
        )}
      </div>
    </section>
  );
}
