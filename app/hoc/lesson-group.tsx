import { useEffect, useState } from "react";
import { groupFor } from "@/lib/study/typing-groups";
import type { Dashboard, Summary, Receipt } from "@/lib/study/types";
import { loadGroup, type Deck } from "./practice";
import TopicDetail from "./topic-detail";

export default function LessonGroup({
  data,
  source,
  save,
  refresh,
  back,
}: {
  data: Dashboard;
  source: Summary;
  save: (r: Receipt) => void;
  refresh: () => void;
  back: () => void;
}) {
  const [group] = useState(() => groupFor(data.items, source));
  const [deck, setDeck] = useState<Deck>();
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    if (group)
      loadGroup(group).then(
        (d) => {
          if (live) setDeck(d);
        },
        (e) => {
          if (live) setError(e.message);
        },
      );
    return () => {
      live = false;
    };
  }, [group]);
  if (!group || !deck)
    return (
      <section className="sh-box">
        <button className="sh-back" onClick={back}>
          Về bài học
        </button>
        <p role="status">{!group ? "Bài này chưa có nhóm từ." : error || "Đang mở nhóm từ…"}</p>
      </section>
    );
  return (
    <TopicDetail
      item={group}
      deck={deck}
      data={data}
      save={save}
      refresh={refresh}
      back={back}
      backName="Về bài học"
    />
  );
}
