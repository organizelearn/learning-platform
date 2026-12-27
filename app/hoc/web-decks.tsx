import { useCallback, useEffect, useState } from "react";
import { Archive, ArrowLeft, ArrowRight, Pencil, Plus, Sparkles, Trash2, X, Layers, Download } from "lucide-react";
import {
  blankCard, blankQuestion, cardsFrom, choiceFrom, DECK_LIMIT, deckProblems, deckTopic, draftFrom, fillFrom, forSuggest, GAP, mergeDecks, READING_LIMIT, sameDeck, SUGGEST_LIMIT,
  type Deck, type DeckCard, type DeckQuestion, type Suggestion,
} from "@/lib/study/deck";
import { ankiTsv, deckNotes } from "@/lib/study/anki";
import type { DeckInput } from "@/lib/study/deck-input";
import { Pager } from "@/components/pager";
import { paged } from "@/lib/paging";
import { PAGE } from "@/lib/study/search";
import { useConfirm } from "./confirm";
import { Empty } from "./empty";
import { saveFile } from "./notebook";
import type { Paging } from "./route-state";
import { request } from "./request";
import { useSubmit } from "./use-submit";

type Saved = { key: string; version: number; at: string; title: string; archived: boolean };
type List = { owner: string; demo: boolean; ai: boolean; decks: Saved[] };
type Stored = Saved & { value: Deck };
export type DeckDraft = {
  key: string;
  // The version it was opened from, and what that version said.
  baseVersion: number;
  base?: Deck;
  value: Deck;
};

const same = <T,>(list: T[]) => [...new Set(list)];
// What is sent: no versions, which only the server gives, and no empty optional parts.
function clean(deck: Deck): Deck {
  const optional = <K extends string>(part: Partial<Record<K, string>>, ...keys: K[]) =>
    Object.fromEntries(keys.flatMap((k) => (part[k]?.trim() ? [[k, part[k].trim()]] : [])));
  const cards = [...deck.cards];
  // An untouched card at the end was only offered, not written.
  while (cards.length && !cards.at(-1)!.term.trim() && !cards.at(-1)!.meaning.trim()) cards.pop();
  return {
    title: deck.title.trim(),
    lang: deck.lang,
    reading: deck.reading,
    ...(deck.tags?.length ? { tags: deck.tags } : {}),
    cards: cards.map(({ id, term, meaning, wordFamily, synonyms, collocations, ...rest }) => ({
      id, term: term.trim(), meaning: meaning.trim(), ...optional(rest, "pronunciation", "context", "cloze"),
      ...(wordFamily?.length ? { wordFamily } : {}), ...(synonyms?.length ? { synonyms } : {}), ...(collocations?.length ? { collocations } : {}),
    })),
    questions: deck.questions.map(({ id, type, prompt, choices, answer, skill, ...rest }) => ({
      id, type, prompt: prompt.trim(), answer: answer.trim(), ...(choices ? { choices: choices.map((c) => c.trim()) } : {}),
      ...(skill ? { skill } : {}), ...optional(rest, "explanation", "listen"),
    })),
    ...(deck.archived ? { archived: true } : {}),
  };
}

function CardFields({ card, n, lang, change, drop }: { card: DeckCard; n: number; lang: Deck["lang"]; change: (c: DeckCard) => void; drop: () => void }) {
  const field = (key: "term" | "meaning" | "pronunciation" | "context", label: string, max: number) => (
    <label>{label}
      <input className="sh-input" aria-label={`${label} thẻ ${n}`} maxLength={max} lang={key === "term" || key === "context" ? lang : undefined}
        value={card[key] ?? ""} onChange={(e) => change({ ...card, [key]: e.target.value })} />
    </label>
  );
  return (
    <li>
      <div className="sh-deck-head">
        <strong>Thẻ {n}</strong>
        <button type="button" aria-label={"Bỏ thẻ " + n} onClick={drop}><Trash2 size={16} /></button>
      </div>
      <div className="sh-fields">
        {field("term", "Mặt trước", 120)}
        {field("meaning", "Mặt sau", 500)}
        {field("pronunciation", "Phiên âm", 160)}
        {field("context", "Câu ví dụ", 600)}
      </div>
    </li>
  );
}

