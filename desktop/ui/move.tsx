import { useCallback, useEffect, useState } from "react";
import { CloudDownload, RefreshCw, ShieldCheck, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { humanSize } from "@/lib/detect";
import { attempt, call, type Open } from "./bridge";

type Row = {
  id: string; title: string; type: string; kind: string; bytes: number; to?: string; renamed?: boolean; trashed?: boolean; archived?: boolean;
  state: "new" | "placing" | "failed" | "ok" | "missing" | "wrong" | "changed" | "lost" | "partial"; message?: string; digest: string;
  parts?: { object: string; thumb: string; row: string };
};
type Plan = { rows: Row[]; cleaned: number; elsewhere: number; free?: number; db?: { used: number; limit: number }; lastBackup?: string };

const labels: Record<Row["state"], string> = {
  new: "Chưa chuyển", placing: "Bị ngắt", failed: "Bị ngắt", ok: "Đã kiểm tra đủ", missing: "Thiếu", wrong: "Sai lệch", changed: "Đã thay đổi", lost: "Thiếu trên máy", partial: "Mới dọn một phần",
};
const working = { move: "Đang chuyển", check: "Đang đối chiếu", clean: "Đang dọn" };
const part = (p: string) => ({ gone: "đã xóa", failed: "lỗi", kept: "còn", none: "không có" })[p] ?? p;
const sum = (rows: Row[]) => rows.reduce((n, r) => n + r.bytes, 0);

export default function Move({ state }: { state: Open }) {
  const [plan, setPlan] = useState<Plan>();
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"" | Row["state"]>("");
  const running = state.move?.running;
  const revision = state.move?.revision ?? 0;
  const look = useCallback(async (name: "plan" | "list") => {
    const next = await attempt(() => call<Plan>("move." + name));
    if (next) setPlan(next);
  }, []);
  // The rows follow the work, a few times a second at most.
  const known = !!plan;
  useEffect(() => {
    if (!known) return;
    const timer = setTimeout(() => void look("list"), 400);
    return () => clearTimeout(timer);
  }, [revision, known, look]);
  const run = async (name: "start" | "check" | "clean", ...args: unknown[]) => {
    const ok = await attempt(async () => (await call("move." + name, ...args), true));
    await look("list");
    return ok;
  };
  const rows = plan?.rows ?? [];
  // A file that was missing may have been uploaded again.
  const todo = rows.filter((r) => r.state !== "ok" && r.state !== "partial");
  const ready = rows.filter((r) => r.state === "ok" || r.state === "partial");
  const need = sum(todo.filter((r) => r.state !== "changed" && r.state !== "missing"));
  const tight = plan?.free !== undefined && need > plan.free;
  const states = [...new Set(rows.map((r) => r.state))];
  return (
    <main className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
      <div className="mx-auto grid max-w-5xl gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-section">Chuyển thư viện từ máy chủ</h1>
          <Button variant={plan ? "outline" : "default"} disabled={loading || !!running} onClick={async () => { setLoading(true); await look("plan"); setLoading(false); }}>
            <RefreshCw className={loading ? "animate-spin" : ""} /> {plan ? "Xem lại danh sách" : "Xem danh sách"}
          </Button>
          {plan && !running && (
            <>
              <Button disabled={!todo.length || tight} onClick={() => void run("start")}><CloudDownload /> Chuyển {todo.length} mục</Button>
              <Button variant="outline" disabled={!rows.some((r) => ["ok", "changed", "lost", "partial"].includes(r.state))} onClick={() => void run("check")}><ShieldCheck /> Đối chiếu lại</Button>
              <Button variant="outline" disabled={!ready.length} onClick={() => { setTyped(""); setAsking(true); }}><Trash2 /> Dọn trên máy chủ</Button>
            </>
          )}
          {running && <Button variant="outline" onClick={() => attempt(() => call("move.stop"))}><Square /> Dừng</Button>}
        </div>
        {running && <p role="status" className="rounded-lg bg-accent px-3 py-2">{working[running.name]} {running.done}/{running.total}…</p>}
        {!plan ? (
          <p className="max-w-2xl">Chép tệp, ghi chú, nhãn, bộ sưu tập và Canvas từ thư viện cũ về thư mục này. Bộ bài và lịch sử học vẫn ở máy chủ. Danh sách cho xem trước tên tệp. Máy chủ chỉ bị dọn khi bạn xác nhận sau khi đã đối chiếu.</p>
        ) : !rows.length ? (
          <p role="status" className="rounded-xl border border-dashed p-10 text-center">Thư viện cũ trên máy chủ đã trống.{plan.cleaned > 0 && ` Đã dọn ${plan.cleaned} mục.`}</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([
                ["Đã kiểm tra đủ", `${ready.length}/${rows.length} mục`],
                ["Tệp có thể dọn", humanSize(sum(ready)) || "0 B"],
                ["Cần chép thêm", (humanSize(need) || "0 B") + (plan.free === undefined ? "" : ` · trống ${humanSize(plan.free)}`)],
                ["Cơ sở dữ liệu", plan.db ? `${humanSize(plan.db.used)} trên ${humanSize(plan.db.limit)}` : "Chưa đo được"],
              ] as const).map(([k, v]) => <div key={k} className="rounded-xl border bg-card p-3"><dt className="text-utility text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
            {tight && <p role="alert" className="text-destructive">Ổ đĩa không đủ chỗ cho các tệp này.</p>}
            <label className="flex items-center gap-2 text-meta">Hiện
              <select className="h-8 rounded-lg border border-input bg-card px-2" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                <option value="">Tất cả {rows.length} mục</option>
                {states.map((s) => <option key={s} value={s}>{labels[s]} ({rows.filter((r) => r.state === s).length})</option>)}
              </select>
            </label>
            <ul className="overflow-hidden rounded-xl border bg-card" aria-label="Mục trong thư viện cũ">
              {rows.filter((r) => !filter || r.state === filter).slice(0, 1000).map((r) => (
                <li key={r.id} className="flex items-start gap-3 border-b px-4 py-2.5 last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.title}</span>
                    <small className="block break-all text-muted-foreground">
                      {[r.to ?? { link: "Liên kết", note: "Ghi chú", canvas: "Canvas" }[r.kind], r.renamed && "tên tệp được rút gọn", r.trashed && "trong thùng rác cũ", r.archived && "đã cất", humanSize(r.bytes)].filter(Boolean).join(" · ")}
                    </small>
                    {r.message && <small className="block">{r.message}</small>}
                    {r.state === "partial" && r.parts && <small className="block">Tệp gốc {part(r.parts.object)}, ảnh thu nhỏ {part(r.parts.thumb)}, dữ liệu {part(r.parts.row)}.</small>}
                  </span>
                  {r.state === "changed" && <Button size="sm" variant="outline" disabled={!!running} onClick={() => attempt(() => call("move.keep", r.id))}>Giữ bản trên máy</Button>}
                  <span className={"shrink-0 rounded-full px-2 py-0.5 text-utility " + (r.state === "ok" ? "bg-accent text-accent-foreground" : ["new", "placing", "failed"].includes(r.state) ? "bg-muted" : "bg-destructive/10 text-destructive")}>{labels[r.state]}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogTitle>Dọn {ready.length} mục trên máy chủ?</DialogTitle>
          <DialogDescription>
            Xóa hẳn khỏi máy chủ {ready.length} mục đã có đủ trong thư mục này, giải phóng {humanSize(sum(ready)) || "0 B"} tệp. Mỗi mục được đối chiếu lại ở cả hai phía ngay trước khi xóa. Bộ bài và lịch sử học không bị đụng tới.
          </DialogDescription>
          <p className="text-meta">Hãy chép thư mục thư viện sang một ổ khác trước, vì sau khi dọn đây là bản duy nhất.{plan?.lastBackup ? ` Lần sao lưu gần nhất: ${new Date(plan.lastBackup).toLocaleDateString("vi-VN")}.` : " Chưa ghi nhận lần sao lưu nào."}</p>
          <form className="grid gap-3" onSubmit={async (e) => {
            e.preventDefault();
            // Exactly what is on screen now: these items in these versions.
            const agreed = ready.map(({ id, digest }) => ({ id, digest }));
            setAsking(false);
            if (await run("clean", agreed)) toast.info("Đã dọn xong lượt này. Xem kết quả từng mục trong danh sách.");
          }}>
            <label>Gõ số {ready.length} để xác nhận<Input autoFocus inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
            <div className="flex gap-2">
              <Button variant="destructive" disabled={typed.trim() !== String(ready.length)}>Dọn trên máy chủ</Button>
              <Button type="button" variant="outline" onClick={() => setAsking(false)}>Hủy</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
