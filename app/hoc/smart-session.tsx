import { useEffect, useState } from "react";
import { ArrowRight, Check, CircleCheckBig, SkipForward, X } from "lucide-react";
import { missingBefore } from "@/lib/study/search";
import type { FlowStep, SmartFlow } from "@/lib/study/session-flow";
import { motivation } from "@/lib/study/skills";
import { completedTopics, type Dashboard, type Lesson, type Receipt, type Summary } from "@/lib/study/types";
import type { Seed } from "@/lib/study/select";
import type { Link } from "@/lib/study/words";
import LessonView from "./lesson";
import QuickPanel, { type PanelMode } from "./quick-panel";
import { request } from "./request";
import { ReviewSession, type Deck } from "./review";
import { CardRun, QuizRun } from "./skills";

type Props = {
  // Fixed for the whole sitting. What is learned on the way does not change the steps.
  flow: SmartFlow;
  data: Dashboard;
  save: (r: Receipt) => void;
  refresh: () => void;
  openLesson: (item: Summary, order?: boolean) => void;
  exit: () => void;
};
const names: Record<FlowStep["kind"], string> = { review: "Ôn thẻ", mistakes: "Sửa lỗi", lesson: "Bài mới" };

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

type StepProps<K extends FlowStep["kind"]> = Omit<Props, "flow" | "exit"> & {
  step: Extract<FlowStep, { kind: K }>;
  // What the button after this step says, and what it does.
  after: string;
  next: () => void;
};

function ReviewStep({ step, data, save, after, next }: StepProps<"review">) {
  const { value, error, retry } = useLoaded<Deck>("?review=1");
  if (!value) return <Waiting error={error} retry={retry} />;
  const cards = step.cardIds.flatMap((id) => value.cards.find((c) => c.card.id === id) ?? []);
  if (!cards.length)
    return (
      <section className="sh-box sh-card">
        <p>Các thẻ này không còn trong kho hoặc chưa được tải về máy.</p>
        <button className="sh-primary" onClick={next}>{after} <ArrowRight size={16} /></button>
      </section>
    );
  return <ReviewSession deck={{ digest: value.digest, cards }} data={data} save={save} exit={next} next={after} />;
}

function MistakeStep({ step, data, save, openLesson, after, next }: StepProps<"mistakes">) {
  const { questions, cardIds, lang } = step;
  const [typing, setTyping] = useState(!questions.length);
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

function Result({ flow, data, before, exit }: Pick<Props, "flow" | "data" | "exit"> & { before: Set<string> }) {
  const events = data.events.filter((e) => !before.has(e.id));
  const { done, goal, streak } = motivation(data);
  const reviewed = new Set(events.filter((e) => e.kind === "recall").map((e) => e.cardId)).size;
  const fixed = new Set(
    events
      .filter((e) => e.correct && (e.kind === "quiz" || (e.kind === "practice" && e.practice?.phase === "test")))
      .map((e) => (e.kind === "quiz" ? e.questionId : e.cardId)),
  );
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
    </section>
  );
}
// Stable, so React calls it on mount only.
const focusOnMount = (node: HTMLElement | null) => node?.focus();

export default function SmartSession({ flow, data, save, refresh, openLesson, exit }: Props) {
  const { steps } = flow;
  const [at, setAt] = useState(0);
  const [skipped, setSkipped] = useState<number[]>([]);
  const [before] = useState(() => new Set(data.events.map((e) => e.id)));
  const step = steps[at];
  const next = () => {
    setAt(at + 1);
    // An answer whose response was lost may already be saved.
    refresh();
    window.scrollTo(0, 0);
  };
  const shared = {
    data, save, refresh, openLesson, next,
    after: steps[at + 1] ? "Tiếp: " + names[steps[at + 1].kind] : "Xem tổng kết phiên",
  };
  return (
    <>
      <div className="sh-flow-bar">
        <ol aria-label="Các bước của phiên">
          {steps.map(({ kind }, i) => (
            <li key={kind} aria-current={i === at ? "step" : undefined} data-done={i < at && !skipped.includes(i)}>
              {i < at && !skipped.includes(i) && <Check size={14} aria-hidden />}
              {i + 1}. {names[kind]}
              {i < at && <span className="sr-only">{skipped.includes(i) ? ", đã bỏ qua" : ", đã xong"}</span>}
            </li>
          ))}
        </ol>
        {step && (
          <div>
            <button onClick={() => { setSkipped([...skipped, at]); next(); }}><SkipForward size={15} /> Bỏ qua bước này</button>
            <button onClick={() => { refresh(); exit(); }}><X size={15} /> Dừng phiên</button>
          </div>
        )}
      </div>
      {!step ? <Result flow={flow} data={data} before={before} exit={exit} />
        : step.kind === "review" ? <ReviewStep step={step} {...shared} />
        : step.kind === "mistakes" ? <MistakeStep step={step} {...shared} />
        : <LessonStep step={step} {...shared} />}
    </>
  );
}
