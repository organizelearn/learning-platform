import { type NextRequest, NextResponse } from "next/server";
import { requireSessionOr401 } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, response } = await requireSessionOr401();
  if (!session) return response;

  const { id } = await params;

  try {
    const item = await getDb().item.findUnique({
      where: { id },
      select: { storageKey: true, mime: true, title: true },
    });

    if (item?.storageKey) {
      const store = storage();
      const readUrl = await store.createReadUrl(item.storageKey, 3600);
      if (readUrl) return NextResponse.redirect(readUrl);

      const stream = await store.read(item.storageKey);
      if (stream) {
        return new NextResponse(stream, {
          headers: {
            "Content-Type": item.mime ?? "application/octet-stream",
            "Content-Disposition": `inline; filename="${encodeURIComponent(item.title ?? "file")}"`,
            "Cache-Control": "private, max-age=300",
          },
        });
      }
    }
  } catch {
    // ignore
  }

  return NextResponse.json({ error: "Không tìm thấy tệp." }, { status: 404 });
}
