import { useRef, useState } from "react";
import { ArrowRight, BookOpenCheck, FileText, Keyboard, RotateCcw, Shuffle } from "lucide-react";
import { termPattern, type Lesson, type Receipt, type Summary } from "@/lib/study/types";
import type { Link } from "@/lib/study/words";
import LabRun from "./lab";
import Text from "./markdown";
import PassagePractice from "./passage";
import { request } from "./request";
import { useSubmit } from "./use-submit";

type Props = {
  lesson: Lesson;
  digest: string;
  done: boolean;
  events: Receipt[];
  save: (r: Receipt) => void;
  // Lessons to finish before this one can be confirmed.
  missing: Summary[];
  open: (item: Summary) => void;
  note: (link: Link) => void;
  order: () => void;
};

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
}: Props) {
  const { question, card, item, labs = [], passages = [] } = lesson;
  const [mode, setMode] = useState<"quiz" | "typing" | "passage" | "lab">(
    question ? "quiz" : card ? "typing" : passages.length ? "passage" : "lab",
  );
  const [response, setResponse] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const { pending, busy, error, send: submit, reset } = useSubmit(save);
  const composing = useRef(false);
  function clear() {
    setReceipt(undefined);
    setResponse("");
    reset();
  }
  async function send() {
    if (composing.current) return;
    const saved = await submit({
      topicId: item.id,
      digest,
      kind: done ? (mode === "quiz" ? "quiz" : "typing") : "complete",
      ...(done ? { response } : {}),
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
  const masked = card?.context.replace(termPattern(card.term), "______");
  return (
    <section className="sh-box sh-practice">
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
            ? "Xác nhận để lưu tiến độ và mở phần luyện tập."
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
          {passages.length > 0 && (
            <button className="sh-link" disabled={!!pending} onClick={order}>
              <Shuffle size={16} /> Xếp câu
            </button>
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
              <h2>{question.prompt}</h2>
              {question.choices.map((choice, i) => (
                <button
                  key={choice}
                  className="sh-option"
                  aria-pressed={response === choice}
                  disabled={!!pending || !!receipt}
                  onClick={() => setResponse(choice)}
                >
                  <b>{String.fromCharCode(65 + i)}</b>
                  {choice}
                </button>
              ))}
            </>
          ) : (
            mode === "typing" &&
            card && (
              <>
                <h2>{card.meaning}</h2>
                <p>{masked}</p>
                <input
                  className="sh-input"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={
                    item.track === "HSK" ? "Nhập chữ Hán" : "Gõ từ hoặc cụm từ"
                  }
                  value={response}
                  disabled={!!pending || !!receipt}
                  onChange={(e) => setResponse(e.target.value)}
                  onCompositionStart={() => {
                    composing.current = true;
                  }}
                  onCompositionEnd={() => {
                    composing.current = false;
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.nativeEvent.isComposing &&
                      e.nativeEvent.keyCode !== 229 &&
                      response.trim()
                    )
                      void send();
                  }}
                />
              </>
            )
          )}
          {mode === "passage" || mode === "lab" ? null : receipt ? (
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
              <button className="sh-primary" onClick={clear}>
                <RotateCcw size={16} /> Làm lại
              </button>
            </div>
          ) : (
            controls
          )}
        </>
      )}
    </section>
  );
}

export default function LessonView(props: Props) {
  const { lesson, note } = props;
  const [general, setGeneral] = useState(false);
  const [sheet, setSheet] = useState("");
  const [failed, setFailed] = useState("");
  const render = (body: string) => <Text>{body}</Text>;
  return (
    <div className="sh-columns">
      <article className="sh-box sh-reading">
        <div className="sh-kicker">
          {lesson.item.track === "Kiến thức" ? (
            <>
              <i className="sh-subject-color" style={{ backgroundColor: lesson.item.color }} />
              {lesson.item.level}{lesson.item.draft && " · Bản nháp"}
            </>
          ) : `${lesson.item.track} ${lesson.item.level} · Bài ${String(lesson.item.number).padStart(2, "0")}`}
        </div>
        <h1>{lesson.item.title}</h1>
        {lesson.item.difficulty && (
          <small>
            {{ beginner: "Cơ bản", intermediate: "Trung cấp", advanced: "Nâng cao" }[lesson.item.difficulty]}
            {" · "}{lesson.item.minutes} phút · {lesson.item.tags?.map((tag) => "#" + tag).join(" ")}
          </small>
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
            {render(general ? lesson.general : lesson.academic)}
          </>
        )}
        {props.done &&
          lesson.sheet &&
          (sheet ? (
            <details open>
              <summary>Lời giải và mẫu</summary>
              {render(sheet)}
            </details>
          ) : (
            <button
              className="sh-link"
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
      </article>
      <Practice {...props} />
    </div>
  );
}
