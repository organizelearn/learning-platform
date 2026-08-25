import { notFound } from "next/navigation";
import { ArrowLeft, PlayCircle, Sparkles, BrainCircuit } from "lucide-react";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, PageShell } from "@/components/page-header";
import { AddCardDialog } from "@/components/flashcard/add-card-dialog";
import { EmptyState } from "@/components/empty-state";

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
          orderBy: { createdAt: "desc" },
        },
      },
    });
  } catch {
    // Fallback when DB offline
  }

  if (!deck) notFound();

  return (
    <PageShell>
      <PageHeader
        title={deck.name}
        description={deck.description || "Bộ flashcard ôn tập kiến thức"}
        count={deck.cards.length}
        breadcrumbs={[
          { label: "Flashcard", href: "/flashcard" },
          { label: deck.name },
        ]}
      >
        <AddCardDialog deckId={deck.id} />
        {deck.cards.length > 0 && (
          <Button asChild className="rounded-xl gap-2 shadow-xs">
            <Link href={`/flashcard/${deck.id}/hoc`}>
              <PlayCircle className="size-4" />
              Bắt đầu học
            </Link>
          </Button>
        )}
      </PageHeader>

      <div className="space-y-4">
        {deck.cards.length === 0 ? (
          <EmptyState
            icon={BrainCircuit}
            title="Bộ thẻ này chưa có thẻ nào"
            hint="Hãy thêm những thẻ đầu tiên để bắt đầu học tập."
            action={<AddCardDialog deckId={deck.id} />}
          />
        ) : (
          <div className="grid gap-3.5">
            {deck.cards.map((card, idx) => (
              <Card key={card.id} className="rounded-2xl border-border/80 bg-card overflow-hidden hover:shadow-md transition-shadow">
                <CardContent className="flex flex-col sm:flex-row gap-4 p-4 sm:p-5">
                  <div className="flex-1 border-b sm:border-b-0 sm:border-r border-border/60 pb-3 sm:pb-0 sm:pr-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="text-[10px] font-mono uppercase tracking-wider">
                        #{deck.cards.length - idx} Mặt trước
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground whitespace-pre-wrap leading-relaxed">
                      {card.front}
                    </p>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="secondary" className="text-[10px] font-mono uppercase tracking-wider text-primary">
                        Mặt sau
                      </Badge>
                    </div>
                    <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                      {card.back}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}
