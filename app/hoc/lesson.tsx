import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, BookOpen, BookOpenCheck, Check, FileText, Info, Keyboard, RotateCcw, Shuffle } from "lucide-react";
import { cardsOf, langOf, placeOf, questionsOf, termPattern, type Dashboard, type Lesson, type Receipt, type Summary } from "@/lib/study/types";
import type { Seed } from "@/lib/study/select";
import type { Link } from "@/lib/study/words";
import { KnowledgeNav, Neighbors, type Branch } from "@/components/knowledge-nav";
import { ReadingTools, type LessonReader } from "@/components/reading";
import { Toc } from "@/components/toc";
import LabRun from "./lab";
import Text from "./markdown";
import SentenceOrder from "./order";
import PassagePractice from "./passage";
import { QuestionView } from "./question";
import type { PanelMode } from "./quick-panel";
import { request } from "./request";
import SelectTools from "./select-tools";
import { TypingField } from "./typing-slots";
import { useSubmit } from "./use-submit";

type Props = {
  reader?: LessonReader;
  lesson: Lesson;
  digest: string;
  done: boolean;
  events: Receipt[];
  save: (r: Receipt) => void;
  // Lessons to finish before this one can be confirmed.
  missing: Summary[];
  open: (item: Summary) => void;
  note: (link: Link) => void;
  words: Dashboard["words"];
  // Opens the panel next to the lesson with the text that was selected.
  take: (mode: PanelMode, seed: Seed) => void;
  // Opens putting sentences together on a screen of its own.
  order: () => void;
  // Opens typing its words on a screen of its own. Left out inside a longer sitting.
  practise?: () => void;
  practiceGroup?: Summary;
  inKnowledgeBase?: boolean;
  nextLesson?: Summary;
  onNextLesson?: (item: Summary) => void;
  // Stands where the next lesson would, when something else follows this one.
  after?: React.ReactNode;
};
// How much there is to practise, in words.
const contents = (lesson: Lesson) => {
  const { labs = [], passages = [] } = lesson;
  const questions = questionsOf(lesson).length, cards = cardsOf(lesson).length;
  return [
    questions && `${questions} câu hỏi`,
    cards && `${cards} thẻ gõ`,
    passages.length && "luyện câu và xếp câu",
    labs.length && `${labs.length} bài thực hành`,
  ].filter((part): part is string => !!part);
};

