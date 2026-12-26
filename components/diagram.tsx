"use client";

import { useState } from "react";
import { ReactFlow, Background, Controls, useEdgesState, useNodesState, addEdge, type Node, type Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { editLibrary, type readItem } from "@/app/actions/library";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Board = NonNullable<NonNullable<Awaited<ReturnType<typeof readItem>>>["board"]>;
type Idea = Node<{ label: string }>;

export default function Diagram({ board, done }: { board: Board; done: () => void }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(board.nodes as unknown as Idea[]);
  const [edges, setEdges, onEdgesChange] = useEdgesState(board.edges as unknown as Edge[]);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setBusy(true);
    try {
      const result = await editLibrary({
        op: "diagram", id: board.itemId, version: board.updatedAt.toISOString(),
        nodes: nodes.map(({ id, position, data }) => ({ id, position, data })),
        edges: edges.map(({ id, source, target }) => ({ id, source, target })),
      });
      if (result.ok) done();
      else setError(result.error || "Chưa lưu được.");
    } catch { setError("Chưa kết nối được máy chủ."); }
    finally { setBusy(false); }
  }
  return (
    <div className="grid min-w-0 gap-3">
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!label.trim()) return;
        setNodes([...nodes, { id: crypto.randomUUID(), data: { label: label.trim() },
          position: { x: 20 + nodes.length % 2 * 170, y: 20 + Math.floor(nodes.length / 2) * 90 } }]);
        setLabel("");
      }}>
        <Input aria-label="Ý tưởng" value={label} maxLength={150} placeholder="Nhập ý tưởng"
          onChange={(e) => setLabel(e.target.value)} />
        <Button disabled={!label.trim()}>Thêm nút</Button>
      </form>
      <small>Kéo nút để di chuyển. Kéo từ chấm dưới sang chấm trên để nối hai ý.</small>
      <div className="h-[44dvh] rounded-lg border bg-white text-black">
        <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onConnect={(connection) => setEdges((old) => addEdge(connection, old))}
          fitView fitViewOptions={{ maxZoom: 1 }} deleteKeyCode={["Delete", "Backspace"]}>
          <Background /><Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={save}>Lưu canvas</Button>
        <Button variant="outline" onClick={() => {
          const ids = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
          setNodes(nodes.filter((n) => !ids.has(n.id)));
          setEdges(edges.filter((e) => !e.selected && !ids.has(e.source) && !ids.has(e.target)));
        }}>Bỏ phần đã chọn</Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
