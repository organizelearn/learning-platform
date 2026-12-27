import { ExternalLink } from "lucide-react";
import { coverage } from "@/lib/study/coverage";
import type { Summary } from "@/lib/study/types";

const CONTENT = "https://github.com/organizelearn/kowledge-base/blob/main/";
/** Which exercises the lessons have data for, and where to start writing the ones they lack. */
export function CoverageTable({ items }: { items: Summary[] }) {
  if (!items.length) return null;
  const rows = coverage(items);
  const empty = rows.filter((r) => !r.have).length;
  return (
    <details className="sh-box sh-gap sh-fold">
      <summary>Dữ liệu cho từng dạng bài{empty > 0 && `: ${empty} dạng chưa có`}</summary>
      <p>Tính trên {items.length} bài trong phạm vi đã chọn. Bộ bạn tự tạo thì bổ sung ở Bộ bài của tôi.</p>
      <div className="sh-scroll" tabIndex={0} role="region" aria-label="Dữ liệu cho từng dạng bài">
        <table className="sh-coverage">
          <thead>
            <tr><th scope="col">Dạng bài</th><th scope="col">Đang có</th><th scope="col">Còn thiếu</th><th scope="col">Mẫu soạn</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-empty={!r.have || undefined}>
                <th scope="row">{r.name}</th>
                <td>{r.have ? `${r.have} ${r.unit}` : "Chưa có"}</td>
                <td>{r.lacking ? `${r.lacking} ${r.of}` : "Đủ"}</td>
                <td>
                  <a className="sh-link" href={CONTENT + r.template} target="_blank" rel="noreferrer" aria-label={"Mẫu soạn cho " + r.name}>
                    {r.template.split("/").at(-1)} <ExternalLink size={13} aria-hidden />
                  </a>
                  {r.field && <small>{r.field}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
