import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eye,
  Keyboard,
  Lightbulb,
  Pause,
  Volume2,
} from "lucide-react";
import { buildDeck, type DeckItem, type ReviewCard } from "@/lib/study/review";
import { titles } from "@/lib/study/plan";
import {
  advance,
  answerOf,
  checkTyping,
  choicesFor,
  diff,
  hint,
  isDone,
  isTyped,
  mask,
  modeNames,
  report,
  sessions,
  slotKey,
  startSession,
  typedModes,
  weakCards,
  type Piece,
  type SessionState,
} from "@/lib/study/practice";
import {
  cardItems,
  isChinese,
  langOf,
  termPattern,
  type Dashboard,
  type Lang,
  type PracticeDetail,
  type PracticeMode,
  type Receipt,
} from "@/lib/study/types";
import { request } from "./request";
import { useSubmit } from "./use-submit";

type Save = (r: Receipt) => void;
export type Deck = { digest: string; cards: ReviewCard[] };
export const langNames = { en: "Tiếng Anh", zh: "Tiếng Trung", vi: "Tiếng Việt" };

// A voice for the language, or nothing when this machine has none.
export function useVoice(lang: Lang) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const find = () =>
      setVoice(synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)));
    find();
    synth.addEventListener("voiceschanged", find);
    return () => {
      synth.removeEventListener("voiceschanged", find);
      synth.cancel();
    };
  }, [lang]);
  return (
    voice &&
    ((text: string) => {
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(speech);
    })
  );
}

// Every difference has a word next to it, never colour alone.
export function Diff({ pieces }: { pieces: Piece[] }) {
  return (
    <p className="sh-diff">
      {pieces.map((p, i) =>
        p.type === "ok" ? (
          <span key={i}>{p.text}</span>
        ) : p.type === "missing" ? (
          <ins key={i}>
            <small>thiếu</small>
            {p.text}
          </ins>
        ) : (
          <del key={i}>
            <small>thừa</small>
            {p.text}
          </del>
        ),
      )}
    </p>
  );
}

// Counts from the first key and stops while paused.
export function useTypingTime() {
  const time = useRef({ since: 0, total: 0 });
  return {
    key() {
      time.current.since ||= Date.now();
    },
    pause() {
      const t = time.current;
      if (t.since) t.total += Date.now() - t.since;
      t.since = 0;
    },
    read() {
      const { since, total } = time.current;
      return Math.min(3_600_000, total + (since ? Date.now() - since : 0));
    },
    clear() {
      time.current = { since: 0, total: 0 };
    },
  };
}

