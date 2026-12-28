import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Check, CircleCheckBig, Keyboard, Plus, RotateCcw, SkipForward, X } from "lucide-react";
import { missingBefore } from "@/lib/study/search";
import { buildSmartFlow, type FlowStep, type SmartFlow } from "@/lib/study/session-flow";
import { motivation } from "@/lib/study/skills";
import { completedTopics, type Dashboard, type Lesson, type Receipt, type Summary } from "@/lib/study/types";
import type { Seed } from "@/lib/study/select";
import type { Link } from "@/lib/study/words";
import LessonView from "./lesson";
import QuickPanel, { type PanelMode } from "./quick-panel";
import { request } from "./request";
import { ReviewSession, type Deck } from "./review";
import type { RouteState } from "./route-state";
import { answeredIn, flowOf, type Sitting } from "./session-store";
import { CardRun, QuizRun } from "./skills";

type Props = {
  // Fixed for the whole sitting. What is learned on the way does not change the steps.
  sitting: Sitting;
  keep: (sitting: Sitting) => void;
  data: Dashboard;
  save: (r: Receipt) => void;
  refresh: () => void;
  openLesson: (item: Summary, order?: boolean) => void;
  exit: () => void;
  // Another sitting right after this one.
  begin: (flow: SmartFlow) => void;
  go: (to: RouteState) => void;
};
export const stepNames: Record<FlowStep["kind"], string> = { review: "Ôn thẻ", mistakes: "Sửa lỗi", lesson: "Bài mới" };

// One answer of the server, asked for again on request.
function useLoaded<T>(path: string) {
  const [tries, setTries] = useState(0);
  const [found, setFound] = useState<{ value?: T; error?: string }>({});
  useEffect(() => {
    let current = true;
    request<T>(path).then(
      (value) => current && setFound({ value }),
      (e: Error) => current && setFound({ error: e.message }),
    );
    return () => { current = false; };
  }, [path, tries]);
  return { ...found, retry: () => { setFound({}); setTries(tries + 1); } };
}
const Waiting = ({ error, retry }: { error?: string; retry: () => void }) => (
  <section className="sh-box sh-card">
    {error ? (
      <>
        <p role="alert">{error}</p>
        <button className="sh-primary" onClick={retry}>Thử lại</button>
      </>
    ) : <p role="status">Đang mở…</p>}
  </section>
);

type StepProps<K extends FlowStep["kind"]> = Pick<Props, "data" | "save" | "refresh" | "openLesson"> & {
  step: Extract<FlowStep, { kind: K }>;
  // Answers given since the sitting began. Coming back to a step does not ask for them again.
  answered: Receipt[];
  // What the button after this step says, and what it does.
  after: string;
  next: () => void;
};

const Passed = ({ children, after, next }: { children: string; after: string; next: () => void }) => (
  <section className="sh-box sh-card">
    <p>{children}</p>
    <button className="sh-primary" autoFocus onClick={next}>{after} <ArrowRight size={16} /></button>
  </section>
);

function ReviewStep({ step, answered, data, save, after, next }: StepProps<"review">) {
  const { value, error, retry } = useLoaded<Deck>("?review=1");
  // As it was when the step opened: a card answered now stays on screen until the next one.
  const [left] = useState(() => step.cardIds.filter((id) => !answered.some((e) => e.kind === "recall" && e.cardId === id)));
  if (!left.length) return <Passed after={after} next={next}>Bạn đã ôn hết thẻ của bước này.</Passed>;
  if (!value) return <Waiting error={error} retry={retry} />;
  const cards = left.flatMap((id) => value.cards.find((c) => c.card.id === id) ?? []);
  if (!cards.length)
    return <Passed after={after} next={next}>Các thẻ này không còn trong kho hoặc chưa được tải về máy.</Passed>;
  return <ReviewSession deck={{ digest: value.digest, cards }} data={data} save={save} exit={next} next={after} />;
}

