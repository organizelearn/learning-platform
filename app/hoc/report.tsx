import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { weeklyReport } from "@/lib/study/analytics/series";
import {
  buildReport,
  percent,
  periodStart,
  readiness,
  scopeTopics,
  type Ratio,
} from "@/lib/study/report";
import { shortDay, titles } from "@/lib/study/plan";
import { langOfCards } from "@/lib/study/skills";
import type { Dashboard, Receipt, Summary } from "@/lib/study/types";
import { Pager } from "@/components/pager";
import { paged } from "@/lib/paging";
import { AnalyticsCharts } from "./charts";
import { CoverageTable } from "./coverage";
import { Heatmap16 } from "./heatmap";
import { MistakeAnalysis } from "./mistake-analysis";
import type { Runs } from "./route-state";
import { CardRun } from "./skills";
import { useRun } from "./use-run";
import { WeeklySummary } from "./weekly-summary";

const periods = [
  [7, "7 ngày"],
  [30, "30 ngày"],
  [90, "90 ngày"],
  [0, "Từ đầu"],
] as const;
const labNames = {
  none: "Chưa thử",
  failed: "Chưa đạt",
  passed: "Đạt",
};

/** A short list inside a report. Its page is not worth an address. */
function PagedList({ ids, label, children }: { ids: string[]; label: string; children: (id: string) => React.ReactNode }) {
  const [page, setPage] = useState(1);
  const at = paged(ids, page, 10);
  return (
    <>
      <ul className="sh-list sh-rows">{at.rows.map(children)}</ul>
      <Pager at={at} label={label} onPage={setPage} />
    </>
  );
}

function Axis({
  name,
  ratio,
  unit,
  note,
}: {
  name: string;
  ratio: Ratio;
  unit: string;
  note?: string;
}) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{percent(ratio) ?? "Chưa có dữ liệu"}</dd>
      <small>
        {ratio.total > 0 && `${ratio.value}/${ratio.total} ${unit}`}
        {ratio.total > 0 && note && " · "}
        {note}
      </small>
    </div>
  );
}

