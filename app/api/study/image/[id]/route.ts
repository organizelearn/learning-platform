import { readFile } from "node:fs/promises";
import path from "node:path";
import { getSession } from "@/lib/auth-guard";
import { storage } from "@/lib/storage";
import { isDemo } from "@/lib/study/access";
import { demoFolder, testing } from "@/lib/study/store";
import { wordImageKey } from "@/lib/storage/word-key";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return new Response(null, { status: 404 });

  const host = request.headers.get("host");
  const headers = {
    "Content-Type": "image/webp",
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  };

  if (isDemo(host)) {
    const space = /(?:^|; )study-space=([a-z0-9]{1,80})/i.exec(
      request.headers.get("cookie") ?? "",
    );
    const file = path.join(
      demoFolder({ space: testing ? space?.[1] : undefined }),
      "images",
      `${id}.webp`,
    );
    const data = await readFile(file).catch(() => null);
    return data ? new Response(data, { status: 200, headers }) : new Response(null, { status: 404 });
  }

  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const key = wordImageKey(session.user.id, id);
  const remote = await storage().createReadUrl(key, 120);
  if (remote) {
    return new Response(null, {
      status: 302,
      headers: { Location: remote, "Cache-Control": "private, no-store" },
    });
  }
  try {
    const stream = await storage().read(key);
    if (!stream) return new Response(null, { status: 404 });
    return new Response(stream, {
      status: 200,
      headers: { ...headers, "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
