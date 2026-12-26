import { useState } from "react";
import { Download } from "lucide-react";
import type { DraftReport } from "@/lib/study/draft";
import Text from "./markdown";
import { saveFile } from "./notebook";
import { request } from "./request";

// Text the owner wrote or pasted. It lives in this form only until it is saved as a file.
export default function Drafts() {
  const [text, setText] = useState("");
  const [report, setReport] = useState<DraftReport>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function check() {
    setBusy(true);
    setError("");
    try {
      setReport(await request<DraftReport>("?draft=1", { text }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa kiểm được.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="sh-heading">
        <h1>Bản nháp</h1>
      </div>
      <p>
        Dán một tệp bài theo chuẩn v1, kể cả khi có công cụ khác gợi ý. Máy chỉ
        kiểm định dạng. Bài không được lưu hay công bố từ đây, bạn duyệt nội dung
        rồi tự đưa tệp vào kho Git.
      </p>
      <form
        className="sh-box sh-form"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <label>
          Markdown có phần đầu YAML
          <textarea
            className="sh-input"
            rows={12}
            required
            maxLength={260000}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setReport(undefined);
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="sh-start">
          <button className="sh-primary" disabled={busy}>
            {busy ? "Đang kiểm…" : "Kiểm tra"}
          </button>
          {text && (
            <button
              type="button"
              className="sh-link"
              onClick={() => {
                setText("");
                setReport(undefined);
              }}
            >
              Từ chối và xóa
            </button>
          )}
        </div>
      </form>
      {report && (
        <section className="sh-box sh-gap">
          <h2>
            {report.problems.length
              ? `${report.problems.length} chỗ cần sửa`
              : "Đúng định dạng, vẫn là bản nháp"}
          </h2>
          <ul className="sh-changes">
            {report.problems.map((p, i) => (
              <li key={i}>
                <strong>{p.code}</strong> {p.field && p.field + " · "}
                {p.hint}
              </li>
            ))}
          </ul>
          {!report.problems.length && (
            <button
              className="sh-search"
              onClick={() => saveFile(report.id + ".md", text)}
            >
              <Download size={16} /> Tải tệp .md
            </button>
          )}
          {report.body && (
            <article className="sh-reading">
              <Text>{report.body}</Text>
            </article>
          )}
        </section>
      )}
    </>
  );
}
