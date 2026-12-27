import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getSession } from "@/lib/auth-guard";
import { storage } from "@/lib/storage";
import { isDemo } from "@/lib/study/access";
import { StudyError } from "@/lib/study/logic";
import { demoFolder, testing, type Actor } from "@/lib/study/store";
import { requireRoom, forgetFileUsage } from "@/lib/study/usage";
import { wordImageKey } from "@/lib/storage/word-key";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

async function resolveActor(request: Request): Promise<Actor> {
  const host = request.headers.get("host");
  if (request.headers.get("sec-fetch-site") === "cross-site")
    throw new StudyError("Sai nguồn.", 403);
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host)
    throw new StudyError("Sai nguồn yêu cầu.", 403);
  if (isDemo(host)) {
    const space = /(?:^|; )study-space=([a-z0-9]{1,80})/i.exec(
      request.headers.get("cookie") ?? "",
    );
    return { demo: true, space: testing ? space?.[1] : undefined };
  }
  const session = await getSession();
  if (!session) throw new StudyError("Phiên hết hạn hoặc không phải chủ kho.", 401);
  return { demo: false, owner: session.user.id };
}

export async function POST(request: Request) {
  try {
    const actor = await resolveActor(request);
    if (!actor.demo) await requireRoom(actor, "files");
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File))
      throw new StudyError("Chọn một tệp ảnh để tải lên.");
    if (!ALLOWED.has(file.type))
      throw new StudyError("Chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc GIF.");
    if (file.size <= 0 || file.size > MAX_BYTES)
      throw new StudyError("Ảnh phải nhỏ hơn 5 MB.");

    const raw = Buffer.from(await file.arrayBuffer());
    const webp = await sharp(raw, { limitInputPixels: 48_000_000 })
      .rotate()
      .resize(800, 800, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const id = randomUUID();
    if (actor.demo) {
      const dir = path.join(demoFolder(actor), "images");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `${id}.webp`), webp);
    } else {
      await storage().write(wordImageKey(actor.owner, id), new Uint8Array(webp));
      forgetFileUsage();
    }
    return Response.json(
      { id, url: `/api/study/image/${id}` },
      { status: 201, headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    if (error instanceof StudyError)
      return Response.json({ error: error.message }, { status: error.status });
    return Response.json(
      { error: "Không lưu được ảnh. Bạn vẫn có thể lưu từ và thêm ảnh sau." },
      { status: 500 },
    );
  }
}