function QuestionFields({ question: q, n, change, drop }: { question: DeckQuestion; n: number; change: (q: DeckQuestion) => void; drop: () => void }) {
  const choices = q.choices ?? [];
  // By place: two choices can read the same for a moment while one is being typed.
  const [right, setRight] = useState(() => (q.answer ? choices.indexOf(q.answer) : -1));
  const set = (next: string[], at = right) => {
    setRight(at);
    change({ ...q, choices: next, answer: next[at] ?? "" });
  };
  return (
    <li>
      <div className="sh-deck-head">
        <strong>Câu {n} · {q.type === "fill" ? "Điền khuyết" : "Trắc nghiệm"}</strong>
        <button type="button" aria-label={"Bỏ câu " + n} onClick={drop}><Trash2 size={16} /></button>
      </div>
      {q.type === "choice" && (
        <label>Kỹ năng
          <select className="sh-input" aria-label={"Kỹ năng câu " + n} value={q.skill ?? "reading"} onChange={(e) => {
            const skill = e.target.value as NonNullable<DeckQuestion["skill"]>;
            change({ ...q, skill: skill === "reading" ? undefined : skill, listen: skill === "listening" ? (q.listen ?? "") : undefined });
          }}>
            <option value="reading">Đọc hiểu</option>
            <option value="grammar">Ngữ pháp</option>
            <option value="error">Tìm lỗi</option>
            <option value="listening">Nghe hiểu</option>
          </select>
        </label>
      )}
      {q.skill === "listening" && (
        <label>Lời đọc, chữ chỉ hiện sau khi trả lời
          <textarea className="sh-input" rows={2} aria-label={"Lời đọc câu " + n} maxLength={2000} value={q.listen ?? ""} onChange={(e) => change({ ...q, listen: e.target.value })} />
        </label>
      )}
      <label>{q.type === "fill" ? `Câu có chỗ trống ${GAP}` : "Câu hỏi"}
        <textarea className="sh-input" rows={2} aria-label={"Nội dung câu " + n} maxLength={1000} value={q.prompt} onChange={(e) => change({ ...q, prompt: e.target.value })} />
      </label>
      {q.type === "fill" ? (
        <label>Đáp án
          <input className="sh-input" aria-label={"Đáp án câu " + n} maxLength={500} value={q.answer} onChange={(e) => change({ ...q, answer: e.target.value })} />
        </label>
      ) : (
        <fieldset className="sh-plan sh-deck-choices">
          <legend>Lựa chọn, đánh dấu câu đúng</legend>
          {choices.map((c, i) => (
            <div key={i}>
              <input type="radio" name={q.id} aria-label={`Đáp án đúng là lựa chọn ${i + 1} của câu ${n}`} checked={right === i} onChange={() => set(choices, i)} />
              <input className="sh-input" aria-label={`Lựa chọn ${i + 1} của câu ${n}`} maxLength={500} value={c} onChange={(e) => set(choices.map((o, k) => (k === i ? e.target.value : o)))} />
              <button type="button" aria-label={`Bỏ lựa chọn ${i + 1} của câu ${n}`} disabled={choices.length <= 2}
                onClick={() => set(choices.filter((_, k) => k !== i), right === i ? -1 : right > i ? right - 1 : right)}><X size={16} /></button>
            </div>
          ))}
          <button type="button" className="sh-link" disabled={choices.length >= 6} onClick={() => set([...choices, ""])}><Plus size={14} /> Thêm lựa chọn</button>
        </fieldset>
      )}
      <label>Giải thích (không bắt buộc)
        <input className="sh-input" aria-label={"Giải thích câu " + n} maxLength={1000} value={q.explanation ?? ""} onChange={(e) => change({ ...q, explanation: e.target.value })} />
      </label>
    </li>
  );
}

