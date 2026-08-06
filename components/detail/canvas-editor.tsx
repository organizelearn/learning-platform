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
  Plus,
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

// ─── Custom node types ─────────────────────────────────────────────────────

function TextNode({ data, selected }: { data: { label: string }; selected?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-[120px] max-w-[400px] rounded-xl border-2 bg-card px-4 py-3 shadow-sm transition-shadow group relative",
        selected ? "border-primary shadow-md" : "border-border"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <p className="text-ui font-medium text-foreground whitespace-pre-wrap break-words">
        {data.label || "Văn bản"}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
    </div>
  );
}

const STICKY_COLORS = [
  { name: "yellow", bg: "bg-yellow-50 dark:bg-yellow-900/30", border: "#fbbf24", handle: "!bg-yellow-400", text: "text-yellow-900 dark:text-yellow-100" },
  { name: "green", bg: "bg-emerald-50 dark:bg-emerald-900/30", border: "#34d399", handle: "!bg-emerald-400", text: "text-emerald-900 dark:text-emerald-100" },
  { name: "blue", bg: "bg-blue-50 dark:bg-blue-900/30", border: "#60a5fa", handle: "!bg-blue-400", text: "text-blue-900 dark:text-blue-100" },
  { name: "pink", bg: "bg-pink-50 dark:bg-pink-900/30", border: "#f472b6", handle: "!bg-pink-400", text: "text-pink-900 dark:text-pink-100" },
  { name: "purple", bg: "bg-purple-50 dark:bg-purple-900/30", border: "#c084fc", handle: "!bg-purple-400", text: "text-purple-900 dark:text-purple-100" },
];

function StickyNode({ data, selected, id }: { data: { label: string; color?: string }; selected?: boolean; id: string }) {
  const colorObj = STICKY_COLORS.find(c => c.name === data.color) || STICKY_COLORS[0];
  const { setNodes } = useReactFlow();
  
  return (
    <>
      <NodeToolbar isVisible={selected} position={Position.Top} className="flex items-center gap-1 bg-card border border-border shadow-md p-1.5 rounded-lg mb-2">
        <div className="flex gap-1 mr-2 pr-2 border-r border-border">
          {STICKY_COLORS.map(c => (
            <button
              key={c.name}
              className="size-5 rounded-full border border-border"
              style={{ backgroundColor: c.border }}
              onClick={() => setNodes((nds) => nds.map(n => n.id === id ? { ...n, data: { ...n.data, color: c.name } } : n))}
            />
          ))}
        </div>
        <button 
          className="p-1 rounded text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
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
          <Copy className="size-4" />
        </button>
      </NodeToolbar>
      
      <div
        className={cn(
          "min-w-[140px] max-w-[280px] rounded-xl border-2 px-4 py-3 shadow-sm transition-shadow group relative",
          selected ? "shadow-md" : "border-transparent",
          colorObj.bg
        )}
        style={{ borderColor: selected ? colorObj.border : undefined }}
      >
        <Handle type="target" position={Position.Top} className={cn(colorObj.handle, "!border-card opacity-0 group-hover:opacity-100")} />
        <p className={cn("text-ui whitespace-pre-wrap break-words", colorObj.text)}>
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
        "size-28 flex items-center justify-center rounded-2xl border-2 bg-accent shadow-sm transition-shadow group relative",
        selected ? "border-primary shadow-md" : "border-border"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <Handle type="target" position={Position.Left} className="!bg-primary !border-card opacity-0 group-hover:opacity-100" />
      <p className="text-ui font-medium text-accent-foreground text-center px-2 break-words">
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
      <NodeToolbar isVisible={selected} position={Position.Top} className="flex items-center gap-1 bg-card border border-border shadow-md p-1.5 rounded-lg mb-2">
        <button 
          className="p-1 rounded text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          onClick={() => {
            const newUrl = prompt("Nhập URL hình ảnh:", data.url || "");
            if (newUrl !== null) {
              setNodes((nds) => nds.map(n => n.id === id ? { ...n, data: { ...n.data, url: newUrl } } : n));
            }
          }}
          title="Đổi ảnh"
        >
          <ImageIcon className="size-4" />
        </button>
      </NodeToolbar>
      <div
        className={cn(
          "rounded-xl border-2 bg-muted shadow-sm transition-shadow group relative overflow-hidden flex items-center justify-center",
          selected ? "border-primary shadow-md" : "border-border"
        )}
        style={{ minWidth: 200, minHeight: 150 }}
      >
        {data.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.url} alt="Canvas Image" className="max-w-[400px] max-h-[400px] object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-2 p-8 text-muted-foreground">
            <ImageIcon className="size-8 opacity-50" />
            <span className="text-utility font-medium">Chưa có ảnh</span>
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

