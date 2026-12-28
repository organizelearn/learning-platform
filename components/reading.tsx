"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { BookOpen, BookOpenCheck, Check, Clock3, Minus, Plus, Heart, ListRestart, Maximize2, Minimize2, MoveVertical } from "lucide-react";
import type { Paged } from "@/lib/paging";
import { to } from "@/lib/study/knowledge";
import { ThemeToggle } from "./shell/theme-toggle";
import { Pager } from "./pager";

type Position = { section: string; fraction: number; branch: string };
type State = Position & { key: string; version: number; favorite: boolean; lastRead: string; title: string };
type Change = Position | { favorite: boolean };
const endpoint = "/api/study/reading";
const href = (row: State) =>
  row.key.startsWith("file:")
    ? to({ file: row.key.slice(5) })
    : "/hoc#lesson/" + encodeURIComponent(row.key.slice(7));

export function ReadingShelf() {
  const [list, setList] = useState("recent");
  const [page, setPage] = useState(1);
  const [show, setShow] = useState(false);
  const [data, setData] = useState<Paged<State>>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch(endpoint + "?list=" + list + "&page=" + page, { cache: "no-store" })
        .then(async (r) => {
          if (!r.ok) throw Error();
          const result = await r.json();
          if (live) {
            setData(result);
            setError(false);
          }
        })
        .catch(() => {
          if (live) setError(true);
        });
    void load();
    window.addEventListener("pageshow", load);
    return () => {
      live = false;
      window.removeEventListener("pageshow", load);
    };
  }, [page, list]);
  const recent = list === "recent" && page === 1 && data?.rows[0];
  return (
    <section className="reading-shelf" aria-label="Lối tắt đọc bài">
      <div className="kb-actions">
        {recent && !error && (
          <a href={href(recent)}>
            <BookOpen size={16} />
            Đọc tiếp · {recent.title}
          </a>
        )}
        {(["recent", "favorites"] as const).map((tab) => (
          <button
            key={tab}
            aria-expanded={show && list === tab}
            onClick={() => {
              setPage(1);
              setShow(!show || list !== tab);
              if (list !== tab || page !== 1) setData(undefined);
              setList(tab);
            }}
          >
            {tab === "recent" ? (
              <>
                <Clock3 size={16} />
                Đọc gần đây
              </>
            ) : (
              <>
                <Heart size={16} />
                Yêu thích
              </>
            )}
          </button>
        ))}
      </div>
      {show &&
        (error ? (
          <p role="status">Chưa tải được danh sách. Kiểm tra kết nối và đăng nhập.</p>
        ) : !data ? (
          <p>Đang mở…</p>
        ) : !data.total ? (
          <p>{list === "recent" ? "Chưa có bài đã đọc." : "Chưa có bài yêu thích."}</p>
        ) : (
          <>
            <ul>
              {data.rows.map((row) => (
                <li key={row.key}>
                  <a href={href(row)}>
                    {row.title}
                    <small>{new Date(row.lastRead).toLocaleDateString("vi-VN")}</small>
                  </a>
                </li>
              ))}
            </ul>
            <Pager at={data} onPage={setPage} label="Trang lịch sử đọc" />
          </>
        ))}
    </section>
  );
}

function measure(area: HTMLElement): Position {
  const headings = Array.from(area.querySelectorAll<HTMLElement>(":is(h2,h3,h4,h5,h6)[id]"));
  const i = headings.findLastIndex((h) => h.getBoundingClientRect().top <= 100);
  const top = (headings[i] ?? area).getBoundingClientRect().top;
  const end = headings[i + 1]?.getBoundingClientRect().top ?? area.getBoundingClientRect().bottom;
  return {
    section: headings[i]?.id ?? "",
    fraction: Math.max(0, Math.min(1, (100 - top) / Math.max(1, end - top))),
    branch: area.dataset.branch ?? "",
  };
}

