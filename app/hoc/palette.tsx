import { useCallback, useEffect, useRef, useState } from "react";
import { Command } from "cmdk";
import { BookMarked, BookOpen, FileText, Keyboard, Search, type LucideIcon } from "lucide-react";
import { typingGroups, sourceIds } from "@/lib/study/typing-groups";
import { searchLessons } from "@/lib/study/search";
import { cardIdsOf, fold, placeOf, type Dashboard, type Summary } from "@/lib/study/types";
import type { Note, Saved } from "@/lib/study/words";
import { request } from "./request";

export type Action = { name: string; icon: LucideIcon; run: () => void; about?: string };

/** One field for everything: lessons, own words, notes, screens and the few things done every day. */
export default function Palette({ data, commands, screens, lesson, practise, word, note }: {
  data: Dashboard;
  commands: Action[];
  screens: Action[];
  lesson: (item: Summary) => void;
  practise: (item: Summary) => void;
  word: (term: string) => void;
  note: (key: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState(false);
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState<Saved<Note>[]>([]);
  const show = useCallback(() => {
    // Another window on top has a question of its own.
    if (!dialog.current || document.querySelector("dialog:modal")) return;
    dialog.current.showModal();
    setQuery("");
    setShown(true);
    // Without a network there are no notes here, and everything else still works.
    request<{ notes: Saved<Note>[] }>("?notebook=1").then((b) => setNotes(b.notes), () => undefined);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else show();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [show]);
  const wanted = fold(query);
  const has = (...texts: (string | undefined)[]) => fold(texts.join(" ")).includes(wanted);
  const act = (run: () => void) => () => {
    dialog.current?.close();
    run();
  };
  const group = (heading: string, items: (Action & { id: string })[]) => items.length > 0 && (
    <Command.Group heading={heading}>
      {items.map(({ id, name, icon: Icon, about, run }) => (
        <Command.Item key={id} value={id} onSelect={act(run)}>
          <Icon size={17} aria-hidden /> <span>{name}</span> {about && <small>{about}</small>}
        </Command.Item>
      ))}
    </Command.Group>
  );
  const lessons = wanted ? searchLessons(data.items, { query }) : [];
  const typed = wanted ? searchLessons(typingGroups(data.items), { query }).slice(0, 2) : [];
  const words = wanted ? data.words.filter((w) => has(w.card.term, w.card.meaning)).slice(0, 5) : [];
  const pages = wanted ? notes.filter((n) => has(n.value.title, n.value.body, ...n.value.tags)).slice(0, 5) : [];
  return (
    <>
      <button className="sh-device" aria-label="Tìm nhanh" aria-keyshortcuts="Control+K" title="Tìm nhanh (Ctrl+K)" onClick={show}>
        <Search size={18} />
      </button>
      <dialog ref={dialog} className="sh-palette" aria-label="Tìm nhanh"
        // This event comes a moment later, when the dialog may be open again.
        onClose={(e) => { if (!e.currentTarget.open) setShown(false); }}
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        {shown && (
          <Command label="Tìm nhanh" shouldFilter={false} loop>
            <Command.Input autoFocus value={query} onValueChange={setQuery} placeholder="Tìm bài, từ, ghi chú hoặc màn hình…" />
            <Command.List label="Kết quả">
              <Command.Empty>Không thấy “{query.trim()}”. Thử từ khác hoặc bỏ dấu.</Command.Empty>
              {group("Làm ngay", [
                ...commands.filter((c) => has(c.name)).map((c) => ({ ...c, id: "do:" + c.name })),
                ...typed.map((i) => ({ id: "type:" + i.id, name: "Luyện gõ: " + i.title, icon: Keyboard, about: cardIdsOf(i).length + " từ", run: () => practise(data.items.find(s => s.id === sourceIds(i)[0])!) })),
              ])}
              {group("Bài học", lessons.slice(0, 6).map((i) => ({ id: i.id, name: i.title, icon: BookOpen, about: placeOf(i), run: () => lesson(i) })))}
              {group("Từ của tôi", words.map(({ item, card }) => ({ id: item.id, name: card.term, icon: BookMarked, about: card.meaning, run: () => word(card.term) })))}
              {group("Ghi chú", pages.map((n) => ({ id: "note:" + n.key, name: n.value.title, icon: FileText, run: () => note(n.key) })))}
              {group("Màn hình", screens.filter((s) => has(s.name, s.about)).map((s) => ({ ...s, id: "go:" + s.name })))}
            </Command.List>
          </Command>
        )}
      </dialog>
    </>
  );
}