function MistakeStep({ step, answered, data, save, openLesson, after, next }: StepProps<"mistakes">) {
  const { lang } = step;
  const [{ questions, cardIds }] = useState(() => ({
    questions: step.questions.filter((q) => !answered.some((e) => e.kind === "quiz" && e.questionId === q.id)),
    cardIds: step.cardIds.filter((id) => !answered.some((e) => e.practice?.phase === "test" && e.cardId === id)),
  }));
  const [typing, setTyping] = useState(!questions.length);
  if (!questions.length && !cardIds.length) return <Passed after={after} next={next}>Bạn đã làm lại hết lỗi của bước này.</Passed>;
  if (!typing) {
    const topics = new Set(questions.map((q) => q.topicId));
    return (
      <QuizRun quiz={{ items: data.items.filter((i) => topics.has(i.id)), only: questions.map((q) => q.id) }}
        data={data} save={save} open={openLesson} inFlow
        backName={cardIds.length ? "Sang từ gõ sai" : after}
        exit={() => (cardIds.length ? setTyping(true) : next())} />
    );
  }
  return <CardRun run={{ mode: "recall", lang, ids: cardIds }} data={data} save={save} exit={next} backName={after} inFlow />;
}

function LessonStep({ step: { item }, data, save, refresh, openLesson, next }: StepProps<"lesson">) {
  const { value, error, retry } = useLoaded<{ lesson: Lesson; digest: string }>("?topic=" + encodeURIComponent(item.id));
  const [panel, setPanel] = useState<{ mode: PanelMode; link?: Link; seed?: Seed }>();
  if (!value) return <Waiting error={error} retry={retry} />;
  const completed = completedTopics(data.items, data.events);
  const done = completed.has(item.id);
  return (
    <div className={panel ? "sh-reader has-panel" : "sh-reader"}>
      {panel && (
        <QuickPanel lesson={value.lesson} data={data} mode={panel.mode} link={panel.link} seed={panel.seed} refresh={refresh}
          onMode={(mode) => setPanel({ ...panel, mode })} onClose={() => setPanel(undefined)} />
      )}
      <LessonView lesson={value.lesson} digest={value.digest} done={done} events={data.events} save={save}
        missing={missingBefore(value.lesson.item, data.items, completed)}
        open={openLesson} words={data.words} take={(mode, seed) => setPanel({ ...panel, mode, seed })} note={(link) => setPanel({ mode: "note", link })} order={() => openLesson(item, true)}
        after={
          <div className="sh-next-lesson">
            <span>Bài đã lưu vào tiến độ. Bạn có thể luyện thêm trước khi đi tiếp.</span>
            <button className="sh-primary" onClick={next}>Hoàn tất bước này <ArrowRight size={16} /></button>
          </div>
        } />
    </div>
  );
}

