import { BookOpen, Check, ChevronRight, GraduationCap, Languages, Layers } from "lucide-react";
import { placeOf, type Summary, type Track } from "@/lib/study/types";

export function Badge({ track }: { track: Track }) {
  const Icon = { TOEIC: Layers, IELTS: GraduationCap, HSK: Languages }[track as string] ?? BookOpen;
  return (
    <span className={"sh-icon " + (track === "Kiến thức" ? "knowledge" : track)}>
      <Icon size={22} />
    </span>
  );
}

/** Lessons as rows. A press opens one. */
export function LessonList({ lessons, completed, open }: {
  lessons: Summary[];
  completed: Set<string>;
  open: (item: Summary) => void;
}) {
  return (
    <div className="sh-list">
      {lessons.map((i) => (
        <button key={i.id} className="sh-row" onClick={() => open(i)}>
          <Badge track={i.track} />
          <span>
            <strong>{i.title}</strong>
            <small>
              {i.color && <i className="sh-subject-color" style={{ backgroundColor: i.color }} />}
              {placeOf(i)}
              {i.keyword && i.keyword !== i.title && " · " + i.keyword}
              {i.draft && " · Bản nháp"}
            </small>
          </span>
          {completed.has(i.id) ? (
            <span className="sh-finished">
              <Check size={16} /> Đã học
            </span>
          ) : (
            <small className="sh-time">{i.minutes} phút</small>
          )}
          <ChevronRight size={18} />
        </button>
      ))}
    </div>
  );
}
