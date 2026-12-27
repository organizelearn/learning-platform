import { useCallback, useEffect, useRef, useState } from "react";
import { BookMarked, Download, FileText, FolderTree, Pencil, Pin, Plus, Sparkles, Upload } from "lucide-react";
import { SAMPLE_NOTES } from "@/lib/study/data/sample-notes";
import { CEFR_LEVELS } from "@/lib/study/packs";
import type { PersonalInput } from "@/lib/study/personal-store";
import { shortDay } from "@/lib/study/plan";
import { PAGE, searchLessons } from "@/lib/study/search";
import { ankiTsv, wordNotes } from "@/lib/study/anki";
import { fold, wordLists, type Dashboard, type WordList } from "@/lib/study/types";
import { wordsToCsv } from "@/lib/study/vocab/smart-parse";
import {
  listFrom,
  mentions,
  noteMarkdown,
  parseWords,
  rowNames,
  wordMarkdown,
  wordTopic,
  type Link,
  type Note,
  type Row,
  type Saved,
  type Word,
} from "@/lib/study/words";
import { Pager } from "@/components/pager";
import { paged } from "@/lib/paging";
import { Empty } from "./empty";
import Text from "./markdown";
import { Menu } from "./menu";
import { WordNotePanel } from "./quick-panel";
import { request } from "./request";
import type { Paging } from "./route-state";
import { SmartImport } from "./smart-import";
import { useSubmit } from "./use-submit";
import { WordExplain } from "./word-explain";
import { WordImage, WordImagePicker } from "./word-image";
import { WordReclassify } from "./word-reclassify";