// Which question or card of the lesson, with what became of each one.
function Steps({ label, ids, index, results, disabled, pick }: {
  label: string;
  ids: string[];
  index: number;
  results: Map<string, boolean>;
  disabled: boolean;
  pick: (index: number) => void;
}) {
  if (ids.length < 2) return null;
  return (
    <div className="sh-steps" role="group" aria-label={"Chọn " + label.toLowerCase()}>
      {ids.map((id, i) => {
        const result = results.get(id);
        return (
          <button key={id} disabled={disabled} aria-pressed={i === index}
            aria-label={`${label} ${i + 1}${result === undefined ? "" : result ? ", đúng" : ", chưa đúng"}`}
            className={result === undefined ? "" : result ? "right" : "wrong"}
            onClick={() => pick(i)}>
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}

function Practice({
  lesson,
  digest,
  done,
  events,
  save,
  missing,
  open,
  note,
  order,
  practise, practiceGroup,
  nextLesson,
  onNextLesson,
  after,
}: Props) {
  const { item, labs = [], passages = [] } = lesson;
  const questions = questionsOf(lesson),
    cards = cardsOf(lesson);
  const [at, setAt] = useState({ quiz: 0, typing: 0 });
  const question = questions[at.quiz],
    card = cards[at.typing];
  const [mode, setMode] = useState<"quiz" | "typing" | "passage" | "order" | "lab">(
    question ? "quiz" : card ? "typing" : passages.length ? "passage" : "lab",
  );
  const [response, setResponse] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const { pending, busy, error, send: submit, reset } = useSubmit(save);
  const composing = useRef(false);
  const [startTyping, setStartTyping] = useState(false);
  const practiceBox=useRef<HTMLElement>(null);
  function clear() {
    setReceipt(undefined);
    setResponse("");
    reset();
  }
  // The latest answer to each question of this version, newest first in `events`.
  const latest = (kind: "quiz" | "typing", version: (id: string) => number | undefined) => {
    const found = new Map<string, boolean>();
    for (const e of events) {
      const id = kind === "quiz" ? e.questionId : e.cardId;
      if (e.kind === kind && e.topicId === item.id && id && !found.has(id) && e.correct !== undefined && e.version === version(id))
        found.set(id, e.correct);
    }
    return found;
  };
  async function send() {
    if (composing.current) return;
    const saved = await submit({
      topicId: item.id,
      digest,
      kind: done ? (mode === "quiz" ? "quiz" : "typing") : "complete",
      deckVersion: item.deckVersion,
      ...(done
        ? { response, ...(mode === "quiz" ? { questionId: question?.id } : { cardId: card?.id }) }
        : {}),
    });
    if (!saved) return;
    clear();
    if (saved.kind !== "complete") setReceipt(saved);
  }
  const controls = (
    <>
      {error && (
        <p role="alert">
          {error} {pending && "Thử lại với cùng mã lượt."}
        </p>
      )}
      <button
        className="sh-primary"
        disabled={busy || (!pending && done && !response.trim())}
        onClick={send}
      >
        {busy
          ? "Đang lưu…"
          : pending
            ? "Gửi lại"
            : !done
              ? "Xác nhận đã học"
              : "Nộp đáp án"}
        <ArrowRight size={17} />
      </button>
    </>
  );
  // Enter that only picks a Chinese character must not hand the answer in.
  const typing = {
    onCompositionStart: () => { composing.current = true; },
    onCompositionEnd: () => { composing.current = false; },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.repeat && !busy && !pending && !receipt && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229 && response.trim()) void send();
    },
  };
  const step = mode === "quiz" ? "quiz" : "typing";
  const more = (step === "quiz" ? questions : cards).length - 1 - at[step];
  const masked = card?.context.replace(termPattern(card.term), "______");
  return (
    <section className="sh-box sh-practice" ref={practiceBox}>
      <div className="sh-kicker">
        <BookOpenCheck size={17} /> {done ? "Đã học bài" : "Hoàn thành bài"}
      </div>
      {!done && missing.length ? (
        <>
          <h2>Cần học trước</h2>
          <p>Bạn vẫn đọc được bài này. Xác nhận mở sau khi học xong:</p>
          {missing.map((m) => (
            <button className="sh-link" key={m.id} onClick={() => open(m)}>
              {m.title} <ArrowRight size={14} />
            </button>
          ))}
        </>
      ) : !done ? (
        <>
          <h2>Bạn đã đọc xong?</h2>
          <p>{card || question || labs.length || passages.length
            ? `Sau khi xác nhận sẽ mở: ${contents(lesson).join(" · ")}.`
            : "Xác nhận để lưu tiến độ đọc bài."}</p>
          {controls}
        </>
      ) : !card && !question && !labs.length && !passages.length ? (
        <p>Tiến độ đã được lưu.</p>
      ) : (
        <>
          <div className="sh-choicebar">
            {question && (
              <button
                disabled={!!pending}
                aria-pressed={mode === "quiz"}
                onClick={() => {
                  clear();
                  setMode("quiz");
                }}
              >
                Trắc nghiệm
              </button>
            )}
            {card && (
              <button
                disabled={!!pending}
                aria-pressed={mode === "typing"}
                onClick={() => {
                  clear();
                  practiceBox.current?.querySelector<HTMLInputElement>(".sh-type-input")?.focus();
                  setStartTyping(true);
                  setMode("typing");
                }}
              >
                <Keyboard size={16} /> Luyện gõ
              </button>
            )}
            {passages.length > 0 && (
              <button
                disabled={!!pending}
                aria-pressed={mode === "passage"}
                onClick={() => {
                  clear();
                  setMode("passage");
                }}
              >
                Câu
              </button>
            )}
            {passages.length > 0 && (
              <button
                disabled={!!pending}
                aria-pressed={mode === "order"}
                onClick={() => {
                  clear();
                  setMode("order");
                }}
              >
                <Shuffle size={16} /> Xếp câu
              </button>
            )}
            {labs.length > 0 && (
              <button
                disabled={!!pending}
                aria-pressed={mode === "lab"}
                onClick={() => {
                  clear();
                  setMode("lab");
                }}
              >
                Thực hành
              </button>
            )}
          </div>
          {mode === "order" && passages.length > 0 && (
            <SentenceOrder lesson={lesson} digest={digest} events={events} save={save} expand={order} />
          )}
          {mode === "passage" && passages.length > 0 && (
            <PassagePractice
              lesson={lesson}
              digest={digest}
              events={events}
              save={save}
              note={note}
            />
          )}
          {mode === "lab" &&
            labs.map((lab) => (
              <LabRun
                key={lab.id}
                lab={lab}
                lesson={lesson}
                digest={digest}
                events={events}
                save={save}
              />
            ))}
          {mode === "quiz" && question ? (
            <>
              <Steps label="Câu" ids={questions.map((q) => q.id)} index={at.quiz} disabled={!!pending || busy}
                results={latest("quiz", (id) => questions.find((q) => q.id === id)?.version)}
                pick={(quiz) => { clear(); setAt({ ...at, quiz }); }} />
              <QuestionView question={question} lang={langOf(item.track)} value={response} change={setResponse}
                locked={!!pending || !!receipt} answered={!!receipt} submit={typing} />
            </>
          ) : (
            mode === "typing" &&
            card && (
              <>
                <Steps label="Thẻ" ids={cards.map((c) => c.id)} index={at.typing} disabled={!!pending || busy}
                  results={latest("typing", () => item.version)}
                  pick={(typing) => { clear(); setAt({ ...at, typing }); }} />
                <h2>{card.meaning}</h2>
                <p>{masked}</p>
                <TypingField embedded autoFocus={startTyping} key={card.id} aria-label="Gõ từ trong bài"
                  lang={langOf(item.track)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={
                    item.track === "HSK" ? "Nhập chữ Hán" : "Gõ từ hoặc cụm từ"
                  }
                  value={response}
                  disabled={!!pending || !!receipt}
                  onChange={(e) => setResponse(e.target.value)}
                  {...typing}
                />
              </>
            )
          )}
          {mode === "passage" || mode === "order" || mode === "lab" ? null : receipt ? (
            <div aria-live="polite">
              {receipt.correct === undefined ? (
                <div className="sh-feedback">
                  <strong>Đã lưu trên máy, chờ gửi</strong>
                  <p>Máy chủ sẽ chấm khi có mạng. Xem kết quả ở Lịch sử.</p>
                </div>
              ) : (
                <div
                  className={"sh-feedback " + (receipt.correct ? "" : "wrong")}
                >
                  <strong>
                    {receipt.correct ? "Chính xác!" : "Chưa đúng"} ·{" "}
                    {receipt.answer}
                  </strong>
                  <p>{receipt.explanation || card?.pronunciation}</p>
                </div>
              )}
              <div className="sh-start">
              {more > 0 && (
                <button className="sh-primary" onClick={() => { clear(); setAt({ ...at, [step]: at[step] + 1 }); }}>
                  {step === "quiz" ? "Câu tiếp theo" : "Thẻ tiếp theo"} <ArrowRight size={16} />
                </button>
              )}
              <button className={more > 0 ? "sh-search" : "sh-primary"} onClick={clear}>
                <RotateCcw size={16} /> Làm lại
              </button>
              </div>
            </div>
          ) : (
            controls
          )}
        </>
      )}
      {practise && cards.length > 0 && (
        <button className="sh-search sh-practise" disabled={!!pending || busy} onClick={practise}>
          <Keyboard size={17} /> Luyện gõ {practiceGroup?.title ?? "chủ đề này"} ({practiceGroup?.cardIds?.length ?? cards.length} từ)
        </button>
      )}
      {done && after}
      {done && nextLesson && onNextLesson && (
        <div className="sh-next-lesson">
          <span>
            Bài tiếp theo: <strong>{nextLesson.title}</strong> ({nextLesson.minutes} phút)
          </span>
          <button className="sh-primary" onClick={() => onNextLesson(nextLesson)}>
            Học bài tiếp theo <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}

/** Read, practise, go on. Says where the learner is in this lesson, wherever the page is scrolled to. */
function LessonPath({ area, done, next, open }: {
  area: RefObject<HTMLElement | null>;
  done: boolean;
  next?: Summary;
  open?: (item: Summary) => void;
}) {
  const [practising, setPractising] = useState(false);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = area.current?.querySelector(".sh-practice")?.getBoundingClientRect();
        // A short box at the end of the page never gets far up the screen.
        setPractising(!!box && scrollY > 0 && (box.top < innerHeight * 0.6 || box.bottom <= innerHeight));
      });
    };
    look();
    addEventListener("scroll", look, { passive: true });
    addEventListener("resize", look);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", look);
      removeEventListener("resize", look);
    };
  }, [area]);
  const show = (selector: string) =>
    area.current?.querySelector(selector)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  return (
    <nav className="sh-path" aria-label="Các bước của bài">
      <button aria-current={!practising ? "step" : undefined} onClick={() => show(".sh-reading")}>
        {done ? <Check size={15} aria-hidden /> : <BookOpen size={15} aria-hidden />} Đọc
      </button>
      <button aria-current={practising ? "step" : undefined} aria-label="Tới phần luyện tập" onClick={() => show(".sh-practice")}>
        <Keyboard size={15} aria-hidden /> Luyện
      </button>
      {next && open && (
        <button title={next.title} onClick={() => open(next)}>
          Bài tiếp <ArrowRight size={15} aria-hidden />
        </button>
      )}
    </nav>
  );
}

export default function LessonView(props: Props) {
  const { lesson, note } = props;
  const [destination] = useState(() => new URLSearchParams(typeof window === "undefined" ? "" : location.hash.split("?")[1]));
  const [general, setGeneral] = useState(destination.get("branch") === "general");
  const branch = lesson.general && lesson.academic ? general ? "general" : "academic" : "";
  const [sheet, setSheet] = useState("");
  const [failed, setFailed] = useState("");
  useEffect(()=>{
    if (destination.get("branch")!=="answers") return;
    const node=document.getElementById("kb-answers");
    node?.scrollIntoView();
    if (props.done && !sheet) node?.click();
  },[destination,props.done,sheet]);
  const body = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const [locationInfo,setLocationInfo]=useState<Branch>();
  const render = (body: string, part="lesson") => <Text path={locationInfo?.sources?.[part]}>{body}</Text>;
  return (
    <>
    <ReadingTools
      area={article}
      readingKey={props.inKnowledgeBase ? "lesson:"+lesson.item.id : undefined}
      onBranch={setGeneral}
      reader={props.reader}
    />
    <LessonPath area={body} done={props.done} next={props.nextLesson} open={props.onNextLesson} />
    <div className="sh-columns kb-columns" ref={body}>
      {props.inKnowledgeBase && <KnowledgeNav onLoad={setLocationInfo} id={lesson.item.id} title={lesson.item.title}/>}

      <Toc area={article} />
      <article className="sh-box sh-reading" data-branch={branch} ref={article}>
        <div className="sh-kicker">
          {lesson.item.track === "Kiến thức" ? (
            <>
              <i className="sh-subject-color" style={{ backgroundColor: lesson.item.color }} />
              {lesson.item.level}{lesson.item.draft && " · Bản nháp"}
            </>
          ) : placeOf(lesson.item)}
        </div>
        <h1>{lesson.item.title}</h1>
        {lesson.item.difficulty && (
          <small>
            {{ beginner: "Cơ bản", intermediate: "Trung cấp", advanced: "Nâng cao" }[lesson.item.difficulty]}
            {" · "}{lesson.item.minutes} phút · {lesson.item.tags?.map((tag) => "#" + tag).join(" ")}
          </small>
        )}
        {!props.done && props.missing.length > 0 && (
          <aside className="sh-before" aria-label="Bài nên học trước">
            <Info size={16} aria-hidden />
            <span>Cần học trước:</span>
            {props.missing.map((m) => (
              <button className="sh-link" key={m.id} onClick={() => props.open(m)}>{m.title}</button>
            ))}
          </aside>
        )}
        {render(lesson.reading)}
        {lesson.academic && lesson.general && (
          <>
            <div className="sh-choicebar">
              <button aria-pressed={!general} onClick={() => setGeneral(false)}>
                Academic
              </button>
              <button aria-pressed={general} onClick={() => setGeneral(true)}>
                General Training
              </button>
            </div>
            {render(general ? lesson.general : lesson.academic, branch)}
          </>
        )}
        {destination.get("branch")==="answers" && !props.done && <p id="kb-answers" role="status">Xác nhận đã học để xem lời giải.</p>}
        {props.done &&
          lesson.sheet &&
          (sheet ? (
            <details open id="kb-answers">
              <summary>Lời giải và mẫu</summary>
              {render(sheet,"answers")}
            </details>
          ) : (
            <button
              className="sh-link" id="kb-answers"
              onClick={async () => {
                setFailed("");
                try {
                  setSheet(
                    (
                      await request<{ sheet: string }>(
                        "?sheet=" + encodeURIComponent(lesson.item.id),
                      )
                    ).sheet,
                  );
                } catch (e) {
                  setFailed(e instanceof Error ? e.message : "Không mở được.");
                }
              }}
            >
              Xem lời giải và mẫu
            </button>
          ))}
        {failed && <p role="alert">{failed}</p>}
        <button
          className="sh-link"
          onClick={() => note({ id: lesson.item.id, text: lesson.item.title })}
        >
          <FileText size={15} /> Viết ghi chú cho bài này
        </button>
        <small className="sh-origin">
          Phiên bản {lesson.item.version}
          {lesson.reviewedAt && ` · rà soát ${lesson.reviewedAt}`}
          {lesson.source &&
            ` · nguồn: ${lesson.source === "self" ? "tự biên soạn" : lesson.source}`}
        </small>
        {locationInfo && <Neighbors {...locationInfo}/>}
      </article>
      <Practice {...props} />
      <SelectTools area={article} lesson={lesson} words={props.words} take={props.take} />
    </div>
    </>
  );
}
