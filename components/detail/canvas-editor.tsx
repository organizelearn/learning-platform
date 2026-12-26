"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, Panel,
  addEdge, useEdgesState, useNodesState, useReactFlow, type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Copy, ImageIcon, Info, Layout, Pencil, Save, Square, StickyNote, Trash2, Type } from "lucide-react";
import { useTheme } from "next-themes";
import { editLibrary } from "@/app/actions/library";
import { nodeColors, toBoard, type NodeKind } from "@/lib/board";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../ui/sheet";
import { Textarea } from "../ui/textarea";
import { boardNodeTypes, swatches, type BoardNode } from "./canvas-nodes";
import { DetailBack } from "./detail-back";
import { DetailSidebar } from "./detail-sidebar";
import type { DetailData } from "./load";

const tools: { type: NodeKind; label: string; icon: typeof Type }[] = [
  { type: "stickyNode", label: "Ghi chú dán", icon: StickyNote },
  { type: "textNode", label: "Văn bản", icon: Type },
  { type: "shapeNode", label: "Ý chính", icon: Square },
  { type: "imageNode", label: "Hình ảnh", icon: ImageIcon },
  { type: "groupNode", label: "Vùng nhóm", icon: Layout },
];
// Groups sit behind what they hold.
const layered = (node: BoardNode): BoardNode => node.type === "groupNode" ? { ...node, zIndex: -1 } : node;

export default function CanvasEditor(props: DetailData & { board: NonNullable<DetailData["item"]["board"]> }) {
  return <ReactFlowProvider><Editor {...props} /></ReactFlowProvider>;
}

