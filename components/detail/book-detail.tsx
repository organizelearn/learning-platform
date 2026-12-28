"use client";

import { CheckCircle2, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Progress } from "../ui/progress";
import { Thumb } from "../items/thumb";
import { useMutation } from "../use-mutation";
import { updateItem } from "@/app/actions/items";
import type { DetailItem } from "./load";

export function BookDetail({ item }: { item: DetailItem }) {
  const { run, busy } = useMutation();
  const current = item.progressCurrent ?? 0;
  const total = item.progressTotal;
  const percent = total ? Math.min(100, Math.round((100 * current) / total)) : null;
  const read = (page: number) => run(() => updateItem(item.id, {
    progressCurrent: Math.max(0, total ? Math.min(page, total) : page),
  }));
  return (
    <div className="grid gap-5 rounded-xl border bg-card p-5 sm:grid-cols-[160px_minmax(0,1fr)]">
      <Thumb item={{ type: "book", thumb: item.thumbnailUrl }} className="aspect-[2/3] w-36 rounded-lg border sm:w-full" />
      <div className="grid content-start gap-4">
        <div>
          <p className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Tiến độ đọc</span>
            <strong className={"tabular text-title " + (percent === 100 ? "text-success" : "text-progress-text")}>
              {percent === null ? "Chưa có tổng số trang" : percent + "%"}
            </strong>
          </p>
          <Progress aria-label="Tiến độ đọc" value={percent ?? 0} className={percent === 100 ? "[&>*]:bg-success" : "[&>*]:bg-progress"} />
        </div>
        <form key={current + "/" + total} className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run(() => updateItem(item.id, {
            progressCurrent: Number(fields.get("current")),
            progressTotal: fields.get("total") ? Number(fields.get("total")) : null,
          }));
        }}>
          <label>Đã đọc tới trang<Input name="current" type="number" min={0} required defaultValue={current} className="tabular w-32" /></label>
          <label>Tổng số trang<Input name="total" type="number" min={1} defaultValue={total ?? ""} className="tabular w-32" /></label>
          <Button disabled={busy}>Lưu tiến độ</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy || current <= 0} aria-label="Lùi 1 trang" onClick={() => read(current - 1)}><Minus /> 1</Button>
          {[1, 5, 10, 25].map((n) => (
            <Button key={n} variant="secondary" disabled={busy || percent === 100} aria-label={"Thêm " + n + " trang"}
              onClick={() => read(current + n)}><Plus /> {n}</Button>
          ))}
          {total && percent !== 100 && <Button variant="outline" disabled={busy} onClick={() => read(total)}><CheckCircle2 /> Đã đọc xong</Button>}
          {current > 0 && <Button variant="ghost" disabled={busy} onClick={() => read(0)}><RotateCcw /> Đọc lại từ đầu</Button>}
        </div>
        {item.link && <a href={item.link} target="_blank" rel="noreferrer" className="break-all text-primary underline">{item.link}</a>}
        {item.file && <a href={item.file} target="_blank" rel="noreferrer" className="text-primary underline">Mở tệp</a>}
      </div>
    </div>
  );
}