const listNames: Record<WordList, string> = { wordFamily: "Họ từ", synonyms: "Đồng nghĩa", collocations: "Cụm từ" };
type Book = { words: Saved<Word>[]; notes: Saved<Note>[] };
export function saveFile(name: string, text: string, type = "text/markdown") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
export function useBook() {
  const [book, setBook] = useState<Book>();
  const [error, setError] = useState("");
  const load = useCallback(
    () =>
      request<Book>("?notebook=1").then(
        (b) => {
          setBook(b);
          setError("");
        },
        (e: Error) => setError(e.message),
      ),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  return { book, error, load };
}

function Importer({
  known,
  start,
  done,
}: {
  known: Word[];
  start: string;
  done: () => void;
}) {
  const [text, setText] = useState(start);
  const [lang, setLang] = useState<Word["lang"]>("en");
  const [group, setGroup] = useState("");
  const [rows, setRows] = useState<(Row & { key: string; use: boolean })[]>();
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(done, "?my");
  const read = () =>
    setRows(
      parseWords(text, lang, known, group.trim()).map((r) => ({
        ...r,
        key: crypto.randomUUID(),
        use: r.status === "new",
      })),
    );
  // A meaning typed into the table is judged again with everything above it.
  function edit(key: string, meaning: string) {
    setRows((old) => {
      const taken = [
        ...known,
        ...old!.filter((r) => r.key !== key && r.use).map((r) => r.value),
      ];
      return old!.map((r) => {
        if (r.key !== key) return r;
        const value = { ...r.value, meaning };
        const [checked] = parseWords(
          `${JSON.stringify(value.term)},${JSON.stringify(meaning).replaceAll('\\"', '""')}`,
          lang,
          taken,
        );
        const status = checked?.status ?? "no-meaning";
        return {
          ...r,
          value,
          status,
          existing: checked?.existing,
          use: status === "new" || status === "new-sense",
        };
      });
    });
  }
  const picked = rows?.filter((r) => r.use) ?? [];
  if (!rows)
    return (
      <form
        className="sh-box sh-form"
        onSubmit={(e) => {
          e.preventDefault();
          read();
        }}
      >
        <h2>Thêm từ</h2>
        <p>
          Dán danh sách, bảng từ Excel hoặc CSV. Mỗi dòng gồm từ, nghĩa, phiên
          âm, câu ví dụ, dịch câu. Có dòng tên cột thì máy đọc theo tên cột.
        </p>
        <div className="sh-fields">
          <label>
            Ngôn ngữ
            <select
              className="sh-input"
              value={lang}
              onChange={(e) => setLang(e.target.value as Word["lang"])}
            >
              <option value="en">Tiếng Anh</option>
              <option value="zh">Tiếng Trung</option>
            </select>
          </label>
          <label>
            Nhóm (không bắt buộc)
            <input
              className="sh-input"
              maxLength={60}
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            />
          </label>
        </div>
        <label>
          Danh sách
          <textarea
            className="sh-input"
            rows={7}
            required
            value={text}
            placeholder={"bank - ngân hàng\nbank - bờ sông"}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="sh-start">
          <button className="sh-primary">Xem trước</button>
          <label className="sh-search sh-file">
            <Upload size={15} /> Chọn tệp CSV
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file && file.size < 2_000_000) setText(await file.text());
              }}
            />
          </label>
          <button type="button" className="sh-search" onClick={done}>
            Đóng
          </button>
        </div>
      </form>
    );
  return (
    <section className="sh-box">
      <h2>Xem trước {rows.length} dòng</h2>
      <p>Bỏ chọn dòng không cần. Chưa có gì được lưu.</p>
      <ul className="sh-list sh-rows">
        {rows.map((r) => (
          <li key={r.key}>
            <input
              type="checkbox"
              aria-label={`Lấy dòng ${r.line}`}
              checked={r.use}
              disabled={busy || !!pending || !["new", "new-sense"].includes(r.status)}
              onChange={(e) =>
                setRows(rows.map((x) => (x.key === r.key ? { ...x, use: e.target.checked } : x)))
              }
            />
            <span>
              <strong>{r.value.term || "(trống)"}</strong>
              {r.status === "no-meaning" ? (
                <input
                  className="sh-input"
                  aria-label={"Nghĩa của " + r.value.term}
                  placeholder="Nhập nghĩa rồi nhấn Enter"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing)
                      edit(r.key, e.currentTarget.value.trim());
                  }}
                  onBlur={(e) => e.target.value.trim() && edit(r.key, e.target.value.trim())}
                />
              ) : (
                <small>{r.value.meaning}</small>
              )}
              <small>
                Dòng {r.line} · {rowNames[r.status]}
                {r.existing && `: ${r.existing.join(", ")}`}
              </small>
            </span>
          </li>
        ))}
      </ul>
      {picked.length > 500 && <p role="alert">Mỗi lần thêm tối đa 500 từ.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button
          className="sh-primary"
          disabled={busy || (!pending && (!picked.length || picked.length > 500))}
          onClick={() =>
            void send({
              op: "words",
              rows: picked.map(({ key, value }) => ({ key, value })),
            })
          }
        >
          {busy ? "Đang lưu…" : pending ? "Gửi lại" : `Thêm ${picked.length} từ`}
        </button>
        <button
          className="sh-search"
          disabled={busy}
          onClick={() => setRows(undefined)}
        >
          Sửa danh sách
        </button>
      </div>
    </section>
  );
}

