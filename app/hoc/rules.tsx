import { useState } from "react";
import type { PersonalInput } from "@/lib/study/personal-store";
import { shortDay } from "@/lib/study/plan";
import type { DeckItem } from "@/lib/study/review";
import { algorithmNames, applyAnswer, type Algorithm, type Rules } from "@/lib/study/srs";
import { toSrs } from "@/lib/study/review";
import type { Dashboard } from "@/lib/study/types";
import { isChinese } from "@/lib/study/types";
import { useSubmit } from "./use-submit";

// The due date after one ordinary right answer on the day the card is due.
function after(entry: DeckItem, algorithm: Algorithm, today: string) {
  const { state } = entry;
  if (!state) return undefined;
  const srs = toSrs(state);
  const day = state.dueOn > today ? state.dueOn : today;
  if (algorithm === "leitner" || algorithm === "fsrs")
    return applyAnswer(srs, { correct: true, hinted: false }, day, day, algorithm).dueOn;
  const box = Math.min(5, srs.box + 1);
  return applyAnswer({ ...srs, box: box - 1 || 1 }, { correct: true, hinted: false }, day, day, "leitner").dueOn;
}

// Shows what would change first. Closing without confirming leaves every card as it is.
export default function RulesPanel({
  data,
  cards,
  refresh,
}: {
  data: Dashboard;
  cards: DeckItem[];
  refresh: () => void;
}) {
  const [algorithm, setAlgorithm] = useState<"streak" | "leitner" | "fsrs">("fsrs");
  const [scope, setScope] = useState("keep");
  const [preview, setPreview] = useState(false);
  const { pending, busy, error, send } = useSubmit<
    PersonalInput,
    { version: number; rules: Rules }
  >(() => {
    setPreview(false);
    refresh();
  }, "?my");
  const current = (d: DeckItem): Algorithm => d.state?.algorithm ?? "streak";
  const count = (a: Algorithm) => cards.filter((d) => current(d) === a).length;
  const scopes = [
    ...(count("keep") ? [["keep", `Thẻ chuyển từ app cũ (${count("keep")})`]] : []),
    ["en", "Mọi thẻ tiếng Anh"],
    ["zh", "Mọi thẻ tiếng Trung"],
    ["all", "Tất cả thẻ"],
  ];
  const usable = scopes.some(([id]) => id === scope) ? scope : "all";
  const chosen = cards.filter(
    (d) =>
      current(d) !== algorithm &&
      (usable === "all" ||
        (usable === "keep"
          ? current(d) === "keep"
          : isChinese(d.item.track) === (usable === "zh"))),
  );
  return (
    <details className="sh-box sh-gap">
      <summary>Cách tính lịch ôn</summary>
      <p>
        {(["streak", "leitner", "fsrs", "keep"] as const)
          .filter(count)
          .map((a) => `${algorithmNames[a]}: ${count(a)} thẻ`)
          .join(" · ")}
        . Mỗi thẻ chỉ theo một cách. Cách “Gõ” lấy lần gõ đầu trong phiên luyện,
        đúng trước hạn không kéo dài lịch.
      </p>
      <div className="sh-fields">
        <label>
          Áp dụng cho
          <select
            className="sh-input"
            value={usable}
            disabled={busy || !!pending}
            onChange={(e) => {
              setScope(e.target.value);
              setPreview(false);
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
          Cách tính mới
          <select
            className="sh-input"
            value={algorithm}
            disabled={busy || !!pending}
            onChange={(e) => {
              setAlgorithm(e.target.value as typeof algorithm);
              setPreview(false);
            }}
          >
            {(["streak", "leitner", "fsrs"] as const).map((a) => (
              <option key={a} value={a}>
                {algorithmNames[a]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {preview && (
        <>
          <p>
            {chosen.length} thẻ đổi cách tính. Hạn hiện tại giữ nguyên, khoảng sau
            lần đúng kế tiếp thay đổi như sau.
          </p>
          <ul className="sh-changes">
            {chosen.slice(0, 12).map((d) => {
              const old = after(d, current(d) === "keep" ? "keep" : current(d), data.today);
              const next = after(d, algorithm, data.today);
              return (
                <li key={d.item.cardId}>
                  <strong>{d.item.keyword}</strong>{" "}
                  {d.state
                    ? `hạn ${shortDay(d.state.dueOn)}, lần sau ${current(d) === "keep" ? "chưa tính" : shortDay(old!)} → ${shortDay(next!)}`
                    : "thẻ mới, chưa có hạn"}
                </li>
              );
            })}
            {chosen.length > 12 && <li>và {chosen.length - 12} thẻ nữa</li>}
          </ul>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        {preview ? (
          <>
            <button
              className="sh-primary"
              disabled={busy || (!pending && !chosen.length)}
              onClick={() =>
                void send({
                  op: "rules",
                  baseVersion: data.rulesVersion,
                  algorithm,
                  cards: chosen.map((d) => d.item.cardId!),
                })
              }
            >
              {busy ? "Đang lưu…" : pending ? "Gửi lại" : `Đổi ${chosen.length} thẻ`}
            </button>
            <button className="sh-search" disabled={busy} onClick={() => setPreview(false)}>
              Hủy
            </button>
          </>
        ) : (
          <button className="sh-search" disabled={!chosen.length} onClick={() => setPreview(true)}>
            Xem chênh lệch
          </button>
        )}
        {!preview && data.rulesVersion > 0 && (
          <button
            className="sh-link"
            disabled={busy}
            onClick={() => void send({ op: "undo-rules", baseVersion: data.rulesVersion })}
          >
            Trở lại lần đổi trước
          </button>
        )}
      </div>
    </details>
  );
}
