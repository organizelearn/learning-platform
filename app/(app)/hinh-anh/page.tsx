import { Image } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Hình ảnh · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Hình ảnh" />
      <EmptyState
        icon={Image}
        title="Chưa có hình nào"
        hint="Kéo nhiều ảnh vào cùng lúc cũng được."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