export function Session({
  initial,
  exact,
  copy,
  deck,
  data,
  save,
  exit,
  again,
}: {
  initial: SessionState;
  exact: boolean;
  copy: boolean;
  deck: Deck;
  data: Dashboard;
  save: Save;
  exit: () => void;
  again: (cards: ReviewCard[]) => void;
}) {
  const [state, setState] = useState(initial);
  const [mode, setMode] = useState(initial.mode);
  const [text, setText] = useState("");
  const [hinted, setHinted] = useState(false);
  const [help, setHelp] = useState({ meaning: false, sound: false });
  const [paused, setPaused] = useState(false);
  const [feedback, setFeedback] = useState<Receipt>();
  const { pending, busy, error, send } = useSubmit(save);
  const time = useTypingTime();
  const composing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  // A session from before lessons had several cards names the lesson, which means its first card.
  const byKey = new Map([
    ...deck.cards.toReversed().map((c) => [c.topicId, c] as const),
    ...deck.cards.map((c) => [c.card.id, c] as const),
  ]);
  const items = cardItems(data);
  const trackOf = (id: string) => items.find((i) => i.id === id)?.track;
  const chinese = isChinese(trackOf(state.topics[0]));
  const lang: Lang = chinese ? "zh" : "en";
  const speak = useVoice(lang);
  const title = titles(items);

  const key = state.correcting ?? (state.queue[0] && slotKey(state.queue[0]));
  const phase = state.correcting ? "correction" : state.queue[0]?.phase;
  const current = key ? byKey.get(key) : undefined;
  // A wrong answer stays on screen above the correction. A right one waits for Enter.
  const waiting = !!feedback && !state.correcting;
  const total = state.topics.length;
  const passed = new Set(
    state.answered
      .filter((e) => e.practice!.phase === "test" && e.correct)
      .map(slotKey),
  ).size;

  async function submit(chosen?: string) {
    const typed = chosen ?? text;
    if (composing.current || !current || !phase || !(pending || typed.trim()))
      return;
    const detail: PracticeDetail = {
      session: state.id,
      mode,
      phase,
      hinted,
      ms: Math.round(time.read()),
      ...(exact ? { exact } : {}),
      ...(state.answered.length
        ? {}
        : { start: { topics: state.topics, ...(state.cards ? { cards: state.cards } : {}), copy } }),
    };
    const saved = await send({
      topicId: current.topicId,
      cardId: current.card.id,
      deckVersion: current.deckVersion,
      digest: deck.digest,
      kind: "practice",
      response: typed,
      practice: detail,
    });
    if (!saved) return;
    const receipt: Receipt = {
      ...saved,
      correct:
        saved.correct ?? checkTyping(current.card, detail, saved.response!),
      answer: saved.answer ?? answerOf(current.card, mode),
    };
    const next = advance(state, receipt);
    setState(next);
    // After a right correction the next card comes at once.
    setFeedback(phase === "correction" && receipt.correct ? undefined : receipt);
    setText("");
    setHinted(false);
    time.clear();
    input.current?.focus();
  }
  function pause() {
    time.pause();
    setPaused(true);
  }

  if (isDone(state) && !waiting) {
    const r = report(state, chinese);
    return (
      <section className="sh-box sh-card">
        <h2>Tổng kết phiên {isTyped(mode) ? "gõ" : "luyện"}</h2>
        <dl className="sh-facts">
          <div>
            <dt>Đúng ngay lần đầu</dt>
            <dd>
              {r.firstTry}/{r.tested}
            </dd>
          </div>
          <div>
            <dt>Lượt dùng gợi ý</dt>
            <dd>{r.hinted}</dd>
          </div>
          <div>
            <dt>Thời gian gõ</dt>
            <dd>
              {Math.floor(r.ms / 60_000)}:
              {String(Math.round(r.ms / 1000) % 60).padStart(2, "0")}
            </dd>
          </div>
          {isTyped(mode) && <div>
            <dt>Tốc độ</dt>
            <dd>
              {r.speed === null
                ? "Thiếu mẫu"
                : r.speed + (chinese ? " chữ/phút" : " WPM")}
            </dd>
          </div>}
        </dl>
        {r.hard.length > 0 && (
          <>
            <h3>Cần luyện thêm</h3>
            <ul className="sh-changes">
              {r.hard.map((id) => (
                <li key={id}>
                  <strong lang={lang}>{byKey.get(id)?.card.term}</strong> ·{" "}
                  {title(byKey.get(id)?.topicId ?? id)}
                </li>
              ))}
            </ul>
          </>
        )}
        <p>
          {isTyped(mode) && (state.cards ?? state.topics).some((id) =>
            ["leitner", "fsrs"].includes(data.rules[byKey.get(id)?.card.id ?? ""]?.algorithm),
          )
            ? "Thẻ đang tính lịch theo cách gõ dùng lần gõ đầu của phiên này. Thẻ khác không đổi lịch."
            : "Kết quả này không đổi lịch ôn thẻ. Lịch chỉ đổi khi bạn tự chấm Nhớ hoặc Quên."}
        </p>
        <div className="sh-start">
          {r.hard.length > 0 && (
            <button className="sh-primary" onClick={() => again(r.hard.flatMap((id) => byKey.get(id) ?? []))}>
              Luyện lại {r.hard.length} từ khó
            </button>
          )}
          <button
            className={r.hard.length ? "sh-search" : "sh-primary"}
            autoFocus
            onClick={exit}
          >
            Xong
          </button>
        </div>
      </section>
    );
  }
  if (!waiting && !current)
    return (
      <section className="sh-box sh-card">
        <p>Thẻ tiếp theo không còn trong kho hoặc chưa được tải về máy.</p>
        <button className="sh-primary" onClick={exit}>
          Thoát phiên
        </button>
      </section>
    );
  const card = (waiting ? byKey.get(slotKey(feedback)) : current)?.card;
  if (!card) return null;
  const showAnswer = phase !== "test";
  const sentence = mode === "cloze" ? mask(card) : undefined;
  const answer = answerOf(card, mode);
  // Words are asked by choosing. With too little to choose from, any approved answer can be typed.
  const word = !isTyped(mode);
  const choices = choicesFor(
    card, mode,
    deck.cards.flatMap((c) => (langOf(trackOf(c.topicId)) === langOf(trackOf(current?.topicId ?? "")) ? [c.card] : [])),
    state.id,
  );
  return (
    <section
      className="sh-box sh-card"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (!paused) pause();
        }
        // Left to the input method when typing Chinese.
        if (e.ctrlKey && e.code === "Space" && !chinese && !waiting) {
          e.preventDefault();
          if (phase !== "test" || mode === "listen") speak?.(card.term);
        }
      }}
    >
      <div className="sh-kicker">
        <Keyboard size={16} /> {passed}/{total} từ đã nhớ
        <button className="sh-link" onClick={pause}>
          <Pause size={14} /> Tạm dừng
        </button>
      </div>
      <progress max={total} value={passed} aria-label="Tiến độ phiên" />
      {paused ? (
        <div role="alertdialog" aria-label="Tạm dừng">
          <h2>Đang tạm dừng</h2>
          <p>Thoát bây giờ vẫn giữ các lượt đã nộp. Bạn có thể làm tiếp sau.</p>
          <div className="sh-start">
            <button
              className="sh-primary"
              autoFocus
              onClick={() => setPaused(false)}
            >
              Làm tiếp
            </button>
            <button className="sh-search" onClick={exit}>
              Thoát phiên
            </button>
          </div>
        </div>
      ) : (
        <>
          {feedback && (
            <div
              className={"sh-feedback " + (feedback.correct ? "" : "wrong")}
              role="status"
            >
              <strong>
                {feedback.correct ? "Chính xác" : "Chưa đúng"} ·{" "}
                <span lang={lang}>{feedback.answer}</span>
              </strong>
              {!feedback.correct && isTyped(feedback.practice!.mode) && (
                <Diff pieces={diff(feedback.answer!, feedback.response!)} />
              )}
            </div>
          )}
          {waiting ? (
            <button
              className="sh-primary"
              autoFocus
              onClick={() => setFeedback(undefined)}
            >
              Tiếp <ArrowRight size={17} />
            </button>
          ) : (
            <>
              <p>
                {phase === "copy"
                  ? "Chép lại để làm quen"
                  : phase === "correction"
                    ? "Gõ lại cho đúng"
                    : modeNames[mode]}
              </p>
              {showAnswer && (
                <h2 lang={mode === "pinyin" ? undefined : lang}>{answer}</h2>
              )}
              {phase === "test" && (mode === "pinyin" || word) && (
                <h2 lang={mode === "pinyin" ? "zh" : lang}>{card.term}</h2>
              )}
              {mode === "meaning" && (
                <p className="sh-context" lang={lang}>
                  {card.context.split(termPattern(card.term)).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
                </p>
              )}
              {phase === "test" &&
                (sentence ? (
                  <h2 lang={lang}>{sentence}</h2>
                ) : (
                  mode === "cloze" && (
                    <p>Thẻ này chưa có câu để điền, hãy nhớ từ theo nghĩa.</p>
                  )
                ))}
              {(phase !== "test" ||
                mode === "recall" ||
                (mode === "cloze" && !sentence) ||
                (help.meaning && mode !== "meaning")) && (
                <p className="sh-context">{card.meaning}</p>
              )}
              {card.pronunciation &&
                mode !== "pinyin" &&
                (help.sound || showAnswer) && <p>{card.pronunciation}</p>}
              {phase === "test" && mode === "listen" && !speak && (
                <p role="alert">
                  Máy này chưa có giọng đọc {langNames[lang].replace("T", "t")}.{" "}
                  <button className="sh-link" onClick={() => setMode("recall")}>
                    Đổi sang nhớ từ nghĩa
                  </button>
                </p>
              )}
              {choices?.map((choice, i) => (
                <button key={choice} className="sh-option" disabled={busy || !!pending} onClick={() => { setText(choice); void submit(choice); }}>
                  <b>{String.fromCharCode(65 + i)}</b>
                  {choice}
                </button>
              ))}
              {!choices && <input
                // A new field for every step, so an old composition can never leak into it.
                key={state.answered.length}
                ref={input}
                className="sh-input"
                lang={mode === "pinyin" ? undefined : lang}
                aria-label="Câu trả lời"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
                placeholder={
                  mode === "pinyin"
                    ? "Gõ Pinyin có dấu thanh"
                    : chinese
                      ? "Nhập chữ Hán"
                      : "Gõ từ hoặc cụm từ"
                }
                value={text}
                disabled={busy || !!pending}
                onChange={(e) => {
                  time.key();
                  setText(e.target.value);
                }}
                onCompositionStart={() => {
                  time.key();
                  composing.current = true;
                }}
                onCompositionEnd={() => {
                  composing.current = false;
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.repeat &&
                    !e.nativeEvent.isComposing &&
                    e.nativeEvent.keyCode !== 229
                  )
                    void submit();
                }}
              />}
              {error && <p role="alert">{error}</p>}
              <div className="sh-start">
                {(!choices || pending) && <button
                  className="sh-primary"
                  disabled={busy || (!pending && !text.trim())}
                  onClick={() => submit()}
                >
                  {busy ? "Đang lưu…" : pending ? "Gửi lại" : "Nộp"}
                </button>}
                {phase === "test" && !word && (
                  <button
                    className="sh-search"
                    disabled={!!pending}
                    onClick={() => {
                      setHinted(true);
                      setText(hint(answer, text));
                      input.current?.focus();
                    }}
                  >
                    <Lightbulb size={16} /> Gợi ý
                  </button>
                )}
                {speak && (phase !== "test" || mode === "listen") && (
                  <button
                    className="sh-search"
                    onClick={() => speak(card.term)}
                  >
                    <Volume2 size={16} /> Nghe
                  </button>
                )}
                {phase === "test" && mode !== "recall" && mode !== "meaning" && !help.meaning && (
                  <button
                    className="sh-link"
                    onClick={() => setHelp({ ...help, meaning: true })}
                  >
                    <Eye size={15} /> Hiện nghĩa
                  </button>
                )}
                {phase === "test" &&
                  mode !== "pinyin" &&
                  card.pronunciation &&
                  !help.sound && (
                    <button
                      className="sh-link"
                      onClick={() => setHelp({ ...help, sound: true })}
                    >
                      <Eye size={15} /> Hiện {chinese ? "Pinyin" : "IPA"}
                    </button>
                  )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default function Practice({
  data,
  save,
  refresh,
  browse,
}: {
  data: Dashboard;
  save: Save;
  refresh: () => void;
  browse: () => void;
}) {
  const { events, today, timezone } = data;
  const { due, fresh, later } = buildDeck(
    cardItems(data),
    events,
    today,
    timezone,
    data.rules,
  );
  const all = [...fresh, ...due, ...later];
  const available = (["en", "zh"] as const).filter((l) =>
    all.some((d) => isChinese(d.item.track) === (l === "zh")),
  );
  const [chosenLang, setLang] = useState<Lang>();
  const lang = chosenLang ?? available[0];
  const [group, setGroup] = useState("");
  const [scope, setScope] = useState("learn");
  const [mode, setMode] = useState<PracticeMode>("recall");
  const [copy, setCopy] = useState(true);
  const [exact, setExact] = useState(false);
  const [count, setCount] = useState(10);
  const [active, setActive] = useState<{
    state: SessionState;
    deck: Deck;
    copy: boolean;
    exact: boolean;
  }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const chinese = lang === "zh";
  const fits = ({ item }: DeckItem) =>
    isChinese(item.track) === chinese &&
    (!group || item.track + " " + item.level === group);
  const weak = weakCards(events);
  const pools: Record<string, DeckItem[]> = {
    learn: [...fresh, ...due],
    due,
    weak: all.filter((d) => weak.has(d.cardId)),
    all,
  };
  const pool = pools[scope].filter(fits);
  const size = Math.min(count, pool.length);
  const last = sessions(events).sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  )[0];
  const unfinished = last && !isDone(last) ? last : undefined;
  const usable = mode === "pinyin" && !chinese ? "recall" : mode;

  async function open(ids: string[], old?: SessionState, only?: PracticeMode) {
    setLoading(true);
    setError("");
    try {
      const deck = await request<Deck>("?review=1");
      const byId = new Map(deck.cards.map((c) => [c.card.id, c]));
      const ready = ids.flatMap((id) => byId.get(id) ?? []);
      if (!(old ? deck.cards.some((c) => old.topics.includes(c.topicId)) : ready.length))
        throw Error("Các thẻ này chưa có trên máy. Hãy nối mạng hoặc tải thêm bài.");
      const withCopy = copy && !only;
      setActive({
        deck,
        copy: withCopy,
        exact: old
          ? !!old.answered[0]?.practice?.exact
          : exact && !chinese,
        state:
          old ??
          startSession(
            crypto.randomUUID(),
            only ?? usable,
            ready.map((c) => c.topicId),
            withCopy,
            new Date().toISOString(),
            ready.map((c) => c.card.id),
          ),
      });
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không mở được phiên.");
    } finally {
      setLoading(false);
    }
  }
  if (active)
    return (
      <Session
        key={active.state.id}
        initial={active.state}
        copy={active.copy}
        exact={active.exact}
        deck={active.deck}
        data={data}
        save={save}
        exit={() => {
          setActive(undefined);
          refresh();
        }}
        again={(cards) => void open(cards.map((c) => c.card.id), undefined, active.state.mode)}
      />
    );
  const groups = [
    ...new Set(
      all
        .filter((d) => isChinese(d.item.track) === chinese)
        .map((d) => d.item.track + " " + d.item.level),
    ),
  ];
  return (
    <>
      <div className="sh-heading">
        <h1>Luyện gõ</h1>
        <small>{all.length} thẻ đã mở</small>
      </div>
      {!all.length ? (
        <>
          <p>Học xong một bài thì thẻ từ của bài đó mở ở đây.</p>
          <button className="sh-primary" onClick={browse}>
            Chọn bài học <ArrowRight size={16} />
          </button>
        </>
      ) : (
        <>
          {unfinished && (
            <button
              className="sh-due"
              disabled={loading}
              onClick={() => open([], unfinished)}
            >
              <Keyboard size={19} />
              <span>
                <strong>Làm tiếp phiên dở</strong>
                <small>
                  {modeNames[unfinished.mode]} · còn {unfinished.queue.length}{" "}
                  lượt
                </small>
              </span>
              <ArrowRight size={18} />
            </button>
          )}
          <form
            className="sh-box sh-form"
            onSubmit={(e) => {
              e.preventDefault();
              void open(pool.slice(0, size).map((d) => d.cardId));
            }}
          >
            <div className="sh-fields">
              <label>
                Ngôn ngữ
                <select
                  className="sh-input"
                  value={lang}
                  onChange={(e) => {
                    setLang(e.target.value as Lang);
                    setGroup("");
                  }}
                >
                  {available.map((l) => (
                    <option key={l} value={l}>
                      {langNames[l]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Chương trình
                <select
                  className="sh-input"
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                >
                  <option value="">Tất cả</option>
                  {groups.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label>
                Nhóm thẻ
                <select
                  className="sh-input"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                >
                  <option value="learn">Từ mới và đến hạn</option>
                  <option value="due">Chỉ đến hạn</option>
                  <option value="weak">Hay sai</option>
                  <option value="all">Tất cả đã học</option>
                </select>
              </label>
              <label>
                Cách luyện
                <select
                  className="sh-input"
                  value={usable}
                  onChange={(e) => setMode(e.target.value as PracticeMode)}
                >
                  {typedModes
                    .filter((m) => m !== "pinyin" || chinese)
                    .map((m) => (
                      <option key={m} value={m}>
                        {modeNames[m]}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Số thẻ
                <input
                  type="number"
                  className="sh-input"
                  min={1}
                  max={50}
                  value={count}
                  onChange={(e) =>
                    setCount(
                      Math.min(50, Math.max(1, Number(e.target.value) || 1)),
                    )
                  }
                />
              </label>
            </div>
            <div className="sh-goalbar">
              <label>
                <input
                  type="checkbox"
                  checked={copy}
                  onChange={(e) => setCopy(e.target.checked)}
                />{" "}
                Chép một lượt trước khi nhớ
              </label>
              {!chinese && (
                <label>
                  <input
                    type="checkbox"
                    checked={exact}
                    onChange={(e) => setExact(e.target.checked)}
                  />{" "}
                  Phân biệt chữ hoa
                </label>
              )}
            </div>
            {!pool.length && (
              <p>Nhóm này chưa có thẻ. Chọn nhóm khác hoặc học thêm bài.</p>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="sh-primary" disabled={!pool.length || loading}>
              {loading ? "Đang mở…" : `Bắt đầu ${size} thẻ`}{" "}
              <ArrowRight size={16} />
            </button>
          </form>
        </>
      )}
    </>
  );
}
