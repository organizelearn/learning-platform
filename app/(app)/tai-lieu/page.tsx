import { FileText } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Tài liệu · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Tài liệu" />
      <EmptyState
        icon={FileText}
        title="Chưa có tài liệu nào"
        hint="Kéo một file PDF vào đây, hoặc dán liên kết."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
