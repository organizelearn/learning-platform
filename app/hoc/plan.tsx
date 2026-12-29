import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Lock,
  LockOpen,
  Plus,
  Trash2,
} from "lucide-react";
import {
  addGoal,
  addTopics,
  applyPath,
  checkChange,
  checkPlan,
  describeChanges,
  emptyPlan,
  goalTypes,
  pathUpdate,
  priorities,
  removeGoal,
  shortDay,
  titles,
  type Goal,
  type Path,
  type Plan,
  type PlanInput,
  type Revision,
  type RevisionInfo,
  type Step,
} from "@/lib/study/plan";
import {
  completedTopics,
  fold,
  type Dashboard,
  type Summary,
} from "@/lib/study/types";
import { nextLesson } from "@/lib/study/session-flow";
import { comparePlans, mergePlans, type Choice } from "@/lib/study/merge";
import { writeKept } from "@/lib/study/device";
import { request } from "./request";
import { useSubmit } from "./use-submit";

export type Draft = {
  base: number;
  // The saved plan that the draft started from, needed to merge with a newer one.
  from: Plan;
  plan: Plan;
  unlocked: string[];
};
type Props = {
  data: Dashboard;
  draft?: Draft;
  setDraft: (d?: Draft) => void;
  save: (r: Revision) => void;
  refresh: () => void;
  open: (item: Summary) => void;
};

const weekdays = [
  "Thứ hai",
  "Thứ ba",
  "Thứ tư",
  "Thứ năm",
  "Thứ sáu",
  "Thứ bảy",
  "Chủ nhật",
];
const opNames = {
  save: "Lưu lộ trình",
  exam: "Đổi ngày thi",
  restore: "Khôi phục",
  agenda: "Xếp lịch ngày",
};

function Changes({ list }: { list: string[] }) {
  return (
    <ul className="sh-changes">
      {list.map((text, i) => (
        <li key={i}>{text}</li>
      ))}
    </ul>
  );
}

