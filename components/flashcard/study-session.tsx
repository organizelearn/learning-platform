"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { reviewCard } from "@/app/actions/flashcard";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type CardData = {
  id: string;
  front: string;
  back: string;
};

export function StudySession({ deckId, deckName, cards }: { deckId: string; deckName: string; cards: CardData[] }) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentCard = cards[currentIndex];
  const isFinished = currentIndex >= cards.length;

  const progress = cards.length > 0 ? currentIndex / cards.length : 0;

  const handleFlip = () => {
    if (!isFlipped) setIsFlipped(true);
  };

  const handleRate = async (quality: number) => {
    if (!currentCard || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const res = await reviewCard(currentCard.id, quality);
      if (res.ok) {
        setIsFlipped(false);
        // Small delay so the flip-back animation plays before card switches
        setTimeout(() => setCurrentIndex((i) => i + 1), 280);
      } else {
        toast.error(res.error || "Có lỗi xảy ra");
      }
    } catch {
      toast.error("Lỗi kết nối");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isFinished) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <div className="size-20 rounded-full bg-success/15 text-success flex items-center justify-center mb-6 ring-4 ring-success/20">
          <CheckCircle className="size-10" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">Đã hoàn thành! 🎉</h2>
        <p className="text-muted-foreground mb-8">
          Bạn đã ôn tập xong <span className="font-semibold text-foreground">{cards.length} thẻ</span> cho hôm nay.
        </p>
        <Button asChild>
          <Link href={`/flashcard/${deckId}`}>Quay lại bộ thẻ</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header: back link + counter */}
      <div className="flex items-center justify-between mb-4">
        <Link
          href={`/flashcard/${deckId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          {deckName}
        </Link>
        <div className="text-sm font-medium text-muted-foreground tabular">
          {currentIndex + 1} / {cards.length}
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 rounded-full bg-border mb-8 overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      {/* 3D Flip Card */}
      <div
        className="flip-card w-full cursor-pointer select-none"
        style={{ height: "320px" }}
        onClick={handleFlip}
        role="button"
        aria-label={isFlipped ? "Thẻ đã lật — xem mặt sau" : "Nhấn để lật thẻ"}
        tabIndex={0}
        onKeyDown={(e) => e.key === " " || e.key === "Enter" ? handleFlip() : undefined}
      >
        <div className={cn("flip-card-inner rounded-2xl", isFlipped && "flipped")}>

          {/* FRONT */}
          <div className="flip-card-face flip-card-front rounded-2xl border-2 border-border bg-card shadow-sm flex flex-col items-center justify-center p-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-6">
              Mặt trước
            </p>
            <p className="text-3xl font-medium text-foreground leading-snug">
              {currentCard.front}
            </p>
            <p className="mt-8 text-sm text-muted-foreground/70 flex items-center gap-1.5">
              <span className="inline-block size-4 rounded border border-border text-[10px] leading-none grid place-items-center font-mono">Space</span>
              hoặc nhấn để lật
            </p>
          </div>

          {/* BACK */}
          <div className="flip-card-face flip-card-back rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 shadow-md flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-medium text-muted-foreground mb-4 pb-4 border-b border-border/50 w-full text-center">
              {currentCard.front}
            </p>
            <p className="text-3xl font-medium text-foreground leading-snug">
              {currentCard.back}
            </p>
          </div>

        </div>
      </div>

      {/* Rating buttons — only visible after flip */}
      <div
        className={cn(
          "mt-8 flex flex-col sm:flex-row gap-3 transition-all duration-300",
          isFlipped ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
        )}
      >
        <Button
          variant="outline"
          className="flex-1 h-14 border-destructive/30 hover:bg-destructive/10 hover:border-destructive/50 text-destructive transition-all"
          onClick={(e) => { e.stopPropagation(); handleRate(1); }}
          disabled={isSubmitting}
        >
          <div className="flex flex-col items-center">
            <span className="font-semibold">😰 Quên</span>
            <span className="text-xs opacity-70">&lt;1 phút</span>
          </div>
        </Button>
        <Button
          variant="outline"
          className="flex-1 h-14 border-amber-500/30 hover:bg-amber-500/10 hover:border-amber-500/50 text-amber-600 dark:text-amber-400 transition-all"
          onClick={(e) => { e.stopPropagation(); handleRate(3); }}
          disabled={isSubmitting}
        >
          <div className="flex flex-col items-center">
            <span className="font-semibold">😅 Khó</span>
            <span className="text-xs opacity-70">6 phút</span>
          </div>
        </Button>
        <Button
          variant="outline"
          className="flex-1 h-14 border-success/30 hover:bg-success/10 hover:border-success/50 text-success transition-all"
          onClick={(e) => { e.stopPropagation(); handleRate(4); }}
          disabled={isSubmitting}
        >
          <div className="flex flex-col items-center">
            <span className="font-semibold">😊 Tốt</span>
            <span className="text-xs opacity-70">1 ngày</span>
          </div>
        </Button>
        <Button
          variant="outline"
          className="flex-1 h-14 border-blue-500/30 hover:bg-blue-500/10 hover:border-blue-500/50 text-blue-600 dark:text-blue-400 transition-all"
          onClick={(e) => { e.stopPropagation(); handleRate(5); }}
          disabled={isSubmitting}
        >
          <div className="flex flex-col items-center">
            <span className="font-semibold">🚀 Dễ</span>
            <span className="text-xs opacity-70">4 ngày</span>
          </div>
        </Button>
      </div>

      {/* Hint when not yet flipped */}
      <p
        className={cn(
          "mt-6 text-center text-sm text-muted-foreground transition-opacity duration-300",
          isFlipped ? "opacity-0" : "opacity-100"
        )}
      >
        Nhấn vào thẻ để xem đáp án
      </p>
    </div>
  );
}
