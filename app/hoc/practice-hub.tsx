import { useState } from "react";
import { ArrowRight, Gamepad2, Shuffle, Timer } from "lucide-react";
import { buildDeck } from "@/lib/study/review";
import { cardItems, langOf, type Dashboard, type Lang, type Lesson, type Receipt, type Summary } from "@/lib/study/types";
import Game from "./game";
import SentenceOrder from "./order";
import Practice, { langNames } from "./practice";
import { request } from "./request";
import Review from "./review";
import type { PracticeTab, RouteState } from "./route-state";
import Skills, { CardRun, SpeedRun } from "./skills";

type Props = {
  data: Dashboard;
  save: (r: Receipt) => void;
  refresh: () => void;
  open: (item: Summary, order?: boolean) => void;
  go: (to: RouteState) => void;
  // Finished lessons with sentences to put together.
  sentences: Summary[];
};
const tabs: [PracticeTab, string][] = [
  ["due", "Ôn đến hạn"],
  ["skills", "Theo kỹ năng"],
  ["more", "Tự chọn & Trò chơi"],
];

type Run =
  | { kind: "order"; lesson: Lesson; digest: string }
  | { kind: "pairs" }
  | { kind: "speed"; lang: "en" | "zh" }
  | { kind: "cards"; lang: Lang; ids: string[] };

function More({ data, save, refresh, go, sentences }: Props) {
  const [run, setRun] = useState<Run>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { events, settings, game } = data;
  const close = () => {
    setRun(undefined);
    refresh();
    window.scrollTo(0, 0);
  };
  async function order(item: Summary) {
    setLoading(true);
    setError("");
    try {
      const { lesson, digest } = await request<{ lesson: Lesson; digest: string }>("?topic=" + encodeURIComponent(item.id));
      setRun({ kind: "order", lesson, digest });
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể mở bài.");
    } finally {
      setLoading(false);
    }
  }
  if (run?.kind === "order")
    return (
      <SentenceOrder key={run.lesson.item.id} lesson={run.lesson} digest={run.digest} lessons={sentences} events={events}
        save={save} change={(item) => void order(item)} exit={close} exitName="Về Tự chọn" />
    );
  if (run?.kind === "pairs") return <Game data={data} refresh={refresh} back={close} />;
  if (run?.kind === "speed")
    return (
      <SpeedRun lang={run.lang} data={data} refresh={refresh} back={close} backName="Về Tự chọn"
        again={(ids) => setRun({ kind: "cards", lang: run.lang, ids })} />
    );
  if (run?.kind === "cards")
    return <CardRun run={{ mode: "recall", lang: run.lang, ids: run.ids }} data={data} save={save} exit={close} backName="Về Tự chọn" />;

  const { due, fresh, later } = buildDeck(cardItems(data), events, data.today, data.timezone, data.rules);
  const cards = [...due, ...fresh, ...later];
  const spoken = new Set(cards.map((d) => langOf(d.item.track)));
  // The lesson of the last sentence, then the last lesson, then any.
  const recent = [events.find((e) => e.passage?.task === "order")?.topicId, events[0]?.topicId];
  const next = recent.flatMap((id) => sentences.find((i) => i.id === id) ?? [])[0] ?? sentences[0];
  return (
    <Practice data={data} save={save} refresh={refresh} browse={() => go({ view: "library", tab: "lessons" })}>
      {error && <p role="alert">{error}</p>}
      <div className="sh-cards">
        {next && (
          <button className="sh-due" disabled={loading} onClick={() => void order(next)}>
            <Shuffle size={19} />
            <span>
              <strong>Xếp câu</strong>
              <small>{next.track} · {next.title}</small>
            </span>
            <ArrowRight size={18} />
          </button>
        )}
        {settings.games && cards.length > 1 && (
          <button className="sh-due" onClick={() => setRun({ kind: "pairs" })}>
            <Gamepad2 size={19} />
            <span>
              <strong>Chơi ghép cặp</strong>
              <small>{game.xp} điểm chơi</small>
            </span>
            <ArrowRight size={18} />
          </button>
        )}
        {settings.games && (["en", "zh"] as const).filter((l) => spoken.has(l)).map((lang) => (
          <button key={lang} className="sh-due" onClick={() => setRun({ kind: "speed", lang })}>
            <Timer size={19} />
            <span>
              <strong>Thử thách tốc độ</strong>
              <small>{langNames[lang]} · 60 giây chép từ</small>
            </span>
            <ArrowRight size={18} />
          </button>
        ))}
      </div>
      {!settings.games && (
        <section className="sh-box sh-gap" aria-label="Trò chơi">
          <p>Ghép cặp và thử thách tốc độ đang tắt. Điểm chơi tách khỏi kết quả học.</p>
          <button className="sh-search" onClick={() => go({ view: "settings", tab: "learning" })}>
            <Gamepad2 size={16} /> Bật trò chơi trong Cài đặt
          </button>
        </section>
      )}
    </Practice>
  );
}

export default function PracticeHub({ tab, ...props }: Props & { tab: PracticeTab }) {
  const { data, save, refresh, open, go } = props;
  return (
    <>
      <div className="sh-choicebar" role="group" aria-label="Phần luyện tập">
        {tabs.map(([id, name]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => go({ view: "practice", tab: id })}>{name}</button>
        ))}
      </div>
      {tab === "due" && <Review data={data} save={save} refresh={refresh} go={go} />}
      {tab === "skills" && <Skills data={data} save={save} refresh={refresh} open={open} go={go} />}
      {tab === "more" && <More {...props} />}
    </>
  );
}