function restore(area: HTMLElement, state: State | null) {
  const hash = location.hash;
  const lesson = hash.startsWith("#lesson/");
  const params = new URLSearchParams(hash.split("?")[1]);
  let target = lesson ? params.get("section") : "";
  if (!lesson && hash)
    try {
      target = decodeURIComponent(hash.slice(1));
    } catch {
      return;
    }
  if (!target && (!state || params.has("branch"))) return;
  const headings = Array.from(area.querySelectorAll<HTMLElement>(":is(h1,h2,h3,h4,h5,h6)[id]"));
  const found = headings.find((h) => h.id === (target || state?.section));
  if (target && found) {
    found.scrollIntoView();
    return;
  }
  if (!state || target || (!found && state.section)) return;
  const start = (found ?? area).getBoundingClientRect().top;
  const end =
    headings
      .slice(headings.indexOf(found!) + 1)
      .find((h) => h.tagName !== "H1")
      ?.getBoundingClientRect().top ?? area.getBoundingClientRect().bottom;
  if (found || state.fraction > 0) window.scrollBy(0, start + state.fraction * (end - start) - 100);
}

export type LessonReader = {
  size: number;
  resize: (size: number) => void;
  focused: boolean;
  toggleFocus: () => void;
  back: React.ReactNode;
  quick: React.ReactNode;
};

