"use client";

import { useState, useEffect, useCallback } from "react";
import { ArrowLeft, CheckCircle, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { reviewCard } from "@/app/actions/flashcard";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type CardData = {
  id: string;
  front: string;
  back: string;
};

export function StudySession({ deckId, deckName, cards }: { deckId: string; deckName: string; cards: CardData[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentCard = cards[currentIndex];
  const isFinished = currentIndex >= cards.length;

  const progressPct = cards.length > 0 ? Math.round((currentIndex / cards.length) * 100) : 0;

  const handleFlip = useCallback(() => {
    if (!isFlipped) setIsFlipped(true);
  }, [isFlipped]);

  const handleRate = useCallback(
    async (quality: number) => {
      if (!currentCard || isSubmitting) return;
      setIsSubmitting(true);

      try {
        const res = await reviewCard(currentCard.id, quality);
        if (res.ok) {
          setIsFlipped(false);
          setTimeout(() => setCurrentIndex((i) => i + 1), 280);
        } else {
          toast.error(res.error || "Có lỗi xảy ra");
        }
      } catch {
        toast.error("Lỗi kết nối");
      } finally {
        setIsSubmitting(false);
      }
    },
    [currentCard, isSubmitting]
  );

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isSubmitting || isFinished) return;
      if (!isFlipped) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleFlip();
        }
      } else {
        if (e.key === "1") {
          e.preventDefault();
          handleRate(1);
        } else if (e.key === "2") {
          e.preventDefault();
          handleRate(3);
        } else if (e.key === "3") {
          e.preventDefault();
          handleRate(4);
        } else if (e.key === "4") {
          e.preventDefault();
          handleRate(5);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFlipped, isSubmitting, isFinished, handleFlip, handleRate]);

  if (isFinished) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[55vh] text-center max-w-md mx-auto">
        <div className="size-20 rounded-3xl bg-success/15 text-success flex items-center justify-center mb-6 ring-8 ring-success/10 shadow-lg">
          <CheckCircle className="size-10" />
        </div>
        <h2 className="text-2xl font-display font-bold tracking-tight mb-2">Đã hoàn thành ôn tập! 🎉</h2>
        <p className="text-muted-foreground mb-8 text-sm leading-relaxed">
          Bạn đã ghi nhớ xuất sắc <span className="font-semibold text-foreground">{cards.length} thẻ flashcard</span>. Hãy duy trì việc ôn tập hàng ngày nhé!
        </p>
        <div className="flex gap-3 w-full justify-center">
          <Button variant="outline" className="rounded-xl" onClick={() => { setCurrentIndex(0); setIsFlipped(false); }}>
            <RotateCcw className="size-4 mr-1.5" />
            Học lại
          </Button>
          <Button asChild className="rounded-xl shadow-xs">
            <Link href={`/flashcard/${deckId}`}>Quay lại bộ thẻ</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-2">
      {/* Header: back link + counter */}
      <div className="flex items-center justify-between mb-4">
        <Link
          href={`/flashcard/${deckId}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
          <span>{deckName}</span>
        </Link>
        <Badge variant="secondary" className="tabular font-mono text-xs px-2.5 py-0.5">
          {currentIndex + 1} / {cards.length}
        </Badge>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <Progress value={progressPct} className="h-1.5 rounded-full" />
      </div>

      {/* 3D Flip Card */}
      <div
        className="flip-card w-full cursor-pointer select-none"
        style={{ height: "340px" }}
        onClick={handleFlip}
        role="button"
        aria-label={isFlipped ? "Thẻ đã lật — xem mặt sau" : "Nhấn để lật thẻ"}
        tabIndex={0}
        onKeyDown={(e) => e.key === " " || e.key === "Enter" ? handleFlip() : undefined}
      >
        <div className={cn("flip-card-inner rounded-3xl shadow-md", isFlipped && "flipped")}>

          {/* FRONT */}
          <div className="flip-card-face flip-card-front rounded-3xl border border-border/90 bg-card p-8 flex flex-col items-center justify-center text-center">
            <Badge variant="outline" className="mb-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Mặt trước
            </Badge>
            <p className="text-2xl sm:text-3xl font-display font-medium text-foreground leading-relaxed px-4">
              {currentCard.front}
            </p>
            <p className="mt-8 text-xs text-muted-foreground/80 flex items-center gap-1.5">
              <kbd className="inline-block px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] font-mono">Space</kbd>
              <span>hoặc chạm vào thẻ để lật</span>
            </p>
          </div>

          {/* BACK */}
          <div className="flip-card-face flip-card-back rounded-3xl border border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card p-8 flex flex-col items-center justify-center text-center">
            <p className="text-xs font-medium text-muted-foreground mb-4 pb-3 border-b border-border/60 w-full max-w-sm text-center">
              {currentCard.front}
            </p>
            <p className="text-2xl sm:text-3xl font-display font-medium text-foreground leading-relaxed px-4">
              {currentCard.back}
            </p>
          </div>

        </div>
      </div>

      {/* Rating buttons — only visible after flip */}
      <div
        className={cn(
          "mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 transition-all duration-300",
          isFlipped ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
        )}
      >
        <Button
          variant="outline"
          className="h-16 rounded-2xl border-destructive/30 hover:bg-destructive/10 hover:border-destructive/50 text-destructive transition-all flex flex-col justify-center"
          onClick={(e) => { e.stopPropagation(); handleRate(1); }}
          disabled={isSubmitting}
          title="Nhấn phím 1"
        >
          <span className="font-semibold text-sm flex items-center gap-1.5">
            <span>😰 Quên</span>
            <kbd className="hidden sm:inline-block rounded border border-destructive/30 px-1 text-[10px] font-mono">1</kbd>
          </span>
          <span className="text-[11px] opacity-75 font-normal">&lt;1 phút</span>
        </Button>

        <Button
          variant="outline"
          className="h-16 rounded-2xl border-amber-500/30 hover:bg-amber-500/10 hover:border-amber-500/50 text-amber-600 dark:text-amber-400 transition-all flex flex-col justify-center"
          onClick={(e) => { e.stopPropagation(); handleRate(3); }}
          disabled={isSubmitting}
          title="Nhấn phím 2"
        >
          <span className="font-semibold text-sm flex items-center gap-1.5">
            <span>😅 Khó</span>
            <kbd className="hidden sm:inline-block rounded border border-amber-500/30 px-1 text-[10px] font-mono">2</kbd>
          </span>
          <span className="text-[11px] opacity-75 font-normal">6 phút</span>
        </Button>

        <Button
          variant="outline"
          className="h-16 rounded-2xl border-success/30 hover:bg-success/10 hover:border-success/50 text-success transition-all flex flex-col justify-center"
          onClick={(e) => { e.stopPropagation(); handleRate(4); }}
          disabled={isSubmitting}
          title="Nhấn phím 3"
        >
          <span className="font-semibold text-sm flex items-center gap-1.5">
            <span>😊 Tốt</span>
            <kbd className="hidden sm:inline-block rounded border border-success/30 px-1 text-[10px] font-mono">3</kbd>
          </span>
          <span className="text-[11px] opacity-75 font-normal">1 ngày</span>
        </Button>

        <Button
          variant="outline"
          className="h-16 rounded-2xl border-blue-500/30 hover:bg-blue-500/10 hover:border-blue-500/50 text-blue-600 dark:text-blue-400 transition-all flex flex-col justify-center"
          onClick={(e) => { e.stopPropagation(); handleRate(5); }}
          disabled={isSubmitting}
          title="Nhấn phím 4"
        >
          <span className="font-semibold text-sm flex items-center gap-1.5">
            <span>🚀 Dễ</span>
            <kbd className="hidden sm:inline-block rounded border border-blue-500/30 px-1 text-[10px] font-mono">4</kbd>
          </span>
          <span className="text-[11px] opacity-75 font-normal">4 ngày</span>
        </Button>
      </div>

      {/* Hint when not yet flipped */}
      <p
        className={cn(
          "mt-6 text-center text-xs text-muted-foreground transition-opacity duration-300",
          isFlipped ? "opacity-0" : "opacity-100"
        )}
      >
        Nhấn vào thẻ hoặc phím Space để xem đáp án
      </p>
    </div>
  );
}
