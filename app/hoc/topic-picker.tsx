import { useState } from "react";
import { ArrowRight, Check, ListChecks, Package } from "lucide-react";
import { DECK_LIMIT } from "@/lib/study/deck";
import { PACK_INFOS } from "@/lib/study/packs";
import type { PersonalInput } from "@/lib/study/personal-store";
import { searchLessons } from "@/lib/study/search";
import type { topicProgress } from "@/lib/study/topics";
import { cardIdsOf, langOf, type Dashboard, type Lang, type Summary } from "@/lib/study/types";
import { Pager } from "@/components/pager";
import { paged } from "@/lib/paging";
import { useDevice } from "./device";
import type { Paging } from "./route-state";
import { useSubmit } from "./use-submit";

const PAGE = 20;
const langs: [Lang, string][] = [["en", "Tiếng Anh"], ["zh", "Tiếng Trung"], ["vi", "Kiến thức"]];
const course = (item: Summary) => item.track + " " + item.level;
// The owner's decks and the packs have many words to a topic. Most lessons have a single one.
const place = (item: Summary) => (item.deckVersion ? 0 : item.packId ? 1 : 2);

/** Shown until a pack of words is on. Everything stays off until the owner asks for it. */
export function PackHint({ data, refresh, more }: { data: Dashboard; refresh: () => void; more: () => void }) {
  const { offline } = useDevice();
  const { busy, error, send } = useSubmit<PersonalInput, unknown>(refresh, "?my");
  const enabled = data.settings.enabledPacks ?? [];
  const basic = PACK_INFOS.find((p) => p.id === "basic")!;
  if (PACK_INFOS.some((p) => p.kind === "vocab" && enabled.includes(p.id))) return null;
  return (
    <section className="sh-box sh-gap sh-pack-hint" aria-label="Gói từ có sẵn">
      <span>
        <strong>{basic.emoji} {basic.name}</strong>
        <small>{basic.topics} chủ đề · {basic.items} từ có hình, phiên âm và câu ví dụ, lấy từ LearnAndType</small>
      </span>
      <div className="sh-start">
        <button
          className="sh-primary"
          disabled={offline || busy}
          onClick={() => void send({
            op: "settings",
            baseVersion: data.settingsVersion,
            value: { ...data.settings, enabledPacks: [...enabled, basic.id] },
          })}
        >
          <Package size={16} /> {busy ? "Đang bật…" : `Bật gói ${basic.name}`}
        </button>
        <button className="sh-link" onClick={more}>Xem các gói khác</button>
      </div>
      {offline && <p role="status">Cần nối mạng để bật gói.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

// What narrows the list, and the topics ticked for one session together.
export type Choice = { query: string; group: string; spoken: Lang | ""; several: boolean; selected: string[] };
export const noChoice: Choice = { query: "", group: "", spoken: "", several: false, selected: [] };

export default function TopicPicker({
  topics,
  progressOf,
  loading,
  open,
  start,
  paging,
  choice: { query, group, spoken, several, selected },
  choose,
}: {
  topics: Summary[];
  progressOf: (item: Summary) => ReturnType<typeof topicProgress>;
  loading: boolean;
  open: (item: Summary) => void;
  start: (topics: Summary[]) => void;
  paging: Paging;
  choice: Choice;
  choose: (change: (now: Choice) => Choice) => void;
}) {
  const change = (more: Partial<Choice>) => choose((now) => ({ ...now, ...more }));
  const setSelected = (ids: string[]) => change({ selected: ids });
  const chosen = topics.filter((item) => selected.includes(item.id));
  const count = chosen.reduce((sum, item) => sum + cardIdsOf(item).length, 0);
  // One session has one language.
  const lang = chosen.length ? langOf(chosen[0].track) : spoken;
  const available = topics.filter((item) => !lang || langOf(item.track) === lang).sort((a, b) => place(a) - place(b));
  const groups = [...new Set(available.map(course))];
  const matches = searchLessons(available.filter((item) => !group || course(item) === group), { query });
  const [size, setSize] = useState(PAGE);
  const at = paged(matches, paging.page, size);
  const refilter = () => { if (paging.page > 1) paging.turn(1, { replace: true }); };
  const present = langs.filter(([id]) => topics.some((item) => langOf(item.track) === id));

  return (
    <section className="sh-topics" aria-label="Luyện gõ theo chủ đề">
      <div className="sh-topic-tools">
        <button className="sh-search" aria-label="Chọn nhiều chủ đề" title="Chọn nhiều chủ đề" aria-pressed={several} disabled={loading}
          onClick={() => change({ several: !several, selected: [] })}>
          <ListChecks size={16} /> <span>Chọn nhiều</span>
        </button>
        {present.length > 1 && (
          <div className="sh-filters" role="group" aria-label="Ngôn ngữ">
            {([["", "Tất cả"], ...present] as [Lang | "", string][]).map(([id, name]) => (
              <button key={id} aria-pressed={lang === id} disabled={chosen.length > 0}
                onClick={() => { change({ spoken: id, group: "" }); refilter(); }}>
                {name}
              </button>
            ))}
          </div>
        )}
        <input aria-label="Tìm chủ đề" className="sh-input" type="search" value={query}
          placeholder="Tìm chủ đề hoặc từ vựng"
          onChange={(e) => { change({ query: e.target.value }); refilter(); }} />
        <select aria-label="Chương trình" className="sh-input" value={group} onChange={(e) => { change({ group: e.target.value }); refilter(); }}>
          <option value="">Mọi chương trình</option>
          {groups.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>
      {several && <small>Chọn các chủ đề cùng ngôn ngữ để luyện chung.</small>}
      <div className="sh-topic-grid" role="group" aria-label="Chủ đề">
        {at.rows.map((item) => {
          const checked = selected.includes(item.id);
          const { total, learned, mastered, due } = progressOf(item);
          return (
            <button key={item.id} aria-pressed={several ? checked : undefined}
              disabled={loading || (several && !checked && count + total > DECK_LIMIT)}
              onClick={() => (!several ? open(item) : setSelected(checked
                ? selected.filter((id) => id !== item.id)
                : [...selected, item.id]))}>
              <span>
                <strong>{item.title}</strong>
                <small>{course(item)} · {learned}/{total} đã học</small>
              </span>
              {several && checked && <Check size={18} aria-hidden />}
              {learned > 0 && <progress max={total} value={learned} data-done={learned === total || undefined} aria-hidden />}
              {(due > 0 || mastered === total) && <small>
                {due > 0 ? <span className="sh-tag" data-state="due">{due} cần ôn</span>
                  : mastered === total && <span className="sh-tag" data-state="mastered">Đã thuộc</span>}
              </small>}
            </button>
          );
        })}
      </div>
      <Pager size={size} resize={n => {setSize(n); refilter();}} at={at} onPage={(n) => paging.turn(n, { filtered: !!(query || group || lang) })} />
      {!matches.length && <p role="status">Không tìm thấy chủ đề. Hãy thử từ khóa hoặc chương trình khác.</p>}
      {several && (
        <div className="sh-start sh-topic-start">
          <button className="sh-primary" disabled={loading || !count} onClick={() => start(chosen)}>
            {loading ? "Đang mở…" : count ? `Bắt đầu ${count} từ` : "Chọn chủ đề để bắt đầu"}
            <ArrowRight size={16} />
          </button>
          {count > 0 && (
            <button className="sh-link" disabled={loading} onClick={() => setSelected([])}>
              Bỏ chọn {chosen.length} chủ đề
            </button>
          )}
        </div>
      )}
      {several && available.some((item) => !selected.includes(item.id) && count + cardIdsOf(item).length > DECK_LIMIT) &&
        <p role="status">Mỗi phiên luyện tối đa {DECK_LIMIT} từ.</p>}
    </section>
  );
}
