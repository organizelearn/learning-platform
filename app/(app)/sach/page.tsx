import { BookOpen } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Sách · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Sách" />
      <EmptyState
        icon={BookOpen}
        title="Chưa có sách nào"
        hint="Nhập ISBN hoặc tên sách để tự điền bìa và tác giả."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
