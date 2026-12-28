import { serve } from "@/lib/study/http";
import { navigationFor } from "@/lib/study/knowledge-index";

export async function GET(request: Request) {
  return serve(request, (actor) =>
    actor.demo
      ? Promise.resolve({ file: "", dir: "", nodes: [] })
      : navigationFor(actor.owner, new URL(request.url).searchParams.get("id") ?? ""),
  );
}
