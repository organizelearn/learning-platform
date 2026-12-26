// Shared by the canvas on screen and the check on the server.
export const nodeTypes = ["textNode", "stickyNode", "shapeNode", "imageNode", "groupNode"] as const;
export const nodeColors = ["yellow", "green", "blue", "pink", "purple"] as const;
export type NodeKind = (typeof nodeTypes)[number];
export type NodeColor = (typeof nodeColors)[number];
export type Idea = {
  id: string;
  type?: NodeKind;
  position: { x: number; y: number };
  width?: number;
  height?: number;
  data: { label: string; color?: NodeColor; url?: string };
};
export type Link = { id: string; source: string; target: string };

type Loose = Omit<Idea, "type"> & { type?: string };

/** Only what is saved. Selection, measured size and other screen state stay out. */
export function toBoard(nodes: Loose[], edges: Link[]): { nodes: Idea[]; edges: Link[] } {
  const ids = new Set(nodes.map((n) => n.id));
  return {
    nodes: nodes.map(({ id, type, position, width, height, data: { label, color, url } }) => ({
      id,
      ...(nodeTypes.includes(type as NodeKind) ? { type: type as NodeKind } : {}),
      position: { x: position.x, y: position.y },
      ...(type === "groupNode" ? { width: width ?? 400, height: height ?? 260 } : {}),
      data: { label, ...(color ? { color } : {}), ...(url !== undefined ? { url } : {}) },
    })),
    edges: edges
      .filter((e) => ids.has(e.source) && ids.has(e.target))
      .map(({ id, source, target }) => ({ id, source, target })),
  };
}
