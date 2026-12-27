import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { DECK_LIMIT } from "@/lib/study/deck";
import { searchLessons } from "@/lib/study/search";
import { cardIdsOf, langOf, type Summary } from "@/lib/study/types";

const course = (item: Summary) => item.track + " " + item.level;

export default function TopicPicker({
  topics,
  loading,
  start,
}: {
  topics: Summary[];
  loading: boolean;
  start: (topics: Summary[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = topics.filter((item) => selected.includes(item.id));
  const count = chosen.reduce((sum, item) => sum + cardIdsOf(item).length, 0);
  const lang = chosen.length ? langOf(chosen[0].track) : undefined;
  const available = topics.filter((item) => !lang || langOf(item.track) === lang);
  const groups = [...new Set(available.map(course))];
  const matches = searchLessons(available.filter((item) => !group || course(item) === group), { query });

  return (
    <section className="sh-box sh-form">
      <h2>Học theo chủ đề</h2>
      <p>Chọn một hoặc nhiều chủ đề cùng ngôn ngữ. Gõ theo mẫu trước, sau đó nhìn nghĩa và tự gõ lại.</p>
      <div className="sh-fields">
        <label>
          Tìm chủ đề
          <input className="sh-input" type="search" value={query}
            placeholder="Tên chủ đề hoặc từ vựng"
            onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          Chương trình
          <select className="sh-input" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Tất cả</option>
            {groups.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="sh-topic-grid" role="group" aria-label="Chủ đề">
        {matches.map((item) => {
          const checked = selected.includes(item.id);
          const size = cardIdsOf(item).length;
          return (
            <button key={item.id} aria-pressed={checked}
              disabled={loading || (!checked && count + size > DECK_LIMIT)}
              onClick={() => setSelected(checked
                ? selected.filter((id) => id !== item.id)
                : [...selected, item.id])}>
              <span>
                <strong>{item.title}</strong>
                <small>{course(item)} · {size} từ</small>
              </span>
              {checked && <Check size={18} />}
            </button>
          );
        })}
      </div>
      {!matches.length && <p role="status">Không tìm thấy chủ đề. Hãy thử từ khóa hoặc chương trình khác.</p>}
      <div className="sh-start">
        <button className="sh-primary" disabled={loading || !count} onClick={() => start(chosen)}>
          {loading ? "Đang mở…" : count ? `Bắt đầu ${count} từ` : "Bắt đầu luyện gõ"}
          <ArrowRight size={16} />
        </button>
        {count > 0 && (
          <button className="sh-link" disabled={loading} onClick={() => setSelected([])}>
            Bỏ chọn {chosen.length} chủ đề
          </button>
        )}
      </div>
      {available.some((item) => !selected.includes(item.id) && count + cardIdsOf(item).length > DECK_LIMIT) &&
        <p role="status">Mỗi phiên luyện tối đa {DECK_LIMIT} từ.</p>}
    </section>
  );
}
