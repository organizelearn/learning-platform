import { getDb } from "@/lib/db";
import { CanvasEditorShell } from "@/components/detail/canvas-editor-shell";

export const dynamic = "force-dynamic";

const DEMO_BOARD = {
  id: "demo-board-1",
  title: "Sơ đồ tư duy kiến trúc (Canvas Demo)",
  nodes: [
    { id: "n1", type: "textNode", position: { x: 150, y: 150 }, data: { label: "API Gateway" } },
    { id: "n2", type: "stickyNode", position: { x: 420, y: 100 }, data: { label: "Ghi chú:\nAuth Service (Better Auth)" } },
    { id: "n3", type: "shapeNode", position: { x: 420, y: 280 }, data: { label: "PostgreSQL" } },
  ],
  edges: [
    { id: "e1-2", source: "n1", target: "n2", animated: true },
    { id: "e2-3", source: "n2", target: "n3" },
  ],
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const item = await getDb().item.findUnique({ where: { id }, select: { title: true } });
    if (item) return { title: `${item.title} · Study Hub` };
  } catch {}
  return { title: `${DEMO_BOARD.title} · Study Hub` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let boardData = DEMO_BOARD;

  try {
    const item = await getDb().item.findUnique({
      where: { id },
      include: { board: true },
    });

    if (item && item.type === "board" && item.board) {
      boardData = {
        id: item.id,
        title: item.title,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        nodes: (item.board.nodes as any[]) ?? [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        edges: (item.board.edges as any[]) ?? [],
      };
    }
  } catch {
    // Fallback to demo board when DB is offline
  }

  return (
    <CanvasEditorShell
      itemId={boardData.id}
      title={boardData.title}
      initialNodes={boardData.nodes}
      initialEdges={boardData.edges}
    />
  );
}
