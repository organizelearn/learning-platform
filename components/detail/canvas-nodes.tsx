"use client";

import { Handle, NodeResizer, Position, type NodeProps, type NodeTypes, type Node } from "@xyflow/react";
import { ImageIcon } from "lucide-react";
import type { NodeColor, NodeKind } from "@/lib/board";
import { cn } from "@/lib/utils";

export type BoardNode = Node<{ label: string; color?: NodeColor; url?: string }, NodeKind | undefined>;

export const swatches: Record<NodeColor, { label: string; dot: string; paper: string }> = {
  yellow: { label: "Vàng", dot: "bg-yellow-400", paper: "bg-yellow-100 text-yellow-950" },
  green: { label: "Xanh lá", dot: "bg-emerald-400", paper: "bg-emerald-100 text-emerald-950" },
  blue: { label: "Xanh dương", dot: "bg-sky-400", paper: "bg-sky-100 text-sky-950" },
  pink: { label: "Hồng", dot: "bg-pink-400", paper: "bg-pink-100 text-pink-950" },
  purple: { label: "Tím", dot: "bg-purple-400", paper: "bg-purple-100 text-purple-950" },
};

function Frame({ selected, className, children }: {
  selected?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border-2 text-sm shadow-sm", selected ? "border-primary" : "border-border", className)}>
      <Handle type="target" position={Position.Top} className="!size-3" />
      {children}
      <Handle type="source" position={Position.Bottom} className="!size-3" />
    </div>
  );
}
const words = "whitespace-pre-wrap break-words";

const TextNode = ({ data, selected }: NodeProps<BoardNode>) => (
  <Frame selected={selected} className={cn("max-w-80 min-w-28 bg-card px-4 py-3 text-card-foreground", words)}>
    {data.label || "Văn bản"}
  </Frame>
);
const StickyNode = ({ data, selected }: NodeProps<BoardNode>) => (
  <Frame selected={selected} className={cn("max-w-64 min-w-36 px-4 py-3", swatches[data.color ?? "yellow"].paper, words)}>
    {data.label || "Ghi chú"}
  </Frame>
);
const ShapeNode = ({ data, selected }: NodeProps<BoardNode>) => (
  <Frame selected={selected} className="grid size-28 place-items-center rounded-full bg-accent p-3 text-center font-medium text-accent-foreground">
    <span className={cn("line-clamp-4", words)}>{data.label || "Ý chính"}</span>
  </Frame>
);
const ImageNode = ({ data, selected }: NodeProps<BoardNode>) => (
  <Frame selected={selected} className="overflow-hidden bg-muted">
    {data.url ? (
      // A pasted https address, loaded without telling the site where it is shown.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={data.url} alt={data.label || "Hình trên canvas"} referrerPolicy="no-referrer" className="max-h-80 max-w-80 object-contain" />
    ) : (
      <span className="flex items-center gap-2 p-6 text-muted-foreground"><ImageIcon size={18} /> Chưa có ảnh</span>
    )}
  </Frame>
);
const GroupNode = ({ data, selected }: NodeProps<BoardNode>) => (
  <>
    <NodeResizer isVisible={selected} minWidth={160} minHeight={100} />
    <div className={cn("size-full rounded-2xl border-2 border-dashed bg-muted/40 p-3 text-sm font-medium text-muted-foreground",
      selected ? "border-primary" : "border-border")}>
      {data.label || "Nhóm"}
    </div>
  </>
);

export const boardNodeTypes = {
  textNode: TextNode, stickyNode: StickyNode, shapeNode: ShapeNode, imageNode: ImageNode, groupNode: GroupNode,
} as unknown as NodeTypes;
