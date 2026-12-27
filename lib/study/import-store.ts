import { randomUUID } from "node:crypto";
import type { PrismaClient, Prisma } from "@/lib/generated/prisma/client";
import type { Doc } from "./docs";
import type { ImportState, Preview } from "./import";

type Db = PrismaClient;
const json = (value: unknown) => JSON.parse(JSON.stringify(value));

export async function lastImport(db: Pick<Db, "studyDoc">, ownerId: string) {
  const row = await db.studyDoc.findFirst({
    where: { ownerId, key: "import" },
    orderBy: { version: "desc" },
    select: { doc: true },
  });
  return (row?.doc as unknown as Doc<ImportState> | undefined) ?? undefined;
}

// One transaction: the edition, the pointer and the record of the batch, or none of them.
export async function publishImport(
  db: Db,
  ownerId: string,
  preview: Preview,
  // Typed by the owner after reading the preview.
  confirmed: string,
  publishReferences?: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<{ state: "published" | "known" | "same"; version: number }> {
  const before = await lastImport(db, ownerId);
  // The answer to the first command was lost. It did go through.
  if (before?.value.batch === confirmed) return { state: "known", version: before.version };
  if (preview.batch !== confirmed || (before?.version ?? 0) !== preview.baseVersion)
    throw Error("STALE · Nguồn hoặc kho đã đổi từ lần xem trước. Hãy xem lại rồi xác nhận mã mới.");
  const { catalog, batch, commit, scope, counts, records } = preview;
  if (!catalog || preview.issues.some((i) => i.level === "error"))
    throw Error("Lô còn lỗi nên không công bố gì.");
  if (!catalog.entries.length) throw Error("Chưa có bài nào được duyệt để công bố.");
  if (!counts.new && !counts.changed && !counts.moved && !counts.hidden)
    return { state: "same", version: preview.baseVersion };
  const version = preview.baseVersion + 1;
  const { digest } = catalog;
  try {
    await db.$transaction(
      async (tx) => {
        const owner = await tx.user.findUnique({ where: { id: ownerId } });
        if (!owner || (await tx.user.count()) !== 1) throw Error("Chưa xác nhận chủ.");
        await publishReferences?.(tx);
        const value: ImportState = { batch, commit, scope, catalog: digest, counts, records };
        const id = randomUUID();
        const doc: Doc<ImportState> = {
          id,
          key: "import",
          version,
          at: new Date().toISOString(),
          digest: batch,
          value,
        };
        // Same key as any other publication from this base, so only one of them can win.
        await tx.studyDoc.create({
          data: { ownerId, key: "import", version, id, doc: json(doc) },
        });
        await tx.studyEdition.createMany({
          data: [{ digest, catalog: json(catalog) }],
          skipDuplicates: true,
        });
        await tx.studyPointer.upsert({
          where: { id: "main" },
          update: { digest },
          create: { id: "main", digest },
        });
      },
      { timeout: publishReferences ? 180_000 : 60_000 },
    );
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e;
    throw Error("STALE · Một lần công bố khác vừa xong trước. Hãy xem lại.");
  }
  return { state: "published", version };
}
