import { useState } from "react";
import { LibraryBig, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { KnowledgeNav } from "@/components/knowledge-nav";
import { Pager } from "@/components/pager";
import { ReadingShelf } from "@/components/reading";
import { paged } from "@/lib/paging";
import { PAGE, searchLessons } from "@/lib/study/search";
import type { Summary, Track } from "@/lib/study/types";
import { Empty } from "./empty";
import { LessonList } from "./lesson-list";
import { request } from "./request";
import { DURATIONS, type LessonFilter, type LessonStatus, type Paging } from "./route-state";

// The level that every deck of the owner has, whatever its language.
const OWN = "Bộ của tôi";
const statusNames: Record<LessonStatus, string> = { new: "Chưa học", done: "Đã học" };

/** Every lesson there is. What is chosen here is in the address, only the typed words are not. */
export default function LessonLibrary({ items, tracks, completed, demo, offline, filter, change, clear, query, search, paging, open, refresh }: {
  items: Summary[];
  tracks: Track[];
  completed: Set<string>;
  demo: boolean;
  offline: boolean;
  filter: LessonFilter;
  // Takes the place of the filter on the screen, back on its first page.
  change: (filter: LessonFilter) => void;
  clear: () => void;
  query: string;
  search: (query: string) => void;
  paging: Paging;
  open: (item: Summary) => void;
  refresh: () => Promise<void>;
}) {
  const { status, max, tag } = filter;
  const track = tracks.find((t) => t === filter.track) ?? "";
  const own = filter.track === OWN;
  const level = track ? filter.level : undefined;
  const [size, setSize] = useState(PAGE);
  // Only matters on a narrow screen. A wide one always shows them.
  const [more, setMore] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState("");
  async function reload() {
    setImporting(true);
    setMessage("");
    try {
      const { knowledge } = await request<{ knowledge: number }>("?refresh", {});
      await refresh();
      setMessage(`Đã nạp ${knowledge} bài kiến thức từ kho trên máy, gồm cả bản nháp.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Chưa nạp được kho.");
    } finally {
      setImporting(false);
    }
  }
  const inTrack = items.filter((i) => (!track || i.track === track) && (!own || i.level === OWN));
  const tags = [...new Set(inTrack.flatMap((i) => i.tags ?? []))].sort();
  const found = searchLessons(items, { query, track, level: own ? OWN : level, tag }).filter(
    (i) => (!status || completed.has(i.id) === (status === "done")) && (!max || i.minutes <= max),
  );
  const at = paged(found, paging.page, size);
  const first = () => { if (paging.page > 1) paging.turn(1, { replace: true }); };
  const chosen = ([
    ["level", level],
    ["status", status && statusNames[status]],
    ["max", max && `Tối đa ${max} phút`],
    ["tag", tag],
  ] as const).flatMap(([key, name]) => (name ? [{ key, name }] : []));
  const filtering = chosen.length > 0 || !!track || own || !!query;
  const levelName = track === "Kiến thức" ? "Lĩnh vực" : "Mốc học";
  return (
    <>
      <div className="sh-heading">
        <h1>Kho bài học</h1>
        <small role="status">{found.length} bài</small>
      </div>
      {!demo && !offline && <ReadingShelf />}
      <div className="kb-library">
        {!demo && !offline && <KnowledgeNav />}
        <div className="kb-catalog">
          <div className="sh-find">
            <label className="sh-query">
              <Search size={19} aria-hidden />
              <input
                className="sh-input"
                type="search"
                aria-label="Tìm bài học"
                value={query}
                placeholder="Tìm bài, từ khóa, nhãn…"
                onChange={(e) => {
                  search(e.target.value);
                  first();
                }}
              />
            </label>
            <div className="sh-filters sh-tracks">
              <button aria-pressed={!track && !own} onClick={() => change({ status, max })}>
                Tất cả
              </button>
              {tracks.map((t) => (
                <button key={t} aria-pressed={track === t} onClick={() => change({ status, max, track: t })}>
                  {t}
                </button>
              ))}
              {items.some((i) => i.level === OWN) && (
                <button aria-pressed={own} onClick={() => change({ status, max, track: OWN })}>{OWN}</button>
              )}
            </div>
            <button className="sh-search sh-more-filters" aria-expanded={more} aria-controls="sh-selectors" onClick={() => setMore(!more)}>
              <SlidersHorizontal size={16} aria-hidden /> Bộ lọc{chosen.length > 0 && ` (${chosen.length})`}
            </button>
            <div className="sh-filters sh-selectors" id="sh-selectors" data-open={more || undefined}>
              <select aria-label="Trạng thái học" value={status ?? ""}
                onChange={(e) => change({ ...filter, status: (e.target.value || undefined) as LessonStatus | undefined })}>
                <option value="">Mọi trạng thái</option>
                {Object.entries(statusNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
              <select aria-label="Thời lượng tối đa" value={max ?? ""}
                onChange={(e) => change({ ...filter, max: Number(e.target.value) || undefined })}>
                <option value="">Mọi thời lượng</option>
                {DURATIONS.map((n) => <option key={n} value={n}>Tối đa {n} phút</option>)}
              </select>
              {track && (
                <select aria-label={levelName} value={level ?? ""} onChange={(e) => change({ ...filter, level: e.target.value || undefined })}>
                  <option value="">{track === "Kiến thức" ? "Mọi lĩnh vực" : "Tất cả mốc"}</option>
                  {[...new Set(inTrack.map((i) => i.level))].map((l) => <option key={l}>{l}</option>)}
                </select>
              )}
              {tags.length > 1 && (
                <select aria-label="Nhãn" value={tag ?? ""} onChange={(e) => change({ ...filter, tag: e.target.value || undefined })}>
                  <option value="">Mọi nhãn</option>
                  {tags.map((t) => <option key={t}>{t}</option>)}
                </select>
              )}
            </div>
          </div>
          {filtering && found.length > 0 && (
            <div className="sh-filters sh-chips" role="group" aria-label="Đang lọc theo">
              {chosen.map(({ key, name }) => (
                <button key={key} aria-label={"Bỏ lọc " + name} onClick={() => change({ ...filter, [key]: undefined })}>
                  {name} <X size={14} aria-hidden />
                </button>
              ))}
              <button className="sh-link" onClick={clear}><X size={14} aria-hidden /> Xóa bộ lọc</button>
            </div>
          )}
          {!demo && !offline && (
            <div className="sh-import">
              <a className="sh-link" href="/hoc/tai-lieu"><LibraryBig size={16} /> Duyệt và tìm trong toàn kho</a>
            </div>
          )}
          {demo && !offline && (track === "Kiến thức" || !track) && (
            <div className="sh-import">
              <button className="sh-link" disabled={importing} onClick={reload}>
                <RotateCcw size={15} /> {importing ? "Đang đọc kho…" : "Nạp lại từ kho Markdown"}
              </button>
              <small role="status">{message || "Chỉ cập nhật bản thử trên máy."}</small>
            </div>
          )}
          <LessonList lessons={at.rows} completed={completed} open={open} />
          <Pager size={size} resize={(n) => { setSize(n); first(); }} at={at} onPage={paging.turn} />
          {!found.length && (
            <Empty icon={Search} title="Không có bài phù hợp" action={
              <div className="sh-start">
                <button className="sh-search" onClick={clear}><X size={14} /> Xóa bộ lọc</button>
                {!demo && !offline && query.trim() && (
                  <a className="sh-search" href={"/hoc/tai-lieu?q=" + encodeURIComponent(query.trim())}>
                    <LibraryBig size={16} /> Tìm “{query.trim()}” trong Kho kiến thức
                  </a>
                )}
              </div>
            }>
              Thử từ khóa khác hoặc bỏ bớt điều kiện lọc.
            </Empty>
          )}
        </div>
      </div>
    </>
  );
}
