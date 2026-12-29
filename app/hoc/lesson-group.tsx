import { useEffect, useState } from "react";
import { groupFor, type TypingGroup } from "@/lib/study/typing-groups";
import type { Dashboard, Summary, Receipt } from "@/lib/study/types";
import { loadGroup, type Deck } from "./practice";
import type { Runs } from "./route-state";
import TopicDetail from "./topic-detail";

type Props = {
  data: Dashboard;
  save: (r: Receipt) => void;
  refresh: () => void;
  back: () => void;
  runs: Runs;
};

/** The words of one topic, fetched when its address is opened. */
export function TopicScreen({ group: asked, back, backName, read, ...props }: Props & {
  group?: TypingGroup;
  backName: string;
  read?: () => void;
}) {
  // As it was when it opened. What is learned here does not take a word away.
  const [group] = useState(asked);
  const [deck, setDeck] = useState<Deck>();
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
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
  }, [group, tries]);
  if (!group || !deck)
    return (
      <section className="sh-box">
        <button className="sh-back" onClick={back}>
          {backName}
        </button>
        {!group ? <p role="status">Không tìm thấy nhóm từ này.</p>
          : error ? (
            <>
              <p role="alert">{error}</p>
              <button className="sh-search" onClick={() => { setError(""); setTries(tries + 1); }}>Thử lại</button>
            </>
          ) : <p role="status">Đang mở nhóm từ…</p>}
      </section>
    );
  return <TopicDetail item={group} deck={deck} back={back} backName={backName} read={read} {...props} />;
}

export default function LessonGroup({ source, ...props }: Props & { source: Summary }) {
  return <TopicScreen group={groupFor(props.data.items, source)} backName="Về bài học" {...props} />;
}
