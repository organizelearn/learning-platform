import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArrowLeft, Check, CloudDownload, FileDown, Layers, Plus, RefreshCw, Sparkles, Trash2, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  blankCard, blankQuestion, cardsFrom, choiceFrom, DECK_LIMIT, deckMarkdown, deckProblems, draftFrom, fillFrom, forSuggest, GAP, mergeDecks, SUGGEST_LIMIT,
  type Deck, type DeckCard, type DeckQuestion, type Suggestion,
} from "@/lib/study/deck";
import { attempt, call, type DeckRow, type DeckState, type Draft, type Open } from "./bridge";

const names: Record<DeckState, string> = { draft: "Bản nháp", waiting: "Chờ gửi", synced: "Đã đồng bộ", error: "Chưa gửi được", conflict: "Cần chọn bản" };
const status = (d: DeckRow) => (d.archived && d.state === "synced" ? "Đã cất" : d.edited && d.state === "synced" ? "Có sửa chưa duyệt" : names[d.state]);
const Badge = ({ deck }: { deck: DeckRow }) => (
  <span className={"rounded-full px-2 py-0.5 text-utility " + (deck.state === "error" || deck.state === "conflict" ? "bg-destructive/10 text-destructive" : deck.state === "synced" && !deck.edited ? "bg-accent text-accent-foreground" : "bg-muted")}>
    {status(deck)}
  </span>
);
const field = "h-8 rounded-lg border border-input bg-card px-2";

