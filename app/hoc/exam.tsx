import { useEffect, useRef, useState } from "react";
import { ArrowRight, Pencil, Plus, Trash2, ClipboardList } from "lucide-react";
import {
  checkBlueprint,
  describeBlueprint,
  errorKinds,
  examTypes,
  totalWeight,
  type Blueprint,
  type ErrorKind,
  type Part,
} from "@/lib/study/exam";
import type { ExamInput, OpenRun } from "@/lib/study/exam-store";
import { titles } from "@/lib/study/plan";
import { fold, questionCountOf, questionsIn, type Dashboard, type Summary } from "@/lib/study/types";
import { Pager, useListPage } from "@/components/pager";
import { paged } from "@/lib/paging";
import { stamp } from "./device";
import { Empty } from "./empty";
import { request } from "./request";
import type { Runs } from "./route-state";
import { useRun } from "./use-run";
import { useSubmit } from "./use-submit";

type Saved = Dashboard["exams"][number];
const newPart = (weight: number): Part => ({
  id: crypto.randomUUID(),
  name: "",
  weight,
  required: true,
  topics: [],
  questions: 1,
});

function PartEditor({
  part,
  data,
  change,
  remove,
}: {
  part: Part;
  data: Dashboard;
  change: (p: Part) => void;
  remove?: () => void;
}) {
  const [query, setQuery] = useState("");
  const title = titles(data.items);
  const groups = [...new Set(data.items.map((i) => i.track + " " + i.level))];
  const found = query.trim()
    ? data.items
        .filter(
          (i) =>
            !part.topics.includes(i.id) &&
            fold([i.title, i.keyword, i.track, i.level].join(" ")).includes(
              fold(query),
            ),
        )
        .slice(0, 6)
    : [];
  // Gaps to fill in and questions to listen to are not part of a mock exam.
  const quizzes = data.items
    .filter((i) => part.topics.includes(i.id))
    .reduce((sum, i) => sum + questionCountOf(i) - questionsIn(i, "fill") - questionsIn(i, "listening"), 0);
  const add = (ids: string[]) =>
    change({ ...part, topics: [...new Set([...part.topics, ...ids])] });
  return (
    <fieldset className="sh-box sh-part">
      <div className="sh-fields">
        <label>
          Tên phần
          <input
            className="sh-input"
            required
            maxLength={120}
            value={part.name}
            onChange={(e) => change({ ...part, name: e.target.value })}
          />
        </label>
        <label>
          Trọng số %
          <input
            type="number"
            className="sh-input"
            min={0}
            max={100}
            step="any"
            value={part.weight}
            onChange={(e) =>
              change({ ...part, weight: Number(e.target.value) })
            }
          />
        </label>
        <label>
          Số câu thi thử
          <input
            type="number"
            className="sh-input"
            min={0}
            max={100}
            value={part.questions}
            onChange={(e) =>
              change({
                ...part,
                questions: Math.min(100, Math.max(0, Math.round(Number(e.target.value)))),
              })
            }
          />
        </label>
      </div>
      <p>
        {part.topics.length} bài, {quizzes} câu trắc nghiệm
        {part.questions > quizzes && `. Thi thử sẽ chỉ có ${quizzes} câu`}.
      </p>
      {part.topics.length > 0 && (
        <div className="sh-chips">
          {part.topics.slice(0, 30).map((id) => (
            <button
              type="button"
              key={id}
              aria-label={"Bỏ " + title(id)}
              onClick={() =>
                change({ ...part, topics: part.topics.filter((x) => x !== id) })
              }
            >
              {title(id)} ×
            </button>
          ))}
          {part.topics.length > 30 && <span>và {part.topics.length - 30} bài</span>}
        </div>
      )}
      <div className="sh-fields">
        <label>
          Thêm từng bài
          <input
            type="search"
            className="sh-input"
            placeholder="Tìm chủ đề, từ vựng…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Thêm cả mốc
          <select
            className="sh-input"
            value=""
            onChange={(e) =>
              add(
                data.items
                  .filter((i) => i.track + " " + i.level === e.target.value)
                  .map((i) => i.id),
              )
            }
          >
            <option value="">Chọn mốc</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>
      {found.map((i) => (
        <button
          type="button"
          key={i.id}
          className="sh-link"
          onClick={() => {
            add([i.id]);
            setQuery("");
          }}
        >
          <Plus size={14} /> {i.title} · {i.track} {i.level}
        </button>
      ))}
      <div className="sh-goalbar">
        <label>
          <input
            type="checkbox"
            checked={part.required}
            onChange={(e) => change({ ...part, required: e.target.checked })}
          />{" "}
          Phần bắt buộc
        </label>
        {remove && (
          <button type="button" className="sh-link" onClick={remove}>
            <Trash2 size={14} /> Bỏ phần
          </button>
        )}
      </div>
    </fieldset>
  );
}

