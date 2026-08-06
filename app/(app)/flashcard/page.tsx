import { BrainCircuit, Plus } from "lucide-react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDb } from "@/lib/db";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Flashcard · Study Hub" };
export const dynamic = "force-dynamic";

export default async function FlashcardPage() {
  let decks: any[] = [];

  try {
    const db = getDb();
    decks = await db.deck.findMany({
      where: { deletedAt: null },
      include: {
        _count: {
          select: { cards: true }
        }
      },
      orderBy: { updatedAt: "desc" },
    });
  } catch {
    // Fallback when DB offline
  }

  return (
    <PageShell>
      <PageHeader title="Flashcard" count={decks.length}>
        <Button size="sm" id="flashcard-new-btn">
          Tạo bộ thẻ mới
        </Button>
      </PageHeader>

      {decks.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="Chưa có bộ flashcard nào"
          hint="Tạo một bộ thẻ để bắt đầu học từ vựng hoặc khái niệm mới."
          action={
            <Button>Tạo bộ thẻ mới</Button>
          }
        />
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((deck) => (
            <article
              key={deck.id}
              className="group relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <Link href={`/flashcard/${deck.id}`} className="flex-1">
                <div className="flex items-center gap-2">
                  <BrainCircuit className="size-5 shrink-0 text-primary" strokeWidth={1.5} />
                  <h3 className="truncate text-ui font-medium">{deck.name}</h3>
                </div>
                {deck.description && (
                  <p className="mt-1 line-clamp-2 text-meta text-muted-foreground">
                    {deck.description}
                  </p>
                )}
              </Link>
              <div className="flex items-center justify-between mt-2">
                <span className="rounded-full px-2 py-0.5 text-utility font-medium bg-secondary text-secondary-foreground">
                  {deck._count.cards} thẻ
                </span>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/flashcard/${deck.id}/hoc`}>Học ngay</Link>
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}
