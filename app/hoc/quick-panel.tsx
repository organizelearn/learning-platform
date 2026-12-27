import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { PersonalInput } from "@/lib/study/personal-store";
import { fold, langOf, type Dashboard, type Lesson } from "@/lib/study/types";
import type { Seed } from "@/lib/study/select";
import type { Link, Word } from "@/lib/study/words";
import Text from "./markdown";
import { useBook } from "./notebook";
import { useSubmit } from "./use-submit";

export type PanelMode = "note" | "word";
type Props = {
  lesson: Lesson;
  data: Dashboard;
  mode: PanelMode;
  // The sentence a note is about. Without it the note is about the whole lesson.
  link?: Link;
  // Text that was selected in the lesson. Another one arrives as another object.
  seed?: Seed;
  onMode: (mode: PanelMode) => void;
  onClose: () => void;
  refresh: () => void;
};

function NewNote({ about, link, name, seed }: {
  about: { id: string; title: string };
  link?: Link;
  // What the notes below belong to: "bài này" or "từ này".
  name: string;
  seed?: Seed;
}) {
  const { book, error: failed, load } = useBook();
  const blank = () => ({ key: crypto.randomUUID(), title: (link?.text || about.title).slice(0, 80), body: "" });
  const [note, setNote] = useState(blank);
  const [saved, setSaved] = useState(false);
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(() => {
    setNote(blank());
    setSaved(true);
    void load();
  }, "?my");
  // A quotation joins what is already written here.
  const [seen, setSeen] = useState<Seed>();
  const field = useRef<HTMLTextAreaElement>(null);
  if (seed !== seen) {
    setSeen(seed);
    if (seed?.quote && !pending) setNote({ ...note, body: (note.body.trim() ? note.body.trimEnd() + "\n\n" : "") + seed.quote });
  }
  useEffect(() => {
    if (seed?.quote) field.current?.focus();
  }, [seed]);
  const mine = book?.notes.filter((n) => !n.value.archived && n.value.links.some((l) => l.id === about.id)) ?? [];
  return (
    <>
      <form className="sh-form" onSubmit={(e) => {
        e.preventDefault();
        void send({
          op: "note", key: note.key, baseVersion: 0,
          value: { title: note.title.trim(), body: note.body, tags: [], pinned: false, links: [link ?? { id: about.id, text: about.title }] },
        });
      }}>
        <fieldset className="sh-plan" disabled={busy || !!pending}>
          <label>Tiêu đề
            <input className="sh-input" required maxLength={200} value={note.title} onChange={(e) => setNote({ ...note, title: e.target.value })} />
          </label>
          <label>Nội dung
            <textarea ref={field} className="sh-input" rows={5} autoFocus maxLength={50000} value={note.body} onChange={(e) => { setSaved(false); setNote({ ...note, body: e.target.value }); }} />
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <button className="sh-primary" disabled={busy || !note.title.trim()}>{busy ? "Đang lưu…" : pending ? "Gửi lại" : "Lưu ghi chú"}</button>
        {saved && <p role="status">Đã lưu ghi chú.</p>}
      </form>
      {failed && <p role="alert">{failed}</p>}
      {mine.length > 0 && (
        <section className="sh-gap" aria-label={"Ghi chú của " + name}>
          <h3>Đã ghi cho {name}</h3>
          {mine.map((n) => (
            <details key={n.key}>
              <summary>{n.value.title}</summary>
              {n.value.body ? <Text>{n.value.body}</Text> : <p>Chưa có nội dung.</p>}
            </details>
          ))}
        </section>
      )}
    </>
  );
}