// Nothing is added before the owner has read it.
function Suggest({ reading, add, close }: { reading: string; add: (s: Suggestion) => void; close: () => void }) {
  const [text, setText] = useState(() => forSuggest(reading));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [got, setGot] = useState<Suggestion>();
  const [off, setOff] = useState<string[]>([]);
  // Typed paths are taken out too, and the box shows it before anything is sent.
  const ready = forSuggest(text);
  const parts = got
    ? [...got.cards.map((c) => ({ id: c.id, text: `${c.term} — ${c.meaning}` })), ...got.questions.map((q) => ({ id: q.id, text: `${q.prompt} → ${q.answer}` }))]
    : [];
  async function ask() {
    if (ready !== text.trim()) {
      setText(ready);
      setMessage("Đã bỏ đường dẫn khỏi phần gửi. Xem lại rồi gửi.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const next = await request<Suggestion>("?suggest", { text: ready });
      if (next.cards.length || next.questions.length) setGot(next);
      else setMessage("Không có gợi ý nào cho đoạn này.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Chưa lấy được gợi ý.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="sh-box sh-gap sh-form" aria-label="Gợi ý bằng AI">
      <h2>Gợi ý bằng AI</h2>
      {!got ? (
        <>
          <p>Đúng phần chữ dưới đây được gửi qua máy chủ Study Hub tới dịch vụ AI. Không gửi phần còn lại của bộ bài hay lịch sử học.</p>
          <textarea className="sh-input" rows={6} aria-label="Nội dung sẽ gửi" value={text} disabled={busy} onChange={(e) => setText(e.target.value)} />
          <small>{ready.length}/{SUGGEST_LIMIT} ký tự{ready.length > SUGGEST_LIMIT ? ". Hãy bớt lại." : ""}</small>
        </>
      ) : (
        <>
          <p>Đọc lại từng mục. Gợi ý có thể sai, bạn sửa tiếp được sau khi thêm.</p>
          {parts.map((p) => (
            <label key={p.id} className="sh-check">
              <input type="checkbox" checked={!off.includes(p.id)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== p.id) : [...off, p.id])} /> {p.text}
            </label>
          ))}
        </>
      )}
      {message && <p role="status">{message}</p>}
      <div className="sh-start">
        {!got ? (
          <button type="button" className="sh-primary" disabled={busy || !ready || ready.length > SUGGEST_LIMIT} onClick={ask}>{busy ? "Đang chờ gợi ý…" : "Gửi đoạn này"}</button>
        ) : (
          <button type="button" className="sh-primary" disabled={off.length === parts.length} onClick={() => {
            add({ cards: got.cards.filter((c) => !off.includes(c.id)), questions: got.questions.filter((q) => !off.includes(q.id)) });
            close();
          }}>Thêm {parts.length - off.length} mục vào bộ bài</button>
        )}
        <button type="button" className="sh-search" onClick={close}>Đóng</button>
      </div>
    </section>
  );
}

function Editor({ draft, setDraft, list, done, close }: {
  draft: DeckDraft;
  setDraft: (d: DeckDraft) => void;
  list: List;
  done: (message: string) => void;
  close: () => void;
}) {
  const { value } = draft;
  const { cards, questions } = value;
  const [tags, setTags] = useState(() => (value.tags ?? []).join(", "));
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [tried, setTried] = useState(false);
  const [newer, setNewer] = useState<Stored>();
  // Counts replacements of the whole deck, so fields that keep their own text start again.
  const [turn, setTurn] = useState(0);
  const [question, ask] = useConfirm();
  const { pending, busy, error, send, reset } = useSubmit<DeckInput, Saved>(() => undefined, "?my");
  const ready = clean(value);
  const problems = deckProblems(ready);
  const changed = !sameDeck(ready, draft.base && clean(draft.base));
  useEffect(() => {
    if (!changed) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [changed]);
  const change = (next: Partial<Deck>) => {
    setMessage("");
    setDraft({ ...draft, value: { ...value, ...next } });
  };
  const written = cards.filter((c) => c.term.trim() || c.meaning.trim());
  const full = cards.filter((c) => c.term.trim() && c.meaning.trim());
  const addCards = (more: DeckCard[]) => change({ cards: [...written, ...more].slice(0, DECK_LIMIT) });
  const addQuestions = (more: (DeckQuestion | undefined)[]) => {
    const next = more.filter((q): q is DeckQuestion => !!q && !questions.some((o) => o.prompt === q.prompt));
    if (next.length) change({ questions: [...questions, ...next].slice(0, DECK_LIMIT) });
    else setMessage("Chưa đủ thẻ để tạo thêm câu. Trắc nghiệm cần ít nhất hai mặt sau khác nhau.");
  };
  async function save(archived = value.archived) {
    setTried(true);
    const deck = { ...ready, archived: archived || undefined };
    if (!pending && deckProblems(deck).length) return;
    const text = archived ? "Đã cất bộ bài. Kết quả cũ vẫn giữ." : "Đã lưu bộ bài.";
    if (await send({ op: "deck", baseVersion: draft.baseVersion, key: draft.key, owner: list.owner, value: deck })) return done(text);
    // Another machine may have saved first, or this very save arrived and only its answer was lost.
    const stored = await request<Stored>("?deck=" + draft.key).catch(() => undefined);
    if (!stored || stored.version <= draft.baseVersion) return;
    reset();
    if (sameDeck(clean(stored.value), deck)) done(text);
    else setNewer(stored);
  }
  function join(stored: Stored) {
    const { value: merged, both } = mergeDecks(draft.base, value, stored.value);
    setDraft({ ...draft, baseVersion: stored.version, base: stored.value, value: merged });
    setTags((merged.tags ?? []).join(", "));
    setTurn(turn + 1);
    setNewer(undefined);
    setMessage(both.length ? `Đã ghép. Chỗ cả hai cùng sửa lấy theo bản của bạn: ${both.slice(0, 5).join("; ")}. Xem lại rồi lưu.` : "Đã ghép hai bản. Xem lại rồi lưu.");
  }
  return (
    <>
    {question}
    <form className="sh-deck" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <button type="button" className="sh-back" onClick={async () => {
        if (!changed || await ask("Bỏ phần chưa lưu của bộ bài này?", { ok: "Bỏ thay đổi" })) close();
      }}><ArrowLeft size={16} /> Bộ bài của tôi</button>
      <div className="sh-heading"><h1>{draft.baseVersion ? "Sửa bộ bài" : "Bộ bài mới"}</h1></div>
      <fieldset key={turn} className="sh-plan" disabled={busy || !!pending}>
        <section className="sh-box sh-form">
          <label>Tên bộ bài
            <input className="sh-input" maxLength={160} value={value.title} onChange={(e) => change({ title: e.target.value })} />
          </label>
          <div className="sh-fields">
            <label>Ngôn ngữ
              <select className="sh-input" value={value.lang} onChange={(e) => change({ lang: e.target.value as Deck["lang"] })}>
                <option value="vi">Tiếng Việt</option>
                <option value="en">Tiếng Anh</option>
                <option value="zh">Tiếng Trung</option>
              </select>
            </label>
            <label>Nhãn, cách nhau bằng dấu phẩy
              <input className="sh-input" value={tags} onChange={(e) => {
                setTags(e.target.value);
                change({ tags: same(e.target.value.split(/[,，]/).map((t) => t.trim().slice(0, 40).trim()).filter(Boolean)).slice(0, 9) });
              }} />
            </label>
          </div>
          <label>Đoạn đọc trước khi luyện, viết bằng Markdown (không bắt buộc)
            <textarea className="sh-input" rows={6} maxLength={READING_LIMIT} value={value.reading} onChange={(e) => change({ reading: e.target.value })} />
          </label>
        </section>
        <section className="sh-box sh-gap sh-form" aria-label="Thẻ">
          <h2>Thẻ ({cards.length})</h2>
          <ul className="sh-deck-parts">
            {cards.map((c, i) => (
              <CardFields key={c.id} card={c} n={i + 1} lang={value.lang}
                change={(next) => change({ cards: cards.map((o) => (o.id === c.id ? next : o)) })}
                drop={() => change({ cards: cards.filter((o) => o.id !== c.id) })} />
            ))}
          </ul>
          <div className="sh-start">
            <button type="button" className="sh-search" disabled={cards.length >= DECK_LIMIT} onClick={() => change({ cards: [...cards, blankCard()] })}><Plus size={16} /> Thêm thẻ</button>
            <button type="button" className="sh-search" disabled={!value.reading.trim()} onClick={() => {
              const found = cardsFrom(value.reading).filter((c) => !cards.some((o) => o.term.toLowerCase() === c.term.toLowerCase()));
              if (found.length) addCards(found);
              else setMessage("Không thấy thêm dòng nào dạng “khái niệm — giải thích” trong đoạn đọc.");
            }}>Tách thẻ từ đoạn đọc</button>
          </div>
        </section>
        <section className="sh-box sh-gap sh-form" aria-label="Câu hỏi">
          <h2>Câu hỏi ({questions.length})</h2>
          <ul className="sh-deck-parts">
            {questions.map((q, i) => (
              <QuestionFields key={q.id} question={q} n={i + 1}
                change={(next) => change({ questions: questions.map((o) => (o.id === q.id ? next : o)) })}
                drop={() => change({ questions: questions.filter((o) => o.id !== q.id) })} />
            ))}
          </ul>
          <div className="sh-start">
            <button type="button" className="sh-search" disabled={questions.length >= DECK_LIMIT} onClick={() => change({ questions: [...questions, blankQuestion("choice")] })}><Plus size={16} /> Câu trắc nghiệm</button>
            <button type="button" className="sh-search" disabled={questions.length >= DECK_LIMIT} onClick={() => change({ questions: [...questions, blankQuestion("fill")] })}><Plus size={16} /> Câu điền khuyết</button>
            <button type="button" className="sh-search" disabled={full.length < 2} onClick={() => addQuestions(full.map((c) => choiceFrom(c, full)))}>Trắc nghiệm từ thẻ</button>
            <button type="button" className="sh-search" disabled={!full.length} onClick={() => addQuestions(full.map(fillFrom))}>Điền khuyết từ thẻ</button>
          </div>
        </section>
        {list.ai && !asking && (
          <button type="button" className="sh-search sh-gap" onClick={() => setAsking(true)}><Sparkles size={16} /> Gợi ý bằng AI</button>
        )}
        {asking && (
          <Suggest reading={value.reading} close={() => setAsking(false)} add={(s) => change({
            cards: [...written, ...s.cards].slice(0, DECK_LIMIT),
            questions: [...questions, ...s.questions].slice(0, DECK_LIMIT),
          })} />
        )}
      </fieldset>
      {message && <p role="status">{message}</p>}
      {tried && problems.length > 0 && (
        <ul className="sh-changes" role="alert" aria-label="Việc cần sửa">
          {problems.slice(0, 6).map((p, i) => <li key={i}>{p.text}</li>)}
        </ul>
      )}
      {newer ? (
        <div role="alert" className="sh-error">
          Máy khác đã lưu một bản mới hơn của bộ này. Chưa có gì bị ghi đè.
          <button type="button" onClick={() => join(newer)}>Ghép với bản mới</button>
        </div>
      ) : error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button className="sh-primary" disabled={busy || !!newer || (!pending && !changed)}>{busy ? "Đang lưu…" : pending ? "Gửi lại" : "Lưu bộ bài"}</button>
        {draft.baseVersion > 0 && !pending && (value.archived ? (
          <button type="button" className="sh-search" disabled={busy || !!newer} onClick={() => void save(false)}>Dùng lại bộ này</button>
        ) : (
          <button type="button" className="sh-link" disabled={busy || !!newer} onClick={async () => {
            if (await ask("Cất bộ này khỏi phần Bài học trên mọi máy? Kết quả cũ vẫn giữ, và bạn có thể dùng lại sau.", { ok: "Cất bộ này" })) void save(true);
          }}><Archive size={15} /> Cất bộ bài</button>
        ))}
      </div>
    </form>
    </>
  );
}

/** The decks of the owner: the same ones that the library on Windows writes. */
export default function WebDecks({ draft, setDraft, refresh, study, paging }: {
  // Kept by the page, so looking at another screen does not lose it.
  draft?: DeckDraft;
  setDraft: (d?: DeckDraft) => void;
  refresh: () => Promise<void>;
  study: (topicId: string) => void;
  paging: Paging;
}) {
  const [list, setList] = useState<List>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => request<List>("?decks").then(
    (next) => { setList(next); setError(""); },
    (e: Error) => setError(e.message),
  ), []);
  useEffect(() => { void load(); }, [load]);
  async function edit(key: string) {
    setBusy(true);
    setMessage("");
    try {
      const { version, value } = await request<Stored>("?deck=" + key);
      setDraft({ key, baseVersion: version, base: value, value });
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không mở được bộ bài.");
    } finally {
      setBusy(false);
    }
  }
  async function exportAnki({ key, title }: Saved) {
    setBusy(true);
    setMessage("");
    try {
      const { value } = await request<Stored>("?deck=" + key);
      const notes = deckNotes(value);
      const left = value.cards.length + value.questions.length - notes.length;
      saveFile(`bo-bai-${key.slice(0, 8)}-anki.tsv`, ankiTsv("Study Hub::" + title, notes), "text/tab-separated-values");
      setMessage(`Đã xuất ${notes.length} thẻ Anki từ “${title}”.` + (left ? ` Bỏ ${left} câu nghe vì tệp không có âm thanh.` : ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không xuất được bộ bài.");
    } finally {
      setBusy(false);
    }
  }
  if (!list)
    return error ? (
      <><p role="alert">{error}</p><button className="sh-search" onClick={() => void load()}>Thử lại</button></>
    ) : <p role="status">Đang tải bộ bài…</p>;
  if (draft)
    return (
      <Editor key={draft.key} draft={draft} setDraft={setDraft} list={list}
        close={() => { setDraft(undefined); window.scrollTo(0, 0); }}
        done={(text) => {
          setDraft(undefined);
          setMessage(text);
          void load();
          void refresh();
          window.scrollTo(0, 0);
        }} />
    );
  const begin = () => {
    setMessage("");
    setDraft({ key: crypto.randomUUID(), baseVersion: 0, value: draftFrom("", "") });
  };
  const shown = paged(list.decks.toSorted((a, b) => Number(a.archived) - Number(b.archived) || b.at.localeCompare(a.at)), paging.page, PAGE);
  const day = (at: string) => new Date(at).toLocaleDateString("vi-VN");
  return (
    <>
      <div className="sh-heading">
        <h1>Bộ bài của tôi</h1>
        <button className="sh-search" onClick={begin}><Plus size={16} /> Tạo bộ bài mới</button>
      </div>
      {list.demo && <p>Đây là bản thử. Bộ bài lưu ở đây không vào tài khoản thật.</p>}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {!list.decks.length ? (
        <Empty icon={Layers} title="Chưa có bộ bài nào" action={
          <button className="sh-search" onClick={begin}><Plus size={16} /> Tạo bộ đầu tiên</button>
        }>
          Bộ bạn tạo ở đây hoặc ở Kho tài liệu máy trên Windows đều hiện trong Bài học và Ôn thẻ.
        </Empty>
      ) : (
        <>
        <ul className="sh-list sh-rows">
          {shown.rows.map((d) => (
            <li key={d.key}>
              <span>
                <strong>{d.title}</strong>
                <small>{d.archived ? "Đã cất" : "Đang dùng"} · cập nhật {day(d.at)}</small>
              </span>
              <button className="sh-link" aria-label={"Xuất Anki " + d.title} disabled={busy} onClick={() => void exportAnki(d)}><Download size={14} /> Anki</button>
              <button className="sh-link" aria-label={"Sửa " + d.title} disabled={busy} onClick={() => void edit(d.key)}><Pencil size={14} /> Sửa</button>
              {!d.archived && (
                <button className="sh-search" aria-label={"Học ngay " + d.title} onClick={() => study(deckTopic(d.key))}>Học ngay <ArrowRight size={15} /></button>
              )}
            </li>
          ))}
        </ul>
        <Pager at={shown} onPage={paging.turn} />
        </>
      )}
    </>
  );
}