function Editor({ item, collections, board }: Parameters<typeof CanvasEditor>[0]) {
  const [nodes, setNodes, onNodesChange] = useNodesState((board.nodes as unknown as BoardNode[]).map(layered));
  const [edges, setEdges, onEdgesChange] = useEdgesState(board.edges as unknown as Edge[]);
  const [editing, edit] = useState<BoardNode>();
  const [error, fail] = useState("");
  const [saving, setSaving] = useState(false);
  const { screenToFlowPosition } = useReactFlow();
  const { resolvedTheme } = useTheme();
  const area = useRef<HTMLDivElement>(null);

  const snapshot = useMemo(() => JSON.stringify(toBoard(nodes, edges)), [nodes, edges]);
  const [saved, setSaved] = useState(snapshot);
  const dirty = snapshot !== saved;
  const work = useRef({ snapshot, saved, version: board.updatedAt, running: false, conflict: false });

  // One save at a time. Changes made meanwhile go out in the next round with the new version.
  const save = useCallback(async () => {
    const state = work.current;
    if (state.running || state.conflict) return;
    state.running = true;
    setSaving(true);
    fail("");
    try {
      while (state.snapshot !== state.saved) {
        const sent = state.snapshot;
        const result = await editLibrary({
          op: "diagram", id: item.id, version: state.version, ...JSON.parse(sent),
        });
        if (!result.ok || !result.version) {
          state.conflict = !!result.conflict;
          fail(result.error || "Chưa lưu được canvas.");
          return;
        }
        state.version = result.version;
        state.saved = sent;
        setSaved(sent);
      }
    } catch { fail("Chưa kết nối được máy chủ. Thay đổi vẫn còn trên màn hình."); }
    finally { state.running = false; setSaving(false); }
  }, [item.id]);

  useEffect(() => {
    work.current.snapshot = snapshot;
    if (snapshot === work.current.saved) return;
    const timer = setTimeout(save, 1500);
    return () => clearTimeout(timer);
  }, [snapshot, save]);
  useEffect(() => () => void save(), [save]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const picked = nodes.filter((n) => n.selected);
  const stickies = picked.filter((n) => n.type === "stickyNode");
  function add(type: NodeKind) {
    const box = area.current!.getBoundingClientRect();
    const shift = (nodes.length % 6) * 24;
    const node = layered({
      id: crypto.randomUUID(), type, selected: true,
      position: screenToFlowPosition({ x: box.x + box.width / 2 - 60 + shift, y: box.y + box.height / 3 + shift }),
      ...(type === "groupNode" ? { width: 400, height: 260 } : {}),
      data: { label: "", ...(type === "stickyNode" ? { color: "yellow" as const } : {}), ...(type === "imageNode" ? { url: "" } : {}) },
    });
    setNodes([...nodes.map((n) => ({ ...n, selected: false })), node]);
    edit(node);
  }
  const duplicate = useCallback(() => setNodes((old) => [
    ...old.map((n) => ({ ...n, selected: false })),
    ...old.filter((n) => n.selected).map((n) => ({
      ...n, id: crypto.randomUUID(), position: { x: n.position.x + 30, y: n.position.y + 30 },
    })),
  ]), [setNodes]);
  function remove() {
    const ids = new Set(picked.map((n) => n.id));
    setNodes(nodes.filter((n) => !ids.has(n.id)));
    setEdges(edges.filter((e) => !e.selected && !ids.has(e.source) && !ids.has(e.target)));
  }
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "d") return;
      event.preventDefault();
      duplicate();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [duplicate]);

  return (
    <div className="flex h-[calc(100dvh-76px)] min-h-96 flex-col md:h-dvh">
      <header className="flex flex-wrap items-center gap-2 border-b bg-card px-4 py-2">
        <div className="min-w-0 flex-1 basis-full sm:basis-0"><DetailBack type="board" title={item.title} /></div>
        <span role="status" className="text-xs text-muted-foreground">
          {error ? "" : saving ? "Đang lưu…" : dirty ? "Chưa lưu" : "Đã lưu"}
        </span>
        <Button size="sm" disabled={saving || !dirty} onClick={save}><Save /> Lưu ngay</Button>
        <Sheet>
          <SheetTrigger asChild><Button size="sm" variant="outline"><Info /> Thông tin</Button></SheetTrigger>
          <SheetContent className="overflow-y-auto" aria-describedby={undefined}>
            <SheetHeader><SheetTitle>Thông tin canvas</SheetTitle></SheetHeader>
            <div className="px-4 pb-6"><DetailSidebar item={item} collections={collections} /></div>
          </SheetContent>
        </Sheet>
      </header>
      {error && (
        <p role="alert" className="flex flex-wrap items-center gap-3 border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {error}
          <Button size="sm" variant="outline" onClick={() => location.reload()}>Tải lại canvas</Button>
        </p>
      )}
      <div ref={area} className="relative min-h-0 flex-1">
        <ReactFlow nodeTypes={boardNodeTypes} nodes={nodes} edges={edges}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onConnect={(connection) => setEdges((old) => addEdge(connection, old))}
          onNodeDoubleClick={(_, node) => edit(node)}
          colorMode={resolvedTheme === "dark" ? "dark" : "light"}
          fitView fitViewOptions={{ maxZoom: 1 }} deleteKeyCode={["Delete", "Backspace"]}
          multiSelectionKeyCode={["Shift", "Control", "Meta"]}>
          <Background />
          <Controls showInteractive={false} />
          <MiniMap className="max-md:hidden" />
          <Panel position="top-left" className="flex max-w-[calc(100%-30px)] flex-wrap gap-1 rounded-xl border bg-card p-1 shadow-sm">
            {tools.map(({ type, label, icon: Icon }) => (
              <Button key={type} size="sm" variant="ghost" title={label} aria-label={"Thêm " + label.toLowerCase()} onClick={() => add(type)}>
                <Icon /><span className="max-lg:hidden">{label}</span>
              </Button>
            ))}
            {picked.length > 0 && (
              <>
                {picked.length === 1 && <Button size="sm" variant="ghost" onClick={() => edit(picked[0])}><Pencil /> Sửa</Button>}
                <Button size="sm" variant="ghost" title="Ctrl+D" onClick={duplicate}><Copy /> Nhân bản</Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={remove}><Trash2 /> Bỏ {picked.length}</Button>
              </>
            )}
            {stickies.length > 0 && nodeColors.map((color) => (
              <button key={color} type="button" aria-label={"Màu " + swatches[color].label.toLowerCase()}
                className="grid size-7 place-items-center"
                onClick={() => setNodes(nodes.map((n) => n.selected && n.type === "stickyNode" ? { ...n, data: { ...n.data, color } } : n))}>
                <span className={"size-4 rounded-full border " + swatches[color].dot} />
              </button>
            ))}
          </Panel>
        </ReactFlow>
      </div>
      <p className="border-t bg-card px-4 py-1.5 text-xs text-muted-foreground">
        Bấm đúp để sửa. Kéo từ chấm dưới sang chấm trên để nối hai ý.
      </p>
      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) edit(undefined); }}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{editing?.type === "imageNode" ? "Hình trên canvas" : "Nội dung"}</DialogTitle>
          {editing && (
            <form className="grid gap-3" onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const label = String(fields.get("label")).trim();
              const url = fields.has("url") ? { url: String(fields.get("url")).trim() } : {};
              setNodes((old) => old.map((n) => n.id === editing.id ? { ...n, data: { ...n.data, label, ...url } } : n));
              edit(undefined);
            }}>
              {editing.type === "imageNode" && (
                <label>Liên kết ảnh
                  <Input name="url" type="url" pattern="https://.*" title="Bắt đầu bằng https://" maxLength={2000}
                    placeholder="https://…" defaultValue={editing.data.url} />
                </label>
              )}
              <label>{editing.type === "imageNode" ? "Mô tả ảnh" : "Chữ hiển thị"}
                <Textarea name="label" autoFocus={editing.type !== "imageNode"} maxLength={1000} defaultValue={editing.data.label} />
              </label>
              <Button>Xong</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
