import { notFound } from "next/navigation";
import { ArrowLeft, PlayCircle } from "lucide-react";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { AddCardDialog } from "@/components/flashcard/add-card-dialog";

export const dynamic = "force-dynamic";

export default async function DeckDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  let deck = null;
  try {
    const db = getDb();
    deck = await db.deck.findUnique({
      where: { id, deletedAt: null },
      include: {
        cards: {
          orderBy: { createdAt: "desc" }
        }
      }
    });
  } catch {
    // Fallback when DB offline
  }

  if (!deck) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/flashcard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="size-4" />
        Quay lại Flashcard
      </Link>

      <header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{deck.name}</h1>
          {deck.description && (
            <p className="mt-2 text-muted-foreground">{deck.description}</p>
          )}
          <p className="mt-4 text-sm font-medium text-muted-foreground">
            {deck.cards.length} thẻ
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <AddCardDialog deckId={deck.id} />
          <Button asChild className="gap-2">
            <Link href={`/flashcard/${deck.id}/hoc`}>
              <PlayCircle className="size-4" />
              Bắt đầu học
            </Link>
          </Button>
        </div>
      </header>

      <div className="space-y-4">
        {deck.cards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center">
            <p className="text-muted-foreground mb-4">Bộ thẻ này chưa có thẻ nào.</p>
            <AddCardDialog deckId={deck.id} />
          </div>
        ) : (
          deck.cards.map((card) => (
            <div key={card.id} className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl border border-border bg-card">
              <div className="flex-1 border-b sm:border-b-0 sm:border-r border-border pb-4 sm:pb-0 sm:pr-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Mặt trước</p>
                <p className="text-foreground">{card.front}</p>
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Mặt sau</p>
                <p className="text-foreground">{card.back}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