function WordForm({ word, done }: { word: Saved<Word>; done: () => void }) {
  const [value, setValue] = useState(word.value);
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(done, "?my");
  const save = (archived?: boolean) => {
    const { legacy: _, ...own } = value;
    void _;
    void send({
      op: "word",
      key: word.key,
      baseVersion: word.version,
      value: { ...own, ...(archived ? { archived } : {}) },
    });
  };
  const more = (name: WordList, label: string, example: string) => (
    <label>
      {label}
      <input
        className="sh-input"
        lang={value.lang}
        placeholder={example}
        defaultValue={word.value[name]?.join("; ")}
        onChange={(e) => {
          const list = listFrom(e.target.value);
          setValue({ ...value, [name]: list.length ? list : undefined });
        }}
      />
    </label>
  );
  const field = (
    name: "term" | "meaning" | "pronunciation" | "context" | "contextVi" | "group",
    label: string,
  ) => (
    <label>
      {label}
      <input
        className="sh-input"
        required={name === "term" || name === "meaning"}
        value={value[name] ?? ""}
        onChange={(e) => setValue({ ...value, [name]: e.target.value })}
      />
    </label>
  );
  return (
    <form
      className="sh-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <fieldset className="sh-plan sh-form" disabled={busy || !!pending}>
        <div className="sh-fields">
          {field("term", "Từ")}
          {field("meaning", "Nghĩa")}
          {field("pronunciation", value.lang === "zh" ? "Pinyin" : "Phiên âm")}
          {field("group", "Nhóm")}
          <label>
            Cấp độ CEFR
            <select
              className="sh-input"
              value={value.cefr ?? ""}
              onChange={(e) =>
                setValue({
                  ...value,
                  cefr: (e.target.value || undefined) as Word["cefr"],
                })
              }
            >
              <option value="">Không gắn</option>
              {CEFR_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </label>
        </div>
        {field("context", "Câu ví dụ")}
        {field("contextVi", "Dịch câu")}
        <details className="sh-extra" open={!!(word.value.cloze || wordLists.some((k) => word.value[k]?.length)) || undefined}>
          <summary>Dữ liệu luyện thêm</summary>
          <p>Mỗi ô mở thêm một dạng bài trong Luyện tập. Nhiều mục thì cách nhau bằng dấu chấm phẩy.</p>
          <div className="sh-fields">
            {more("wordFamily", "Họ từ", "decision; decisive")}
            {more("synonyms", "Đồng nghĩa", "choose; determine")}
            {more("collocations", "Cụm từ", "decide on a plan")}
            <label>
              Câu điền khuyết
              <input
                className="sh-input"
                lang={value.lang}
                maxLength={600}
                pattern=".*_{3,}.*"
                title="Câu cần chỗ trống viết bằng ____"
                placeholder="They ____ today."
                value={value.cloze ?? ""}
                onChange={(e) => setValue({ ...value, cloze: e.target.value || undefined })}
              />
            </label>
          </div>
        </details>
        <WordImagePicker
          emoji={value.emoji ?? ""}
          imageUrl={value.imageUrl ?? ""}
          disabled={busy || !!pending}
          onChange={(patch) =>
            setValue({
              ...value,
              ...(patch.emoji !== undefined ? { emoji: patch.emoji || undefined } : {}),
              ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl || undefined } : {}),
            })
          }
        />
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button className="sh-primary" disabled={busy}>
          {pending ? "Gửi lại" : "Lưu"}
        </button>
        <button type="button" className="sh-search" onClick={done}>
          Đóng
        </button>
        <button type="button" className="sh-link" disabled={busy} onClick={() => save(true)}>
          Ẩn từ này
        </button>
      </div>
    </form>
  );
}