// ─── Toolbar node adder ────────────────────────────────────────────────────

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

// ─── Save status indicator ─────────────────────────────────────────────────

type SaveStatus = "idle" | "saving" | "saved" | "error";

// ─── Main canvas editor ────────────────────────────────────────────────────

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

  // Debounced autosave (1.5s)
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

  // Manual save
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

  // Track changes for autosave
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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+D to duplicate
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        duplicateSelected();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [duplicateSelected]);

  // Double-click to edit label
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
      <header className="flex items-center gap-3 px-4 py-2.5 border-b border-border bg-card/90 backdrop-blur-sm z-30 shrink-0">
        <button
          onClick={() => router.back()}
          className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          aria-label="Quay lại"
        >
          <ArrowLeft className="size-4" />
        </button>

        <span className="text-ui font-medium text-foreground truncate flex-1">{title}</span>

        {/* Save status */}
        <div className="flex items-center gap-1.5 text-utility">
          {saveStatus === "saving" || isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
              <span className="text-muted-foreground">Đang lưu…</span>
            </>
          ) : saveStatus === "saved" ? (
            <>
              <CheckCircle2 className="size-3.5 text-success" />
              <span className="text-success">Đã lưu</span>
            </>
          ) : saveStatus === "error" ? (
            <span className="text-destructive">Lỗi lưu</span>
          ) : null}
        </div>

        <button
          onClick={handleManualSave}
          disabled={isPending}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-utility font-medium bg-primary text-primary-foreground hover:bg-primary/80 disabled:opacity-50 transition-colors"
        >
          <Save className="size-3.5" />
          Lưu
        </button>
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
            className="!bg-card !border-border rounded-lg"
          />

          {/* Add node toolbar */}
          <Panel position="top-left" className="flex flex-col gap-2 ml-2 mt-2 z-40">
            <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-sm p-2 shadow-sm">
              <p className="text-utility text-muted-foreground px-1 uppercase tracking-wide font-medium">
                Thêm
              </p>
              <button
                onClick={() => addNode("stickyNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm sticky note"
              >
                <StickyNote className="size-4 shrink-0 text-amber-500" />
                <span>Ghi chú</span>
              </button>
              <button
                onClick={() => addNode("textNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm văn bản tự do"
              >
                <Type className="size-4 shrink-0" />
                <span>Văn bản</span>
              </button>
              <button
                onClick={() => addNode("shapeNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm hình khối"
              >
                <Square className="size-4 shrink-0" />
                <span>Shape</span>
              </button>
              <button
                onClick={() => addNode("imageNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm hình ảnh (qua URL)"
              >
                <ImageIcon className="size-4 shrink-0" />
                <span>Hình ảnh</span>
              </button>
              <button
                onClick={() => addNode("group")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm vùng nhóm (Group)"
              >
                <Layout className="size-4 shrink-0" />
                <span>Nhóm</span>
              </button>
            </div>

            {selectedCount > 0 && (
              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-sm p-2 shadow-sm">
                <button
                  onClick={duplicateSelected}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <Copy className="size-4 shrink-0" />
                  Nhân bản (Ctrl+D)
                </button>
                <button
                  onClick={deleteSelected}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 className="size-4 shrink-0" />
                  Xoá ({selectedCount})
                </button>
              </div>
            )}
          </Panel>

          {/* Hint */}
          <Panel position="bottom-center" className="mb-2 pointer-events-none">
            <div className="rounded-full border border-border bg-card/80 backdrop-blur-sm px-4 py-1.5 text-utility text-muted-foreground shadow-sm flex items-center gap-2">
              <MousePointer2 className="size-3.5" />
              <span>Double-click để sửa chữ · Kéo để di chuyển · Kéo Handle để nối</span>
            </div>
          </Panel>
        </ReactFlow>

        {/* Label edit modal */}
        {editingLabel && (
          <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/20 backdrop-blur-sm">
            <div className="rounded-xl border border-border bg-card p-5 shadow-xl w-80 flex flex-col gap-3">
              <h2 className="text-ui font-semibold">Chỉnh sửa nội dung</h2>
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
                className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-ui outline-none focus:ring-1 focus:ring-ring"
              />
              <div className="flex items-center gap-2 justify-end">
                <button
                  onClick={() => setEditingLabel(null)}
                  className="rounded-lg px-3 py-1.5 text-meta text-muted-foreground hover:bg-secondary transition-colors"
                >
                  Huỷ
                </button>
                <button
                  onClick={commitLabelEdit}
                  className="rounded-lg px-3 py-1.5 text-meta bg-primary text-primary-foreground hover:bg-primary/80 transition-colors"
                >
                  Xong (Enter)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
