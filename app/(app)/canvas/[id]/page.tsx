import { notFound } from "next/navigation";
import { CanvasEditor } from "@/components/detail/canvas-editor-shell";
import { loadItem } from "@/components/detail/load";
import { requireLibrary } from "@/components/library";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireLibrary();
  const data = await loadItem((await params).id, ["board"]);
  if (!data.item.board) notFound();
  return <CanvasEditor {...data} board={data.item.board} />;
}
