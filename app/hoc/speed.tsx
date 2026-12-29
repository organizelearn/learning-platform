import { useEffect, useMemo, useRef, useState } from "react";
import type { PersonalInput } from "@/lib/study/personal-store";
import { gameXp, typingSpeed } from "@/lib/study/settings";
import { normalizeTyping, shuffle, type Card, type Dashboard } from "@/lib/study/types";
import { useSubmit } from "./use-submit";

import { TypingField } from "./typing-slots";

const SECONDS = 60;
/** Copy as many words as possible in one minute. Only the result is kept, never as a sign of memory. */
export default function Speed({ cards, lang, data, refresh, again, back, backName }: {
  cards: Card[];
  lang: "en" | "zh";
  data: Dashboard;
  refresh: () => void;
  again: (ids: string[]) => void;
  back: () => void;
  backName: string;
}) {
  const [round, setRound] = useState(() => crypto.randomUUID());
  const [until, setUntil] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [tries, setTries] = useState<{ card: Card; ok: boolean }[]>([]);
  const [over, setOver] = useState<{ ms: number }>();
  const composing = useRef(false);
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(refresh, "?my");
  const list = useMemo(() => shuffle(cards, round), [cards, round]);
  const card = list[index % list.length];
  const wrong = [...new Set(tries.filter((t) => !t.ok).map((t) => t.card.id))];
  const right = tries.filter((t) => t.ok);
  const chars = right.reduce((n, t) => n + [...t.card.term].length, 0);

  const finish = useRef(() => {});
  useEffect(() => {
    finish.current = () => {
      if (over || !until) return;
      const ms = Math.min(SECONDS * 1000, Math.max(1000, SECONDS * 1000 - (until - Date.now())));
      setOver({ ms });
      setUntil(0);
      if (tries.length)
        void send({ op: "speed", baseVersion: data.game.version, lang, right: right.length, wrong: tries.length - right.length, chars, ms });
    };
  });
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => {
      const rest = Math.ceil((until - Date.now()) / 1000);
      setLeft(Math.max(0, rest));
      if (rest <= 0) finish.current();
    }, 200);
    return () => clearInterval(timer);
  }, [until]);

  function next() {
    if (composing.current || !until || !text.trim()) return;
    if (Date.now() >= until) {finish.current();return;}
    setTries([...tries, { card, ok: normalizeTyping(card.term) === normalizeTyping(text) }]);
    setText("");
    setIndex(index + 1);
  }
  function restart() {
    setRound(crypto.randomUUID());
    setOver(undefined);
    setTries([]);
    setIndex(0);
    setText("");
    setLeft(SECONDS);
    setUntil(Date.now() + SECONDS * 1000);
  }
  const best = data.game.best?.[lang];
  const unit = lang === "zh" ? "chữ/phút" : "WPM";
  return (
    <section className="sh-box sh-card" data-focus>
      <div className="sh-heading">
        <h1>Thử thách tốc độ</h1>
        <small>{best ? `Nhanh nhất ${best.speed} ${unit}, đúng ${best.accuracy}%` : "Chưa có kỷ lục"}</small>
      </div>
      {!until && !over && (
        <>
          <p>Chép lại từ hiện ra trong {SECONDS} giây. Đây là trò chơi nên không đổi lịch ôn, điểm thi hay báo cáo.</p>
          <div className="sh-start">
            <button className="sh-primary" autoFocus onClick={restart}>Bắt đầu</button>
            <button className="sh-search" onClick={back}>{backName}</button>
          </div>
        </>
      )}
      {until > 0 && (
        <>
          <p role="timer">Còn {left} giây · đúng {right.length}/{tries.length}</p>
          <h2 lang={lang}>{card.term}</h2>
          <TypingField variant="live" target={lang==="en"?card.term:undefined} lang={lang} aria-label="Chép lại từ" autoFocus autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            value={text} onChange={(e) => setText(e.target.value)}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.repeat && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) next();
            }} />
          <div className="sh-start">
            <button className="sh-primary" disabled={!text.trim()} onClick={next}>Từ tiếp theo</button>
            <button className="sh-search" onClick={() => finish.current()}>Kết thúc sớm</button>
          </div>
        </>
      )}
      {over && (
        <>
          <h2>Kết quả</h2>
          <dl className="sh-facts">
            <div><dt>Tốc độ</dt><dd>{typingSpeed(chars, over.ms, lang)} {unit}</dd></div>
            <div><dt>Chính xác</dt><dd>{tries.length ? Math.round((100 * right.length) / tries.length) + "%" : "Chưa có lượt"}</dd></div>
            <div><dt>Điểm chơi</dt><dd>+{right.length ? gameXp(right.length, tries.length - right.length) : 0}</dd></div>
          </dl>
          {error && <p role="alert">{error}</p>}
          <div className="sh-start">
            {pending ? (
              <button className="sh-primary" disabled={busy} onClick={() => void send(pending)}>{busy ? "Đang lưu…" : "Gửi lại"}</button>
            ) : (
              <>
                {wrong.length > 0 && <button className="sh-primary" onClick={() => again(wrong)}>Luyện lại {wrong.length} từ sai</button>}
                <button className={wrong.length ? "sh-search" : "sh-primary"} disabled={busy} onClick={restart}>Chơi lại</button>
              </>
            )}
            <button className="sh-search" onClick={back}>{backName}</button>
          </div>
        </>
      )}
    </section>
  );
}
