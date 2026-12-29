import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eye,
  Keyboard,
  Lightbulb,
  Pause,
  Volume2,
  X,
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
  cardIdsOf,
  cardItems,
  cardsOf,
  isChinese,
  langOf,
  normalizeTyping,
  termPattern,
  type Dashboard,
  type Lang,
  type Lesson,
  type PracticeDetail,
  type PracticeMode,
  type Receipt,
  type Summary,
} from "@/lib/study/types";
import { topicProgress, wordStates } from "@/lib/study/topics";
import { hasVietnamese } from "@/lib/study/vocab/smart-parse";
import { isWordTopic } from "@/lib/study/words";
import { request } from "./request";
import { sfx } from "./sfx";
import { sourceIds, typingGroups, type TypingGroup } from "@/lib/study/typing-groups";
import { TopicScreen } from "./lesson-group";
import type { Paging, Runs } from "./route-state";
import TopicPicker, { noChoice, PackHint } from "./topic-picker";
import { useLocalPrefs } from "./typing-prefs";
import { useRun } from "./use-run";
import { TypingField } from "./typing-slots";
import { useSubmit } from "./use-submit";
import { WordImage } from "./word-image";

type Save = (r: Receipt) => void;
export type Deck = { digest: string; cards: ReviewCard[] };
export const langNames = { en: "Tiếng Anh", zh: "Tiếng Trung", vi: "Tiếng Việt" };

// Unseen cards are absent from the review deck, including when resuming mid-copy.
async function loadTopics(ids: string[]): Promise<Deck> {
  const topics = [...new Set(ids)];
  const cards: ReviewCard[] = [];
  let digest = "";
  for (let i = 0; i < topics.length; i += 6) {
    const batch = await Promise.all(topics.slice(i, i + 6).map((id) =>
      request<{ lesson: Lesson; digest: string }>("?topic=" + encodeURIComponent(id)),
    ));
    for (const result of batch) {
      if (digest && digest !== result.digest) throw Error("Kho bài đã đổi. Hãy mở lại phiên.");
      digest = result.digest;
      const { item } = result.lesson;
      for (const card of cardsOf(result.lesson))
        cards.push({ topicId: item.id, title: item.title, deckVersion: item.deckVersion, card });
    }
  }
  return { digest, cards };
}
// The review deck has the owner's words, but not a card that this session has yet to reach.
export async function loadGroup(item: TypingGroup) {
  const deck = await loadTopics(sourceIds(item));
  const wanted = new Set(cardIdsOf(item));
  const cards = deck.cards.filter(c => wanted.has(c.card.id));
  if (cards.length !== wanted.size) throw Error("Danh sách từ đã thay đổi. Hãy tải lại chủ đề.");
  return { ...deck, cards };
}

async function loadSession({ mode, topics, cards }: SessionState): Promise<Deck> {
  if (mode === "topic") return loadTopics(topics);
  const deck = await request<Deck>("?review=1");
  const have = new Set(deck.cards.map((c) => (cards ? c.card.id : c.topicId)));
  const missing = topics.filter((id, i) => !isWordTopic(id) && !have.has(cards?.[i] ?? id));
  // Without them the session still opens, and says so when it gets to such a card.
  const more = missing.length ? await loadTopics(missing).catch(() => undefined) : undefined;
  if (!more) return deck;
  if (more.digest !== deck.digest) throw Error("Kho bài đã đổi. Hãy mở lại phiên.");
  const known = new Set(deck.cards.map((c) => c.card.id));
  return { ...deck, cards: [...deck.cards, ...more.cards.filter((c) => !known.has(c.card.id))] };
}

