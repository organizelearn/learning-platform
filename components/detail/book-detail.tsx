"use client";

import { useState, useTransition, useCallback } from "react";
import Image from "next/image";
import { BookOpen, CheckCircle2, Plus, Minus, Edit3, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { updateProgress, updateProgressTotal } from "@/app/actions/items";

type Props = {
  itemId: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  progressCurrent: number;
  progressTotal: number;
};

export function BookDetail({
  itemId,
  title,
  description,
  thumbnailUrl,
  progressCurrent: initialCurrent,
  progressTotal: initialTotal,
}: Props) {
  const [current, setCurrent] = useState(initialCurrent);
  const [total, setTotal] = useState(initialTotal);
  const [editingTotal, setEditingTotal] = useState(false);
  const [totalInput, setTotalInput] = useState(String(initialTotal || ""));
  const [editingCurrent, setEditingCurrent] = useState(false);
  const [currentInput, setCurrentInput] = useState(String(initialCurrent || ""));
  const [isPending, startTransition] = useTransition();

  const progress = total > 0 ? Math.min(1, current / total) : 0;
  const isComplete = total > 0 && current >= total;
  const pct = Math.round(progress * 100);

  const saveCurrent = useCallback(
    (newVal: number) => {
      const clamped = Math.max(0, total > 0 ? Math.min(newVal, total) : newVal);
      setCurrent(clamped);
      setCurrentInput(String(clamped));
      startTransition(async () => {
        const res = await updateProgress(itemId, clamped);
        if (!res.ok) toast.error("Không lưu được tiến độ.");
      });
    },
    [itemId, total]
  );

  const saveTotal = useCallback(
    (newVal: number) => {
      if (newVal < 1) return;
      setTotal(newVal);
      setEditingTotal(false);
      startTransition(async () => {
        const res = await updateProgressTotal(itemId, newVal);
        if (!res.ok) toast.error("Không lưu được tổng trang.");
      });
    },
    [itemId]
  );

  const quickJump = (delta: number) => {
    saveCurrent(current + delta);
  };

  const markComplete = () => {
    if (total > 0) saveCurrent(total);
    else saveCurrent(current);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Book card */}
      <div className="flex gap-5 rounded-xl border border-border bg-card p-5">
        {/* Cover */}
        <div className="shrink-0 w-28 md:w-36">
          {thumbnailUrl ? (
            <div className="relative aspect-[2/3] rounded-lg overflow-hidden shadow-md ring-1 ring-border">
              <Image
                src={thumbnailUrl}
                alt={`Bìa sách ${title}`}
                fill
                className="object-cover"
                sizes="144px"
              />
            </div>
          ) : (
            <div className="flex aspect-[2/3] rounded-lg bg-muted items-center justify-center shadow-md ring-1 ring-border">
              <BookOpen
                className="size-10 text-muted-foreground/30"
                strokeWidth={1.25}
              />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col gap-3 flex-1 min-w-0">
          <h1 className="text-section font-display font-bold leading-snug">{title}</h1>
          {description && (
            <p className="text-meta text-muted-foreground leading-relaxed line-clamp-4">
              {description}
            </p>
          )}

          {/* Progress arc / bar */}
          <div className="mt-auto">
            {/* Big % display */}
            <div className="flex items-baseline gap-2 mb-2">
              <span
                className={cn(
                  "tabular text-section font-display font-bold",
                  isComplete ? "text-success" : pct > 0 ? "text-progress-text" : "text-muted-foreground"
                )}
              >
                {pct}%
              </span>
              {isComplete && (
                <span className="flex items-center gap-1 text-meta text-success font-medium">
                  <CheckCircle2 className="size-4" />
                  Hoàn thành!
                </span>
              )}
            </div>

            {/* Progress bar */}
            <div
              className="h-3 rounded-full bg-progress-track overflow-hidden mb-2"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  isComplete ? "bg-success" : "bg-progress"
                )}
                style={{ width: `${pct}%` }}
              />
            </div>

            {/* Page display */}
            <div className="flex items-center gap-1.5 text-meta text-muted-foreground">
              <span>Trang</span>
              {/* Current page (inline edit) */}
              {editingCurrent ? (
                <input
                  autoFocus
                  value={currentInput}
                  onChange={(e) => setCurrentInput(e.target.value)}
                  onBlur={() => {
                    const n = parseInt(currentInput, 10);
                    if (Number.isFinite(n) && n >= 0) saveCurrent(n);
                    else setCurrentInput(String(current));
                    setEditingCurrent(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const n = parseInt(currentInput, 10);
                      if (Number.isFinite(n) && n >= 0) saveCurrent(n);
                      else setCurrentInput(String(current));
                      setEditingCurrent(false);
                    }
                    if (e.key === "Escape") {
                      setCurrentInput(String(current));
                      setEditingCurrent(false);
                    }
                  }}
                  className="tabular w-16 rounded border border-ring bg-background text-center outline-none focus:ring-1 focus:ring-ring py-0.5 text-meta text-foreground"
                />
              ) : (
                <button
                  onClick={() => {
                    setCurrentInput(String(current));
                    setEditingCurrent(true);
                  }}
                  className="tabular font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1"
                  title="Chỉnh sửa trang hiện tại"
                >
                  {current}
                  <Edit3 className="size-3 opacity-40" />
                </button>
              )}
              <span>/</span>
              {/* Total pages (inline edit) */}
              {editingTotal ? (
                <input
                  autoFocus
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  onBlur={() => {
                    const n = parseInt(totalInput, 10);
                    if (Number.isFinite(n) && n > 0) saveTotal(n);
                    else setTotalInput(String(total));
                    setEditingTotal(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const n = parseInt(totalInput, 10);
                      if (Number.isFinite(n) && n > 0) saveTotal(n);
                      else setTotalInput(String(total));
                      setEditingTotal(false);
                    }
                    if (e.key === "Escape") {
                      setTotalInput(String(total));
                      setEditingTotal(false);
                    }
                  }}
                  className="tabular w-20 rounded border border-ring bg-background text-center outline-none focus:ring-1 focus:ring-ring py-0.5 text-meta text-foreground"
                />
              ) : (
                <button
                  onClick={() => {
                    setTotalInput(String(total || ""));
                    setEditingTotal(true);
                  }}
                  className="tabular text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
                  title="Chỉnh sửa tổng số trang"
                >
                  {total > 0 ? total : "?"}
                  <Edit3 className="size-3 opacity-40" />
                </button>
              )}
              <span className="text-utility">trang</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick controls */}
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-utility text-muted-foreground mb-3 uppercase tracking-wide font-medium">
          Cập nhật tiến độ
        </p>

        <div className="flex flex-wrap gap-2 items-center">
          {/* Decrement */}
          <button
            onClick={() => quickJump(-1)}
            disabled={current <= 0 || isPending}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-ui border border-border hover:bg-secondary hover:text-foreground disabled:opacity-40 transition-colors"
          >
            <Minus className="size-4" />1
          </button>

          {/* Quick jump buttons */}
          {[1, 5, 10, 25, 50].map((delta) => (
            <button
              key={delta}
              onClick={() => quickJump(delta)}
              disabled={isPending || (total > 0 && current >= total)}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-ui border border-border hover:bg-secondary hover:text-foreground disabled:opacity-40 transition-colors"
            >
              <Plus className="size-4" />
              {delta}
            </button>
          ))}

          {/* Mark complete */}
          {!isComplete && total > 0 && (
            <button
              onClick={markComplete}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-ui bg-success/10 text-success border border-success/20 hover:bg-success/20 transition-colors ml-auto"
            >
              <CheckCircle2 className="size-4" />
              Đánh dấu hoàn thành
            </button>
          )}

          {/* Reset progress */}
          {current > 0 && (
            <button
              onClick={() => saveCurrent(0)}
              disabled={isPending}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-ui border border-border transition-colors hover:bg-secondary hover:text-foreground",
                isComplete || total <= 0 ? "ml-auto" : ""
              )}
              title="Đánh dấu chưa đọc"
            >
              <RotateCcw className="size-4" />
              Chưa đọc
            </button>
          )}
        </div>

        {/* Custom page input */}
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border">
          <label htmlFor="book-jump-page" className="text-meta text-muted-foreground shrink-0">
            Nhảy đến trang:
          </label>
          <input
            id="book-jump-page"
            type="number"
            min={0}
            max={total > 0 ? total : undefined}
            placeholder={`1–${total > 0 ? total : "?"}`}
            className="tabular w-24 rounded-lg border border-border bg-background px-3 py-1.5 text-meta outline-none focus:ring-1 focus:ring-ring"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const n = parseInt((e.target as HTMLInputElement).value, 10);
                if (Number.isFinite(n)) {
                  saveCurrent(n);
                  (e.target as HTMLInputElement).value = "";
                }
              }
            }}
          />
          <span className="text-utility text-muted-foreground">↵ Enter để lưu</span>
        </div>
      </div>
    </div>
  );
}
