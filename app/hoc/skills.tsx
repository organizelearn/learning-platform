import { useEffect, useRef, useState } from "react";
import { ArrowRight, Flame, RotateCcw, Target } from "lucide-react";
import { fits, modeNames, startSession, weakCards, type SessionState } from "@/lib/study/practice";
import { buildDeck } from "@/lib/study/review";
import { mistakes, motivation, nextFor, weakLessons } from "@/lib/study/skills";
import {
  cardIdsOf, cardItems, cardsOf, completedTopics, kindOfQuestion, langOf, questionsIn, questionsOf, shuffle,
  type Dashboard, type Lang, type Lesson, type PracticeMode, type Question, type QuestionKind, type Receipt, type Summary, type WordList,
} from "@/lib/study/types";
import Text from "./markdown";
import { langNames, Session, useVoice, type Deck } from "./practice";
import { QuestionView, questionNames } from "./question";
import { request } from "./request";
import type { RouteState } from "./route-state";
import Speed from "./speed";
import { useSubmit } from "./use-submit";

type Save = (r: Receipt) => void;
const LESSONS = 10, QUESTIONS = 20, CARDS = 10;

// The cards that are open for review, with everything that is on them.
function useCards() {
  const [deck, setDeck] = useState<Deck>();
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    request<Deck>("?review=1").then(
      (d) => current && setDeck(d),
      (e: Error) => current && setError(e.message),
    );
    return () => { current = false; };
  }, []);
  return { deck, error };
}
const SKILLS = "Về các kỹ năng";
const Waiting = ({ error, back, backName }: { error: string; back: () => void; backName: string }) => (
  <section className="sh-box sh-card">
    {error ? <p role="alert">{error}</p> : <p role="status">Đang mở…</p>}
    <button className="sh-search" onClick={back}>{backName}</button>
  </section>
);

type Run = { mode: PracticeMode; lang: Lang; ids?: string[] };
// `backName` says where leaving a run goes, because it can be started from several places.
// `inFlow` means it is one step of a longer sitting, which has its own way to stop.
type Leave = { exit: () => void; backName?: string; inFlow?: boolean };
export function CardRun({ run, data, save, exit, backName = SKILLS, inFlow }: { run: Run; data: Dashboard; save: Save } & Leave) {
  const { deck, error } = useCards();
  if (!deck) return <Waiting error={error} back={exit} backName={backName} />;
  return <CardSession run={run} deck={deck} data={data} save={save} exit={exit} backName={backName} inFlow={inFlow} />;
}
function CardSession({ run, deck, data, save, exit, backName, inFlow }: { run: Run; deck: Deck; data: Dashboard; save: Save } & Leave) {
  const begin = (ids?: string[]): SessionState | undefined => {
    const tracks = new Map(cardItems(data).map((i) => [i.id, i.track]));
    const { due, fresh, later } = buildDeck(cardItems(data), data.events, data.today, data.timezone, data.rules);
    const weak = weakCards(data.events);
    // Due first, then what was missed, then new ones. The rest fills up.
    const order = [...due, ...[...fresh, ...later].filter((d) => weak.has(d.cardId)), ...fresh, ...later].map((d) => d.cardId);
    const byId = new Map(deck.cards.map((c) => [c.card.id, c]));
    const chosen = [...new Set(ids ?? order)]
      .flatMap((id) => byId.get(id) ?? [])
      .filter((c) => langOf(tracks.get(c.topicId)) === run.lang && fits(c.card, run.mode))
      .slice(0, ids ? 50 : CARDS);
    if (!chosen.length) return undefined;
    return startSession(crypto.randomUUID(), run.mode, chosen.map((c) => c.topicId), false, new Date().toISOString(), chosen.map((c) => c.card.id));
  };
  const [state, setState] = useState(() => begin(run.ids));
  if (!state)
    return (
      <section className="sh-box sh-card">
        <p>Các thẻ đang mở chưa có dữ liệu cho dạng này.</p>
        <button className="sh-primary" onClick={exit}>{backName}</button>
      </section>
    );
  return (
    <Session key={state.id} initial={state} copy={false} exact={false} deck={deck} data={data} save={save} exit={exit} next={inFlow ? backName : undefined}
      again={(cards) => setState(begin(cards.map((c) => c.card.id)))} />
  );
}
export function SpeedRun({ lang, data, refresh, again, back, backName = SKILLS }: { lang: "en" | "zh"; data: Dashboard; refresh: () => void; again: (ids: string[]) => void; back: () => void; backName?: string }) {
  const { deck, error } = useCards();
  const [tracks] = useState(() => new Map(cardItems(data).map((i) => [i.id, i.track])));
  const cards = deck?.cards.filter((c) => langOf(tracks.get(c.topicId)) === lang).map((c) => c.card);
  const [kept, setKept] = useState<typeof cards>();
  if (cards && !kept) setKept(cards);
  if (!kept?.length) return <Waiting error={deck ? "Chưa có thẻ nào cho ngôn ngữ này." : error} back={back} backName={backName} />;
  return <Speed cards={kept} lang={lang} data={data} refresh={refresh} again={again} back={back} backName={backName} />;
}