export function Words({
  data,
  lookup,
  refresh,
  open,
  paging,
}: {
  data: Dashboard;
  // A term handed over by the Windows helper.
  lookup: string;
  refresh: () => void;
  open: (topicId: string) => void;
  paging: Paging;
}) {
  const { book, error, load } = useBook();
  const [adding, setAdding] = useState<false | "basic" | "smart">(false);
  const [reclassifying, setReclassifying] = useState(false);
  const [editing, setEditing] = useState("");
  // The word a note is being written about, and the button that asked for it.
  const [noting, setNoting] = useState("");
  const asked = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState(lookup);
  const done = () => {
    setAdding(false);
    setReclassifying(false);
    setEditing("");
    void load();
    refresh();
  };
  const words = (book?.words ?? [])
    .filter(({ value: w }) =>
      fold([w.term, w.meaning, w.group, w.pronunciation, w.cefr].join(" ")).includes(fold(query)),
    )
    .sort((a, b) => a.value.term.localeCompare(b.value.term));
  const at = paged(words, paging.page, PAGE);
  // Lessons that teach the same word.
  const lessons = query.trim() ? searchLessons(data.items, { query }).slice(0, 5) : [];
  return (
    <>
      <div className="sh-heading">
        <h1>Từ của tôi</h1>
        <div className="sh-start">
          <button className="sh-primary" onClick={() => setAdding("smart")}>
            <Sparkles size={16} /> Nhập thông minh
          </button>
          <Menu name="Thêm">
          <button onClick={() => setAdding("basic")}>
            <Plus size={16} /> Thêm từ
          </button>
          {(book?.words.length ?? 0) > 0 && (
            <>
              <button onClick={() => setReclassifying((v) => !v)}>
                <FolderTree size={16} /> Phân loại lại
              </button>
              <button
                onClick={() =>
                  saveFile(
                    `tu-vung-${data.today}.csv`,
                    wordsToCsv((book?.words ?? []).map((w) => w.value)),
                    "text/csv",
                  )
                }
              >
                <Download size={16} /> Xuất CSV
              </button>
              <button
                onClick={() =>
                  saveFile(
                    `tu-vung-${data.today}-anki.tsv`,
                    ankiTsv("Study Hub::Từ của tôi", wordNotes(book?.words ?? [])),
                    "text/tab-separated-values",
                  )
                }
              >
                <Download size={16} /> Xuất Anki
              </button>
            </>
          )}
          </Menu>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {adding === "basic" && (
        <Importer
          known={(book?.words ?? []).map((w) => w.value)}
          start={query.trim() ? query.trim() + " - " : ""}
          done={done}
        />
      )}
      {adding === "smart" && (
        <SmartImport
          known={(book?.words ?? []).map((w) => w.value)}
          start={query.trim()}
          done={done}
        />
      )}
      {reclassifying && book && !adding && (
        <WordReclassify
          words={book.words}
          done={(saved) => {
            setReclassifying(false);
            if (saved) done();
          }}
        />
      )}
      {book && !book.words.length && !adding && (
        <Empty icon={BookMarked} title="Chưa có từ nào" action={
          <button className="sh-search" onClick={() => setAdding("basic")}><Plus size={16} /> Thêm từ đầu tiên</button>
        }>
          Lưu từ gặp khi đọc để ôn và gõ cùng thẻ trong bài. Từ ở đây chỉ mình bạn
          thấy.
        </Empty>
      )}
      {book && !adding && (
        <>
          <input
            className="sh-input"
            type="search"
            aria-label="Tra từ"
            placeholder="Gõ hoặc dán từ cần tra"
            value={query}
            onChange={(e) => { setQuery(e.target.value); if (paging.page > 1) paging.turn(1, { replace: true }); }}
          />
          {query.trim() && !words.length && (
            <p>
              Chưa có trong từ của bạn.{" "}
              <button className="sh-link" onClick={() => setAdding("basic")}>
                <Plus size={14} /> Thêm “{query.trim().slice(0, 40)}”
              </button>
            </p>
          )}
          {lessons.length > 0 && (
            <div className="sh-chips">
              {lessons.map((i) => (
                <button key={i.id} onClick={() => open(i.id)}>
                  {i.keyword || i.title} · {i.track} {i.level}
                </button>
              ))}
            </div>
          )}
          <div className="sh-list sh-gap">
            {at.rows.map((w) => (
              <details key={w.key}>
                <summary className="sh-row">
                  <span className="sh-word sh-word-line">
                    <WordImage emoji={w.value.emoji} imageUrl={w.value.imageUrl} alt={w.value.term} size="sm" />
                    <span>
                      <strong lang={w.value.lang}>{w.value.term}</strong>
                      {w.value.cefr && (
                        <span className="sh-tag">
                          {w.value.cefr}
                        </span>
                      )}
                      <small>
                        {w.value.meaning}
                        {w.value.group && ` · ${w.value.group}`}
                      </small>
                    </span>
                  </span>
                  <small>{w.value.pronunciation}</small>
                </summary>
                <div className="sh-detail">
                  {editing === w.key ? (
                    <WordForm word={w} done={done} />
                  ) : (
                    <>
                      {w.value.context && <p lang={w.value.lang}>{w.value.context}</p>}
                      {w.value.contextVi && <p>{w.value.contextVi}</p>}
                      {wordLists.map((k) => !!w.value[k]?.length && (
                        <p key={k}><small>{listNames[k]}:</small> <span lang={w.value.lang}>{w.value[k].join(" · ")}</span></p>
                      ))}
                      {w.value.cloze && <p><small>Câu điền khuyết:</small> <span lang={w.value.lang}>{w.value.cloze}</span></p>}
                      {w.value.legacy && (
                        <small>
                          Chuyển từ LearnAndType
                          {w.value.legacy.review &&
                            ` · đúng ${w.value.legacy.review.correct}, sai ${w.value.legacy.review.wrong}, hạn cũ ${shortDay(w.value.legacy.review.dueOn)}`}
                        </small>
                      )}
                      <div className="sh-goalbar">
                        <button className="sh-link" onClick={() => setEditing(w.key)}>
                          <Pencil size={14} /> Sửa
                        </button>
                        <button
                          className="sh-link"
                          aria-expanded={noting === w.key}
                          onClick={(e) => {
                            asked.current = e.currentTarget;
                            setNoting(noting === w.key ? "" : w.key);
                          }}
                        >
                          <FileText size={14} /> Ghi chú
                        </button>
                        <button
                          className="sh-link"
                          onClick={() => {
                            const file = wordMarkdown(w.value, w.key, data.today);
                            saveFile(file.name, file.text);
                          }}
                        >
                          <Download size={14} /> Xuất bản nháp Markdown
                        </button>
                      </div>
                      {noting === w.key && (
                        <WordNotePanel
                          word={{ id: wordTopic(w.key), title: w.value.term }}
                          onClose={() => {
                            setNoting("");
                            asked.current?.focus();
                          }}
                        />
                      )}
                      {w.value.lang === "en" && (
                        <WordExplain
                          word={w.value.term}
                          pos={w.value.partOfSpeech}
                          meaningVi={w.value.meaning}
                        />
                      )}
                    </>
                  )}
                </div>
              </details>
            ))}
          </div>
          <Pager at={at} onPage={(n) => paging.turn(n, { filtered: !!query })} />
        </>
      )}
    </>
  );
}

