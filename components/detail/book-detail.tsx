"use client";

import { useState, useTransition, useCallback, useRef } from "react";
import Image from "next/image";
import { BookOpen, CheckCircle2, Plus, Minus, Edit3, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { updateProgress, updateProgressTotal } from "@/app/actions/items";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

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

  const currentBtnRef = useRef<HTMLButtonElement>(null);
  const totalBtnRef = useRef<HTMLButtonElement>(null);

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
      {/* Book Main Card */}
      <Card className="rounded-3xl border-border/80 bg-card p-6 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row gap-6">
          {/* Cover */}
          <div className="shrink-0 w-32 sm:w-40 self-center sm:self-start">
            {thumbnailUrl ? (
              <div className="relative aspect-[2/3] rounded-2xl overflow-hidden shadow-xl ring-1 ring-border/50">
                <Image
                  src={thumbnailUrl}
                  alt={`Bìa sách ${title}`}
                  fill
                  className="object-cover"
                  sizes="160px"
                />
              </div>
            ) : (
              <div className="flex aspect-[2/3] rounded-2xl bg-muted/60 items-center justify-center shadow-md ring-1 ring-border/50">
                <BookOpen
                  className="size-12 text-muted-foreground/40"
                  strokeWidth={1.25}
                />
              </div>
            )}
          </div>

          {/* Info & Progress */}
          <div className="flex flex-col gap-3.5 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs px-2.5 py-0.5">Sách</Badge>
              {isComplete && (
                <Badge variant="default" className="bg-success text-success-foreground text-xs px-2.5 py-0.5 gap-1">
                  <CheckCircle2 className="size-3" /> Đã đọc xong
                </Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-display font-bold leading-snug tracking-tight text-foreground">
              {title}
            </h1>

            {description && (
              <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
                {description}
              </p>
            )}

            {/* Progress Section */}
            <div className="mt-auto pt-4 border-t border-border/40">
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tiến độ đọc
                </span>
                <span
                  className={cn(
                    "tabular font-display text-2xl font-bold",
                    isComplete ? "text-success" : pct > 0 ? "text-progress-text" : "text-muted-foreground"
                  )}
                >
                  {pct}%
                </span>
              </div>

              {/* Progress Bar */}
              <div className="mb-3">
                <Progress value={pct} className="h-2 rounded-full" />
              </div>

              {/* Page Counters (Inline editable) */}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Đã đọc:</span>
                {editingCurrent ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = parseInt(currentInput, 10);
                      if (Number.isFinite(n) && n >= 0) saveCurrent(n);
                      else setCurrentInput(String(current));
                      setEditingCurrent(false);
                      currentBtnRef.current?.focus();
                    }}
                    className="inline-block"
                  >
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
                        if (e.key === "Escape") {
                          setCurrentInput(String(current));
                          setEditingCurrent(false);
                          currentBtnRef.current?.focus();
                        }
                      }}
                      className="tabular w-16 rounded-lg border border-primary bg-background text-center outline-none py-0.5 text-sm text-foreground"
                      aria-label="Trang hiện tại"
                    />
                  </form>
                ) : (
                  <button
                    ref={currentBtnRef}
                    onClick={() => {
                      setCurrentInput(String(current));
                      setEditingCurrent(true);
                    }}
                    className="tabular font-bold text-foreground hover:text-primary transition-colors inline-flex items-center gap-1 bg-secondary/80 px-2 py-0.5 rounded-md"
                    title="Nhấn để đổi số trang"
                  >
                    {current}
                    <Edit3 className="size-3 opacity-50" />
                  </button>
                )}

                <span>/</span>

                {editingTotal ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = parseInt(totalInput, 10);
                      if (Number.isFinite(n) && n > 0) saveTotal(n);
                      else setTotalInput(String(total));
                      setEditingTotal(false);
                      totalBtnRef.current?.focus();
                    }}
                    className="inline-block"
                  >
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
                        if (e.key === "Escape") {
                          setTotalInput(String(total));
                          setEditingTotal(false);
                          totalBtnRef.current?.focus();
                        }
                      }}
                      className="tabular w-20 rounded-lg border border-primary bg-background text-center outline-none py-0.5 text-sm text-foreground"
                      aria-label="Tổng số trang"
                    />
                  </form>
                ) : (
                  <button
                    ref={totalBtnRef}
                    onClick={() => {
                      setTotalInput(String(total || ""));
                      setEditingTotal(true);
                    }}
                    className="tabular text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1 bg-secondary/40 px-2 py-0.5 rounded-md"
                    title="Nhấn để đổi tổng trang"
                  >
                    {total > 0 ? total : "?"}
                    <Edit3 className="size-3 opacity-50" />
                  </button>
                )}
                <span>trang</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Quick Jump & Controls Card */}
      <Card className="rounded-3xl border-border/80 bg-card p-5 shadow-sm">
        <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">
          Cập nhật tiến độ nhanh
        </p>

        <div className="flex flex-wrap gap-2 items-center">
          {/* Minus button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => quickJump(-1)}
            disabled={current <= 0 || isPending}
            className="rounded-xl gap-1"
          >
            <Minus className="size-3.5" /> 1
          </Button>

          {/* Quick jump buttons */}
          {[1, 5, 10, 25, 50].map((delta) => (
            <Button
              key={delta}
              variant="secondary"
              size="sm"
              onClick={() => quickJump(delta)}
              disabled={isPending || (total > 0 && current >= total)}
              className="rounded-xl gap-1"
            >
              <Plus className="size-3.5" />
              {delta}
            </Button>
          ))}

          {/* Mark complete */}
          {!isComplete && total > 0 && (
            <Button
              size="sm"
              onClick={markComplete}
              disabled={isPending}
              className="bg-success text-success-foreground hover:bg-success/90 rounded-xl gap-1.5 ml-auto shadow-xs"
            >
              <CheckCircle2 className="size-4" />
              Hoàn thành
            </Button>
          )}

          {/* Reset progress */}
          {current > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => saveCurrent(0)}
              disabled={isPending}
              className={cn("rounded-xl gap-1.5 text-muted-foreground hover:text-foreground", isComplete || total <= 0 ? "ml-auto" : "")}
            >
              <RotateCcw className="size-3.5" />
              Chưa đọc
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
