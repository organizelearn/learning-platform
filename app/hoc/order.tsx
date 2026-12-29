import { useMemo, useState } from "react";
import { ArrowRight, Lightbulb, Maximize2, RotateCcw, Volume2 } from "lucide-react";
import { orderText, orderWords, scoreOrder, suggestOrder, wordBank } from "@/lib/study/order";
import { branchNames } from "@/lib/study/passage";
import { isChinese, type Lesson, type Receipt, type Summary } from "@/lib/study/types";
import { useTypingTime, useVoice } from "./practice";
import { useSubmit } from "./use-submit";

export default function SentenceOrder({
  lesson, digest, lessons = [], events, save, change, exit, exitName = "Về bài học", expand,
}: {
  lesson: Lesson;
  digest: string;
  lessons?: Summary[];
  events: Receipt[];
  save: (event: Receipt) => void;
  change?: (item: Summary) => void;
  exit?: () => void;
  exitName?: string;
  // Given when it stands inside a lesson: opens the same thing on a screen of its own.
  expand?: () => void;
}) {
  const { item } = lesson;
  const lang = isChinese(item.track) ? "zh" : "en";
  const speak = useVoice(lang);
  const time = useTypingTime();
  const { busy, pending, error, send, reset } = useSubmit(save);
  const cards = useMemo(() => (lesson.passages ?? []).flatMap(({ branch, lines }) =>
    lines.flatMap((line, index) => {
      const words = orderWords(line.text);
      return words.length ? [{ branch, index, line, words, key: branch + index }] : [];
    }),
  ), [lesson]);

  // Use the latest result for each original sentence, even after a targeted retry.
  const latest = new Map<string, Receipt>();
  for (const e of events) {
    if (e.topicId !== item.id || e.revision !== item.revision || e.passage?.task !== "order") continue;
    const key = e.passage.branch + e.passage.index;
    if (!latest.has(key)) latest.set(key, e);
  }
  const [queue, setQueue] = useState(() => cards.filter((c) => !latest.has(c.key)));
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [hinted, setHinted] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>();
  const card = queue[0];
  const bank = useMemo(() => card
    ? wordBank(card.words, item.id + card.key + ":" + round)
    : [], [item.id, card, round]);
  const full = picked.length === bank.length;
  const locked = !!pending || !!receipt;
  const response = orderText(picked.map((id) => bank[id]));
  const result = receipt && (events.find((e) => e.id === receipt.id) ?? receipt);
  const accuracy = result && (result.accuracy ?? scoreOrder(card.line.text, result.response!));
  const difficult = cards.filter(({ key }) => {
    const e = latest.get(key);
    return e && !e.pending && (!e.correct || e.passage?.hinted);
  });
  const waiting = cards.filter((c) => latest.get(c.key)?.pending).length;
  const answered = cards.filter((c) => latest.has(c.key)).length;

  function begin(next: typeof cards) {
    reset();
    time.clear();
    setQueue(next);
    setPicked([]);
    setHinted(false);
    setReceipt(undefined);
    setRound((n) => n + 1);
    if (!expand) window.scrollTo(0, 0);
  }
  async function submit() {
    if (!full || busy || receipt) return;
    time.pause();
    const saved = await send({
      kind: "passage",
      topicId: item.id,
      digest,
      response,
      passage: {
        branch: card.branch,
        task: "order",
        index: card.index,
        ms: Math.round(time.read()),
        hinted,
      },
    });
    if (saved) setReceipt(saved);
  }
  return (
    <section className={expand ? "sh-order" : "sh-box sh-order"} aria-label="Xếp câu" data-focus={expand ? undefined : true}>
      <div className={expand ? "sh-order-tools" : "sh-heading"}>
        {!expand && <h1>Xếp câu</h1>}
        <small>Đã làm {answered}/{cards.length} câu</small>
        {expand && (
          <button className="sh-link" disabled={!!pending} onClick={expand}>
            <Maximize2 size={14} /> Mở rộng
          </button>
        )}
      </div>
      {!expand && <select
        aria-label="Bài luyện xếp câu"
        className="sh-input"
        disabled={!!pending}
        value={item.id}
        onChange={(e) => change?.(lessons.find((i) => i.id === e.target.value)!)}
      >
        {lessons.map((i) => (
          <option key={i.id} value={i.id}>{i.track} {i.level} · {i.title}</option>
        ))}
      </select>}
      {!cards.length ? (
        <p>Bài này chưa có câu phù hợp. Hãy chọn {expand ? "dạng" : "bài"} khác.</p>
      ) : !card ? (
        <>
          <h2>Tổng kết theo lần xếp gần nhất</h2>
          <dl className="sh-facts">
            <div><dt>Đúng không cần gợi ý</dt><dd>{answered - difficult.length - waiting}/{cards.length}</dd></div>
            <div><dt>Sai hoặc cần gợi ý</dt><dd>{difficult.length}</dd></div>
            {waiting > 0 && <div><dt>Chờ đồng bộ</dt><dd>{waiting}</dd></div>}
          </dl>
          <div className="sh-start">
            {difficult.length > 0 && (
              <button className="sh-primary" onClick={() => begin(difficult)}>
                Luyện lại {difficult.length} câu khó
              </button>
            )}
            <button className="sh-search" onClick={() => begin(cards)}>Xếp lại cả bài</button>
            {exit && <button className="sh-link" onClick={exit}>{exitName}</button>}
          </div>
        </>
      ) : (
        <>
          <progress aria-label="Tiến độ xếp câu" max={cards.length} value={answered} />
          <div className="sh-kicker">{branchNames[card.branch]} · Câu {card.index + 1}</div>
          <h2>{card.line.vi || "Xếp các từ theo thứ tự trong bài đọc"}</h2>
          <div className="sh-order-tools">
            <small aria-live="polite">Đã chọn {picked.length}/{bank.length} ô</small>
            {!result && (
              <button className="sh-link" disabled={!picked.length || locked} onClick={() => setPicked([])}>
                <RotateCcw size={14} /> Xóa hết
              </button>
            )}
          </div>
          <div className="sh-tiles sh-arranged" role="group" aria-label="Câu của bạn" lang={lang}>
            {!picked.length && <small lang="vi">Chọn từ bên dưới để ghép câu.</small>}
            {picked.map((id) => (
              <button key={id} disabled={locked} aria-label={"Bỏ " + bank[id]}
                onClick={() => setPicked(picked.filter((i) => i !== id))}>
                {bank[id]}
              </button>
            ))}
          </div>
          {!result ? (
            <>
              <div className="sh-tiles" role="group" aria-label="Từ cho sẵn" lang={lang}>
                {bank.map((word, id) => (
                  <button key={id} disabled={locked || picked.includes(id)}
                    onClick={() => {
                      time.key();
                      setPicked([...picked, id]);
                    }}>
                    {word}
                  </button>
                ))}
              </div>
              <small>Chọn lại một ô trong câu để bỏ. Gợi ý giữ phần đầu đúng và đặt thêm một ô.</small>
              {error && <p role="alert">{error}</p>}
              <div className="sh-start">
                <button className="sh-primary" disabled={!full || busy} onClick={submit}>
                  {busy ? "Đang lưu…" : pending ? "Gửi lại" : "Kiểm tra câu"} <ArrowRight size={16} />
                </button>
                <button className="sh-search" disabled={locked || full} onClick={() => {
                  time.key();
                  setHinted(true);
                  setPicked(suggestOrder(card.words, bank, picked));
                }}>
                  <Lightbulb size={16} /> Gợi ý
                </button>
              </div>
            </>
          ) : (
            <>
              <div role="status" className={"sh-feedback" + (accuracy === 100 ? "" : " wrong")}>
                <strong>{accuracy === 100 ? "Đúng thứ tự" : "Khớp " + accuracy + "% vị trí"}</strong>
                {hinted && " · Đã dùng gợi ý"}
                <p className="sh-line" lang={lang}>{card.line.text}</p>
                {result.pending && <small>Kết quả tạm tính trên máy, đang chờ gửi.</small>}
                {speak && (
                  <button className="sh-link" onClick={() => speak(card.line.text)}>
                    <Volume2 size={16} /> Nghe câu mẫu
                  </button>
                )}
              </div>
              <div className="sh-start">
                <button className="sh-primary" autoFocus onClick={() => begin(queue.slice(1))}>
                  {queue.length > 1 ? "Câu tiếp" : "Xem tổng kết"} <ArrowRight size={16} />
                </button>
                <button className="sh-search" onClick={() => begin(queue)}>Làm lại câu này</button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
