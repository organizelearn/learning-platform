import { BookDetail } from "@/components/detail/book-detail";
import { DetailLayout } from "@/components/detail/detail-layout";
import { loadItem } from "@/components/detail/load";
import { requireLibrary } from "@/components/library";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireLibrary();
  const data = await loadItem((await params).id, ["book"]);
  return <DetailLayout {...data}><BookDetail item={data.item} /></DetailLayout>;
}
