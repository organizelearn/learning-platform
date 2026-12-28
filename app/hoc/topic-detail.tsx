import { Pager, useListPage } from "@/components/pager";
import { useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, CalendarClock, GraduationCap, Headphones, History, Keyboard, Languages, Link2, ListChecks, Network, PencilLine, Replace, Volume2,
  type LucideIcon,
} from "lucide-react";
import { DECK_LIMIT } from "@/lib/study/deck";
import { shortDay } from "@/lib/study/plan";
import { isDone, modeNames, sessions, startSession, type SessionState } from "@/lib/study/practice";
import {
  filterWords, isFiltering, noFilter, pickWords, topicProgress, wordsFor, wordStates,
  type TopicMode, type WordFilter, type WordState, type WordStatus,
} from "@/lib/study/topics";
import { langOf, type Card, type Dashboard, type PracticeMode, type Receipt, type Summary } from "@/lib/study/types";
import { langNames, Session, useVoice, type Deck } from "./practice";
import type { Runs } from "./route-state";
import { useRun } from "./use-run";
import { WordImage } from "./word-image";

type Way = {
  mode: TopicMode;
  icon: LucideIcon;
  name?: string;
  about: string;
  // What is missing when no word fits.
  needs: string;
  // Only shown for a topic that has the data.
  extra?: boolean;
};
const ways: Way[] = [
  { mode: "topic", icon: GraduationCap, name: "Học bài mới", about: "Chép từng từ, rồi nhìn nghĩa và tự gõ lại.", needs: "Không có từ" },
  { mode: "copy", icon: Keyboard, about: "Nhìn từ, phiên âm và nghĩa rồi gõ theo.", needs: "Không có từ" },
  { mode: "recall", icon: Brain, about: "Chỉ thấy nghĩa, tự gõ ra từ.", needs: "Không có từ" },
  { mode: "listen", icon: Headphones, about: "Nghe phát âm rồi gõ lại từ.", needs: "Không có từ" },
  { mode: "cloze", icon: PencilLine, about: "Gõ từ còn thiếu trong câu ví dụ.", needs: "Cần từ có câu ví dụ" },
  { mode: "meaning", icon: ListChecks, about: "Đọc câu rồi chọn nghĩa của từ.", needs: "Cần từ có câu ví dụ" },
  { mode: "pinyin", icon: Languages, about: "Nhìn chữ Hán, gõ Pinyin có dấu thanh.", needs: "Cần từ có Pinyin", extra: true },
  { mode: "wordFamily", icon: Network, about: "Chọn từ cùng gốc.", needs: "Cần từ có họ từ", extra: true },
  { mode: "synonyms", icon: Replace, about: "Chọn từ gần nghĩa.", needs: "Cần từ có đồng nghĩa", extra: true },
  { mode: "collocations", icon: Link2, about: "Chọn cụm hay đi cùng.", needs: "Cần từ có cụm từ", extra: true },
  { mode: "due", icon: CalendarClock, name: "Ôn từ đến hạn", about: "Nhớ từ nghĩa, chỉ gồm các từ đến lịch ôn.", needs: "Chưa có từ đến hạn" },
];
const sizes = [5, 10, 20, Infinity];
const statuses: [WordStatus, string][] = [["", "Tất cả"], ["new", "Chưa học"], ["learned", "Đã học"], ["due", "Cần ôn"], ["weak", "Hay sai"]];
const wordTypes: Record<string, string> = {
  n: "danh từ", v: "động từ", adj: "tính từ", adv: "trạng từ", phr: "cụm từ", idiom: "thành ngữ",
  prep: "giới từ", conj: "liên từ", pron: "đại từ", number: "số từ", interj: "thán từ",
};
const typeName = (pos: string) => wordTypes[pos] ?? pos;
const statusOf = (s: WordState) => (s.due ? "Cần ôn" : s.mastered ? "Đã thuộc" : s.learned ? "Đã học" : "Chưa học");
const valuesOf = (cards: Card[], key: "cefr" | "partOfSpeech") => [...new Set(cards.flatMap((c) => c[key] || []))].sort();

