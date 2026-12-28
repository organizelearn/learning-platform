import { z } from "zod";
import { getDbUnfiltered } from "@/lib/db";
import { serve } from "@/lib/study/http";
import { catalogFor } from "@/lib/study/store";
import { StudyError } from "@/lib/study/logic";
import { requireRoom } from "@/lib/study/usage";
import { pageFrom, place } from "@/lib/paging";

const key = z
  .string()
  .max(1210)
  .regex(/^(lesson|file):.+$/);
const update = z
  .object({
    key,
    version: z.number().int().nonnegative(),
    change: z.union([
      z.object({ favorite: z.boolean() }).strict(),
      z
        .object({
          section: z.string().max(1500),
          fraction: z.number().min(0).max(1),
          branch: z.enum(["", "academic", "general"]),
        })
        .strict(),
    ]),
  })
  .strict();

export async function GET(request: Request) {
  return serve(request, async (actor) => {
    if (actor.demo) throw new StudyError("Cần đăng nhập để đồng bộ.", 401);
    const ownerId = actor.owner;
    const query = new URL(request.url).searchParams;
    const table = getDbUnfiltered().readingState;
    if (query.has("key")) {
      const name = key.safeParse(query.get("key"));
      if (!name.success) throw new StudyError("Địa chỉ bài không hợp lệ.", 400);
      const state = await table.findUnique({ where: { ownerId_key: { ownerId, key: name.data } } });
      return { state };
    }
    const where = { ownerId, ...(query.get("list") === "favorites" ? { favorite: true } : {}) };
    const at = place(await table.count({ where }), pageFrom(query.get("page")), 10);
    const rows = await table.findMany({
      where,
      orderBy: [{ lastRead: "desc" }, { key: "asc" }],
      take: 10,
      skip: (at.page - 1) * 10,
    });
    return { ...at, rows };
  });
}

export async function POST(request: Request) {
  return serve(request, async (actor) => {
    if (actor.demo) throw new StudyError("Cần đăng nhập để đồng bộ.", 401);
    const parsed = update.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new StudyError("Dữ liệu đọc không hợp lệ.", 400);
    const { key, version, change } = parsed.data;
    const ownerId = actor.owner,
      db = getDbUnfiltered();
    const id = key.slice(key.indexOf(":") + 1);
    const title = key.startsWith("lesson:")
      ? (await catalogFor(actor)).entries.find((e) => e.lesson.item.id === id)?.lesson.item.title
      : (await db.$queryRaw<{ title: string }[]>`SELECT title FROM study_kb.documents WHERE path=${id}`)[0]?.title;
    if (!title) throw new StudyError("Bài không còn trong kho.", 404);
    await requireRoom(actor, "db");
    const where = { ownerId, key };
    const data = { title, ...change, ...("favorite" in change ? {} : { lastRead: new Date() }) };
    const saved =
      version === 0
        ? await db.readingState.createMany({ data: [{ ...where, ...data }], skipDuplicates: true })
        : await db.readingState.updateMany({
            where: { ...where, version },
            data: { ...data, version: { increment: 1 } },
          });
    if (!saved.count) throw new StudyError("Bài đã thay đổi trên thiết bị khác.", 409);
    return { version: version + 1 };
  });
}
