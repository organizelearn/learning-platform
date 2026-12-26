import { CollectionDetail } from "@/components/detail/collection-detail";
import { loadCollection } from "@/components/detail/load";
import { requireLibrary } from "@/components/library";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireLibrary();
  return <CollectionDetail {...await loadCollection((await params).id)} />;
}