type Asked = { lesson: Lesson; digest: string; question: Question };
type Quiz = { kind?: QuestionKind; items: Summary[]; only?: string[] };
export function QuizRun({ quiz, data, save, open, exit, backName = SKILLS, inFlow }: { quiz: Quiz; data: Dashboard; save: Save; open: (i: Summary) => void } & Leave) {
  const [asked, setAsked] = useState<Asked[]>();
  const [error, setError] = useState("");
  const first = useRef({ quiz, events: data.events });
  useEffect(() => {
    let current = true;
    const { quiz: { kind, items, only }, events } = first.current;
    Promise.all(items.slice(0, LESSONS).map((i) => request<{ lesson: Lesson; digest: string }>("?topic=" + encodeURIComponent(i.id)))).then(
      (lessons) => {
        if (!current) return;
        const latest = new Map<string, boolean | undefined>();
        for (const e of events) if (e.kind === "quiz" && e.questionId && !latest.has(e.questionId)) latest.set(e.questionId, e.correct);
        // Not answered yet, then wrong the last time, then the ones that were right.
        const rank = (q: Question) => (!latest.has(q.id) ? 0 : latest.get(q.id) ? 2 : 1);
        setAsked(
          lessons
            .flatMap(({ lesson, digest }) => questionsOf(lesson).map((question) => ({ lesson, digest, question })))
            .filter(({ question: q }) => (only ? only.includes(q.id) : kindOfQuestion(q) === kind))
            .sort((a, b) => rank(a.question) - rank(b.question))
            .slice(0, QUESTIONS),
        );
      },
      (e: Error) => current && setError(e.message),
    );
    return () => { current = false; };
  }, []);
  if (!asked) return <Waiting error={error} back={exit} backName={backName} />;
  if (!asked.length)
    return (
      <section className="sh-box sh-card">
        <p>Các câu này không còn trong bài. Hãy chọn dạng khác.</p>
        <button className="sh-primary" onClick={exit}>{backName}</button>
      </section>
    );
  return <Questions asked={asked} save={save} open={open} exit={exit} backName={backName} inFlow={inFlow} />;
}
// Words of the lesson that occur in its text.
function Lookup({ lesson }: { lesson: Lesson }) {
  const [picked, pick] = useState("");
  const text = lesson.reading.toLowerCase();
  const cards = cardsOf(lesson).filter((c) => text.includes(c.term.toLowerCase()));
  const card = cards.find((c) => c.id === picked);
  if (!cards.length) return null;
  return (
    <>
      <div className="sh-tiles" role="group" aria-label="Tra từ trong đoạn">
        {cards.map((c) => <button key={c.id} aria-pressed={c.id === picked} onClick={() => pick(c.id === picked ? "" : c.id)}>{c.term}</button>)}
      </div>
      {card && <p role="status"><strong>{card.term}</strong> {card.pronunciation} · {card.meaning}</p>}
    </>
  );
}
function Questions({ asked, save, open, exit, backName, inFlow }: { asked: Asked[]; save: Save; open: (i: Summary) => void } & Leave) {
  const [list, setList] = useState(asked);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [receipts, setReceipts] = useState<Record<string, Receipt>>({});
  const { pending, busy, error, send, reset } = useSubmit(save);
  const composing = useRef(false);
  const now = list[index];
  const receipt = now && receipts[now.question.id];
  const wrong = list.filter((a) => receipts[a.question.id]?.correct === false);
  function restart(next: Asked[]) {
    reset();
    setList(next);
    setReceipts({});
    setIndex(0);
    setValue("");
  }
  async function submit() {
    if (!now || receipt || composing.current || !(pending || value.trim())) return;
    const { lesson, digest, question } = now;
    const saved = await send({ topicId: lesson.item.id, digest, kind: "quiz", response: value, questionId: question.id, deckVersion: lesson.item.deckVersion });
    if (saved) setReceipts({ ...receipts, [question.id]: saved });
  }
  if (!now) {
    const graded = list.filter((a) => receipts[a.question.id]?.correct !== undefined);
    return (
      <section className="sh-box sh-card">
        <h2>Tổng kết</h2>
        <p>Đúng {graded.length - wrong.length}/{graded.length} câu.{graded.length < Object.keys(receipts).length && " Một số câu đang chờ gửi, máy chủ sẽ chấm khi có mạng."}</p>
        <ul className="sh-list sh-rows" aria-label="Kết quả từng câu">
          {list.map(({ lesson, question }) => {
            const r = receipts[question.id];
            return (
              <li key={question.id}>
                <span>
                  <strong>{question.prompt}</strong>
                  <small>{!r ? "Bỏ qua" : r.correct === undefined ? "Chờ chấm" : r.correct ? "Đúng" : `Chưa đúng · ${r.answer}`}</small>
                </span>
                <button className="sh-link" onClick={() => open(lesson.item)}>Mở bài gốc</button>
              </li>
            );
          })}
        </ul>
        <div className="sh-start">
          {wrong.length > 0 && <button className="sh-primary" onClick={() => restart(wrong)}><RotateCcw size={16} /> Luyện lại {wrong.length} câu sai</button>}
          <button className={wrong.length ? "sh-search" : "sh-primary"} onClick={exit}>{backName}</button>
        </div>
      </section>
    );
  }
  const { lesson, question } = now;
  const kind = kindOfQuestion(question);
  const skip = () => { reset(); setValue(""); setIndex(index + 1); };
  return (
    <section className="sh-box sh-card" key={question.id}>
      <div className="sh-kicker">
        {questionNames[kind]} · Câu {index + 1}/{list.length}
        {!inFlow && <button className="sh-link" onClick={exit}>Dừng</button>}
      </div>
      {lesson.reading && (kind !== "listening" || receipt) && (
        <details className="sh-gap" open={kind === "reading" || undefined}>
          <summary>Đoạn gốc · {lesson.item.title}</summary>
          <Lookup lesson={lesson} />
          <Text>{lesson.reading}</Text>
        </details>
      )}
      <QuestionView question={question} lang={langOf(lesson.item.track)} value={value} change={setValue} locked={!!pending || !!receipt} answered={!!receipt}
        submit={{
          onCompositionStart: () => { composing.current = true; },
          onCompositionEnd: () => { composing.current = false; },
          onKeyDown: (e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) void submit(); },
        }} />
      {error && <p role="alert">{error}</p>}
      {receipt && (
        <div role="status" className={"sh-feedback " + (receipt.correct === false ? "wrong" : "")}>
          <strong>{receipt.correct === undefined ? "Đã lưu trên máy, chờ gửi" : (receipt.correct ? "Chính xác" : "Chưa đúng") + " · " + receipt.answer}</strong>
          <p>{receipt.explanation}</p>
        </div>
      )}
      <div className="sh-start">
        {receipt ? (
          <button className="sh-primary" autoFocus onClick={skip}>{index + 1 < list.length ? "Câu tiếp theo" : "Xem tổng kết"} <ArrowRight size={16} /></button>
        ) : (
          <>
            <button className="sh-primary" disabled={busy || (!pending && !value.trim())} onClick={submit}>{busy ? "Đang lưu…" : pending ? "Gửi lại" : "Nộp đáp án"}</button>
            {!pending && <button className="sh-search" onClick={skip}>Bỏ qua</button>}
          </>
        )}
      </div>
    </section>
  );
}

