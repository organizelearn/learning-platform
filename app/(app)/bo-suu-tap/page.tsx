import { Layers } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Bộ sưu tập · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Bộ sưu tập" />
      <EmptyState
        icon={Layers}
        title="Chưa có bộ sưu tập nào"
        hint="Gom tài liệu, video và sách của một môn vào một chỗ."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