function Appearance({ area, reader, documentMode }: Pick<Tools, "area" | "reader" | "documentMode">) {
  const [loose, setLoose] = useState(false);
  const [localSize, setSize] = useState(17);
  const menu = useRef<HTMLDetailsElement>(null);
  const size = reader?.size ?? localSize;
  const step = reader ? 2 : 1;
  const resize = (value: number) => {
    if (reader) return reader.resize(value);
    setSize(value);
    area.current?.style.setProperty("font-size", value + "px");
  };
  useEffect(() => {
    const outside = (event: Event) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  return (
    <details className="kb-appearance" ref={menu} onKeyDown={(event) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      event.stopPropagation();
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    }}>
      <summary aria-label="Tùy chọn đọc" title="Tùy chọn đọc">Aa</summary>
      <div>
        <div role="group" aria-label="Cỡ chữ">
          Cỡ chữ
          <button title="Giảm cỡ chữ" aria-label="Giảm cỡ chữ" disabled={size <= 15}
            onClick={() => resize(Math.max(15, size - step))}><Minus size={16}/></button>
          <button title="Đặt lại cỡ chữ" aria-label="Đặt lại cỡ chữ" onClick={() => resize(17)}>{size}px</button>
          <button title="Tăng cỡ chữ" aria-label="Tăng cỡ chữ" disabled={size >= (reader ? 23 : 24)}
            onClick={() => resize(Math.min(reader ? 23 : 24, size + step))}><Plus size={16}/></button>
        </div>
        <button aria-pressed={loose} onClick={() => {
          setLoose(!loose);
          area.current?.style.setProperty("--kb-leading", loose ? "1.82" : "2.2");
        }}>
          <MoveVertical size={16}/> Giãn dòng {loose && <Check size={16} aria-hidden/>}
        </button>
        {!documentMode && <div>Giao diện <ThemeToggle /></div>}
      </div>
    </details>
  );
}

type Tools = {
  reader?: LessonReader;
  practice?: { description: string; jump: () => void };
  area: RefObject<HTMLElement | null>;
  readingKey?: string;
  onBranch?: (general: boolean) => void;
  documentMode?: boolean;
};
export function ReadingTools({ area, readingKey, onBranch, documentMode, reader, practice }: Tools) {
  const [favorite, setFavorite] = useState(false);
  const [problem, setProblem] = useState("");
  const [focus, setFocus] = useState(false);
  const focused = reader?.focused ?? focus;
  const bar = useRef<HTMLProgressElement>(null);
  const act = useRef<(c?: Change) => void>(() => {});

  useEffect(() => {
    const root = area.current;
    if (!root) return;
    let closed = false,
      ready = false,
      busy = false,
      version = 0,
      conflict = false;
    let timer = 0,
      frame = 0;
    let pending: Position | undefined, star: boolean | undefined;
    const progress = () => {
      const box = root.getBoundingClientRect();
      if (bar.current)
        bar.current.value = Math.min(1, Math.max(0, (innerHeight - box.top) / Math.max(1, box.height)));
    };
    async function flush() {
      if (!readingKey || !ready || busy || conflict) return;
      const change = star !== undefined ? { favorite: star } : pending;
      if (!change) return;
      if ("favorite" in change) star = undefined;
      else pending = undefined;
      busy = true;
      let success = false;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          keepalive: true,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key: readingKey, version, change }),
        });
        conflict = res.status === 409;
        if (!res.ok) throw Error();
        version = (await res.json()).version;
        success = true;
        if (!closed) {
          setProblem("");
          if ("favorite" in change) setFavorite(change.favorite);
        }
      } catch {
        if ("favorite" in change) star = change.favorite;
        else pending ??= change;
        if (!closed) setProblem(conflict ? "Đã thay đổi ở thiết bị khác." : "Chưa lưu");
      } finally {
        busy = false;
        if (success && (pending || star !== undefined)) void flush();
      }
    }
    const save = () => {
      if (ready) {
        pending = measure(root);
        void flush();
      }
    };
    const leave = () => {
      clearTimeout(timer);
      if (pending || star !== undefined) void flush();
    };
    const scroll = () => {
      progress();
      if (!ready) return;
      pending = measure(root);
      clearTimeout(timer);
      timer = window.setTimeout(save, 1000);
    };
    const init = async () => {
      let state: State | null = null;
      if (readingKey) {
        try {
          const res = await fetch(endpoint + "?key=" + encodeURIComponent(readingKey), { cache: "no-store" });
          if (!res.ok) throw Error();
          state = (await res.json()).state;
          if (closed) return;
          version = state?.version ?? 0;
          setFavorite(state?.favorite ?? false);
          setProblem("");
          if (state?.branch && !location.hash.includes("branch=")) onBranch?.(state.branch === "general");
        } catch {
          if (!closed) setProblem("Chưa tải được vị trí đọc");
          return;
        }
      }
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (closed) return;
          restore(root, state);
          progress();
          ready = !!readingKey;
          if (ready) {
            pending = measure(root);
            timer = window.setTimeout(save, 700);
          }
        });
      });
    };
    act.current = (c) => {
      if (conflict) {
        location.reload();
        return;
      }
      if (c && "favorite" in c) star = c.favorite;
      if (!ready) {
        if (!closed && !frame && !c) void init();
        return;
      }
      void flush();
    };
    progress();
    void init();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pagehide", leave);
    const observer = new MutationObserver(scroll);
    observer.observe(root, { attributes: true, attributeFilter: ["data-branch"] });
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", leave);
      observer.disconnect();
      if (pending || star !== undefined) void flush();
    };
  }, [readingKey, area, onBranch]);

  return (
    <div className="kb-reading" data-focus={focus} data-document={!!documentMode}>
      <div className="kb-actions" role="group" aria-label="Công cụ đọc">
        {reader?.back}
        {practice && (
          <button className="kb-practice" aria-label="Tới phần luyện tập" title={"Luyện tập · " + practice.description} onClick={practice.jump}>
            <BookOpenCheck size={17}/><span>Luyện tập</span>
          </button>
        )}
        {reader?.quick}
        {readingKey && (
          <button className="kb-star" aria-pressed={favorite} title={favorite ? "Bỏ yêu thích" : "Yêu thích"}
            aria-label={favorite ? "Đã yêu thích" : "Yêu thích"} onClick={() => act.current({ favorite: !favorite })}>
            <Heart size={17} fill={favorite ? "currentColor" : "none"} />
            <span>{favorite ? "Đã yêu thích" : "Yêu thích"}</span>
          </button>
        )}
        {(reader || documentMode) && (
          <button aria-pressed={focused} aria-label="Đọc tập trung" title={focused ? "Thoát đọc tập trung" : "Đọc tập trung"}
            onClick={reader?.toggleFocus ?? (() => setFocus(!focus))}>
            {focused ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            <span>{focused ? "Thoát tập trung" : "Đọc tập trung"}</span>
          </button>
        )}
        <Appearance area={area} documentMode={documentMode} reader={reader} />
        {problem && (
          <button role="status" onClick={() => act.current()}>
            <ListRestart size={16} />
            {problem} · {problem.startsWith("Đã") ? "Tải lại" : "Thử lại"}
          </button>
        )}
      </div>
      <progress ref={bar} max="1" aria-label="Tiến độ đọc" />
    </div>
  );
}