type Row = {
  name: string;
  // How much is ready now, in words. Nothing means the row says what is missing.
  ready?: string;
  start?: () => void;
  action?: string;
  needs?: string;
  lesson?: Summary;
  // The button leads to a switch and not to an exercise.
  off?: boolean;
};
const canStart = (row: Row) => !!row.start && !row.off;
function Rows({ rows, open }: { rows: Row[]; open: (i: Summary) => void }) {
  return (
    <ul className="sh-list sh-rows">
      {rows.map(({ name, ready, start, action = "Bắt đầu", needs, lesson }) => (
        <li key={name}>
          <span>
            <strong>{name}</strong>
            <small>{ready ?? needs ?? (lesson ? `Học trước bài “${lesson.title}”` : "Chưa bài nào có dữ liệu cho dạng này")}</small>
          </span>
          {start ? (
            <button className="sh-search" aria-label={`${action} ${name}`} onClick={start}>{action} <ArrowRight size={15} /></button>
          ) : (
            lesson && <button className="sh-link" aria-label={`Mở bài ${lesson.title} cho ${name}`} onClick={() => open(lesson)}>Mở bài</button>
          )}
        </li>
      ))}
    </ul>
  );
}
function Group({ title, rows, open, children }: { title: string; rows: Row[]; open: (i: Summary) => void; children?: React.ReactNode }) {
  const ready = rows.filter(canStart);
  if (!ready.length && !children) return null;
  return (
    <section className="sh-box sh-gap" aria-label={title}>
      <h2>{title}</h2>
      {children}
      {ready.length > 0 && <Rows rows={ready} open={open} />}
    </section>
  );
}