function Result({ flow, data, events, exit, begin, go }: Pick<Props, "data" | "exit" | "begin" | "go"> & { flow: SmartFlow; events: Receipt[] }) {
  const { done, goal, streak } = motivation(data);
  const reviewed = new Set(events.filter((e) => e.kind === "recall").map((e) => e.cardId)).size;
  const fixed = new Set(
    events
      .filter((e) => e.correct && (e.kind === "quiz" || (e.kind === "practice" && e.practice?.phase === "test")))
      .map((e) => (e.kind === "quiz" ? e.questionId : e.cardId)),
  );
  // What could follow, asked for as a short sitting so that it stays an offer and not a second plan.
  const more = buildSmartFlow(data, 10);
  const wrong = more.steps.flatMap((s) => (s.kind === "mistakes" ? [s] : []));
  const left = wrong.reduce((sum, s) => sum + s.questions.length + s.cardIds.length, 0);
  return (
    <section className="sh-box sh-card" aria-label="Tổng kết phiên">
      <div className="sh-kicker"><CircleCheckBig size={16} /> Xong phiên học</div>
      <h2 tabIndex={-1} ref={focusOnMount}>Tổng kết phiên hôm nay</h2>
      <dl className="sh-facts">
        {flow.steps.map((step) =>
          step.kind === "review" ? (
            <div key={step.kind}><dt>Thẻ đã ôn</dt><dd>{reviewed}/{step.cardIds.length}</dd></div>
          ) : step.kind === "mistakes" ? (
            <div key={step.kind}>
              <dt>Lỗi đã sửa</dt>
              <dd>{[...step.questions.map((q) => q.id), ...step.cardIds].filter((id) => fixed.has(id)).length}/{step.questions.length + step.cardIds.length}</dd>
            </div>
          ) : (
            <div key={step.kind}>
              <dt>Bài đã học</dt>
              <dd>{events.some((e) => e.kind === "complete" && e.topicId === step.item.id) ? 1 : 0}/1</dd>
              <small>{step.item.title}</small>
            </div>
          ),
        )}
        <div>
          <dt>Mục tiêu hôm nay</dt>
          <dd>{goal ? `${done}/${goal} mục` : `${done} mục`}</dd>
          <small>Chuỗi {streak} ngày</small>
        </div>
      </dl>
      <button className="sh-primary" onClick={exit}>Về Hôm nay <ArrowRight size={16} /></button>
      <h3>Còn thời gian?</h3>
      <div className="sh-start">
        {left > 0 && (
          <button className="sh-search" onClick={() => begin({ ...more, steps: wrong, totalMinutes: wrong[0].minutes })}>
            <RotateCcw size={16} /> Luyện lại {left} mục sai
          </button>
        )}
        {more.steps.length > 0 ? (
          <button className="sh-search" onClick={() => begin(more)}>
            <Plus size={16} /> Học thêm ~{more.totalMinutes} phút
          </button>
        ) : (
          <button className="sh-search" onClick={() => go({ view: "library", tab: "lessons" })}>
            <BookOpen size={16} /> Chọn bài học
          </button>
        )}
        <button className="sh-search" onClick={() => go({ view: "practice", tab: "typing" })}>
          <Keyboard size={16} /> Luyện gõ
        </button>
      </div>
    </section>
  );
}
// Stable, so React calls it on mount only.
const focusOnMount = (node: HTMLElement | null) => node?.focus();

export default function SmartSession({ sitting, keep, data, save, refresh, openLesson, exit, begin, go }: Props) {
  const flow = flowOf(sitting, data);
  const { steps } = flow;
  const { at, skipped } = sitting;
  const answered = answeredIn(sitting, data.events);
  const step = steps[at];
  const next = (more: Partial<Sitting> = {}) => {
    keep({ ...sitting, ...more, at: at + 1 });
    // An answer whose response was lost may already be saved.
    refresh();
    window.scrollTo(0, 0);
  };
  const shared = {
    data, save, refresh, openLesson, answered,
    next: () => next(),
    after: steps[at + 1] ? "Tiếp: " + stepNames[steps[at + 1].kind] : "Xem tổng kết phiên",
  };
  return (
    <div data-focus>
      <div className="sh-flow-bar">
        <ol aria-label="Các bước của phiên">
          {steps.map(({ kind }, i) => (
            <li key={kind} aria-current={i === at ? "step" : undefined} data-done={i < at && !skipped.includes(i)}>
              {i < at && !skipped.includes(i) && <Check size={14} aria-hidden />}
              {i + 1}. {stepNames[kind]}
              {i < at && <span className="sr-only">{skipped.includes(i) ? ", đã bỏ qua" : ", đã xong"}</span>}
            </li>
          ))}
        </ol>
        {step && (
          <div>
            <button onClick={() => next({ skipped: [...skipped, at] })}><SkipForward size={15} /> Bỏ qua bước này</button>
            <button onClick={() => { refresh(); exit(); }}><X size={15} /> Dừng phiên</button>
          </div>
        )}
      </div>
      {!step ? <Result flow={flow} data={data} events={answered} exit={exit} begin={begin} go={go} />
        : step.kind === "review" ? <ReviewStep step={step} {...shared} />
        : step.kind === "mistakes" ? <MistakeStep step={step} {...shared} />
        : <LessonStep step={step} {...shared} />}
    </div>
  );
}
