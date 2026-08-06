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
        "min-w-[120px] max-w-[300px] rounded-xl border-2 bg-card px-4 py-3 shadow-sm transition-shadow",
        selected ? "border-primary shadow-md" : "border-border"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary !border-card" />
      <p className="text-ui font-medium text-foreground whitespace-pre-wrap break-words">
        {data.label || "Văn bản"}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-primary !border-card" />
    </div>
  );
}

function StickyNode({ data, selected }: { data: { label: string }; selected?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-[140px] max-w-[280px] rounded-xl border-2 px-4 py-3 shadow-sm transition-shadow",
        selected ? "border-ring shadow-md" : "border-transparent",
        "bg-yellow-50 dark:bg-yellow-900/30"
      )}
      style={{ borderColor: selected ? undefined : "#fbbf24" }}
    >
      <Handle type="target" position={Position.Top} className="!bg-yellow-400 !border-card" />
      <p className="text-ui text-yellow-900 dark:text-yellow-100 whitespace-pre-wrap break-words">
        {data.label || "Ghi chú dán"}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-yellow-400 !border-card" />
    </div>
  );
}

function ShapeNode({ data, selected }: { data: { label: string; shape?: string }; selected?: boolean }) {
  return (
    <div
      className={cn(
        "size-28 flex items-center justify-center rounded-2xl border-2 bg-accent shadow-sm transition-shadow",
        selected ? "border-primary shadow-md" : "border-border"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary !border-card" />
      <Handle type="target" position={Position.Left} className="!bg-primary !border-card" />
      <p className="text-ui font-medium text-accent-foreground text-center px-2 break-words">
        {data.label || "Shape"}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-primary !border-card" />
      <Handle type="source" position={Position.Right} className="!bg-primary !border-card" />
    </div>
  );
}

const NODE_TYPES: NodeTypes = {
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
};

// ─── Toolbar node adder ────────────────────────────────────────────────────

let nodeCounter = 0;
function makeId() {
  return `n${Date.now()}-${++nodeCounter}`;
}

function makeNode(type: string, position = { x: 200, y: 150 }): Node {
  const labels: Record<string, string> = {
    textNode: "Văn bản mới",
    stickyNode: "Ghi chú dán",
    shapeNode: "Shape",
  };
  return {
    id: makeId(),
    type,
    position,
    data: { label: labels[type] ?? "Node" },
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

  // Debounced autosave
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
      }, 2000);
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

  const deleteSelected = () => {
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
  };

  // Double-click to edit label
  const onNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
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
          className="bg-background"
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} className="opacity-30" />
          <Controls />
          <MiniMap
            nodeColor={(n) => {
              if (n.type === "stickyNode") return "#fbbf24";
              if (n.type === "shapeNode") return "var(--accent-foreground)";
              return "var(--primary)";
            }}
            className="!bg-card !border-border rounded-lg"
          />

          {/* Add node toolbar */}
          <Panel position="top-left" className="flex flex-col gap-2 ml-2 mt-2">
            <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-sm p-2 shadow-sm">
              <p className="text-utility text-muted-foreground px-1 uppercase tracking-wide font-medium">
                Thêm
              </p>
              <button
                onClick={() => addNode("textNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm ô văn bản"
              >
                <Type className="size-4 shrink-0" />
                <span>Văn bản</span>
              </button>
              <button
                onClick={() => addNode("stickyNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm sticky note"
              >
                <StickyNote className="size-4 shrink-0" />
                <span>Sticky note</span>
              </button>
              <button
                onClick={() => addNode("shapeNode")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta hover:bg-secondary hover:text-foreground transition-colors text-muted-foreground"
                title="Thêm shape"
              >
                <Square className="size-4 shrink-0" />
                <span>Shape</span>
              </button>
            </div>

            {selectedCount > 0 && (
              <button
                onClick={deleteSelected}
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-card/90 px-3 py-2 text-meta text-destructive hover:bg-destructive/10 transition-colors shadow-sm backdrop-blur-sm"
              >
                <Trash2 className="size-4 shrink-0" />
                Xoá ({selectedCount})
              </button>
            )}
          </Panel>

          {/* Hint */}
          <Panel position="bottom-center" className="mb-2">
            <div className="rounded-full border border-border bg-card/80 backdrop-blur-sm px-3 py-1 text-utility text-muted-foreground shadow-sm">
              Double-click để chỉnh tên · Kéo để di chuyển · Nối các node bằng cách kéo từ handle
            </div>
          </Panel>
        </ReactFlow>

        {/* Label edit modal */}
        {editingLabel && (
          <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/20 backdrop-blur-sm">
            <div className="rounded-xl border border-border bg-card p-5 shadow-xl w-80 flex flex-col gap-3">
              <h2 className="text-ui font-semibold">Chỉnh sửa nhãn</h2>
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
                rows={3}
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
                  Xong
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
