import { serve } from "@/lib/study/http";
import { knowledgeIndex, navigationFor } from "@/lib/study/knowledge-index";

export async function GET(request: Request) {
  return serve(request, async (actor) => {
    if (actor.demo) return { file: "", dir: "", nodes: [] };
    const params = new URL(request.url).searchParams;
    const dir = params.get("dir");
    if (dir === null) return navigationFor(actor.owner, params.get("id") ?? "");
    if (!dir || dir.length > 1200 || dir.split("/").some((s) => !s || s === "." || s === ".."))
      return { nodes: [] };
    const index = await knowledgeIndex(actor.owner);
    return { nodes: await index.children(dir, true) };
  });
}
