"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  BackgroundVariant,
  type Connection,
  type NodeTypes,
  type Node,
  type Edge,
  Panel,
  Handle,
  Position,
  NodeToolbar,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowLeft,
  Save,
  StickyNote,
  Square,
  Type,
  CheckCircle2,
  Loader2,
  Trash2,
  Image as ImageIcon,
  Copy,
  Layout,
  MousePointer2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { saveBoardData } from "@/app/actions/board";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// ─── Custom node types ─────────────────────────────────────────────────────

function TextNode({ data, selected }: { data: { label: string }; selected?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-[120px] max-w-[400px] rounded-2xl border-2 bg-card px-4 py-3 shadow-md transition-shadow group relative",
        selected ? "border-primary shadow-lg ring-2 ring-primary/20" : "border-border/80"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <p className="text-sm font-medium text-foreground whitespace-pre-wrap break-words leading-relaxed">
        {data.label || "Văn bản"}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
    </div>
  );
}

const STICKY_COLORS = [
  { name: "yellow", bg: "bg-amber-500/10 dark:bg-amber-500/20", border: "#f59e0b", handle: "!bg-amber-400", text: "text-amber-950 dark:text-amber-100" },
  { name: "green", bg: "bg-emerald-500/10 dark:bg-emerald-500/20", border: "#10b981", handle: "!bg-emerald-400", text: "text-emerald-950 dark:text-emerald-100" },
  { name: "blue", bg: "bg-sky-500/10 dark:bg-sky-500/20", border: "#0ea5e9", handle: "!bg-sky-400", text: "text-sky-950 dark:text-sky-100" },
  { name: "pink", bg: "bg-pink-500/10 dark:bg-pink-500/20", border: "#ec4899", handle: "!bg-pink-400", text: "text-pink-950 dark:text-pink-100" },
  { name: "purple", bg: "bg-purple-500/10 dark:bg-purple-500/20", border: "#a855f7", handle: "!bg-purple-400", text: "text-purple-950 dark:text-purple-100" },
];

function StickyNode({ data, selected, id }: { data: { label: string; color?: string }; selected?: boolean; id: string }) {
  const colorObj = STICKY_COLORS.find(c => c.name === data.color) || STICKY_COLORS[0];
  const { setNodes } = useReactFlow();
  
  return (
    <>
      <NodeToolbar isVisible={selected} position={Position.Top} className="flex items-center gap-1.5 bg-card/95 backdrop-blur-sm border border-border shadow-lg p-1.5 rounded-2xl mb-2">
        <div className="flex gap-1.5 mr-1 pr-2 border-r border-border/60">
          {STICKY_COLORS.map(c => (
            <button
              key={c.name}
              className="size-5 rounded-full border border-border shadow-2xs hover:scale-110 transition-transform"
              style={{ backgroundColor: c.border }}
              onClick={() => setNodes((nds) => nds.map(n => n.id === id ? { ...n, data: { ...n.data, color: c.name } } : n))}
            />
          ))}
        </div>
        <Button 
          variant="ghost"
          size="icon-xs"
          className="rounded-lg"
          onClick={() => {
            setNodes((nds) => {
              const nodeToCopy = nds.find(n => n.id === id);
              if (!nodeToCopy) return nds;
              const newNode = {
                ...nodeToCopy,
                id: `n${Date.now()}`,
                position: { x: nodeToCopy.position.x + 20, y: nodeToCopy.position.y + 20 },
                selected: false
              };
              return [...nds, newNode];
            });
          }}
          title="Nhân bản (Ctrl+D)"
        >
          <Copy className="size-3.5" />
        </Button>
      </NodeToolbar>
      
      <div
        className={cn(
          "min-w-[150px] max-w-[280px] rounded-2xl border-2 px-4 py-3.5 shadow-sm transition-shadow group relative backdrop-blur-xs",
          selected ? "shadow-lg ring-2 ring-primary/20" : "border-border/40",
          colorObj.bg
        )}
        style={{ borderColor: selected ? colorObj.border : undefined }}
      >
        <Handle type="target" position={Position.Top} className={cn(colorObj.handle, "!border-card opacity-0 group-hover:opacity-100")} />
        <p className={cn("text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed font-medium", colorObj.text)}>
          {data.label || "Ghi chú dán"}
        </p>
        <Handle type="source" position={Position.Bottom} className={cn(colorObj.handle, "!border-card opacity-0 group-hover:opacity-100")} />
      </div>
    </>
  );
}

