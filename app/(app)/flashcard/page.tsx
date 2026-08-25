import { BrainCircuit, PlayCircle, Sparkles, Layers } from "lucide-react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDb } from "@/lib/db";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateDeckDialog } from "@/components/flashcard/create-deck-dialog";

export const metadata = { title: "Flashcard · Study Hub" };
export const dynamic = "force-dynamic";

type DeckWithCount = {
  id: string;
  name: string;
  description: string | null;
  _count: { cards: number };
};

export default async function FlashcardPage() {
  let decks: DeckWithCount[] = [];

  try {
    const db = getDb();
    decks = await db.deck.findMany({
      where: { deletedAt: null },
      include: {
        _count: {
          select: { cards: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  } catch {
    // Fallback when DB offline
  }

  return (
    <PageShell>
      <PageHeader
        title="Flashcard"
        description="Ghi nhớ lâu dài với phương pháp lặp lại ngắt quãng (Spaced Repetition)"
        count={decks.length}
      >
        <CreateDeckDialog />
      </PageHeader>

      {decks.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="Chưa có bộ flashcard nào"
          hint="Tạo một bộ thẻ mới để bắt đầu học từ vựng, thuật ngữ hoặc các khái niệm quan trọng."
          action={<CreateDeckDialog trigger={<Button className="rounded-xl">Tạo bộ thẻ đầu tiên</Button>} />}
        />
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((deck) => (
            <Card
              key={deck.id}
              className="group relative flex flex-col rounded-2xl border-border/80 bg-card p-5 transition-all duration-200 hover:shadow-lg hover:border-border hover:-translate-y-1"
            >
              <div className="flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                    <BrainCircuit className="size-5" />
                  </div>
                  <Badge variant="secondary" className="font-mono text-xs px-2 py-0.5">
                    {deck._count.cards} thẻ
                  </Badge>
                </div>

                <Link href={`/flashcard/${deck.id}`} className="group/title flex-1">
                  <h3 className="text-base font-display font-semibold text-foreground group-hover/title:text-primary transition-colors line-clamp-1">
                    {deck.name}
                  </h3>
                  {deck.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                      {deck.description}
                    </p>
                  )}
                </Link>
              </div>

              <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-border/40">
                <Button variant="ghost" size="sm" asChild className="text-xs rounded-xl">
                  <Link href={`/flashcard/${deck.id}`}>Xem chi tiết</Link>
                </Button>
                <Button size="sm" asChild className="rounded-xl gap-1.5 shadow-xs">
                  <Link href={`/flashcard/${deck.id}/hoc`}>
                    <PlayCircle className="size-3.5" />
                    Học ngay
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </PageShell>
  );
}