function GoalForm({
  paths,
  today,
  add,
  cancel,
}: {
  paths: Path[];
  today: string;
  add: (goal: Goal, path?: Path) => void;
  cancel?: () => void;
}) {
  const [pathId, setPathId] = useState("");
  const path = paths.find((p) => p.id === pathId);
  return (
    <form
      className="sh-box sh-form"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        add(
          {
            id: crypto.randomUUID(),
            name: String(form.get("name")).trim(),
            type: form.get("type") as Goal["type"],
            priority: Number(form.get("priority")) as Goal["priority"],
            examDate: String(form.get("examDate")) || undefined,
          },
          path,
        );
      }}
    >
      <h2>Mục tiêu mới</h2>
      <label>
        Tên mục tiêu
        <input
          name="name"
          className="sh-input"
          required
          maxLength={80}
          pattern=".*\S.*"
          placeholder="Ví dụ: TOEIC 550 trước hè"
        />
      </label>
      <label>
        Bắt đầu từ
        <select
          className="sh-input"
          value={pathId}
          onChange={(e) => setPathId(e.target.value)}
        >
          <option value="">Lộ trình trống</option>
          {paths.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      {path && (
        <p>
          Sao chép {path.topics.length} bài. Mẫu gốc không đổi khi bạn sửa lộ
          trình.
          {path.skipped.length > 0 &&
            ` Chưa hỗ trợ lab nên bản sao không có: ${path.skipped.join(", ")}.`}
        </p>
      )}
      <div className="sh-fields">
        <label>
          Loại
          <select name="type" className="sh-input">
            {Object.entries(goalTypes).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ưu tiên
          <select name="priority" className="sh-input" defaultValue="2">
            {[3, 2, 1].map((p) => (
              <option key={p} value={p}>
                {priorities[p as Goal["priority"]]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngày thi (nếu có)
          <input name="examDate" type="date" className="sh-input" min={today} />
        </label>
      </div>
      <div className="sh-start">
        <button className="sh-primary">
          <Plus size={16} /> Thêm mục tiêu
        </button>
        {cancel && (
          <button type="button" className="sh-search" onClick={cancel}>
            Đóng
          </button>
        )}
      </div>
    </form>
  );
}

// The exam date is saved on its own, so editing or restoring a plan never moves it.
function ExamDate({
  goal,
  base,
  today,
  disabled,
  save,
  refresh,
}: {
  goal: Goal;
  base: number;
  today: string;
  disabled: boolean;
  save: (r: Revision) => void;
  refresh: () => void;
}) {
  const [value, setValue] = useState<string>();
  const { pending, busy, error, send, reset } = useSubmit<PlanInput, Revision>(
    save,
    "?plan",
  );
  const current = goal.examDate ? shortDay(goal.examDate) : "chưa đặt";
  if (value === undefined)
    return (
      <span className="sh-exam">
        Ngày thi: {current}
        <button
          className="sh-link"
          disabled={disabled}
          title={disabled ? "Lưu hoặc bỏ thay đổi trước" : undefined}
          onClick={() => setValue(goal.examDate ?? "")}
        >
          Đổi ngày thi
        </button>
      </span>
    );
  return (
    <span className="sh-exam">
      <input
        type="date"
        className="sh-input"
        aria-label={"Ngày thi mới của " + goal.name}
        min={today}
        value={value}
        disabled={!!pending}
        onChange={(e) => setValue(e.target.value)}
      />
      <button
        className="sh-link"
        disabled={busy || value === (goal.examDate ?? "")}
        onClick={async () => {
          const saved = await send({
            op: "exam",
            baseVersion: base,
            goalId: goal.id,
            examDate: value || null,
          });
          if (saved) setValue(undefined);
        }}
      >
        {pending
          ? busy
            ? "Đang lưu…"
            : "Gửi lại"
          : `Xác nhận đổi ${current} → ${value ? shortDay(value) : "chưa đặt"}`}
      </button>
      <button
        className="sh-link"
        onClick={() => {
          reset();
          setValue(undefined);
          if (error) refresh();
        }}
      >
        Hủy
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}

function Versions({
  data,
  dirty,
  save,
  refresh,
}: {
  data: Dashboard;
  dirty: boolean;
  save: (r: Revision) => void;
  refresh: () => void;
}) {
  const current = data.plan!;
  const [list, setList] = useState<RevisionInfo[]>();
  const [old, setOld] = useState<Revision>();
  const [failure, setFailure] = useState("");
  const { pending, busy, error, send, reset } = useSubmit<PlanInput, Revision>(
    save,
    "?plan",
  );
  async function load<T>(path: string, done: (value: T) => void) {
    setFailure("");
    try {
      done(await request<T>("?plan" + path));
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Không thể tải.");
    }
  }
  const changes =
    old &&
    describeChanges(
      current.plan,
      {
        ...old.plan,
        goals: old.plan.goals.map((g) => {
          const now = current.plan.goals.find((x) => x.id === g.id);
          return now ? { ...g, examDate: now.examDate } : g;
        }),
      },
      titles(data.items),
    );
  return (
    <details
      className="sh-box sh-versions"
      onToggle={(e) => {
        if (e.currentTarget.open) void load("", setList);
      }}
    >
      <summary>Các phiên bản · đang dùng bản {current.version}</summary>
      {failure && <p role="alert">{failure}</p>}
      {old && changes ? (
        <>
          <h2>Khôi phục bản {old.version}</h2>
          {changes.length ? (
            <>
              <p>
                Sẽ tạo bản {current.version + 1} với các thay đổi sau. Ngày thi
                và kết quả học giữ nguyên.
              </p>
              <Changes list={changes} />
            </>
          ) : (
            <p>Bản này giống lộ trình đang dùng.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="sh-start">
            {changes.length > 0 && (
              <button
                className="sh-primary"
                disabled={busy || dirty}
                onClick={async () => {
                  const saved = await send({
                    op: "restore",
                    baseVersion: current.version,
                    version: old.version,
                  });
                  if (saved) setOld(undefined);
                }}
              >
                {busy
                  ? "Đang lưu…"
                  : pending
                    ? "Gửi lại"
                    : "Xác nhận khôi phục"}
              </button>
            )}
            <button
              className="sh-search"
              onClick={() => {
                reset();
                setOld(undefined);
                if (error) refresh();
              }}
            >
              Quay lại
            </button>
          </div>
          {dirty && <p>Lưu hoặc bỏ thay đổi đang sửa trước khi khôi phục.</p>}
        </>
      ) : (
        <ul className="sh-detail">
          {list?.map((r) => (
            <li key={r.id}>
              <span>
                Bản {r.version} · {opNames[r.op]}
                {r.restored && ` từ bản ${r.restored}`} ·{" "}
                {new Date(r.at).toLocaleString("vi-VN", {
                  dateStyle: "short",
                  timeStyle: "short",
                  timeZone: data.timezone,
                })}
              </span>
              {r.version !== current.version && (
                <button
                  className="sh-link"
                  onClick={() => load("=" + r.version, setOld)}
                >
                  Xem bản {r.version}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

export default function PlanView({
  data,
  draft,
  setDraft,
  save,
  refresh,
  open,
}: Props) {
  const { items, events, paths, today } = data;
  const version = data.plan?.version ?? 0;
  const current = data.plan?.plan ?? emptyPlan;
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState("");
  const { pending, busy, error, send, reset } = useSubmit<PlanInput, Revision>(
    (saved) => {
      setDraft(undefined);
      setConfirming(false);
      save(saved);
    },
    "?plan",
  );
  const title = titles(items);
  const byId = new Map(items.map((i) => [i.id, i]));
  const completed = completedTopics(items, events);
  // The day plan has its own operation, so a draft never carries an old one.
  const plan = draft
    ? {
        ...draft.plan,
        exceptions: current.exceptions,
        agenda: current.agenda,
      }
    : current;
  const unlocked = draft?.unlocked ?? [];
  const changes = draft ? describeChanges(current, plan, title) : [];
  const dirty = changes.length > 0;
  const stale = dirty && draft!.base !== version;
  const problems = (next: Plan, free = unlocked) => [
    ...checkPlan(next, items, events, current),
    ...checkChange(current, next, free, today, title),
  ];
  const issues = dirty ? problems(plan) : [];
  const choices = stale
    ? comparePlans(draft!.from, current, plan, title)
    : [];
  const chosen = (c: Choice) => picked[c.key] ?? c.side === "draft";
  const frozen = !!pending || busy;
  const goalId = plan.goals.some((g) => g.id === target)
    ? target
    : plan.goals[0]?.id;

  function edit(next: Plan, free = unlocked) {
    setNotice("");
    setDraft({
      // An untouched draft follows the latest version.
      base: dirty ? draft!.base : version,
      from: dirty ? draft!.from : current,
      plan: next,
      unlocked: free,
    });
  }
  const editGoal = (id: string, change: Partial<Goal>) =>
    edit({
      ...plan,
      goals: plan.goals.map((g) => (g.id === id ? { ...g, ...change } : g)),
    });
  const editStep = (id: string, change: Partial<Step>, free = unlocked) =>
    edit(
      {
        ...plan,
        steps: plan.steps.map((s) =>
          s.topicId === id ? { ...s, ...change } : s,
        ),
      },
      free,
    );
  function move(index: number, by: -1 | 1) {
    const steps = [...plan.steps];
    [steps[index], steps[index + by]] = [steps[index + by], steps[index]];
    const next = { ...plan, steps };
    const known = new Set(problems(plan).map((i) => i.message));
    const broken = problems(next).find((i) => !known.has(i.message));
    // Refuse a move that breaks a prerequisite or crosses a locked step, and say why.
    if (broken) setNotice(broken.message);
    else edit(next);
  }
  function discard() {
    reset();
    setDraft(undefined);
    setConfirming(false);
    setNotice("");
    refresh();
  }
  // Moves the draft onto the newest version. Nothing is saved before the next confirmation.
  function rebase(next: Plan) {
    reset();
    void writeKept("draft-before", draft);
    setDraft({ base: version, from: current, plan: next, unlocked });
    setPicked({});
    setConfirming(true);
  }
  async function submit() {
    const saved = await send({
      op: "save",
      // Never the newest version unseen: a stale draft must be reviewed first.
      baseVersion: draft?.base ?? version,
      plan: { goals: plan.goals, steps: plan.steps, budget: plan.budget },
      unlocked,
    });
    // Another device may have saved first. Load its version and keep this draft.
    if (!saved) refresh();
  }

  // The saved path as it is, not the draft: what to learn next must not follow an edit half way.
  const done = current.steps.filter((s) => completed.has(s.topicId)).length;
  const planned = nextLesson(data);
  const upNext = planned?.fromPlan ? planned.item : undefined;
  // With a path in use these are looked at now and then. While a path is new they are the work itself.
  const [settled] = useState(current.steps.length > 0);
  const inPlan = new Set(plan.steps.map((s) => s.topicId));
  const found = query.trim()
    ? items
        .filter(
          (i) =>
            !inPlan.has(i.id) &&
            fold([i.title, i.keyword, i.track, i.level].join(" ")).includes(
              fold(query),
            ),
        )
        .slice(0, 6)
    : [];
  const warnings = plan.steps.flatMap((s) =>
    plan.goals
      .filter(
        (g) =>
          s.goalIds.includes(g.id) &&
          s.date &&
          g.examDate &&
          s.date > g.examDate,
      )
      .map(
        (g) => `“${title(s.topicId)}” xếp sau ngày thi của “${g.name}”.`,
      ),
  );

  return (
    <>
      <div className="sh-heading">
        <h1>Lộ trình</h1>
        {plan.steps.length > 0 && (
          <small>
            {plan.steps.filter((s) => completed.has(s.topicId)).length}/
            {plan.steps.length} bài đã học
          </small>
        )}
      </div>
      {current.steps.length > 0 && (
        <section className="sh-box sh-plan-now" aria-label="Bài kế tiếp">
          <progress max={current.steps.length} value={done} data-done={done === current.steps.length || undefined} aria-label="Tiến độ lộ trình" />
          {upNext ? (
            <>
              <div>
                <small>Bài kế tiếp</small>
                <strong>{upNext.title}</strong>
                <small>{upNext.track} {upNext.level} · {upNext.minutes} phút</small>
              </div>
              <button className="sh-primary" onClick={() => open(upNext)}>
                Học bài này <ArrowRight size={16} />
              </button>
            </>
          ) : <p>{done === current.steps.length ? "Bạn đã học xong mọi bài trong lộ trình." : "Chưa có bài nào sẵn sàng. Xem ngày học ở bên dưới."}</p>}
        </section>
      )}
      <fieldset className="sh-plan" disabled={frozen}>
        {!plan.goals.length && (
          <p>
            Đặt một mục tiêu, chọn mẫu có sẵn hoặc tự thêm bài. Bạn quyết định
            thứ tự, ngày học và ngày thi.
          </p>
        )}
        {plan.goals.length > 0 && (
          <div className="sh-section">
            <h2>Mục tiêu</h2>
            {!adding && (
              <button onClick={() => setAdding(true)}>
                <Plus size={16} /> Thêm mục tiêu
              </button>
            )}
          </div>
        )}
        {(adding || !plan.goals.length) && (
          <GoalForm
            paths={paths}
            today={today}
            cancel={plan.goals.length ? () => setAdding(false) : undefined}
            add={(goal, path) => {
              edit(addGoal(plan, goal, path, items));
              setAdding(false);
            }}
          />
        )}
        {plan.goals.length > 0 && (
          <div className="sh-list">
            {plan.goals.map((g) => {
              const saved = current.goals.some((x) => x.id === g.id);
              const update = pathUpdate(g, paths);
              return (
                <div className="sh-goal" key={g.id}>
                  <strong>{g.name}</strong>
                  <small>
                    {goalTypes[g.type]} ·{" "}
                    {plan.steps.filter((s) => s.goalIds.includes(g.id)).length}{" "}
                    bài
                  </small>
                  <div className="sh-goalbar">
                    <label>
                      Ưu tiên{" "}
                      <select
                        aria-label={"Ưu tiên của " + g.name}
                        value={g.priority}
                        onChange={(e) =>
                          editGoal(g.id, {
                            priority: Number(
                              e.target.value,
                            ) as Goal["priority"],
                          })
                        }
                      >
                        {[3, 2, 1].map((p) => (
                          <option key={p} value={p}>
                            {priorities[p as Goal["priority"]]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {saved ? (
                      <ExamDate
                        goal={g}
                        base={version}
                        today={today}
                        disabled={dirty}
                        save={save}
                        refresh={refresh}
                      />
                    ) : (
                      <span>
                        Ngày thi:{" "}
                        {g.examDate ? shortDay(g.examDate) : "chưa đặt"}
                      </span>
                    )}
                    <button
                      className="sh-link"
                      aria-label={"Bỏ mục tiêu " + g.name}
                      onClick={() => edit(removeGoal(plan, g.id))}
                    >
                      <Trash2 size={14} /> Bỏ
                    </button>
                  </div>
                  {update && (
                    <div className="sh-feedback">
                      <strong>
                        Mẫu “{update.path.title}” có bản {update.path.version}
                      </strong>
                      {update.added.length + update.removed.length ? (
                        <Changes
                          list={[
                            ...update.added.map((id) => "Thêm " + title(id)),
                            ...update.removed.map((id) => "Bỏ " + title(id)),
                          ]}
                        />
                      ) : (
                        <p>Danh sách bài không đổi.</p>
                      )}
                      <div className="sh-start">
                        <button
                          className="sh-link"
                          onClick={() =>
                            edit(applyPath(plan, g.id, update, true, items))
                          }
                        >
                          Đưa vào bản nháp
                        </button>
                        <button
                          className="sh-link"
                          onClick={() =>
                            edit(applyPath(plan, g.id, update, false, items))
                          }
                        >
                          Giữ lộ trình của tôi
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {plan.goals.length > 0 && (
          <>
            <div className="sh-section">
              <h2>Thứ tự học</h2>
            </div>
            {notice && (
              <p role="alert" className="sh-error">
                {notice}
              </p>
            )}
            {!plan.steps.length && <p>Chưa có bài. Tìm và thêm bài bên dưới.</p>}
            <ol className="sh-list">
              {plan.steps.map((s, i) => {
                const item = byId.get(s.topicId);
                const name = item?.title ?? s.topicId;
                return (
                  <li className="sh-step" key={s.topicId}>
                    <details>
                      <summary>
                        <b>{i + 1}</b>
                        <span>
                          <strong>{name}</strong>
                          <small>
                            {item
                              ? `${item.track} ${item.level}`
                              : "Bài đã ẩn khỏi kho"}{" "}
                            · {s.minutes} phút
                            {s.date && ` · ${shortDay(s.date)}`}
                          </small>
                        </span>
                        {completed.has(s.topicId) && (
                          <span className="sh-finished">
                            <Check size={15} /> Đã học
                          </span>
                        )}
                      </summary>
                      <div className="sh-detail">
                        <div className="sh-fields">
                          <label>
                            Ngày học
                            <input
                              type="date"
                              className="sh-input"
                              min={today}
                              value={s.date ?? ""}
                              disabled={s.locked}
                              onChange={(e) =>
                                editStep(s.topicId, {
                                  date: e.target.value || undefined,
                                })
                              }
                            />
                          </label>
                          <label>
                            Số phút
                            <input
                              type="number"
                              className="sh-input"
                              min={1}
                              max={240}
                              value={s.minutes}
                              disabled={s.locked}
                              onChange={(e) => {
                                const n = Math.round(Number(e.target.value));
                                if (n >= 1 && n <= 240)
                                  editStep(s.topicId, { minutes: n });
                              }}
                            />
                          </label>
                        </div>
                        <div className="sh-goalbar">
                          {plan.goals.map((g) => (
                            <label key={g.id}>
                              <input
                                type="checkbox"
                                checked={s.goalIds.includes(g.id)}
                                onChange={(e) =>
                                  editStep(s.topicId, {
                                    goalIds: e.target.checked
                                      ? [...s.goalIds, g.id]
                                      : s.goalIds.filter((id) => id !== g.id),
                                  })
                                }
                              />{" "}
                              {g.name}
                            </label>
                          ))}
                        </div>
                        <div className="sh-start">
                          {item && (
                            <button
                              className="sh-link"
                              onClick={() => open(item)}
                            >
                              Vào bài học <ArrowRight size={14} />
                            </button>
                          )}
                          <button
                            className="sh-link"
                            disabled={s.locked}
                            onClick={() =>
                              edit({
                                ...plan,
                                steps: plan.steps.filter((x) => x !== s),
                              })
                            }
                          >
                            <Trash2 size={14} /> Bỏ khỏi lộ trình
                          </button>
                        </div>
                      </div>
                    </details>
                    <div className="sh-tools">
                      <button
                        aria-label={"Đưa lên: " + name}
                        disabled={!i || s.locked}
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp size={17} />
                      </button>
                      <button
                        aria-label={"Đưa xuống: " + name}
                        disabled={i === plan.steps.length - 1 || s.locked}
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown size={17} />
                      </button>
                      <button
                        aria-label={(s.locked ? "Mở khóa: " : "Khóa: ") + name}
                        aria-pressed={s.locked}
                        onClick={() =>
                          editStep(
                            s.topicId,
                            { locked: !s.locked },
                            s.locked
                              ? [...new Set([...unlocked, s.topicId])]
                              : unlocked,
                          )
                        }
                      >
                        {s.locked ? <Lock size={16} /> : <LockOpen size={16} />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <details className="sh-box sh-gap sh-fold" open={!settled || undefined}>
              <summary>Thêm bài</summary>
              {plan.goals.length > 1 && (
                <select
                  aria-label="Gắn bài mới vào mục tiêu"
                  value={goalId}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  {plan.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}
            <input
              type="search"
              className="sh-input"
              aria-label="Tìm bài để thêm"
              placeholder="Tìm chủ đề, từ vựng, Pinyin…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="sh-list">
              {found.map((i) => (
                <button
                  key={i.id}
                  className="sh-row"
                  onClick={() => edit(addTopics(plan, goalId!, [i.id], items))}
                >
                  <span className="sh-word">
                    <strong>{i.title}</strong>
                    <small>
                      {i.track} {i.level} · {i.minutes} phút
                    </small>
                  </span>
                  <Plus size={18} aria-label="Thêm" />
                </button>
              ))}
            </div>
            {query.trim() && !found.length && (
              <p>Không có bài phù hợp hoặc bài đã ở trong lộ trình.</p>
            )}
            </details>
            <details className="sh-box sh-gap sh-fold" open={!settled || undefined}>
            <summary>Phút học mỗi ngày</summary>
            <div className="sh-fields sh-week">
              {weekdays.map((name, i) => (
                <label key={name}>
                  {name}
                  <input
                    type="number"
                    className="sh-input"
                    min={0}
                    max={1440}
                    value={plan.budget[i]}
                    onChange={(e) => {
                      const n = Math.round(Number(e.target.value));
                      if (n >= 0 && n <= 1440)
                        edit({
                          ...plan,
                          budget: plan.budget.map((m, j) => (j === i ? n : m)),
                        });
                    }}
                  />
                </label>
              ))}
            </div>
            </details>
          </>
        )}
      </fieldset>
      {warnings.length > 0 && (
        <div className="sh-feedback">
          <strong>Cần để ý</strong>
          <Changes list={warnings} />
        </div>
      )}
      {(dirty || pending) && (
        <section className="sh-box sh-confirm" aria-label="Thay đổi chưa lưu">
          {stale && (
            <p role="alert">
              Lộ trình đã có bản {version} từ nơi khác, còn nháp của bạn bắt
              đầu từ bản {draft!.base}. Đánh dấu mục muốn lấy từ nháp. Mục để
              trống giữ như bản {version}.
            </p>
          )}
          {issues.length > 0 && (
            <div role="alert">
              <strong>Cần sửa trước khi lưu</strong>
              <Changes
                list={[...new Set(issues.map((i) => i.message))].slice(0, 5)}
              />
            </div>
          )}
          {stale && (
            <ul className="sh-merge">
              {choices.map((c) => (
                <li key={c.key}>
                  <label>
                    <input
                      type="checkbox"
                      checked={chosen(c)}
                      disabled={busy}
                      onChange={(e) =>
                        setPicked({ ...picked, [c.key]: e.target.checked })
                      }
                    />
                    <span>
                      {c.text}
                      <small>
                        {c.side === "both"
                          ? "Cả hai bên cùng sửa"
                          : c.side === "draft"
                            ? "Chỉ nháp sửa"
                            : `Chỉ bản ${version} sửa`}
                      </small>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {confirming && !stale && dirty && (
            <>
              <h2>Xem lại thay đổi</h2>
              <Changes list={changes} />
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="sh-start">
            {stale && !pending ? (
              <>
                <button
                  className="sh-primary"
                  disabled={busy || !choices.some(chosen)}
                  onClick={() =>
                    rebase(
                      mergePlans(
                        current,
                        plan,
                        new Set(choices.filter(chosen).map((c) => c.key)),
                      ),
                    )
                  }
                >
                  Ghép mục đã chọn
                </button>
                <button
                  className="sh-search"
                  disabled={busy}
                  onClick={() => rebase(plan)}
                >
                  Áp bản nháp lên bản {version}
                </button>
              </>
            ) : confirming ? (
              <button
                className="sh-primary"
                disabled={busy || (!pending && issues.length > 0)}
                onClick={submit}
              >
                {busy
                  ? "Đang lưu…"
                  : pending
                    ? "Gửi lại"
                    : "Xác nhận lưu"}
              </button>
            ) : (
              <button
                className="sh-primary"
                onClick={() => setConfirming(true)}
              >
                Xem {changes.length} thay đổi
              </button>
            )}
            <button className="sh-search" disabled={busy} onClick={discard}>
              {stale ? `Giữ bản ${version}` : "Bỏ thay đổi"}
            </button>
          </div>
        </section>
      )}
      {data.plan && (
        <Versions
          key={data.plan.version}
          data={data}
          dirty={dirty}
          save={save}
          refresh={refresh}
        />
      )}
    </>
  );
}