function ShapeNode({ data, selected }: { data: { label: string; shape?: string }; selected?: boolean }) {
  return (
    <div
      className={cn(
        "size-28 flex items-center justify-center rounded-3xl border-2 bg-accent shadow-md transition-shadow group relative",
        selected ? "border-primary shadow-lg ring-2 ring-primary/20" : "border-border/80"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <Handle type="target" position={Position.Left} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <p className="text-xs sm:text-sm font-semibold text-accent-foreground text-center px-2 break-words">
        {data.label || "Shape"}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <Handle type="source" position={Position.Right} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
    </div>
  );
}

function ImageNode({ data, selected, id }: { data: { url: string; label?: string }; selected?: boolean; id: string }) {
  const { setNodes } = useReactFlow();
  return (
    <>
      <NodeToolbar isVisible={selected} position={Position.Top} className="flex items-center gap-1.5 bg-card/95 backdrop-blur-sm border border-border shadow-lg p-1.5 rounded-2xl mb-2">
        <Button 
          variant="ghost"
          size="icon-xs"
          className="rounded-lg"
          onClick={() => {
            const newUrl = prompt("Nhập URL hình ảnh:", data.url || "");
            if (newUrl !== null) {
              setNodes((nds) => nds.map(n => n.id === id ? { ...n, data: { ...n.data, url: newUrl } } : n));
            }
          }}
          title="Đổi ảnh"
        >
          <ImageIcon className="size-3.5" />
        </Button>
      </NodeToolbar>
      <div
        className={cn(
          "rounded-2xl border-2 bg-muted/60 shadow-md transition-shadow group relative overflow-hidden flex items-center justify-center",
          selected ? "border-primary shadow-lg ring-2 ring-primary/20" : "border-border/80"
        )}
        style={{ minWidth: 200, minHeight: 150 }}
      >
        {data.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.url} alt="Canvas Image" className="max-w-[400px] max-h-[400px] object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-2 p-8 text-muted-foreground">
            <ImageIcon className="size-8 opacity-40" />
            <span className="text-xs font-medium">Chưa có ảnh</span>
          </div>
        )}
        <Handle type="target" position={Position.Top} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
        <Handle type="source" position={Position.Bottom} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      </div>
    </>
  );
}

const NODE_TYPES: NodeTypes = {
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
  imageNode: ImageNode,
};

let nodeCounter = 0;
function makeId() {
  return `n${Date.now()}-${++nodeCounter}`;
}

