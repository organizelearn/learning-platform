import { PlayCircle } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Video · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Video" />
      <EmptyState
        icon={PlayCircle}
        title="Chưa có video nào"
        hint="Dán liên kết YouTube và Study Hub tự lấy tiêu đề, ảnh bìa."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