function NewWord({ lesson, data, refresh, seed }: Pick<Props, "lesson" | "data" | "refresh" | "seed">) {
  const { item } = lesson;
  const own = langOf(item.track);
  const [lang, setLang] = useState<Word["lang"]>(own === "vi" ? "en" : own);
  const blank = () => ({ key: crypto.randomUUID(), term: "", meaning: "", pronunciation: "", context: "" });
  const [word, setWord] = useState(blank);
  const [saved, setSaved] = useState("");
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(() => {
    setSaved(word.term.trim());
    setWord(blank());
    refresh();
  }, "?my");
  const [seen, setSeen] = useState<Seed>();
  const meaning = useRef<HTMLInputElement>(null);
  if (seed !== seen) {
    setSeen(seed);
    if (seed?.term && !pending) {
      setSaved("");
      setLang(/\p{Script=Han}/u.test(seed.term) ? "zh" : "en");
      setWord({ ...blank(), term: seed.term, meaning: seed.meaning ?? "", pronunciation: seed.pronunciation ?? "", context: seed.context ?? "" });
    }
  }
  useEffect(() => {
    if (seed?.term) meaning.current?.focus();
  }, [seed]);
  const known = word.term.trim() && data.words.find((w) => fold(w.card.term) === fold(word.term.trim()));
  const field = (name: "term" | "meaning" | "pronunciation" | "context", label: string, max: number) => (
    <label>{label}
      <input ref={name === "meaning" ? meaning : undefined} className="sh-input" maxLength={max} required={name === "term" || name === "meaning"} lang={name === "term" || name === "context" ? lang : undefined}
        value={word[name]} onChange={(e) => { setSaved(""); setWord({ ...word, [name]: e.target.value }); }} />
    </label>
  );
  return (
    <form className="sh-form" onSubmit={(e) => {
      e.preventDefault();
      const { key, term, meaning, pronunciation, context } = word;
      if (!term.trim() || !meaning.trim()) return;
      void send({
        op: "words",
        rows: [{ key, value: {
          lang, term: term.trim(), meaning: meaning.trim(), group: item.title.slice(0, 60).trim(),
          ...(pronunciation.trim() ? { pronunciation: pronunciation.trim() } : {}),
          ...(context.trim() ? { context: context.trim() } : {}),
        } }],
      });
    }}>
      <fieldset className="sh-plan" disabled={busy || !!pending}>
        <label>Ngôn ngữ
          <select className="sh-input" value={lang} onChange={(e) => setLang(e.target.value as Word["lang"])}>
            <option value="en">Tiếng Anh</option>
            <option value="zh">Tiếng Trung</option>
          </select>
        </label>
        {field("term", "Từ", 120)}
        {known && <small role="status">Đã có trong từ của bạn: {known.card.meaning}</small>}
        {field("meaning", "Nghĩa", 500)}
        {field("pronunciation", lang === "zh" ? "Pinyin (không bắt buộc)" : "Phiên âm (không bắt buộc)", 160)}
        {field("context", "Câu ví dụ (không bắt buộc)", 600)}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="sh-primary" disabled={busy || !word.term.trim() || !word.meaning.trim()}>{busy ? "Đang lưu…" : pending ? "Gửi lại" : "Lưu từ này"}</button>
      {saved && <p role="status">Đã lưu “{saved}”. Từ này đã vào phần ôn thẻ.</p>}
    </form>
  );
}

/** A note about one word of the owner. The list behind it keeps its search, its length and what is open. */
export function WordNotePanel({ word, onClose }: { word: { id: string; title: string }; onClose: () => void }) {
  return (
    <aside className="sh-box sh-quick" aria-label="Ghi chú nhanh"
      onKeyDown={(e) => { if (e.key === "Escape" && !e.nativeEvent.isComposing) onClose(); }}>
      <div className="sh-agendahead">
        <h2>Ghi chú cho “{word.title}”</h2>
        <button aria-label="Đóng ghi nhanh" onClick={onClose}><X size={18} /></button>
      </div>
      <NewNote about={word} name="từ này" />
    </aside>
  );
}

/** Written next to the lesson, so the place in it is not lost. */
export default function QuickPanel({ lesson, data, mode, link, seed, onMode, onClose, refresh }: Props) {
  return (
    <aside className="sh-box sh-quick" aria-label="Ghi nhanh trong bài"
      onKeyDown={(e) => { if (e.key === "Escape" && !e.nativeEvent.isComposing) onClose(); }}>
      <div className="sh-agendahead">
        <div className="sh-choicebar" role="group" aria-label="Loại ghi nhanh">
          <button aria-pressed={mode === "note"} onClick={() => onMode("note")}>Ghi chú bài này</button>
          <button aria-pressed={mode === "word"} onClick={() => onMode("word")}>Lưu từ nhanh</button>
        </div>
        <button aria-label="Đóng ghi nhanh" onClick={onClose}><X size={18} /></button>
      </div>
      {/* Both stay, so a half-written note survives a look at the other tab. */}
      <div hidden={mode !== "note"}><NewNote key={(link?.branch ?? "") + (link?.index ?? "")} about={lesson.item} name="bài này" link={link} seed={seed} /></div>
      <div hidden={mode !== "word"}><NewWord lesson={lesson} data={data} refresh={refresh} seed={seed} /></div>
    </aside>
  );
}