function Editor({
  exam,
  data,
  done,
}: {
  exam?: Saved;
  data: Dashboard;
  // `changed` is false when the owner only closed the form.
  done: (changed: boolean) => void;
}) {
  const [key] = useState(() => exam?.key ?? crypto.randomUUID());
  const [value, setValue] = useState<Blueprint>(
    () =>
      exam?.value ?? {
        name: "",
        organisation: "",
        code: "",
        source: "",
        effectiveOn: data.today,
        type: "theory",
        minutes: 60,
        parts: [newPart(100)],
      },
  );
  const [reviewing, setReviewing] = useState(false);
  const { pending, busy, error, send } = useSubmit<ExamInput, Saved>(
    () => done(true),
    "?exam",
  );
  const set = (change: Partial<Blueprint>) => {
    setReviewing(false);
    setValue({ ...value, ...change });
  };
  const issues = checkBlueprint(value, data.items);
  const changes = describeBlueprint(exam?.value, value, titles(data.items));
  const total = totalWeight(value.parts);
  const field = (
    name: "name" | "organisation" | "code" | "source",
    label: string,
    type = "text",
  ) => (
    <label>
      {label}
      <input
        className="sh-input"
        type={type}
        required
        value={value[name]}
        placeholder={name === "source" ? "https://…" : undefined}
        pattern={name === "source" ? "https://.+" : undefined}
        onChange={(e) => set({ [name]: e.target.value })}
      />
    </label>
  );
  return (
    <form
      className="sh-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reviewing) setReviewing(true);
        else
          void send({
            op: "blueprint",
            key,
            baseVersion: exam?.version ?? 0,
            value,
          });
      }}
    >
      <fieldset disabled={busy || !!pending} className="sh-plan sh-form">
        <div className="sh-fields">
          {field("name", "Tên kỳ thi")}
          {field("organisation", "Tổ chức")}
          {field("code", "Mã kỳ thi")}
          {field("source", "Nguồn công khai", "url")}
          <label>
            Ngày hiệu lực
            <input
              type="date"
              className="sh-input"
              required
              value={value.effectiveOn}
              onChange={(e) => set({ effectiveOn: e.target.value })}
            />
          </label>
          <label>
            Loại thi
            <select
              className="sh-input"
              value={value.type}
              onChange={(e) =>
                set({ type: e.target.value as Blueprint["type"] })
              }
            >
              {Object.entries(examTypes).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Phút làm bài
            <input
              type="number"
              className="sh-input"
              min={1}
              max={600}
              value={value.minutes}
              onChange={(e) =>
                set({
                  minutes: Math.min(600, Math.max(1, Math.round(Number(e.target.value)))),
                })
              }
            />
          </label>
          <label>
            Gắn mục tiêu
            <select
              className="sh-input"
              value={value.goalId ?? ""}
              onChange={(e) => set({ goalId: e.target.value || undefined })}
            >
              <option value="">Không gắn</option>
              {data.plan?.plan.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mức đạt % (nếu có nguồn)
            <input
              type="number"
              className="sh-input"
              min={0}
              max={100}
              value={value.passMark?.percent ?? ""}
              onChange={(e) =>
                set({
                  passMark: e.target.value
                    ? {
                        percent: Number(e.target.value),
                        source: value.passMark?.source ?? "",
                      }
                    : undefined,
                })
              }
            />
          </label>
          {value.passMark && (
            <label>
              Nguồn của mức đạt
              <input
                className="sh-input"
                required
                value={value.passMark.source}
                onChange={(e) =>
                  set({
                    passMark: { ...value.passMark!, source: e.target.value },
                  })
                }
              />
            </label>
          )}
        </div>
        {value.parts.map((p) => (
          <PartEditor
            key={p.id}
            part={p}
            data={data}
            change={(next) =>
              set({
                parts: value.parts.map((x) => (x.id === p.id ? next : x)),
              })
            }
            remove={
              value.parts.length > 1
                ? () =>
                    set({ parts: value.parts.filter((x) => x.id !== p.id) })
                : undefined
            }
          />
        ))}
        <button
          type="button"
          className="sh-link"
          onClick={() =>
            set({
              parts: [...value.parts, newPart(Math.max(0, 100 - total))],
            })
          }
        >
          <Plus size={15} /> Thêm phần
        </button>
      </fieldset>
      <p>Tổng trọng số: {total}%</p>
      {issues.map((i) => (
        <p role="alert" key={i}>
          {i}
        </p>
      ))}
      {reviewing && (
        <div className="sh-feedback">
          <strong>
            {exam
              ? `Tạo bản ${exam.version + 1}, bản ${exam.version} vẫn giữ nguyên`
              : "Xem lại trước khi lưu"}
          </strong>
          <ul className="sh-changes">
            {changes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
            {!changes.length && <li>Chưa có thay đổi.</li>}
          </ul>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button
          className="sh-primary"
          disabled={
            busy || (!pending && (issues.length > 0 || (reviewing && !changes.length)))
          }
        >
          {busy
            ? "Đang lưu…"
            : pending
              ? "Gửi lại"
              : reviewing
                ? "Xác nhận lưu"
                : "Xem thay đổi"}
        </button>
        <button
          type="button"
          className="sh-search"
          disabled={busy}
          onClick={() => done(false)}
        >
          Đóng
        </button>
      </div>
    </form>
  );
}

function Countdown({ deadline, over }: { deadline: string; over: () => void }) {
  const [left, setLeft] = useState(() => Date.parse(deadline) - Date.now());
  const latest = useRef(over);
  useEffect(() => {
    latest.current = over;
  });
  useEffect(() => {
    const timer = setInterval(() => {
      const next = Date.parse(deadline) - Date.now();
      setLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        latest.current();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [deadline]);
  const s = Math.max(0, Math.ceil(left / 1000));
  return (
    <b role="timer">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </b>
  );
}

function Run({
  initial,
  data,
  open,
  exit,
}: {
  initial: OpenRun;
  data: Dashboard;
  open: (item: Summary) => void;
  exit: () => void;
}) {
  const [run, setRun] = useState(initial);
  const [answers, setAnswers] = useState(initial.answers);
  const [asking, setAsking] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const { pending, busy, error, send } = useSubmit<ExamInput, OpenRun>(
    setRun,
    "?exam",
  );
  const title = titles(data.items);
  const result = run.result;
  // Saves every choice at once, one request at a time so the last choice wins.
  const unsent = useRef<Record<string, string>>({});
  const sending = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function flush() {
    if (sending.current) return;
    sending.current = true;
    while (alive.current && Object.keys(unsent.current).length) {
      const batch = unsent.current;
      unsent.current = {};
      try {
        const saved = await request<OpenRun>("?exam", {
          op: "answer",
          id: crypto.randomUUID(),
          run: run.id,
          answers: batch,
        });
        setUnsaved(false);
        if (saved.result) {
          setRun(saved);
          break;
        }
      } catch (e) {
        unsent.current = { ...batch, ...unsent.current };
        setUnsaved(true);
        // Writing is locked. Asking again would not help, the next choice tries once more.
        if ((e as { status?: number }).status === 423) break;
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    sending.current = false;
  }
  function choose(question: string, choice: string) {
    setAnswers({ ...answers, [question]: choice });
    unsent.current[question] = choice;
    void flush();
  }
  const finish = () => send({ op: "finish", run: run.id, answers });
  const answered = Object.keys(answers).length;
  if (!result)
    return (
      <div data-focus>
        <div className="sh-heading">
          <h1>{run.name}</h1>
          <Countdown deadline={run.deadline} over={() => void finish()} />
        </div>
        <p>
          Đã chọn {answered}/{run.questions.length} câu. Câu bỏ trống tính sai.
          Hết giờ thì máy chủ chấm phần đã nhận.
        </p>
        {unsaved && (
          <p role="alert">
            Lựa chọn vừa rồi chưa tới máy chủ. Giữ trang này mở, máy sẽ tự gửi
            lại khi có mạng.
          </p>
        )}
        <ol className="sh-exam">
          {run.questions.map((q, n) => (
            <li className="sh-box" key={q.id}>
              <small>
                Câu {n + 1} · {run.parts.find((p) => p.id === q.partId)?.name}
              </small>
              <h2>{q.prompt}</h2>
              {q.choices.map((choice, i) => (
                <button
                  key={choice}
                  className="sh-option"
                  aria-pressed={answers[q.id] === choice}
                  disabled={busy || !!pending}
                  onClick={() => choose(q.id, choice)}
                >
                  <b>{String.fromCharCode(65 + i)}</b>
                  {choice}
                </button>
              ))}
            </li>
          ))}
        </ol>
        {error && <p role="alert">{error}</p>}
        <div className="sh-start">
          {asking || pending ? (
            <button className="sh-primary" disabled={busy} onClick={finish}>
              {busy
                ? "Đang nộp…"
                : pending
                  ? "Gửi lại"
                  : `Nộp bài, còn ${run.questions.length - answered} câu trống`}
            </button>
          ) : (
            <button className="sh-primary" onClick={() => setAsking(true)}>
              Nộp bài
            </button>
          )}
          <button className="sh-search" onClick={exit}>
            Rời trang, giờ vẫn chạy
          </button>
        </div>
      </div>
    );
  const wrong = run.questions.filter(
    (q) => run.answers[q.id] !== result.key[q.id].answer,
  );
  return (
    <>
      <div className="sh-heading">
        <h1>{run.name}</h1>
        <small>
          {stamp(result.finishedAt)}
          {result.timedOut && " · hết giờ"}
        </small>
      </div>
      <section className="sh-box">
        <dl className="sh-facts">
          <div>
            <dt>Điểm có trọng số</dt>
            <dd>
              {result.score === null ? "Chưa có điểm tổng" : result.score + "%"}
            </dd>
          </div>
          {run.parts.map((p, i) => (
            <div key={p.id}>
              <dt>
                {p.name} · {p.weight}%
              </dt>
              <dd>
                {result.parts[i].total
                  ? `${result.parts[i].correct}/${result.parts[i].total}`
                  : "Chưa có câu"}
              </dd>
            </div>
          ))}
        </dl>
        {result.score === null && (
          <p>Một phần bắt buộc chưa có câu nên không tính điểm tổng.</p>
        )}
      </section>
      <div className="sh-section">
        <h2>Cần xem lại: {wrong.length} câu</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      <ol className="sh-exam">
        {wrong.map((q) => {
          const item = data.items.find((i) => i.id === q.topicId);
          return (
            <li className="sh-box" key={q.id}>
              <h2>{q.prompt}</h2>
              <p>
                {run.answers[q.id]
                  ? `Bạn chọn: ${run.answers[q.id]}`
                  : "Bỏ trống"}{" "}
                · Đáp án: <strong>{result.key[q.id].answer}</strong>
              </p>
              <p>{result.key[q.id].explanation}</p>
              <div className="sh-goalbar">
                <label>
                  Loại lỗi{" "}
                  <select
                    value={run.labels?.[q.id] ?? "none"}
                    disabled={busy}
                    onChange={(e) =>
                      void send({
                        op: "label",
                        run: run.id,
                        question: q.id,
                        label: e.target.value as ErrorKind,
                      })
                    }
                  >
                    {Object.entries(errorKinds).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                {item && (
                  <button className="sh-link" onClick={() => open(item)}>
                    Ôn bài {title(q.topicId)} <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <button className="sh-search" onClick={exit}>
        Về danh sách
      </button>
    </>
  );
}

export default function Exams({
  data,
  refresh,
  open,
  runs: exercise,
}: {
  data: Dashboard;
  refresh: () => void;
  open: (item: Summary) => void;
  runs: Runs;
}) {
  const [editing, setEditing] = useState<Saved | "new">();
  const outlines = useListPage(data.exams.filter(e => !e.value.archived));
  const [run, setRun, close] = useRun<OpenRun>(exercise);
  const [failed, setFailed] = useState("");
  const [page, setPage] = useState(1);
  const { pending, busy, error, send } = useSubmit<ExamInput, OpenRun>(
    setRun,
    "?exam",
  );
  async function show(id: string) {
    setFailed("");
    try {
      setRun(await request<OpenRun>("?run=" + id));
    } catch (e) {
      setFailed(e instanceof Error ? e.message : "Không mở được lượt thi.");
    }
  }
  if (run)
    return (
      <Run
        key={run.id}
        initial={run}
        data={data}
        open={open}
        exit={() => {
          close();
          refresh();
        }}
      />
    );
  if (editing)
    return (
      <Editor
        exam={editing === "new" ? undefined : editing}
        data={data}
        done={(changed) => {
          setEditing(undefined);
          if (changed) refresh();
        }}
      />
    );
  const exams = data.exams.filter((e) => !e.value.archived), runs = paged(data.runs, page, 10);
  return (
    <>
      <div className="sh-section">
        <h2>Đề cương</h2>
        <button onClick={() => setEditing("new")}>
          <Plus size={16} /> Thêm đề cương
        </button>
      </div>
      {!exams.length && (
        <Empty icon={ClipboardList} title="Chưa có đề cương" action={
          <button className="sh-search" onClick={() => setEditing("new")}><Plus size={16} /> Nhập đề cương đầu tiên</button>
        }>
          Ghi lại cấu trúc kỳ thi từ nguồn công khai, chia phần và trọng số, rồi
          gắn bài học để theo dõi và thi thử.
        </Empty>
      )}
      {(error || failed) && <p role="alert">{error || failed}</p>}
      <div className="sh-list">
        {outlines.at.rows.map((e) => (
          <div className="sh-goal" key={e.key}>
            <strong>{e.value.name}</strong>
            <small>
              {e.value.organisation} · {e.value.code} · bản {e.version} · hiệu
              lực {e.value.effectiveOn} · {examTypes[e.value.type]}
            </small>
            <div className="sh-goalbar">
              <button
                className="sh-link"
                disabled={busy}
                onClick={() =>
                  void send({ op: "start", exam: e.key, version: e.version })
                }
              >
                {pending ? "Gửi lại" : `Thi thử ${e.value.minutes} phút`}{" "}
                <ArrowRight size={14} />
              </button>
              <button className="sh-link" onClick={() => setEditing(e)}>
                <Pencil size={14} /> Sửa thành bản mới
              </button>
            </div>
          </div>
        ))}
      </div>
      <Pager {...outlines} label="Trang đề cương" />
      {data.runs.length > 0 && (
        <>
          <div className="sh-section">
            <h2>Lượt thi thử</h2>
          </div>
          <ul className="sh-list sh-rows">
            {runs.rows.map((r) => (
              <li key={r.id}>
                <span>
                  <strong>{r.name}</strong>
                  <small>
                    {stamp(r.startedAt)} · đề cương bản {r.examVersion}
                    {r.finishedAt && ` · ${r.wrong} câu cần xem`}
                  </small>
                </span>
                <b>
                  {!r.finishedAt
                    ? "Đang làm"
                    : r.score === null
                      ? "Thiếu phần"
                      : r.score + "%"}
                </b>
                <button className="sh-link" onClick={() => show(r.id)}>
                  {r.finishedAt ? "Xem lại" : "Làm tiếp"}
                </button>
              </li>
            ))}
          </ul>
          <Pager at={runs} label="Các trang lượt thi" onPage={setPage} />
        </>
      )}
    </>
  );
}