function NoteForm({
  note,
  data,
  book,
  done,
  open,
}: {
  note: { key: string; version: number; value: Note };
  data: Dashboard;
  book: Book;
  done: (saved: boolean) => void;
  open: (id: string) => void;
}) {
  const [value, setValue] = useState(note.value);
  const [writing, setWriting] = useState(!note.version);
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(
    () => done(true),
    "?my",
  );
  const save = (archived?: boolean) => {
    const { legacy: _, ...own } = value;
    void _;
    void send({
      op: "note",
      key: note.key,
      baseVersion: note.version,
      value: { ...own, ...(archived ? { archived } : {}) },
    });
  };
  const words = book.words.map((w) => ({
    key: w.key,
    term: w.value.term,
    meaning: w.value.meaning,
  }));
  const notes = book.notes.map((n) => ({ key: n.key, title: n.value.title }));
  const found = mentions(value.body, words, notes);
  const name = (l: Link) =>
    data.items.find((i) => i.id === l.id)?.title ??
    data.words.find((w) => w.item.id === l.id)?.item.title ??
    l.text ??
    l.id;
  const back = book.notes.filter(
    (n) =>
      n.key !== note.key &&
      mentions(n.value.body, words, notes).some((m) =>
        m.targets.some((t) => t.id === "note:" + note.key),
      ),
  );
  return (
    <section className="sh-box sh-form">
      {writing ? (
        <fieldset className="sh-plan sh-form" disabled={busy || !!pending}>
          <label>
            Tiêu đề
            <input
              className="sh-input"
              maxLength={200}
              autoFocus
              value={value.title}
              onChange={(e) => setValue({ ...value, title: e.target.value })}
            />
          </label>
          <label>
            Nội dung Markdown
            <textarea
              className="sh-input"
              rows={10}
              maxLength={50000}
              value={value.body}
              placeholder="Liên kết bằng [[từ]] hoặc [[note:Tiêu đề]]"
              onChange={(e) => setValue({ ...value, body: e.target.value })}
            />
          </label>
          <label>
            Nhãn, cách nhau bằng dấu phẩy
            <input
              className="sh-input"
              defaultValue={value.tags.join(", ")}
              onChange={(e) =>
                setValue({
                  ...value,
                  tags: [
                    ...new Set(e.target.value.split(",").map((t) => t.trim()).filter(Boolean)),
                  ].slice(0, 20),
                })
              }
            />
          </label>
          <label className="sh-check">
            <input
              type="checkbox"
              checked={value.pinned}
              onChange={(e) => setValue({ ...value, pinned: e.target.checked })}
            />{" "}
            Ghim lên đầu
          </label>
        </fieldset>
      ) : (
        <article className="sh-reading">
          <h1>{value.title}</h1>
          <Text>{value.body}</Text>
        </article>
      )}
      {value.links.length > 0 && (
        <div className="sh-chips">
          {value.links.map((l, i) => (
            <button key={i} onClick={() => open(l.id)}>
              {name(l)}
              {l.index !== undefined && ` · câu ${l.index + 1}`}
            </button>
          ))}
        </div>
      )}
      {found.length > 0 && (
        <ul className="sh-changes">
          {found.map((m) => (
            <li key={m.raw}>
              [[{m.raw}]]{" "}
              {!m.targets.length ? (
                "chưa có mục nào khớp"
              ) : m.targets.length === 1 ? (
                <button className="sh-link" onClick={() => open(m.targets[0].id)}>
                  {m.targets[0].title}
                </button>
              ) : (
                <>
                  khớp {m.targets.length} mục, chọn một:{" "}
                  {m.targets.map((t) => (
                    <button
                      key={t.id}
                      className="sh-link"
                      disabled={!writing}
                      onClick={() =>
                        setValue({
                          ...value,
                          body: value.body.replaceAll(`[[${m.raw}]]`, `[[id:${t.id}|${m.raw}]]`),
                        })
                      }
                    >
                      {t.title}
                    </button>
                  ))}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {back.length > 0 && (
        <p>Được nhắc trong: {back.map((n) => n.value.title).join(", ")}</p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        {writing ? (
          <button
            className="sh-primary"
            disabled={busy || (!pending && !value.title.trim())}
            onClick={() => save()}
          >
            {busy ? "Đang lưu…" : pending ? "Gửi lại" : "Lưu ghi chú"}
          </button>
        ) : (
          <>
            <button className="sh-primary" onClick={() => setWriting(true)}>
              <Pencil size={15} /> Sửa
            </button>
            <button
              className="sh-search"
              onClick={() => saveFile("ghi-chu-" + note.key.slice(0, 8) + ".md", noteMarkdown(value))}
            >
              <Download size={15} /> Xuất Markdown
            </button>
            <button className="sh-link" disabled={busy} onClick={() => save(true)}>
              Ẩn ghi chú
            </button>
          </>
        )}
        <button className="sh-search" disabled={busy} onClick={() => done(false)}>
          Đóng
        </button>
      </div>
    </section>
  );
}

export function Notes({
  data,
  start = "",
  open,
  paging,
}: {
  data: Dashboard;
  // The note to open first.
  start?: string;
  open: (topicId: string) => void;
  paging: Paging;
}) {
  const { book, error, load } = useBook();
  const blank = () => ({
    key: crypto.randomUUID(),
    version: 0,
    value: { title: "", body: "", tags: [], pinned: false, links: [] } satisfies Note,
  });
  const [first, setFirst] = useState(start);
  const [active, setActive] = useState<{ key: string; version: number; value: Note }>();
  const [query, setQuery] = useState("");
  const [sampleMsg, setSampleMsg] = useState("");
  const { busy: loadingSamples, error: sampleError, send: sendSamples } = useSubmit<PersonalInput, unknown>(
    () => {
      setSampleMsg("Đã nạp ghi chú mẫu vào sổ tay.");
      void load();
    },
    "?my",
  );
  if (!book) return error ? <p role="alert">{error}</p> : <p>Đang tải ghi chú…</p>;
  if (first) {
    setFirst("");
    setActive(book.notes.find((n) => n.key === first));
  }
  if (active)
    return (
      <NoteForm
        key={active.key}
        note={active}
        data={data}
        book={book}
        open={(id) => {
          const target = book.notes.find((n) => "note:" + n.key === id);
          if (target) setActive(target);
          else open(id);
        }}
        done={(saved) => {
          setActive(undefined);
          if (saved) void load();
        }}
      />
    );
  const existingTitles = new Set(book.notes.map((n) => fold(n.value.title)));
  const missingSamples = SAMPLE_NOTES.filter((s) => !existingTitles.has(fold(s.title)));
  const notes = book.notes.filter(({ value: n }) =>
    fold([n.title, n.body, ...n.tags].join(" ")).includes(fold(query)),
  );
  const at = paged(notes, paging.page, PAGE);
  return (
    <>
      <div className="sh-heading">
        <h1>Ghi chú</h1>
        <div className="sh-start">
          {missingSamples.length > 0 && (
            <button
              className="sh-search"
              disabled={loadingSamples}
              onClick={() => {
                setSampleMsg("");
                void sendSamples({
                  op: "notes",
                  rows: missingSamples.map((value) => ({ key: crypto.randomUUID(), value })),
                });
              }}
            >
              <BookMarked size={16} />{" "}
              {loadingSamples ? "Đang nạp…" : `Nạp ${missingSamples.length} ghi chú mẫu`}
            </button>
          )}
          <button className="sh-search" onClick={() => setActive(blank())}>
            <Plus size={16} /> Viết ghi chú
          </button>
        </div>
      </div>
      {sampleMsg && <p role="status">{sampleMsg}</p>}
      {sampleError && <p role="alert">{sampleError}</p>}
      <input
        className="sh-input"
        type="search"
        aria-label="Tìm ghi chú"
        placeholder="Tìm trong ghi chú"
        value={query}
        onChange={(e) => { setQuery(e.target.value); if (paging.page > 1) paging.turn(1, { replace: true }); }}
      />
      {!notes.length && (
        query ? (
          <Empty icon={FileText} title="Không có ghi chú phù hợp" action={
            <button className="sh-search" onClick={() => setQuery("")}>Xóa từ khóa</button>
          } />
        ) : (
          <Empty icon={FileText} title="Chưa có ghi chú" action={
            <button className="sh-search" onClick={() => setActive(blank())}><Plus size={16} /> Viết trang đầu tiên</button>
          }>
            Ghi lại điều cần nhớ. Bạn cũng có thể viết ngay từ trang bài học.
          </Empty>
        )
      )}
      <div className="sh-list sh-gap">
        {at.rows.map((n) => (
          <button className="sh-row" key={n.key} onClick={() => setActive(n)}>
            <span>
              <strong>
                {n.value.pinned && <Pin size={13} />} {n.value.title}
              </strong>
              <small>
                {n.value.tags.map((t) => "#" + t).join(" ") ||
                  n.value.body.replace(/\s+/g, " ").slice(0, 90)}
              </small>
            </span>
          </button>
        ))}
      </div>
      <Pager at={at} onPage={(n) => paging.turn(n, { filtered: !!query })} />
    </>
  );
}
