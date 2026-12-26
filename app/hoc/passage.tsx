import { useRef, useState } from "react";
import { ArrowRight, FileText, Volume2 } from "lucide-react";
import {
  branchNames,
  compareLine,
  isOpen,
  taskNames,
  type Branch,
  type PassageDetail,
} from "@/lib/study/passage";
import { isChinese, type Lesson, type Receipt } from "@/lib/study/types";
import { Diff, useTypingTime, useVoice } from "./practice";
import type { Link } from "@/lib/study/words";
import Text from "./markdown";
import { request } from "./request";
import { useSubmit } from "./use-submit";

type Task = PassageDetail["task"];

// Goes on after the last sentence that was done in this branch and task.
function resume(lesson: Lesson, events: Receipt[], branch: Branch, task: Task) {
  const last = events.find(
    (e) =>
      e.topicId === lesson.item.id &&
      e.revision === lesson.item.revision &&
      e.passage?.branch === branch &&
      e.passage.task === task,
  );
  const lines = lesson.passages!.find((p) => p.branch === branch)!.lines;
  const next = last ? last.passage!.index + 1 : 0;
  return next < lines.length ? next : 0;
}

export default function PassagePractice({
  lesson,
  digest,
  events,
  save,
  note,
}: {
  lesson: Lesson;
  digest: string;
  events: Receipt[];
  save: (r: Receipt) => void;
  note: (link: Link) => void;
}) {
  const passages = lesson.passages!;
  const chinese = isChinese(lesson.item.track);
  const lang = chinese ? "zh" : "en";
  const [branch, setBranch] = useState<Branch>(passages[0].branch);
  const [task, setTask] = useState<Task>("copy");
  const [index, setIndex] = useState(() =>
    resume(lesson, events, passages[0].branch, "copy"),
  );
  const [text, setText] = useState("");
  const [compared, setCompared] = useState(false);
  const [sheet, setSheet] = useState("");
  const [failed, setFailed] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const composing = useRef(false);
  const time = useTypingTime();
  const speak = useVoice(lang);
  const { pending, busy, error, send, reset } = useSubmit(save);
  const { lines } = passages.find((p) => p.branch === branch)!;
  const line = lines[index];
  const open = isOpen(task);
  const tasks = (["copy", "listen", "vi", "back"] as const).filter(
    (t) => t !== "back" || lines.some((l) => l.vi),
  );
  const usable = task !== "back" || !!line.vi;
  const next = lines.findIndex((l, i) => i > index && (task !== "back" || l.vi));

  function clear() {
    setText("");
    setCompared(false);
    setReceipt(undefined);
    reset();
    time.clear();
  }
  function choose(b: Branch, t: Task) {
    clear();
    const own = passages.find((p) => p.branch === b)!.lines;
    const safe = t === "back" && !own.some((l) => l.vi) ? "copy" : t;
    setBranch(b);
    setTask(safe);
    setIndex(
      safe === "back"
        ? own.findIndex((l) => l.vi)
        : resume(lesson, events, b, safe),
    );
  }
  async function submit(self?: "good" | "again") {
    if (composing.current || !(pending || text.trim())) return;
    if (open && !self && !pending) {
      time.pause();
      setCompared(true);
      return;
    }
    const saved = await send({
      topicId: lesson.item.id,
      digest,
      kind: "passage",
      response: text.trim(),
      passage: {
        branch,
        task,
        index,
        ms: Math.round(time.read()),
        hinted: false,
        ...(self ? { self } : {}),
      },
    });
    if (saved) setReceipt(saved);
  }
  const result =
    receipt && !open
      ? compareLine(line.text, receipt.response!, chinese)
      : undefined;
  const sample = task === "vi" ? line.vi : line.text;
  return (
    <>
      <div className="sh-fields">
        {passages.length > 1 && (
          <label>
            Nhánh
            <select
              className="sh-input"
              value={branch}
              disabled={!!pending}
              onChange={(e) => choose(e.target.value as Branch, task)}
            >
              {passages.map((p) => (
                <option key={p.branch} value={p.branch}>
                  {branchNames[p.branch]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Cách luyện câu
          <select
            className="sh-input"
            value={task}
            disabled={!!pending}
            onChange={(e) => choose(branch, e.target.value as Task)}
          >
            {tasks.map((t) => (
              <option key={t} value={t}>
                {taskNames[t]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <small>
        Câu {index + 1}/{lines.length}
      </small>
      {task !== "listen" && (
        <button
          className="sh-link"
          disabled={!!pending}
          onClick={() =>
            note({ id: lesson.item.id, branch, index, text: line.text })
          }
        >
          <FileText size={14} /> Ghi chú câu này
        </button>
      )}
      {usable && (
        <>
          {task === "listen" ? (
            speak ? (
              <button
                className="sh-search"
                onClick={() => speak(line.text)}
                disabled={!!receipt}
              >
                <Volume2 size={16} /> Nghe câu
              </button>
            ) : (
              <p role="alert">
                Máy này chưa có giọng đọc phù hợp. Hãy chọn cách luyện khác.
              </p>
            )
          ) : (
            <p className="sh-line" lang={task === "back" ? "vi" : lang}>
              {task === "back" ? line.vi : line.text}
            </p>
          )}
          <textarea
            className="sh-input"
            aria-label="Câu của bạn"
            rows={3}
            lang={task === "vi" ? "vi" : lang}
            spellCheck={false}
            value={text}
            disabled={busy || !!pending || !!receipt || compared}
            onCompositionStart={() => {
              time.key();
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            onChange={(e) => {
              time.key();
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.nativeEvent.keyCode !== 229
              ) {
                e.preventDefault();
                void submit();
              }
            }}
          />
          {error && <p role="alert">{error}</p>}
          {compared && (
            <div className="sh-feedback">
              <strong>
                {sample ? "Một cách diễn đạt mẫu" : "Chưa có mẫu riêng cho câu này"}
              </strong>
              {sample && <p lang={task === "vi" ? "vi" : lang}>{sample}</p>}
              <p>
                Có nhiều cách dịch đúng. Tự xem: đủ ý, đúng quan hệ giữa các ý,
                câu tự nhiên.
              </p>
              {!sample && lesson.sheet && !sheet && (
                <button
                  className="sh-link"
                  onClick={async () => {
                    try {
                      setSheet(
                        (
                          await request<{ sheet: string }>(
                            "?sheet=" + encodeURIComponent(lesson.item.id),
                          )
                        ).sheet,
                      );
                    } catch (e) {
                      setFailed(
                        e instanceof Error ? e.message : "Không mở được.",
                      );
                    }
                  }}
                >
                  Xem lời giải của bài
                </button>
              )}
              {failed && <p role="alert">{failed}</p>}
              {sheet && (
                <div className="sh-sheet">
                  <Text>{sheet}</Text>
                </div>
              )}
            </div>
          )}
          {receipt && (
            <div className="sh-feedback" role="status">
              {result ? (
                <>
                  <strong>Khớp {result.accuracy}%</strong>
                  <Diff pieces={result.pieces} />
                </>
              ) : (
                <strong>
                  Đã lưu, bạn tự chấm{" "}
                  {receipt.passage!.self === "good" ? "đạt" : "cần luyện lại"}
                </strong>
              )}
            </div>
          )}
          <div className="sh-start">
            {receipt ? (
              <>
                {next > 0 && (
                  <button
                    className="sh-primary"
                    autoFocus
                    onClick={() => {
                      clear();
                      setIndex(next);
                    }}
                  >
                    Câu tiếp <ArrowRight size={16} />
                  </button>
                )}
                <button className="sh-search" onClick={clear}>
                  Làm lại câu này
                </button>
              </>
            ) : compared && !pending ? (
              <>
                <button
                  className="sh-primary"
                  disabled={busy}
                  onClick={() => submit("good")}
                >
                  Tôi dịch đạt
                </button>
                <button
                  className="sh-search"
                  disabled={busy}
                  onClick={() => submit("again")}
                >
                  Cần luyện lại
                </button>
              </>
            ) : (
              <button
                className="sh-primary"
                disabled={busy || (!pending && !text.trim())}
                onClick={() => submit(pending?.passage?.self)}
              >
                {busy
                  ? "Đang lưu…"
                  : pending
                    ? "Gửi lại"
                    : open
                      ? "So với mẫu"
                      : "Nộp câu"}
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