// A voice for the language, respecting user's local voiceURI & speechRate preferences.
export function useVoice(lang: Lang) {
  const { voiceURI, speechRate } = useLocalPrefs();
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const find = () => {
      const all = synth.getVoices();
      const chosen =
        voiceURI &&
        all.find((v) => v.voiceURI === voiceURI && v.lang.toLowerCase().startsWith(lang));
      setVoice(chosen || all.find((v) => v.lang.toLowerCase().startsWith(lang)));
    };
    find();
    synth.addEventListener("voiceschanged", find);
    return () => {
      synth.removeEventListener("voiceschanged", find);
      synth.cancel();
    };
  }, [lang, voiceURI]);
  return (
    voice &&
    ((text: string) => {
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.rate = speechRate;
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
  next,
  textOnly,
}: {
  initial: SessionState;
  exact: boolean;
  copy: boolean;
  deck: Deck;
  data: Dashboard;
  save: Save;
  exit: () => void;
  again: (cards: ReviewCard[]) => void;
  // Names what follows when this is one step of a longer sitting, which has its own way to stop.
  next?: string;
  // Leaves the pictures out, so only the words can help.
  textOnly?: boolean;
}) {
  const prefs = useLocalPrefs();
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
  const wrongKeys = useRef<string[]>([]);
  const session=useRef<HTMLElement>(null);
  const resumeTyping=()=>session.current?.querySelector<HTMLInputElement>(".sh-type-input")?.focus();
  // A session from before lessons had several cards names the lesson, which means its first card.
  const byKey = new Map([
    ...deck.cards.toReversed().map((c) => [c.topicId, c] as const),
    ...deck.cards.map((c) => [c.card.id, c] as const),
  ]);
  const items = cardItems(data);
  const trackOf = (id: string) => items.find((i) => i.id === id)?.track;
  const chinese = isChinese(trackOf(state.topics[0]));
  const topicMode = mode === "topic";
  const copyMode = mode === "copy";
  const lang: Lang = langOf(trackOf(state.topics[0]));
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
      .filter((e) => (copyMode ? e.practice!.phase === "copy" : e.practice!.phase === "test" && e.correct))
      .map(slotKey),
  ).size;

  const speakRef = useRef(speak);
  useEffect(() => {
    speakRef.current = speak;
  });
  // Auto-speak on entering a copy step or listen test.
  const speakId = current?.card.id;
  const speakTerm = current?.card.term;
  useEffect(() => {
    if (!speakId || !speakTerm || waiting || paused || !phase) return;
    if (mode === "listen" || (phase === "copy" && prefs.autoSpeak)) {
      speakRef.current?.(speakTerm);
    }
  }, [speakId, speakTerm, phase, mode, waiting, paused, prefs.autoSpeak]);

  async function submit(chosen?: string, auto = false) {
    const typed = chosen ?? text;
    if (composing.current || !current || !phase || !(pending || typed.trim()))
      return;
    const keys = wrongKeys.current.slice(0, 50);
    const detail: PracticeDetail = {
      session: state.id,
      mode,
      phase,
      hinted,
      ms: Math.round(time.read()),
      ...(exact ? { exact } : {}),
      ...(keys.length ? { wrongKeys: keys } : {}),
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
    setHelp({meaning:false,sound:false});
    if (prefs.soundEffects) {
      if (isDone(next)) sfx.done();
      else if (receipt.correct) sfx.correct();
      else sfx.wrong();
    }
    if (prefs.autoSpeak && phase === "test" && (receipt.correct || mode === "listen")) {
      speak?.(current.card.term);
    }
    // After a right correction (or auto-advance on right answer) the next card comes at once.
    setFeedback(
      (phase === "correction" && receipt.correct) || (auto && receipt.correct)
        ? undefined
        : receipt,
    );
    setText("");
    setHinted(false);
    wrongKeys.current = [];
    time.clear();
  }
  function pause() {
    if(busy || composing.current) return;
    time.pause();
    setPaused(true);
  }

  if (isDone(state) && !waiting) {
    const r = report(state, chinese);
    return (
      <section className="sh-box sh-card">
        <h2>Tổng kết phiên {isTyped(mode) ? "gõ" : "luyện"}</h2>
        {topicMode && <p>Đã tự gõ đúng {passed}/{total} từ. Bạn có thể ôn lại tất cả trong mục Ôn thẻ.</p>}
        {copyMode && <p>Đã chép {passed}/{total} từ. Chép để quen mặt chữ, chưa tính là đã nhớ.</p>}
        <dl className="sh-facts">
          <div>
            <dt>Đúng ngay lần đầu</dt>
            <dd>
              {r.firstTry}/{r.tested}
            </dd>
          </div>
          {!copyMode && <div>
            <dt>{topicMode ? "Từ cần thử lại" : "Lượt dùng gợi ý"}</dt>
            <dd>{topicMode ? r.hard.length : r.hinted}</dd>
          </div>}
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
            <h3>{topicMode ? "Đã nhớ sau khi thử lại" : copyMode ? "Chép chưa khớp" : "Cần luyện thêm"}</h3>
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
          {isTyped(mode) && !copyMode && (state.cards ?? state.topics).some((id) =>
            ["leitner", "fsrs"].includes(data.rules[byKey.get(id)?.card.id ?? ""]?.algorithm),
          )
            ? "Thẻ đang tính lịch theo cách gõ dùng lần gõ đầu của phiên này. Thẻ khác không đổi lịch."
            : "Kết quả này không đổi lịch ôn thẻ. Lịch chỉ đổi khi bạn tự chấm Nhớ hoặc Quên."}
        </p>
        <div className="sh-start">
          {r.hard.length > 0 && (
            <button className="sh-primary" onClick={() => again(r.hard.flatMap((id) => byKey.get(id) ?? []))}>
              {copyMode ? `Chép lại ${r.hard.length} từ` : `Luyện lại ${r.hard.length} từ khó`}
            </button>
          )}
          <button
            className={r.hard.length ? "sh-search" : "sh-primary"}
            autoFocus
            onClick={exit}
          >
            {next ?? "Xong"}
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
          {next ?? "Thoát phiên"}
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
      ref={session}
      data-focus
      className="sh-box sh-card sh-session"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode===229 || composing.current) return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (!paused) pause();
        }
        // Left to the input method when typing Chinese.
        if (e.ctrlKey && e.code === "Space" && !chinese && !waiting && !paused) {
          e.preventDefault();
          if (phase !== "test" || mode === "listen") speak?.(card.term);
        }
      }}
    >
      <div className="sh-kicker">
        <Keyboard size={16} /> {passed}/{total} từ {topicMode ? "hoàn tất" : copyMode ? "đã chép" : "đã nhớ"}
        <button className="sh-link" disabled={paused || busy} onClick={pause}>
          <Pause size={14} /> Tạm dừng
        </button>
        {!next && !paused && (
          <button className="sh-link" disabled={busy} onClick={exit} aria-label="Thoát phiên" title="Thoát phiên, các lượt đã nộp vẫn được giữ">
            <X size={16} />
          </button>
        )}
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
            {!next && (
              <button className="sh-search" onClick={exit}>
                Thoát phiên
              </button>
            )}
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
              {topicMode && !feedback.correct && feedback.practice?.phase === "test" && (
                <p>{key === feedback.cardId ? "Thử lại từ này ở lượt tiếp theo." : "Bạn sẽ gặp lại từ này sau vài lượt."}</p>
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
              <p className="sh-prompt">
                {phase === "copy"
                  ? "Chép lại để làm quen"
                  : phase === "correction"
                    ? "Gõ lại cho đúng"
                    : topicMode ? "Nhìn nghĩa và tự gõ từ" : modeNames[mode]}
              </p>
              {prefs.showWordImage && !textOnly && (card.imageUrl || card.emoji) && (
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
                  <WordImage emoji={card.emoji} imageUrl={card.imageUrl} alt={card.term} size="lg" />
                </div>
              )}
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
                topicMode ||
                mode === "recall" ||
                (mode === "cloze" && !sentence) ||
                (help.meaning && mode !== "meaning")) && (
                <p className="sh-context">{card.meaning}</p>
              )}
              {card.pronunciation &&
                mode !== "pinyin" &&
                (help.sound || showAnswer) && <p className="sh-ipa">{card.pronunciation}</p>}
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
              {!choices && <TypingField
                key={state.answered.length}
                target={lang === "en" && isTyped(mode) ? answer : undefined}
                variant={phase === "test" ? "blind" : "live"}
                hideLength={prefs.hideLength}
                exact={exact}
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
                readOnly={busy || !!pending}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  time.key();
                  if (lang === "en" && isTyped(mode) && nextVal.length === text.length + 1 && wrongKeys.current.length < 50) {
                    const idx = nextVal.length - 1;
                    const expectedCh = [...answer][idx] ?? "";
                    const typedCh = [...nextVal][idx] ?? "";
                    if (typedCh && normalizeTyping(expectedCh, exact) !== normalizeTyping(typedCh, exact)) {
                      wrongKeys.current.push(`${expectedCh.toLowerCase()}>${typedCh.toLowerCase()}`);
                    }
                  }
                  setText(nextVal);
                  if (
                    prefs.autoAdvance &&
                    lang === "en" &&
                    isTyped(mode) &&
                    !composing.current &&
                    !pending &&
                    !busy &&
                    normalizeTyping(nextVal, exact) === normalizeTyping(answer, exact)
                  ) {
                    void submit(nextVal, true);
                  }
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
                    !busy && !pending && !e.repeat &&
                    !e.nativeEvent.isComposing &&
                    e.nativeEvent.keyCode !== 229
                  )
                    void submit();
                }}
              />}
              {!choices && lang === "en" && hasVietnamese(text) && (
                <p role="alert" style={{ fontSize: 13 }}>
                  Có vẻ bộ gõ tiếng Việt (Unikey / EVKey / Telex) đang bật. Hãy chuyển sang chế độ tiếng Anh để gõ đúng.
                </p>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="sh-start sh-answer-actions">
                {(!choices || pending) && <button
                  className="sh-primary"
                  disabled={busy || (!pending && !text.trim())}
                  onClick={() => submit()}
                >
                  {busy ? "Đang lưu…" : pending ? "Gửi lại" : "Nộp"}
                </button>}
                {phase === "test" && !word && !topicMode && (
                  <button
                    className="sh-search"
                    disabled={!!pending}
                    onClick={() => {
                      setHinted(true);
                      setText(hint(answer, text));
                      resumeTyping();
                    }}
                  >
                    <Lightbulb size={16} /> Gợi ý
                  </button>
                )}
                {speak && (phase !== "test" || mode === "listen") && (
                  <button
                    className="sh-search"
                    onClick={() => {speak(card.term);resumeTyping();}}
                  >
                    <Volume2 size={16} /> Nghe
                  </button>
                )}
                {phase === "test" && !topicMode && mode !== "recall" && mode !== "meaning" && !help.meaning && (
                  <button
                    className="sh-link"
                    onClick={() => {setHelp({ ...help, meaning: true });resumeTyping();}}
                  >
                    <Eye size={15} /> Hiện nghĩa
                  </button>
                )}
                {phase === "test" &&
                  !topicMode &&
                  mode !== "pinyin" &&
                  card.pronunciation &&
                  !help.sound && (
                    <button
                      className="sh-link"
                      onClick={() => {setHelp({ ...help, sound: true });resumeTyping();}}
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
  packs,
  read,
  paging,
  runs,
  topic,
  pick,
  leave,
}: {
  data: Dashboard;
  save: Save;
  refresh: () => void;
  browse: () => void;
  packs: () => void;
  // Opens the text of the lesson that a topic comes from.
  read: (item: Summary) => void;
  paging: Paging;
  runs: Runs;
  // The topic that is open. The address holds it, so Back and F5 keep it.
  topic?: string;
  pick: (topic: string) => void;
  leave: () => void;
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
  const topics = typingGroups(data.items);
  const stateOf = wordStates(data);
  const [byTopic, setByTopic] = useState(true);
  const showTopics = topics.length > 0 && (byTopic || !all.length);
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
  // An open topic runs its own sessions.
  const [active, setActive, close] = useRun<{
    state: SessionState;
    deck: Deck;
    copy: boolean;
    exact: boolean;
  }>({ ...runs, on: runs.on && !topic });
  // Outlives a look at one topic.
  const [choice, setChoice] = useState(noChoice);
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

  async function open(ids: string[], options: {
    resume?: SessionState;
    topics?: string[];
    retry?: PracticeMode;
  } = {}) {
    setLoading(true);
    setError("");
    try {
      const { resume: old, retry } = options;
      const topicIds = old?.mode === "topic" ? old.topics : options.topics;
      const deck = old ? await loadSession(old) : topicIds ? await loadTopics(topicIds) : await request<Deck>("?review=1");
      const nextMode = topicIds ? "topic" : retry ?? usable;
      const byId = new Map(deck.cards.map((c) => [c.card.id, c]));
      const ready = ids.flatMap((id) => byId.get(id) ?? []);
      if (topicIds && (old?.cards ?? ids).some((id) => !byId.has(id)))
        throw Error("Danh sách từ đã thay đổi. Hãy tải lại trang và chọn lại chủ đề.");
      if (!(old ? deck.cards.some((c) => old.topics.includes(c.topicId)) : ready.length))
        throw Error("Các thẻ này chưa có trên máy. Hãy nối mạng hoặc tải thêm bài.");
      const withCopy = nextMode === "topic" || nextMode === "copy" || (copy && !retry);
      setActive({
        deck,
        copy: withCopy,
        exact: old
          ? !!old.answered[0]?.practice?.exact
          : !topicIds && exact && !chinese,
        state:
          old ??
          startSession(
            crypto.randomUUID(),
            nextMode,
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
  if (topic) {
    const group = topics.find((g) => g.id === topic);
    return (
      <TopicScreen
        key={topic}
        group={group}
        data={data}
        save={save}
        refresh={refresh}
        runs={runs}
        back={leave}
        backName="Tất cả chủ đề"
        read={!group || group.sources ? undefined : () => read(group)}
      />
    );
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
          close();
          refresh();
        }}
        again={(cards) => void open(cards.map((c) => c.card.id), {
          retry: active.state.mode,
          topics: active.state.mode === "topic" ? cards.map((c) => c.topicId) : undefined,
        })}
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
        <div>
          <h1>Luyện gõ</h1>
          {all.length > 0 && <small>{all.length} thẻ đã mở</small>}
        </div>
        {topics.length > 0 && all.length > 0 && (
          <div className="sh-choicebar" role="group" aria-label="Nguồn từ vựng">
            <button aria-pressed={showTopics} disabled={loading} onClick={() => setByTopic(true)}>
              Theo chủ đề
            </button>
            <button aria-pressed={!showTopics} disabled={loading} onClick={() => setByTopic(false)}>
              Tự chọn thẻ
            </button>
          </div>
        )}
      </div>
      {!all.length && !topics.length ? (
        <>
          <PackHint data={data} refresh={refresh} more={packs} />
          <p>Mục Bài học chưa có chủ đề chứa thẻ từ.</p>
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
              onClick={() => open([], { resume: unfinished })}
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
          {error && <p role="alert">{error}</p>}
          {showTopics ? (
            <>
            <TopicPicker
              topics={topics}
              progressOf={(item) => topicProgress(item, stateOf)}
              loading={loading}
              paging={paging}
              choice={choice}
              choose={setChoice}
              open={(item) => pick(item.id)}
              start={(chosen) => void open(chosen.flatMap(cardIdsOf), { topics: chosen.flatMap(sourceIds) })}
            />
            <PackHint data={data} refresh={refresh} more={packs} />
            </>
          ) : (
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
              {usable !== "copy" && <label>
                <input
                  type="checkbox"
                  checked={copy}
                  onChange={(e) => setCopy(e.target.checked)}
                />{" "}
                Chép một lượt trước khi nhớ
              </label>}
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
            <button className="sh-primary" disabled={!pool.length || loading}>
              {loading ? "Đang mở…" : `Bắt đầu ${size} thẻ`}{" "}
              <ArrowRight size={16} />
            </button>
          </form>
          )}
        </>
      )}
    </>
  );
}