export function Decks({ state, open }: { state: Open; open: (key: string) => void }) {
  const [busy, setBusy] = useState(false);
  const all = state.decks;
  return (
    <main className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-section">Bộ bài</h1>
        <Button variant="outline" disabled={busy} onClick={async () => {
          setBusy(true);
          const problem = await attempt(() => call<string | undefined>("deck.sync"));
          setBusy(false);
          if (problem) toast.info(problem);
        }}><RefreshCw className={busy ? "animate-spin" : ""} /> Đồng bộ</Button>
        <Button onClick={() => attempt(async () => open(await call<string>("deck.create", draftFrom("", ""))))}><Plus /> Bộ bài mới</Button>
      </div>
      {!!all?.broken && <p role="alert" className="mb-3 rounded-lg border border-destructive px-3 py-2 text-destructive">{all.broken} tệp nháp bị hỏng và được giữ nguyên trong .study-hub/drafts.</p>}
      {all?.account?.demo && <p className="mb-3 rounded-lg bg-muted px-3 py-2 text-meta">Máy chủ đang chạy bản xem thử. Bộ gửi lên đây không vào tài khoản thật của bạn.</p>}
      {all?.decks.length ? (
        <ul className="overflow-hidden rounded-xl border bg-card">
          {all.decks.map((d) => (
            <li key={d.key} className="border-b last:border-0">
              <button type="button" onClick={() => open(d.key)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-accent">
                <Layers className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.title || "Chưa đặt tên"}</span>
                  <small className="block truncate text-muted-foreground">{d.cards} thẻ · {d.questions} câu{d.message ? " · " + d.message : ""}</small>
                </span>
                {d.newer && <span className="rounded-full bg-accent px-2 py-0.5 text-utility">Có bản mới</span>}
                <Badge deck={d} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed p-12 text-center">
          <Layers className="size-8 text-muted-foreground" />
          <p className="text-muted-foreground">Mở một tệp Markdown, bôi đen đoạn cần học rồi bấm Tạo bộ bài. Hoặc bắt đầu từ bộ trống.</p>
        </div>
      )}
      {!!all?.elsewhere.length && (
        <section className="mt-6 grid gap-2">
          <h2 className="font-semibold">Đã soạn ở máy khác</h2>
          {all.elsewhere.map((d) => (
            <div key={d.key} className="flex items-center gap-3 rounded-lg border bg-card px-4 py-2">
              <span className="mr-auto truncate">{d.title}</span>
              <Button size="sm" variant="outline" onClick={() => attempt(() => call("deck.pull", d.key))}><CloudDownload /> Tải về máy</Button>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

// Typed as one line, kept as a list. The line itself stays as typed, so a comma can be written.
function Words({ label, value, change }: { label: string; value?: string[]; change: (list?: string[]) => void }) {
  const [text, setText] = useState(() => (value ?? []).join(", "));
  return (
    <label className="text-meta">{label}<Input aria-label={label} placeholder="Cách nhau bằng dấu phẩy" value={text} onChange={(e) => {
      setText(e.target.value);
      const list = [...new Set(e.target.value.split(/[,;，；]/).map((w) => w.trim().slice(0, 120)).filter(Boolean))].slice(0, 12);
      change(list.length ? list : undefined);
    }} /></label>
  );
}
function Card({ card, n, change, drop }: { card: DeckCard; n: number; change: (c: DeckCard) => void; drop: () => void }) {
  const input = (key: "term" | "meaning" | "pronunciation" | "context" | "cloze", label: string, max: number) => (
    <label className="text-meta">{label}<Input aria-label={`${label} thẻ ${n}`} maxLength={max} value={card[key] ?? ""} onChange={(e) => change({ ...card, [key]: e.target.value })} /></label>
  );
  return (
    <li className="grid gap-2 rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between"><strong>Thẻ {n}</strong><Button size="icon-sm" variant="ghost" aria-label={"Bỏ thẻ " + n} onClick={drop}><Trash2 /></Button></div>
      <div className="grid grid-cols-2 gap-2">
        {input("term", "Mặt trước", 120)}{input("meaning", "Mặt sau", 500)}
        {input("pronunciation", "Phiên âm", 160)}{input("context", "Câu ví dụ", 600)}
      </div>
      <details className="text-meta">
        <summary>Dữ liệu luyện thêm, không bắt buộc</summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Words label={"Từ cùng họ thẻ " + n} value={card.wordFamily} change={(wordFamily) => change({ ...card, wordFamily })} />
          <Words label={"Từ đồng nghĩa thẻ " + n} value={card.synonyms} change={(synonyms) => change({ ...card, synonyms })} />
          <Words label={"Cụm từ thẻ " + n} value={card.collocations} change={(collocations) => change({ ...card, collocations })} />
          {input("cloze", `Câu điền có chỗ trống ${GAP}`, 600)}
        </div>
      </details>
    </li>
  );
}
function Question({ question: q, n, change, drop }: { question: DeckQuestion; n: number; change: (q: DeckQuestion) => void; drop: () => void }) {
  const choices = q.choices ?? [];
  // By place: two choices can read the same for a moment while one is being typed.
  const [right, setRight] = useState(() => (q.answer ? choices.indexOf(q.answer) : -1));
  const set = (next: string[], at = right) => {
    setRight(at);
    change({ ...q, choices: next, answer: next[at] ?? "" });
  };
  return (
    <li className="grid gap-2 rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between">
        <strong>Câu {n} · {q.type === "fill" ? "Điền khuyết" : "Trắc nghiệm"}</strong>
        <Button size="icon-sm" variant="ghost" aria-label={"Bỏ câu " + n} onClick={drop}><Trash2 /></Button>
      </div>
      {q.type === "choice" && (
        <label className="flex items-center gap-2 text-meta">Dạng câu
          <select className={field} aria-label={"Dạng câu " + n} value={q.skill ?? "reading"} onChange={(e) => {
            const skill = e.target.value as NonNullable<DeckQuestion["skill"]>;
            change({ ...q, skill: skill === "reading" ? undefined : skill, listen: skill === "listening" ? (q.listen ?? "") : undefined });
          }}>
            <option value="reading">Đọc hiểu</option><option value="grammar">Ngữ pháp</option><option value="error">Tìm lỗi</option><option value="listening">Nghe hiểu</option>
          </select>
        </label>
      )}
      {q.skill === "listening" && (
        <label className="text-meta">Lời đọc, máy học sẽ đọc thành tiếng và chỉ hiện chữ sau khi trả lời
          <Textarea aria-label={"Lời đọc câu " + n} maxLength={2000} value={q.listen ?? ""} onChange={(e) => change({ ...q, listen: e.target.value })} />
        </label>
      )}
      <label className="text-meta">{q.type === "fill" ? `Câu có chỗ trống ${GAP}` : "Câu hỏi"}
        <Textarea aria-label={"Nội dung câu " + n} maxLength={1000} value={q.prompt} onChange={(e) => change({ ...q, prompt: e.target.value })} />
      </label>
      {q.type === "fill" ? (
        <label className="text-meta">Đáp án<Input aria-label={"Đáp án câu " + n} maxLength={500} value={q.answer} onChange={(e) => change({ ...q, answer: e.target.value })} /></label>
      ) : (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1 text-meta">Lựa chọn, đánh dấu câu đúng</legend>
          {choices.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name={q.id} aria-label={`Đáp án đúng là lựa chọn ${i + 1} của câu ${n}`} checked={right === i} onChange={() => set(choices, i)} />
              <Input aria-label={`Lựa chọn ${i + 1} của câu ${n}`} maxLength={500} value={c} onChange={(e) => set(choices.map((o, k) => (k === i ? e.target.value : o)))} />
              <Button size="icon-sm" variant="ghost" aria-label={`Bỏ lựa chọn ${i + 1} của câu ${n}`} disabled={choices.length <= 2}
                onClick={() => set(choices.filter((_, k) => k !== i), right === i ? -1 : right > i ? right - 1 : right)}><X /></Button>
            </div>
          ))}
          <Button size="sm" variant="ghost" className="justify-self-start" disabled={choices.length >= 6} onClick={() => set([...choices, ""])}><Plus /> Thêm lựa chọn</Button>
        </fieldset>
      )}
      <label className="text-meta">Giải thích<Input aria-label={"Giải thích câu " + n} maxLength={1000} value={q.explanation ?? ""} onChange={(e) => change({ ...q, explanation: e.target.value })} /></label>
    </li>
  );
}

function Suggest({ snippet, add, close }: { snippet: string; add: (s: Suggestion) => void; close: () => void }) {
  const [text, setText] = useState(() => forSuggest(snippet));
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<Suggestion>();
  const [off, setOff] = useState<string[]>([]);
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
      void call("deck.stop").catch(() => undefined);
    };
  }, []);
  // Typed paths are taken out too, and the box shows it before anything is sent.
  const clean = forSuggest(text);
  const parts = got ? [...got.cards.map((c) => ({ id: c.id, text: `${c.term} — ${c.meaning}` })), ...got.questions.map((q) => ({ id: q.id, text: `${q.prompt} → ${q.answer}` }))] : [];
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Gợi ý bằng AI</DialogTitle>
        {!got ? (
          <>
            <DialogDescription>Đúng phần chữ dưới đây được gửi qua máy chủ Study Hub tới dịch vụ AI. Không gửi tên tệp, đường dẫn, phần còn lại của tệp hay lịch sử học.</DialogDescription>
            <Textarea aria-label="Nội dung sẽ gửi" className="min-h-48" value={text} disabled={busy} onChange={(e) => setText(e.target.value)} onBlur={() => setText(clean)} />
            <p className={"text-meta " + (clean.length > SUGGEST_LIMIT ? "text-destructive" : "text-muted-foreground")}>{clean.length}/{SUGGEST_LIMIT} ký tự{clean.length > SUGGEST_LIMIT ? ". Hãy bớt lại." : ""}</p>
            <div className="flex gap-2">
              <Button disabled={busy || !clean || clean.length > SUGGEST_LIMIT} onClick={async () => {
                if (clean !== text.trim()) {
                  setText(clean);
                  toast.info("Đã bỏ đường dẫn khỏi phần gửi. Xem lại rồi gửi.");
                  return;
                }
                setBusy(true);
                const next = await attempt(() => call<Suggestion | undefined>("deck.suggest", clean));
                if (closed.current) return;
                setBusy(false);
                if (next && !next.cards.length && !next.questions.length) toast.info("Không có gợi ý nào cho đoạn này.");
                else if (next) setGot(next);
              }}>{busy ? "Đang chờ gợi ý…" : "Gửi đoạn này"}</Button>
              {busy && <Button variant="outline" onClick={() => attempt(() => call("deck.stop"))}>Hủy</Button>}
            </div>
          </>
        ) : (
          <>
            <DialogDescription>Đọc lại từng mục. Gợi ý có thể sai, bạn sửa tiếp được sau khi thêm.</DialogDescription>
            <ul className="grid gap-1.5">
              {parts.map((p) => (
                <li key={p.id}><label className="flex items-start gap-2 rounded-lg border p-2">
                  <input type="checkbox" className="mt-1" checked={!off.includes(p.id)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== p.id) : [...off, p.id])} /> {p.text}
                </label></li>
              ))}
            </ul>
            <Button disabled={off.length === parts.length} onClick={() => {
              add({ cards: got.cards.filter((c) => !off.includes(c.id)), questions: got.questions.filter((q) => !off.includes(q.id)) });
              close();
            }}>Thêm {parts.length - off.length} mục vào bản nháp</Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const Preview = ({ deck }: { deck: Deck }) => (
  <section aria-label="Xem trước" className="grid gap-2">
    {deck.cards.map((c) => (
      <details key={c.id} className="rounded-lg border bg-card p-3"><summary className="font-medium">{c.term || "…"}</summary><p className="mt-2">{c.meaning}</p><small className="text-muted-foreground">{[c.pronunciation, c.context].filter(Boolean).join(" · ")}</small></details>
    ))}
    {deck.questions.map((q) => (
      <details key={q.id} className="rounded-lg border bg-card p-3">
        <summary className="font-medium">{q.prompt || "…"}{q.choices && <span className="block text-meta text-muted-foreground">{q.choices.join(" / ")}</span>}</summary>
        <p className="mt-2">Đáp án: <strong>{q.answer}</strong></p><p>{q.explanation}</p>
      </details>
    ))}
  </section>
);

function Conflict({ draft, value, done }: { draft: Draft; value: Deck; done: (how: "mine" | "theirs" | "both", value: Deck) => void }) {
  const theirs = draft.theirs!.value;
  const merged = useMemo(() => mergeDecks(draft.synced?.value, value, theirs), [draft, value, theirs]);
  const size = (d: Deck) => `${d.cards.length} thẻ, ${d.questions.length} câu`;
  return (
    <section role="alert" className="grid gap-2 rounded-xl border border-destructive p-4">
      <strong className="flex items-center gap-2"><TriangleAlert className="size-4" /> Máy khác đã lưu một bản mới hơn</strong>
      <p>Bản của bạn: “{value.title}”, {size(value)}. Bản kia: “{theirs.title}”, {size(theirs)}. Chưa có gì bị ghi đè.</p>
      {merged.both.length > 0 && <p className="text-meta">Cả hai cùng sửa: {merged.both.slice(0, 8).join("; ")}. Khi ghép, những chỗ này lấy theo bản của bạn.</p>}
      <details className="text-meta"><summary>Xem bản kia</summary><div className="mt-2"><Preview deck={theirs} /></div></details>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => done("both", merged.value)}>Ghép hai bản rồi xem lại</Button>
        <Button variant="outline" disabled={deckProblems(value).length > 0} onClick={() => { if (confirm("Bản của bạn sẽ thay bản kia trên mọi máy. Tiếp tục?")) done("mine", value); }}>Giữ bản của tôi</Button>
        <Button variant="outline" onClick={() => { if (confirm("Bỏ phần sửa trên máy này và lấy bản kia?")) done("theirs", value); }}>Lấy bản kia</Button>
      </div>
    </section>
  );
}

/** Loads the file of the deck, and again after the main process has put another version there. */
export function DeckPage({ id, state, back }: { id: string; state: Open; back: () => void }) {
  const [draft, setDraft] = useState<Draft>();
  const [turn, setTurn] = useState(0);
  const row = state.decks?.decks.find((d) => d.key === id);
  const load = useCallback(async () => {
    const next = await attempt(() => call<Draft>("deck.read", id));
    if (next) {
      setDraft(next);
      setTurn((n) => n + 1);
    }
  }, [id]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  if (!draft || !row) return <main className="p-6"><Button variant="ghost" onClick={back}><ArrowLeft /> Bộ bài</Button></main>;
  return <Editor key={turn} first={draft} row={row} state={state} reload={load} back={back} />;
}

function Editor({ first, row, state, reload, back }: { first: Draft; row: DeckRow; state: Open; reload: () => Promise<void>; back: () => void }) {
  const { key } = first;
  const [value, setValue] = useState(first.value);
  const [draft, setDraft] = useState(first);
  const [look, setLook] = useState(false);
  const [asking, setAsking] = useState(false);
  const [dirty, setDirty] = useState(false);
  const latest = useRef(first.value);
  const stored = useRef(first.value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const now = latest.current;
    if (now === stored.current) return true;
    const ok = await attempt(async () => (await call("deck.save", key, now), true));
    if (ok) stored.current = now;
    setDirty(latest.current !== stored.current);
    return !!ok;
  }, [key]);
  const change = (next: Deck) => {
    latest.current = next;
    setValue(next);
    setDirty(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  };
  useEffect(() => {
    // The words typed last are handed over before the page goes. The main process writes them before it ends.
    const leave = () => void flush();
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("beforeunload", leave);
      void flush();
    };
  }, [flush]);
  // The other version arrives while this page is open.
  const conflict = row.state === "conflict";
  useEffect(() => {
    if (!conflict || draft.theirs) return;
    void attempt(async () => setDraft(await call<Draft>("deck.read", key)));
  }, [conflict, draft.theirs, key]);
  // From here on the page shows what the main process has, not what was typed before.
  const swap = async (work: () => Promise<unknown>) => {
    clearTimeout(timer.current);
    if (await attempt(async () => (await work(), true))) {
      stored.current = latest.current;
      await reload();
    }
  };

  const problems = deckProblems(value);
  const { cards, questions } = value;
  const source = first.source && state.items.find((i) => i.id === first.source!.sourceDocId);
  const ai = state.decks?.account?.ai;
  const addCards = (more: DeckCard[]) => change({ ...value, cards: [...cards.filter((c) => c.term.trim() || c.meaning.trim()), ...more].slice(0, DECK_LIMIT) });
  const addQuestions = (more: (DeckQuestion | undefined)[]) => {
    const next = more.filter((q): q is DeckQuestion => !!q && !questions.some((o) => o.prompt === q.prompt && q.prompt));
    if (!next.length) return void toast.info("Chưa đủ thẻ để tạo thêm câu. Trắc nghiệm cần ít nhất hai mặt sau khác nhau.");
    change({ ...value, questions: [...questions, ...next].slice(0, DECK_LIMIT) });
  };
  const full = cards.filter((c) => c.term.trim() && c.meaning.trim());
  const approve = (next: Deck) => attempt(async () => {
    clearTimeout(timer.current);
    await call("deck.approve", key, next);
    latest.current = stored.current = next;
    setValue(next);
    setDirty(false);
    return true;
  });
  return (
    <main className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
      <div className="mx-auto grid max-w-4xl gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="icon" variant="ghost" aria-label="Về danh sách bộ bài" onClick={async () => { if (await flush()) back(); }}><ArrowLeft /></Button>
          <h1 className="mr-auto truncate text-xl">{value.title || "Bộ bài mới"}</h1>
          <Badge deck={row} />
          <Button variant="outline" aria-pressed={look} onClick={() => setLook(!look)}>{look ? "Sửa tiếp" : "Xem trước"}</Button>
          <Button disabled={problems.length > 0 || conflict || (row.state === "synced" && !row.edited && !row.archived && !dirty)} onClick={async () => {
            if (await approve({ ...value, archived: undefined })) toast.success("Đã duyệt. Bộ bài tự gửi khi có máy chủ.");
          }}><Check /> Duyệt bộ bài</Button>
        </div>
        {row.message && !conflict && (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2">
            <p className="mr-auto">{row.message}</p>
            {row.state === "waiting" && <Button size="sm" variant="outline" onClick={() => attempt(() => call("deck.sync"))}>Gửi lại</Button>}
            {row.code === "owner" && <Button size="sm" variant="outline" onClick={() => { if (confirm("Gửi bộ này như một bộ mới vào tài khoản đang đăng nhập?")) void attempt(() => call("deck.adopt", key)); }}>Gửi vào tài khoản này</Button>}
          </div>
        )}
        {conflict && draft.theirs && <Conflict draft={draft} value={value} done={(how, next) => void swap(() => call("deck.resolve", key, how, next))} />}
        {row.newer && !conflict && (
          <div role="status" className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2">
            <p className="mr-auto">Máy khác đã lưu bản mới của bộ này.</p>
            <Button size="sm" variant="outline" onClick={() => void swap(async () => { if (!(await flush())) throw Error("Chưa lưu được nháp."); await call("deck.pull", key); })}>Lấy bản mới</Button>
          </div>
        )}
        {look ? <Preview deck={value} /> : (
          <>
            <div className="flex gap-3">
              <label className="flex-1">Tên bộ bài<Input maxLength={160} value={value.title} onChange={(e) => change({ ...value, title: e.target.value })} /></label>
              <label>Ngôn ngữ
                <select className={"mt-1 block " + field} value={value.lang} onChange={(e) => change({ ...value, lang: e.target.value as Deck["lang"] })}>
                  <option value="vi">Tiếng Việt</option><option value="en">Tiếng Anh</option><option value="zh">Tiếng Trung</option>
                </select>
              </label>
            </div>
            <label>Đoạn đọc trước khi luyện<Textarea className="min-h-28" maxLength={20_000} value={value.reading} onChange={(e) => change({ ...value, reading: e.target.value })} /></label>
            {first.source && <p className="text-meta text-muted-foreground">Nguồn: {source ? source.path ?? source.title : "tệp không còn trong thư viện"}{first.source.headingContext ? " · " + first.source.headingContext : ""}. Thông tin này chỉ nằm trên máy.</p>}
            <section className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-auto font-semibold">Thẻ ({cards.length})</h2>
                <Button size="sm" variant="outline" onClick={() => {
                  const found = cardsFrom(first.source?.snippet ?? value.reading).filter((c) => !cards.some((o) => o.term.toLowerCase() === c.term.toLowerCase()));
                  if (found.length) addCards(found);
                  else toast.info("Không thấy thêm dòng nào dạng “khái niệm — giải thích”.");
                }}>Tách thẻ từ đoạn</Button>
                <Button size="sm" variant="outline" disabled={cards.length >= DECK_LIMIT} onClick={() => change({ ...value, cards: [...cards, blankCard()] })}><Plus /> Thêm thẻ</Button>
              </div>
              <ul className="grid gap-2">{cards.map((c, i) => (
                <Card key={c.id} card={c} n={i + 1} change={(next) => change({ ...value, cards: cards.map((o) => (o.id === c.id ? next : o)) })} drop={() => change({ ...value, cards: cards.filter((o) => o.id !== c.id) })} />
              ))}</ul>
            </section>
            <section className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-auto font-semibold">Câu hỏi ({questions.length})</h2>
                <Button size="sm" variant="outline" disabled={!full.length} onClick={() => addQuestions(full.map(fillFrom))}>Điền khuyết từ thẻ</Button>
                <Button size="sm" variant="outline" disabled={full.length < 2} onClick={() => addQuestions(full.map((c) => choiceFrom(c, full)))}>Trắc nghiệm từ thẻ</Button>
                <Button size="sm" variant="outline" onClick={() => change({ ...value, questions: [...questions, blankQuestion("fill")] })}><Plus /> Câu điền khuyết</Button>
                <Button size="sm" variant="outline" onClick={() => change({ ...value, questions: [...questions, blankQuestion("choice")] })}><Plus /> Câu trắc nghiệm</Button>
              </div>
              <ul className="grid gap-2">{questions.map((q, i) => (
                <Question key={q.id} question={q} n={i + 1} change={(next) => change({ ...value, questions: questions.map((o) => (o.id === q.id ? next : o)) })} drop={() => change({ ...value, questions: questions.filter((o) => o.id !== q.id) })} />
              ))}</ul>
            </section>
            {problems.length > 0 && <ul aria-label="Việc cần sửa" className="list-disc rounded-lg bg-muted px-7 py-2 text-meta">{problems.slice(0, 6).map((p, i) => <li key={i}>{p.text}</li>)}</ul>}
          </>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <Button variant="outline" disabled={!ai} onClick={() => setAsking(true)}><Sparkles /> Gợi ý bằng AI</Button>
          {!ai && <small className="mr-auto text-muted-foreground">{state.decks?.account ? "Máy chủ chưa bật dịch vụ gợi ý. Các mẫu phía trên không cần AI." : "Cần nối máy chủ. Các mẫu phía trên không cần AI."}</small>}
          <Button variant="ghost" className={ai ? "ml-auto" : ""} disabled={problems.length > 0} onClick={() => attempt(async () => {
            const out = deckMarkdown(key, value, new Date().toLocaleDateString("en-CA"));
            const done = await call<{ folder: string; files: number } | undefined>("deck.export", out.folder, out.files);
            if (done) toast.success(`Đã xuất ${done.files} tệp vào thư mục ${done.folder}`);
          })}><FileDown /> Xuất sang Markdown chuẩn v1</Button>
          {row.version || row.state !== "draft" ? (
            <Button variant="ghost" disabled={conflict || row.archived || problems.length > 0} onClick={() => { if (confirm("Cất bộ này khỏi kho bài học trên mọi máy? Kết quả cũ vẫn giữ, và bạn có thể duyệt lại sau.")) void approve({ ...value, archived: true }); }}><Archive /> Cất bộ bài</Button>
          ) : (
            <Button variant="ghost" onClick={() => { if (confirm("Xóa bản nháp này?")) void attempt(async () => { clearTimeout(timer.current); stored.current = latest.current; await call("deck.drop", key); back(); }); }}><Trash2 /> Xóa bản nháp</Button>
          )}
        </div>
      </div>
      {asking && <Suggest snippet={first.source?.snippet ?? value.reading} close={() => setAsking(false)} add={(s) => change({
        ...value,
        cards: [...cards.filter((c) => c.term.trim() || c.meaning.trim()), ...s.cards].slice(0, DECK_LIMIT),
        questions: [...questions, ...s.questions].slice(0, DECK_LIMIT),
      })} />}
    </main>
  );
}