export default function ReportView({
  data,
  open,
  commit,
  save,
  refresh,
  runs: exercise,
}: {
  data: Dashboard;
  open: (item: Summary) => void;
  // Puts topics into a draft of the path. Nothing changes before the owner confirms there.
  commit: (topics: string[]) => void;
  save?: (r: Receipt) => void;
  refresh?: () => void;
  runs: Runs;
}) {
  const [mistakeIds, setMistakeIds, close] = useRun<string[]>(exercise);
  const thisWeek = useMemo(() => weeklyReport(data, 0), [data]);
  const goals = data.plan?.plan.goals ?? [];
  const exams = data.exams.filter((e) => !e.value.archived);
  const tracks = [...new Set(data.items.map((i) => i.track))];
  const scopes = [
    ...(data.plan?.plan.steps.length ? [["all", "Mọi mục tiêu"]] : []),
    ...goals.map((g) => ["goal:" + g.id, "Mục tiêu · " + g.name]),
    ...exams.map((e) => [
      "exam:" + e.key,
      `Đề cương · ${e.value.name} (bản ${e.version})`,
    ]),
    ...tracks.map((t) => ["track:" + t, "Cả chương trình · " + t]),
  ];
  const [chosen, setScope] = useState("");
  const scope = scopes.some(([id]) => id === chosen) ? chosen : scopes[0][0];
  const [days, setDays] = useState(30);
  const [picked, setPicked] = useState<string[]>([]);
  const topics = scopeTopics(data, scope);
  const report = buildReport(
    data,
    topics,
    periodStart(data.today, days),
    data.today,
  );
  const title = titles(data.items);
  const linked = exams.filter(
    (e) =>
      scope === "exam:" + e.key || scope === "goal:" + (e.value.goalId ?? "-"),
  );
  const runs = data.runs.filter(
    (r) => r.finishedAt && linked.some((e) => e.key === r.examKey),
  );
  const list = (ids: string[], label: string) => (
    <PagedList key={scope + label} ids={ids} label={label}>
      {(id) => {
        const item = data.items.find((i) => i.id === id);
        return (
          <li key={id}>
            <input
              type="checkbox"
              aria-label={"Chọn " + title(id)}
              checked={picked.includes(id)}
              onChange={(e) =>
                setPicked(
                  e.target.checked
                    ? [...picked, id]
                    : picked.filter((x) => x !== id),
                )
              }
            />
            <span>
              <button className="sh-link" onClick={() => item && open(item)}>
                {title(id)}
              </button>
              <small>
                {item?.track} {item?.level} · {item?.minutes} phút
              </small>
            </span>
          </li>
        );
      }}
    </PagedList>
  );
  if (mistakeIds && save) {
    const run = langOfCards(data, mistakeIds);
    return (
      <>
        {!!run?.left && (
          <small role="status">Còn {run.left} thẻ ở ngôn ngữ khác, luyện riêng sau phiên này.</small>
        )}
        <CardRun
          run={{ mode: "recall", lang: run?.lang ?? "en", ids: run?.ids ?? mistakeIds }}
          data={data}
          save={save}
          backName="Về Tiến độ"
          exit={() => {
            close();
            refresh?.();
          }}
        />
      </>
    );
  }
  return (
    <>
      <div className="sh-fields sh-scope">
        <label>
          Phạm vi
          <select
            className="sh-input"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              setPicked([]);
            }}
          >
            {scopes.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Khoảng ngày
          <select
            className="sh-input"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {periods.map(([n, name]) => (
              <option key={n} value={n}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        Tính đến {shortDay(data.today)}, {report.days} ngày có học trong khoảng
        đã chọn.
        {report.waiting > 0 &&
          ` ${report.waiting} lượt chờ gửi chưa tính vào đây.`}
      </p>
      <section className="sh-box" aria-label="Kết quả từng trục">
        <dl className="sh-facts sh-axes">
          <Axis name="Độ phủ" ratio={report.coverage} unit="bài đã học" />
          <Axis
            name="Ghi nhớ"
            ratio={report.recall}
            unit="lượt nhớ, tự chấm"
            note={
              report.recall.overdue
                ? `${report.recall.overdue} thẻ quá hạn`
                : undefined
            }
          />
          <Axis
            name="Trắc nghiệm lần đầu"
            ratio={report.quizFirst}
            unit="câu đúng"
          />
          <Axis
            name="Trắc nghiệm làm lại"
            ratio={report.quizAgain}
            unit="câu đúng"
          />
          <Axis
            name="Gõ đúng lần đầu"
            ratio={report.typing}
            unit="thẻ trong phiên gõ"
          />
          <Axis
            name="Thực hành"
            ratio={report.lab}
            unit="bài tự kiểm đạt"
            note={
              report.labs.length && !report.lab.total
                ? `${report.labs.length} bài chưa thử`
                : undefined
            }
          />
          <div>
            <dt>Thi thử</dt>
            <dd>
              {typeof runs[0]?.score === "number"
                ? runs[0].score + "%"
                : "Chưa có dữ liệu"}
            </dd>
            <small>
              {runs[0] &&
                `lượt gần nhất, đề cương bản ${runs[0].examVersion}, ${runs.length} lượt`}
            </small>
          </div>
        </dl>
      </section>
      {linked.map((e) => {
        const signs = readiness(data, e);
        return (
          <div className="sh-feedback" key={e.key}>
            <strong>{e.value.name}</strong>
            {signs.theory && <p>Lý thuyết: {signs.theory}.</p>}
            {signs.practical && <p>Thực hành: {signs.practical}.</p>}
            <small>
              Đây là số liệu học của bạn, không phải khả năng đậu.
              {e.value.passMark &&
                ` Mức đạt lấy từ: ${e.value.passMark.source}.`}
            </small>
          </div>
        );
      })}
      {data.events.length > 0 && (
        <>
          <WeeklySummary report={thisWeek} />
          <MistakeAnalysis
            data={data}
            onPracticeCards={save ? (ids) => setMistakeIds(ids) : undefined}
          />
          <Heatmap16 data={data} />
          <AnalyticsCharts data={data} />
        </>
      )}
      <CoverageTable items={data.items.filter((i) => topics.includes(i.id))} />
      {report.labs.length > 0 && (
        <details className="sh-box sh-gap">
          <summary>Bài thực hành: {report.labs.length}</summary>
          <ul className="sh-changes">
            {report.labs.map((l) => (
              <li key={l.id}>
                {l.title} · {labNames[l.status]}
              </li>
            ))}
          </ul>
        </details>
      )}
      {report.outdated.length > 0 && (
        <>
          <div className="sh-section">
            <h2>Đã học bản cũ, nên xem lại</h2>
          </div>
          {list(report.outdated, "Các trang bài cần học lại")}
        </>
      )}
      {report.missing.length > 0 && (
        <details className="sh-box sh-gap sh-fold">
          <summary>Chưa học: {report.missing.length} bài</summary>
          {list(report.missing, "Các trang bài chưa học")}
        </details>
      )}
      {picked.length > 0 && (
        <button className="sh-primary" onClick={() => commit(picked)}>
          <CalendarPlus size={16} /> Đưa {picked.length} bài vào hôm nay
        </button>
      )}
    </>
  );
}
