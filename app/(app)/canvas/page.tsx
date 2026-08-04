import { Workflow } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Canvas · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Canvas" />
      <EmptyState
        icon={Workflow}
        title="Chưa có canvas nào"
        hint="Canvas là nơi nối các thứ bạn đang học lại với nhau."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