/** One topic: how far its words are, every way to practise them, and the words themselves. */
export default function TopicDetail({ item, deck, data, save, refresh, back, backName, read, runs }: {
  item: Summary;
  // Every card of this topic, seen before or not.
  deck: Deck;
  data: Dashboard;
  save: (r: Receipt) => void;
  refresh: () => void;
  back: () => void;
  backName: string;
  // Opens the text. Left out when this was opened from there.
  read?: () => void;
  runs: Runs;
}) {
  const [size, setSize] = useState(10);
  const [textOnly, setTextOnly] = useState(false);
  const [exact, setExact] = useState(false);
  const [filter, setFilter] = useState<WordFilter>(noFilter);
  const [active, setActive, close] = useRun<SessionState>(runs);
  const stateOf = useMemo(() => wordStates(data), [data]);
  const lang = langOf(item.track);
  const speak = useVoice(lang);
  const cards = deck.cards.map((c) => c.card);

  const listing = useListPage(filterWords(cards, stateOf, filter), JSON.stringify(filter));
  const owners = new Map(deck.cards.map(c => [c.card.id, c.topicId]));
  function begin(mode: PracticeMode, chosen: Card[]) {
    setActive(startSession(
      crypto.randomUUID(), mode, chosen.map(c => owners.get(c.id)!), mode === "topic" || mode === "copy", new Date().toISOString(), chosen.map((c) => c.id),
    ));
    window.scrollTo(0, 0);
  }
  if (active)
    return (
      <Session
        key={active.id}
        initial={active}
        copy={active.mode === "topic" || active.mode === "copy"}
        exact={exact && lang === "en"}
        textOnly={textOnly}
        deck={deck}
        data={data}
        save={save}
        exit={() => {
          close();
          refresh();
        }}
        again={(again) => begin(active.mode, again.map((c) => c.card))}
      />
    );

  const progress = topicProgress({ cardIds: cards.map((c) => c.id) }, stateOf);
  const shown = filterWords(cards, stateOf, filter);
  const filtering = isFiltering(filter);
  const levels = valuesOf(cards, "cefr"), types = valuesOf(cards, "partOfSpeech");
  const change = (more: Partial<WordFilter>) => setFilter({ ...filter, ...more });
  const all = ways
    .filter((w) => !w.extra || ((w.mode !== "pinyin" || lang === "zh") && wordsFor(w.mode, cards, stateOf).length > 0))
    .map((way) => {
      const { mode, needs } = way;
      const chosen = pickWords(mode, shown, stateOf, size);
      const missing =
        !chosen.length ? (shown.length ? needs : "Bộ lọc không còn từ nào")
          : mode === "listen" && !speak ? `Máy chưa có giọng đọc ${langNames[lang].replace("T", "t")}`
            // With a single word there is no wrong meaning to choose from.
            : mode === "meaning" && cards.length < 2 ? "Chủ đề cần từ 2 từ trở lên"
              : "";
      return { ...way, chosen, missing };
    });
  const suggested = (mode: TopicMode) => mode === "topic" || mode === "due";
  const lead = all.filter((w) => !w.missing && suggested(w.mode));
  const more = all.filter((w) => !w.missing && !suggested(w.mode));
  const waiting = all.filter((w) => w.missing);
  // Words that are due come before new ones, as everywhere else.
  const first = lead.find((w) => w.mode === "due") ?? lead[0] ?? more[0];
  const others = [...lead, ...more].filter((w) => w !== first);
  const wayName = ({ mode, name }: Way) => name ?? modeNames[mode as PracticeMode];
  const beginWay = ({ mode, chosen }: (typeof all)[number]) => begin(mode === "due" ? "recall" : mode, chosen);
  // The latest session, when it stopped half way and asked only for words of this topic.
  const latest = sessions(data.events).sort((a, b) => a.startedAt.localeCompare(b.startedAt)).at(-1);
  const half = latest && !isDone(latest) && latest.cards?.length && latest.cards.every((id) => owners.has(id)) ? latest : undefined;
  const wayButton = ({ chosen, missing, ...way }: (typeof all)[number]) => {
    const { mode, icon: Icon, about } = way;
    const fresh = chosen.filter((c) => !stateOf(c.id).learned).length;
    return (
      <button key={mode} disabled={!!missing} onClick={() => beginWay({ ...way, chosen, missing })}>
        <Icon size={22} aria-hidden />
        <span>
          <strong>{wayName(way)}</strong>
          <small>{about}</small>
          <b>{missing || `${chosen.length} từ` + (mode === "topic" ? (fresh ? ` · ${fresh} từ mới` : " · ôn lại từ yếu") : "")}</b>
        </span>
      </button>
    );
  };
  return (
    <>
      <button className="sh-back" onClick={back}>
        <ArrowLeft size={16} /> {backName}
      </button>
      <div className="sh-heading">
        <div>
          <h1>{item.title}</h1>
          <small>{item.track} {item.level}</small>
        </div>
        {read && (
          <button className="sh-search" onClick={read}>
            <BookOpen size={16} /> Mở bài đọc
          </button>
        )}
      </div>
      <section className="sh-topic-progress" aria-label="Tiến độ chủ đề">
        <progress max={progress.total || 1} value={progress.learned} data-done={(progress.total > 0 && progress.learned === progress.total) || undefined} aria-label="Đã học" />
        <p title="Đã học là từng trả lời đúng hoặc đã ôn thẻ. Đã thuộc là lịch ôn đã giãn tới 14 ngày trở lên.">
          <b>{progress.learned}/{progress.total}</b> từ đã học · {progress.mastered} đã thuộc · {progress.due} cần ôn
        </p>
      </section>

      <section className="sh-gap" aria-label="Chế độ luyện gõ">
        <div className="sh-box sh-topic-lead">
          {half && (
            <button className="sh-due" onClick={() => { setActive(half); window.scrollTo(0, 0); }}>
              <History size={19} aria-hidden />
              <span>
                <strong>Làm tiếp phiên dở</strong>
                <small>{modeNames[half.mode]} · đã làm {half.answered.length} lượt</small>
              </span>
              <ArrowRight size={18} aria-hidden />
            </button>
          )}
          {first ? (
            <>
              <button className="sh-primary" onClick={() => beginWay(first)}>
                {wayName(first)} · {first.chosen.length} từ <ArrowRight size={17} aria-hidden />
              </button>
              <p>{first.about}</p>
            </>
          ) : <p>Chưa có chế độ nào dùng được với các từ đang chọn.</p>}
          {filtering && (
            <p role="status">
              Chỉ luyện từ theo bộ lọc ({shown.length}/{cards.length} từ).{" "}
              <button className="sh-link" onClick={() => setFilter(noFilter)}>Bỏ lọc</button>
            </p>
          )}
          <div className="sh-topic-options">
            <div className="sh-choicebar" role="group" aria-label="Số từ mỗi phiên">
              {sizes.map((n) => (
                <button key={n} aria-pressed={size === n} onClick={() => setSize(n)}>{n === Infinity ? "Tất cả" : `${n} từ`}</button>
              ))}
            </div>
            <details className="sh-options">
              <summary>Tùy chọn{(textOnly || (exact && lang === "en")) && " (đang dùng)"}</summary>
              <label>
                <input type="checkbox" checked={textOnly} onChange={(e) => setTextOnly(e.target.checked)} /> Gõ chỉ chữ (ẩn hình)
              </label>
              {lang === "en" && (
                <label>
                  <input type="checkbox" checked={exact} onChange={(e) => setExact(e.target.checked)} /> Phân biệt chữ hoa
                </label>
              )}
            </details>
          </div>
        </div>
        {others.length > 0 && (
          <>
            <h2>Chế độ khác</h2>
            <div className="sh-modes">{others.map(wayButton)}</div>
          </>
        )}
        {waiting.length > 0 && (
          <details className="sh-gap" open={!first || undefined}>
            <summary>Chưa sẵn sàng ({waiting.length} chế độ)</summary>
            <div className="sh-modes">{waiting.map(wayButton)}</div>
          </details>
        )}
        {size === Infinity && shown.length > 50 && (
          <p><small>Mỗi phiên tối đa 50 từ, riêng Học bài mới tối đa {DECK_LIMIT} từ. Từ lâu chưa luyện được chọn trước.</small></p>
        )}
      </section>

      <section className="sh-gap" aria-label="Danh sách từ">
        <h2>
          Danh sách từ <small role="status">{shown.length}/{cards.length} từ</small>
        </h2>
        {cards.length > 1 && (
          <div role="region" aria-label="Lọc từ">
            <div className="sh-filters" role="group" aria-label="Trạng thái từ">
              {statuses.map(([id, name]) => (
                <button key={id} aria-pressed={filter.status === id} onClick={() => change({ status: id })}>{name}</button>
              ))}
            </div>
            <div className="sh-fields">
              <label>
                Tìm từ trong chủ đề
                <input className="sh-input" type="search" value={filter.query} placeholder="Từ hoặc nghĩa" onChange={(e) => change({ query: e.target.value })} />
              </label>
              {levels.length > 0 && (
                <label>
                  Cấp độ CEFR
                  <select className="sh-input" value={filter.cefr} onChange={(e) => change({ cefr: e.target.value })}>
                    <option value="">Tất cả</option>
                    {levels.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
              )}
              {types.length > 0 && (
                <label>
                  Từ loại
                  <select className="sh-input" value={filter.pos} onChange={(e) => change({ pos: e.target.value })}>
                    <option value="">Tất cả</option>
                    {types.map((t) => <option key={t} value={t}>{typeName(t)}</option>)}
                  </select>
                </label>
              )}
            </div>
          </div>
        )}
        {shown.length > 0 ? (
          <><ul className="sh-list sh-words">
            {listing.at.rows.map((card) => {
              const state = stateOf(card.id);
              return (
                <li key={card.id}>
                  <WordImage emoji={card.emoji} imageUrl={card.imageUrl} alt="" size="sm" />
                  <div>
                    <strong lang={lang}>{card.term}</strong>
                    {card.cefr && <span className="sh-tag">{card.cefr}</span>}
                    <small>{[card.pronunciation, card.partOfSpeech && typeName(card.partOfSpeech)].filter(Boolean).join(" · ")}</small>
                  </div>
                  <div>
                    {card.meaning}
                    {card.context && card.context !== card.term && <small lang={lang}>{card.context}</small>}
                  </div>
                  <div className="sh-word-state">
                    <span className="sh-tag" data-state={state.due ? "due" : state.mastered ? "mastered" : state.learned ? "learned" : undefined}>{statusOf(state)}</span>
                    {state.weak && <small>Hay sai</small>}
                    {state.dueOn && !state.due && <small>Ôn {shortDay(state.dueOn)}</small>}
                  </div>
                  {speak && (
                    <button aria-label={`Nghe phát âm ${card.term}`} title="Nghe phát âm" onClick={() => speak(card.term)}>
                      <Volume2 size={18} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul><Pager {...listing} /></>
        ) : (
          <p>
            Không có từ nào khớp bộ lọc.{" "}
            <button className="sh-link" onClick={() => setFilter(noFilter)}>Bỏ lọc</button>
          </p>
        )}
      </section>
    </>
  );
}
