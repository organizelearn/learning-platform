import { DocumentDetail } from "@/components/detail/document-detail";
import { DetailLayout } from "@/components/detail/detail-layout";
import { loadItem } from "@/components/detail/load";
import { requireLibrary } from "@/components/library";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireLibrary();
  const data = await loadItem((await params).id, ["document", "image", "note"]);
  return <DetailLayout {...data}>{data.item.type !== "note" && <DocumentDetail item={data.item} />}</DetailLayout>;
}