export default function Skills({ data, save, refresh, open, go }: {
  data: Dashboard;
  save: Save;
  refresh: () => void;
  // With `order`, straight to putting its sentences together.
  open: (item: Summary, order?: boolean) => void;
  go: (to: RouteState) => void;
}) {
  const { items, events } = data;
  const done = completedTopics(items, events);
  const all = cardItems(data);
  const langs = (["en", "zh", "vi"] as const).filter((l) => all.some((i) => langOf(i.track) === l));
  const last = all.find((i) => i.id === events[0]?.topicId);
  const [chosen, setLang] = useState<Lang>();
  const lang = chosen ?? (last ? langOf(last.track) : langs[0]) ?? "en";
  const speak = useVoice(lang);
  const [run, setRun] = useState<{ cards: Run } | { quiz: Quiz } | { speed: "en" | "zh" }>();
  const leave = () => {
    setRun(undefined);
    refresh();
    window.scrollTo(0, 0);
  };
  const start = (next: typeof run) => {
    setRun(next);
    window.scrollTo(0, 0);
  };
  if (run && "cards" in run) return <CardRun run={run.cards} data={data} save={save} exit={leave} />;
  if (run && "quiz" in run) return <QuizRun quiz={run.quiz} data={data} save={save} open={open} exit={leave} />;
  if (run && "speed" in run)
    return <SpeedRun lang={run.speed} data={data} refresh={refresh} back={leave} again={(ids) => start({ cards: { mode: "recall", lang: run.speed, ids } })} />;

  const mine = items.filter((i) => langOf(i.track) === lang);
  const learned = mine.filter((i) => done.has(i.id));
  const { due, fresh, later } = buildDeck(all, events, data.today, data.timezone, data.rules);
  const cards = [...due, ...fresh, ...later].filter((d) => langOf(d.item.track) === lang).length;
  const toCards = nextFor(mine, done, (i) => cardIdsOf(i).length);
  const wrong = mistakes(data, lang);
  const byCard = (mode: PracticeMode): Row => ({
    name: modeNames[mode],
    ...(cards ? { ready: `${cards} thẻ`, start: () => start({ cards: { mode, lang } }) } : { lesson: toCards }),
  });
  const byList = (key: WordList): Row => {
    const has = (i: Summary) => i.skills?.[key] ?? 0;
    // Own words are open from the moment they are saved.
    const n = [...learned, ...data.words.map((w) => w.item).filter((i) => langOf(i.track) === lang)].reduce((sum, i) => sum + has(i), 0);
    if (n) return { name: modeNames[key], ready: `${n} thẻ có dữ liệu`, start: () => start({ cards: { mode: key, lang } }) };
    const lesson = nextFor(mine, done, has);
    return lesson || lang === "vi" ? { name: modeNames[key], lesson }
      : { name: modeNames[key], needs: "Chưa có dữ liệu. Điền thêm khi sửa một từ của bạn", off: true, start: () => go({ view: "library", tab: "words" }), action: "Mở Từ của tôi" };
  };
  const byQuestion = (kind: QuestionKind): Row => {
    const has = learned.filter((i) => questionsIn(i, kind) > 0);
    const n = has.reduce((sum, i) => sum + questionsIn(i, kind), 0);
    // Another lesson each day, so a long programme does not always begin with the same ten.
    return { name: questionNames[kind], ...(n ? { ready: `${n} câu`, start: () => start({ quiz: { kind, items: shuffle(has, data.today) } }) } : { lesson: nextFor(mine, done, (i) => questionsIn(i, kind)) }) };
  };
  const noVoice = `Máy này chưa có giọng đọc ${langNames[lang].replace("T", "t")}. Cài giọng đọc của hệ điều hành hoặc chọn dạng khác.`;
  const heard = (row: Row): Row => (speak || !row.start ? row : { name: row.name, needs: noVoice });
  const lines = learned.filter((i) => i.lines);
  const withLines = (name: string, order: boolean): Row => {
    const item = lines.find((i) => i.id === events[0]?.topicId) ?? lines[0];
    return { name, ...(item ? { ready: `${lines.length} bài có câu`, start: () => open(item, order) } : { lesson: nextFor(mine, done, (i) => i.lines ?? 0) }) };
  };
  const game = (row: Row): Row => (data.settings.games ? row : { name: row.name, needs: "Trò chơi đang tắt", off: true, start: () => go({ view: "settings", tab: "learning" }), action: "Bật trong Cài đặt" });
  const typed = lang !== "vi";
  const dueHere = due.filter((d) => langOf(d.item.track) === lang).length;
  const { streak, best, done: today, goal, week } = motivation(data);
  const kinds = [...new Set(wrong.questions.map((q) => q.kind))];
  const weak = weakLessons(data, lang);
  const words: Row[] = [
    { name: "Lật thẻ", ...(cards ? { ready: `${cards} thẻ, ${dueHere} đến hạn`, start: () => go({ view: "practice", tab: "due" }) } : { lesson: toCards }) },
    game({ name: "Ghép cặp", ...(cards > 1 ? { ready: `${data.game.xp} điểm chơi`, start: () => go({ view: "practice", tab: "more" }) } : { lesson: toCards }) }),
    byCard("meaning"), byList("wordFamily"), byList("synonyms"), byList("collocations"),
  ];
  const typing: Row[] = [
    { name: "Gõ theo mẫu rồi gõ nhớ", ...(cards || toCards ? { ready: cards ? `${cards} thẻ` : "Theo chủ đề", start: () => go({ view: "practice", tab: "typing" }) } : { lesson: toCards }) },
    ...(lang === "zh" ? [byCard("pinyin")] : []),
    ...(typed ? [game({ name: "Thử thách tốc độ", ...(cards ? { ready: data.game.best?.[lang] ? `Nhanh nhất ${data.game.best[lang].speed} ${lang === "zh" ? "chữ/phút" : "WPM"}` : "60 giây chép từ", start: () => start({ speed: lang }) } : { lesson: toCards }) })] : []),
    { name: "Từ hay sai", ...(wrong.cards.length ? { ready: `${wrong.cards.length} thẻ sai ở lần gần nhất`, start: () => start({ cards: { mode: "recall", lang, ids: wrong.cards } }) } : { needs: "Chưa có từ nào sai" }) },
  ];
  const hearing = [heard(byCard("listen")), heard(withLines("Nghe chép câu", false)), heard(byQuestion("listening"))];
  const reading = [byQuestion("reading"), byQuestion("fill"), withLines("Xếp câu", true), byQuestion("error"), byQuestion("grammar")];
  const missing = [...words, ...typing, ...hearing, ...reading].filter((row) => !canStart(row));
  const nothing = missing.length === words.length + typing.length + hearing.length + reading.length;
  return (
    <>
      <div className="sh-heading">
        <h1>Luyện theo kỹ năng</h1>
        <div className="sh-choicebar" role="group" aria-label="Ngôn ngữ luyện">
          {langs.map((l) => <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)}>{l === "vi" ? "Kiến thức" : langNames[l]}</button>)}
        </div>
      </div>
      <p>Bạn có thể luyện gõ theo chủ đề trước khi đọc bài. Kết quả được lưu cùng bài gốc.</p>
      <Group title="Từ vựng" open={open} rows={words} />
      <Group title="Gõ" open={open} rows={typing} />
      <Group title="Nghe" open={open} rows={hearing} />
      <Group title="Đọc và ngữ pháp" open={open} rows={reading} />
      <Group title="Ôn tập và động lực" open={open} rows={[
        ...kinds.map((kind): Row => {
          const list = wrong.questions.filter((q) => q.kind === kind);
          return {
            name: "Câu sai · " + questionNames[kind], ready: `${list.length} câu sai ở lần gần nhất`,
            start: () => start({ quiz: { items: items.filter((i) => list.some((q) => q.topicId === i.id)), only: list.map((q) => q.id) } }),
          };
        }),
        ...wrong.lines.slice(0, 3).flatMap((id): Row[] => {
          const item = items.find((i) => i.id === id);
          return item ? [{ name: "Câu chép hoặc xếp sai · " + item.title, ready: "Làm lại trong bài", start: () => open(item, true) }] : [];
        }),
        ...weak.map(({ item, wrong, total }): Row => ({ name: "Điểm yếu · " + item.title, ready: `Sai ${wrong}/${total} lượt trong 30 ngày`, start: () => open(item), action: "Xem lại" })),
        ...(dueHere ? [{ name: "Thẻ đến hạn", ready: `${dueHere} thẻ`, start: () => go({ view: "practice", tab: "due" }) }] : []),
        ...(goal ? [] : [{ name: "Mục tiêu mỗi ngày", needs: "Chưa đặt", start: () => go({ view: "settings", tab: "learning" }), action: "Đặt trong Cài đặt" }]),
      ]}>
        <dl className="sh-facts">
          <div><dt><Flame size={14} /> Chuỗi ngày</dt><dd>{streak} ngày</dd><small>Dài nhất {best}</small></div>
          <div><dt><Target size={14} /> Hôm nay</dt><dd>{goal ? `${today}/${goal} mục` : `${today} mục`}</dd><small>Làm lại cùng mục chỉ tính một lần</small></div>
          {goal && <div><dt>Thử thách tuần</dt><dd>{Math.min(week, 5)}/5 ngày</dd><small>{week >= 5 ? "Đã xong thử thách" : "Đạt mục tiêu 5 trong 7 ngày gần nhất"}</small></div>}
        </dl>
      </Group>
      {missing.length > 0 && (
        <details key={lang} className="sh-box sh-gap" open={nothing || undefined}>
          <summary>Chưa sẵn sàng ({missing.length} dạng bài)</summary>
          <Rows rows={missing} open={open} />
        </details>
      )}
    </>
  );
}
