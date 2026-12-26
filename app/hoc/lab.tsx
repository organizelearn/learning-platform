import { useState } from "react";
import type { Lab, Lesson, Receipt } from "@/lib/study/types";
import { stamp } from "./device";
import { useSubmit } from "./use-submit";

// Self-checked. Every try is kept, and only a try with every check ticked passes.
export default function LabRun({
  lab,
  lesson,
  digest,
  events,
  save,
}: {
  lab: Lab;
  lesson: Lesson;
  digest: string;
  events: Receipt[];
  save: (r: Receipt) => void;
}) {
  const empty = () => lab.checks.map(() => false);
  const [checks, setChecks] = useState(empty);
  const [note, setNote] = useState("");
  const { pending, busy, error, send } = useSubmit((r) => {
    save(r);
    setChecks(empty());
    setNote("");
  });
  const tries = events.filter((e) => e.lab?.id === lab.id);
  return (
    <>
      <h2>{lab.title}</h2>
      <small>{lab.minutes} phút gợi ý</small>
      <ol className="sh-changes">
        {lab.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <strong>Tự kiểm</strong>
      <fieldset className="sh-plan sh-checks" disabled={busy || !!pending}>
        {lab.checks.map((c, i) => (
          <label key={i}>
            <input
              type="checkbox"
              checked={checks[i]}
              onChange={(e) =>
                setChecks(checks.map((x, j) => (j === i ? e.target.checked : x)))
              }
            />{" "}
            {c}
          </label>
        ))}
        <label>
          Ghi chú
          <textarea
            className="sh-input"
            rows={2}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button
        className="sh-primary"
        disabled={busy}
        onClick={() =>
          send({
            topicId: lesson.item.id,
            digest,
            kind: "lab",
            lab: {
              id: lab.id,
              checks,
              ...(note.trim() ? { note: note.trim() } : {}),
            },
          })
        }
      >
        {busy ? "Đang lưu…" : pending ? "Gửi lại" : "Lưu lần thử"}
      </button>
      {tries.length > 0 && (
        <ul className="sh-changes">
          {tries.slice(0, 5).map((t) => (
            <li key={t.id}>
              {stamp(t.at)} · {t.lab!.checks.filter(Boolean).length}/
              {t.lab!.checks.length} mục ·{" "}
              {t.lab!.checks.every(Boolean) ? "Đạt" : "Chưa đạt"}
              {t.lab!.note && ` · ${t.lab!.note}`}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
