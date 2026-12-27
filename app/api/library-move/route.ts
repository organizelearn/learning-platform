import { getDbUnfiltered } from "@/lib/db";
import { storage } from "@/lib/storage";
import { serve } from "@/lib/study/http";
import { checkItem, cleanLibrary, moveInput, openObject, readLibrary } from "@/lib/study/library-move";
import { StudyError } from "@/lib/study/logic";
import { lastBackup } from "@/lib/study/personal-store";
import type { Actor } from "@/lib/study/store";
import { usageFor } from "@/lib/study/usage";

// Asked only by the library on Windows, with the owner's session. See lib/study/library-move.ts.
function need(actor: Actor) {
  if (actor.demo) throw new StudyError("Bản xem thử không có thư viện cũ để chuyển.", 409);
  return actor;
}
export function GET(request: Request) {
  return serve(request, async (actor) => {
    const { owner } = need(actor);
    const db = getDbUnfiltered();
    const params = new URL(request.url).searchParams;
    const file = params.get("file");
    if (file)
      return new Response(await openObject(db, storage(), file), {
        headers: { "Cache-Control": "no-store, private", "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff", "Content-Disposition": "attachment" },
      });
    const check = params.get("check");
    if (check) return checkItem(db, storage(), check);
    const [library, usage, backup] = await Promise.all([readLibrary(db), usageFor(actor), lastBackup(actor)]);
    return { owner, ...library, db: usage.db.reading, lastBackup: backup };
  });
}
export function POST(request: Request) {
  return serve(request, async (actor) => {
    const { owner } = need(actor);
    const input = moveInput.safeParse(await request.json().catch(() => null));
    if (!input.success) throw new StudyError("Yêu cầu dọn không hợp lệ.");
    if (input.data.owner !== owner) throw new StudyError("Thư viện này thuộc tài khoản khác nên không dọn.", 403);
    return cleanLibrary(getDbUnfiltered(), storage(), input.data);
  });
}
