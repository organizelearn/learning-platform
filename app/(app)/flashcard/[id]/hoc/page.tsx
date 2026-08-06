import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { StudySession } from "@/components/flashcard/study-session";

export const dynamic = "force-dynamic";

export default async function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  let deck = null;
  try {
    const db = getDb();
    deck = await db.deck.findUnique({
      where: { id, deletedAt: null },
      include: {
        cards: {
          where: {
            nextReviewAt: { lte: new Date() }
          },
          orderBy: { nextReviewAt: "asc" }
        }
      }
    });
  } catch {
    // Fallback when DB offline
  }

  if (!deck) notFound();

  // If DB is offline or empty, provide a demo card
  const cardsToStudy = deck.cards.length > 0 ? deck.cards : [
    { id: "demo-card", front: "Apple", back: "Quả táo" }
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background/50 flex flex-col justify-center py-12 px-4">
      <StudySession 
        deckId={deck.id} 
        deckName={deck.name} 
        cards={cardsToStudy.map(c => ({ id: c.id, front: c.front, back: c.back }))} 
      />
    </div>
  );
}
