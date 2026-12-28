import type { Dashboard, Receipt, Summary } from "@/lib/study/types";
import Practice from "./practice";
import Review from "./review";
import type { Paging, PracticeTab, RouteState, Runs } from "./route-state";
import Skills from "./skills";

type Props = {
  tab: PracticeTab;
  paging: Paging;
  data: Dashboard;
  save: (r: Receipt) => void;
  refresh: () => void;
  open: (item: Summary, order?: boolean) => void;
  go: (to: RouteState) => void;
  runs: Runs;
  // The topic whose words are open under typing.
  topic?: string;
  pick: (topic: string) => void;
  leave: () => void;
};
const tabs: [PracticeTab, string][] = [
  ["due", "Ôn thẻ"],
  ["typing", "Luyện gõ"],
  ["skills", "Kỹ năng & Trò chơi"],
];

export default function PracticeHub({ tab, paging, data, save, refresh, open, go, runs, topic, pick, leave }: Props) {
  return (
    <>
      <div className="sh-choicebar" role="group" aria-label="Phần luyện tập">
        {tabs.map(([id, name]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => go({ view: "practice", tab: id })}>{name}</button>
        ))}
      </div>
      {tab === "due" && <Review data={data} save={save} refresh={refresh} go={go} paging={paging} runs={runs} />}
      {tab === "typing" && (
        <Practice data={data} save={save} refresh={refresh} paging={paging} read={(item) => open(item)}
          runs={runs} topic={topic} pick={pick} leave={leave}
          browse={() => go({ view: "library", tab: "lessons" })}
          packs={() => go({ view: "library", tab: "packs" })} />
      )}
      {tab === "skills" && <Skills data={data} save={save} refresh={refresh} open={open} go={go} runs={runs} />}
    </>
  );
}
