import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookPlus, FileText, Search, X } from "lucide-react";
import { lookupBuiltInWord, lookupExamWord } from "@/lib/study/packs";
import { isTerm, quoteOf, sentenceAround, type Seed } from "@/lib/study/select";
import { cardsOf, fold, type Dashboard, type Lesson } from "@/lib/study/types";
import { autofillRows } from "@/lib/study/vocab/lookup";
import type { PanelMode } from "./quick-panel";

type Picked = { text: string; context: string; rect: DOMRect };
type Meaning = { meaning: string; pronunciation?: string; from: string };

// What this machine already knows, before anything is asked on the network.
function known(text: string, lesson: Lesson, words: Dashboard["words"]): Meaning | undefined {
  const same = (term: string) => fold(term) === fold(text);
  const own = words.find((w) => same(w.card.term))?.card;
  if (own) return { ...own, from: "Từ của tôi" };
  const here = cardsOf(lesson).find((c) => same(c.term));
  if (here) return { ...here, from: "Thẻ của bài này" };
  const ready = lookupBuiltInWord(text) ?? lookupExamWord(text);
  return ready && { meaning: ready.meaningVi, pronunciation: ready.ipa, from: "Gói có sẵn" };
}

function Lookup({ text, lesson, words, save }: { text: string; lesson: Lesson; words: Dashboard["words"]; save: (found?: Meaning) => void }) {
  const [found, setFound] = useState(() => known(text, lesson, words));
  const [state, setState] = useState<"" | "busy" | "none" | "failed">("");
  const stop = useRef<AbortController>(undefined);
  useEffect(() => () => stop.current?.abort(), []);
  const english = !/\p{Script=Han}/u.test(text);
  async function online() {
    const own = (stop.current = new AbortController());
    setState("busy");
    let next: Meaning | undefined;
    const { aborted, networkErrors } = await autofillRows([{ term: text, meaning: "" }], {
      signal: own.signal,
      onResult: ({ patch }) => {
        if (patch.meaning) next = { meaning: patch.meaning, pronunciation: patch.pronunciation, from: "Từ điển trên mạng" };
      },
    }).catch(() => ({ aborted: own.signal.aborted, networkErrors: 1 }));
    if (aborted || own.signal.aborted) return;
    setFound(next);
    setState(next ? "" : networkErrors ? "failed" : "none");
  }
  return (
    <div className="sh-found">
      <strong>{text}</strong> {found?.pronunciation && <small>{found.pronunciation}</small>}
      {found ? (
        <p role="status">{found.meaning} <small>{found.from}</small></p>
      ) : (
        <p role="status">
          {state === "busy" ? "Đang tra…" : state === "none" ? "Từ điển không có từ này." : state === "failed" ? "Chưa tra được. Kiểm tra mạng rồi thử lại." : "Chưa có trong từ của bạn và gói có sẵn."}
        </p>
      )}
      {!found && english && state !== "busy" && state !== "none" && (
        <>
          <button className="sh-link" onClick={() => void online()}>Tra từ điển trên mạng</button>
          <small>Chỉ gửi “{text}” tới dictionaryapi.dev và mymemory.translated.net.</small>
        </>
      )}
      {found?.from !== "Từ của tôi" && <button className="sh-link" onClick={() => save(found)}><BookPlus size={14} /> Lưu từ này</button>}
    </div>
  );
}

/** Offers what can be done with the text that is selected in a lesson. */
export default function SelectTools({ area, lesson, words, take }: {
  area: React.RefObject<HTMLElement | null>;
  lesson: Lesson;
  words: Dashboard["words"];
  take: (mode: PanelMode, seed: Seed) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Picked>();
  const [looking, setLooking] = useState(false);
  // Reading a meaning does not end because the selection does.
  const stay = useRef(false);
  const close = useCallback(() => {
    stay.current = false;
    setLooking(false);
    setPicked(undefined);
  }, []);
  useEffect(() => {
    let timer = 0;
    const read = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (stay.current) return;
        const selection = getSelection();
        const text = selection?.toString().replace(/\s+/g, " ").trim() ?? "";
        if (!selection?.rangeCount || !text || text.length > 2000) return setPicked(undefined);
        const range = selection.getRangeAt(0);
        const node = range.startContainer;
        if (!area.current?.contains(range.commonAncestorContainer)) return setPicked(undefined);
        const block = (node instanceof Element ? node : node.parentElement)?.closest("p, li, td, th, blockquote, h1, h2, h3, h4");
        setPicked({ text, context: sentenceAround(block?.textContent ?? "", text), rect: range.getBoundingClientRect() });
      }, 200);
    };
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("selectionchange", read);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", away, { passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", read);
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", away);
    };
  }, [area, close]);
  // Below the text, because phones put their own menu above it.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (!picked) {
      if (el.matches(":popover-open")) el.hidePopover();
      return;
    }
    if (!el.matches(":popover-open")) el.showPopover();
    const { rect } = picked;
    const room = window.innerHeight - (document.querySelector(".sh-bar nav")?.getBoundingClientRect().top ?? 0) < 100 ? 76 : 8;
    const below = rect.bottom + 10;
    const top = below + el.offsetHeight > window.innerHeight - room ? rect.top - el.offsetHeight - 10 : below;
    el.style.top = Math.max(8, top) + "px";
    el.style.left = Math.max(8, Math.min(rect.left + rect.width / 2 - el.offsetWidth / 2, document.documentElement.clientWidth - el.offsetWidth - 8)) + "px";
  }, [picked, looking]);
  const use = (mode: PanelMode, seed: Seed) => {
    close();
    getSelection()?.removeAllRanges();
    take(mode, seed);
  };
  const term = !!picked && isTerm(picked.text);
  return (
    <div ref={box} popover="manual" className="sh-select" role="group" aria-label="Với phần đã chọn"
      // The selection has to survive the press on a button.
      onMouseDown={(e) => e.preventDefault()}>
      {picked && (looking ? (
        <>
          <button className="sh-close" aria-label="Đóng phần tra" onClick={close}><X size={16} /></button>
          <Lookup text={picked.text} lesson={lesson} words={words}
            save={(found) => use("word", { term: picked.text, context: picked.context, meaning: found?.meaning, pronunciation: found?.pronunciation })} />
        </>
      ) : (
        <>
          {term && <button onClick={() => use("word", { term: picked.text, context: picked.context })}><BookPlus size={16} /> Lưu từ</button>}
          <button onClick={() => use("note", { quote: quoteOf(picked.text) })}><FileText size={16} /> Ghi chú</button>
          {term && <button onClick={() => { stay.current = true; setLooking(true); }}><Search size={16} /> Tra nhanh</button>}
        </>
      ))}
    </div>
  );
}