function makeNode(type: string, position = { x: 200, y: 150 }): Node {
  const labels: Record<string, string> = {
    textNode: "Văn bản mới",
    stickyNode: "Ghi chú",
    shapeNode: "Shape",
    imageNode: "",
  };
  
  if (type === "group") {
    return {
      id: makeId(),
      type: "group",
      position,
      style: { width: 400, height: 300 },
      data: {},
    };
  }
  
  return {
    id: makeId(),
    type,
    position,
    data: { label: labels[type] ?? "Node", color: "yellow", url: "" },
  };
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

type Props = {
  itemId: string;
  title: string;
  initialNodes: Node[];
  initialEdges: Edge[];
};

export function CanvasEditor({ itemId, title, initialNodes, initialEdges }: Props) {
  const router = useRouter();
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [isPending, startTransition] = useTransition();
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [editingLabel, setEditingLabel] = useState<string | null>(null);
  const [labelInput, setLabelInput] = useState("");

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges]
  );

  const scheduleAutoSave = useCallback(
    (n: Node[], e: Edge[]) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSaveStatus("idle");
      saveTimerRef.current = setTimeout(() => {
        setSaveStatus("saving");
        startTransition(async () => {
          const res = await saveBoardData({ itemId, nodes: n, edges: e });
          if (res.ok) {
            setSaveStatus("saved");
            setTimeout(() => setSaveStatus("idle"), 2000);
          } else {
            setSaveStatus("error");
            toast.error(res.error ?? "Không lưu được canvas.");
          }
        });
      }, 1500);
    },
    [itemId]
  );

  function handleManualSave() {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveStatus("saving");
    startTransition(async () => {
      const res = await saveBoardData({ itemId, nodes, edges });
      if (res.ok) {
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus("idle"), 2000);
      } else {
        setSaveStatus("error");
        toast.error(res.error ?? "Không lưu được canvas.");
      }
    });
  }

  const handleNodesChange = useCallback(
    (changes: Parameters<typeof onNodesChange>[0]) => {
      onNodesChange(changes);
      scheduleAutoSave(nodes, edges);
    },
    [onNodesChange, scheduleAutoSave, nodes, edges]
  );

  const handleEdgesChange = useCallback(
    (changes: Parameters<typeof onEdgesChange>[0]) => {
      onEdgesChange(changes);
      scheduleAutoSave(nodes, edges);
    },
    [onEdgesChange, scheduleAutoSave, nodes, edges]
  );

  const addNode = (type: string) => {
    const viewportCenter = { x: 300 + Math.random() * 100, y: 200 + Math.random() * 100 };
    const node = makeNode(type, viewportCenter);
    setNodes((nds) => {
      const updated = [...nds, node];
      scheduleAutoSave(updated, edges);
      return updated;
    });
  };

  const deleteSelected = useCallback(() => {
    setNodes((nds) => {
      const updated = nds.filter((n) => !n.selected);
      setEdges((eds) => {
        const ids = new Set(nds.filter((n) => n.selected).map((n) => n.id));
        const updatedEdges = eds.filter((e) => !ids.has(e.source) && !ids.has(e.target));
        scheduleAutoSave(updated, updatedEdges);
        return updatedEdges;
      });
      return updated;
    });
  }, [setNodes, setEdges, scheduleAutoSave]);

  const duplicateSelected = useCallback(() => {
    setNodes((nds) => {
      const selectedNodes = nds.filter((n) => n.selected);
      if (selectedNodes.length === 0) return nds;
      
      const newNodes = selectedNodes.map(n => ({
        ...n,
        id: makeId(),
        position: { x: n.position.x + 30, y: n.position.y + 30 },
        selected: true,
      }));
      
      const updated = [...nds.map(n => ({...n, selected: false})), ...newNodes];
      scheduleAutoSave(updated, edges);
      return updated;
    });
  }, [setNodes, edges, scheduleAutoSave]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        duplicateSelected();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [duplicateSelected]);

  const onNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === "imageNode" || node.type === "group") return;
      setEditingLabel(node.id);
      setLabelInput((node.data as { label: string }).label || "");
    },
    []
  );

  const commitLabelEdit = () => {
    if (!editingLabel) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === editingLabel ? { ...n, data: { ...n.data, label: labelInput } } : n
      )
    );
    scheduleAutoSave(nodes, edges);
    setEditingLabel(null);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const selectedCount = nodes.filter((n) => n.selected).length;

  return (
    <div className="flex flex-col h-[calc(100dvh-0px)]" style={{ minHeight: "500px" }}>
      {/* Top bar */}
      <header className="flex items-center gap-3 px-4 py-2.5 border-b border-border/80 bg-card/90 backdrop-blur-md z-30 shrink-0">
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => router.back()}
          className="rounded-lg"
          aria-label="Quay lại"
        >
          <ArrowLeft className="size-4" />
        </Button>

        <span className="text-sm sm:text-base font-display font-semibold text-foreground truncate flex-1">{title}</span>

        {/* Save status */}
        <div className="flex items-center gap-1.5 text-xs">
          {saveStatus === "saving" || isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
              <span className="text-muted-foreground">Đang lưu…</span>
            </>
          ) : saveStatus === "saved" ? (
            <>
              <CheckCircle2 className="size-3.5 text-success" />
              <span className="text-success font-medium">Đã lưu</span>
            </>
          ) : saveStatus === "error" ? (
            <span className="text-destructive font-medium">Lỗi lưu</span>
          ) : null}
        </div>

        <Button
          size="xs"
          onClick={handleManualSave}
          disabled={isPending}
          className="rounded-xl gap-1.5 shadow-xs"
        >
          <Save className="size-3.5" />
          Lưu bảng
        </Button>
      </header>

      {/* Canvas */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={onConnect}
          onNodeDoubleClick={onNodeDoubleClick}
          nodeTypes={NODE_TYPES}
          fitView
          deleteKeyCode={["Backspace", "Delete"]}
          multiSelectionKeyCode={["Shift", "Control", "Meta"]}
          className="bg-background"
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} className="opacity-30" />
          <Controls />
          <MiniMap
            nodeColor={(n) => {
              if (n.type === "stickyNode") return "#fbbf24";
              if (n.type === "shapeNode") return "var(--accent-foreground)";
              if (n.type === "group") return "transparent";
              if (n.type === "imageNode") return "#9ca3af";
              return "var(--primary)";
            }}
            className="!bg-card !border-border/80 rounded-2xl shadow-md"
          />

          {/* Add node toolbar */}
          <Panel position="top-left" className="flex flex-col gap-2 ml-2 mt-2 z-40">
            <Card className="flex flex-col gap-1 rounded-2xl border-border/80 bg-card/95 backdrop-blur-md p-1.5 shadow-lg">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-2 py-1">
                Thêm phần tử
              </p>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => addNode("stickyNode")}
                className="justify-start gap-2 rounded-xl text-xs"
                title="Thêm sticky note"
              >
                <StickyNote className="size-3.5 shrink-0 text-amber-500" />
                <span>Ghi chú dán</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => addNode("textNode")}
                className="justify-start gap-2 rounded-xl text-xs"
                title="Thêm văn bản tự do"
              >
                <Type className="size-3.5 shrink-0 text-blue-500" />
                <span>Văn bản</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => addNode("shapeNode")}
                className="justify-start gap-2 rounded-xl text-xs"
                title="Thêm hình khối"
              >
                <Square className="size-3.5 shrink-0 text-purple-500" />
                <span>Khối Shape</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => addNode("imageNode")}
                className="justify-start gap-2 rounded-xl text-xs"
                title="Thêm hình ảnh (qua URL)"
              >
                <ImageIcon className="size-3.5 shrink-0 text-emerald-500" />
                <span>Hình ảnh</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => addNode("group")}
                className="justify-start gap-2 rounded-xl text-xs"
                title="Thêm vùng nhóm (Group)"
              >
                <Layout className="size-3.5 shrink-0 text-pink-500" />
                <span>Vùng Nhóm</span>
              </Button>
            </Card>

            {selectedCount > 0 && (
              <Card className="flex flex-col gap-1 rounded-2xl border-border/80 bg-card/95 backdrop-blur-md p-1.5 shadow-lg">
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={duplicateSelected}
                  className="justify-start gap-2 rounded-xl text-xs"
                >
                  <Copy className="size-3.5 shrink-0" />
                  <span>Nhân bản (Ctrl+D)</span>
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={deleteSelected}
                  className="justify-start gap-2 rounded-xl text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5 shrink-0" />
                  <span>Xoá ({selectedCount})</span>
                </Button>
              </Card>
            )}
          </Panel>

          {/* Hint */}
          <Panel position="bottom-center" className="mb-3 pointer-events-none">
            <div className="rounded-full border border-border/80 bg-card/90 backdrop-blur-md px-4 py-1.5 text-xs text-muted-foreground shadow-sm flex items-center gap-2">
              <MousePointer2 className="size-3.5" />
              <span>Double-click để sửa chữ · Kéo để di chuyển · Kéo Handle tròn để nối</span>
            </div>
          </Panel>
        </ReactFlow>

        {/* Label edit modal */}
        {editingLabel && (
          <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/40 backdrop-blur-xs">
            <Card className="rounded-3xl border-border/80 bg-card p-5 shadow-2xl w-88 flex flex-col gap-3.5">
              <h2 className="text-sm font-semibold font-display">Chỉnh sửa nội dung</h2>
              <textarea
                autoFocus
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    commitLabelEdit();
                  }
                  if (e.key === "Escape") {
                    setEditingLabel(null);
                  }
                }}
                rows={4}
                placeholder="Nhập nội dung... (Shift+Enter để xuống dòng)"
                className="w-full resize-none rounded-2xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
              />
              <div className="flex items-center gap-2 justify-end">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setEditingLabel(null)}
                  className="rounded-xl"
                >
                  Huỷ
                </Button>
                <Button
                  size="xs"
                  onClick={commitLabelEdit}
                  className="rounded-xl shadow-xs"
                >
                  Xong (Enter)
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
