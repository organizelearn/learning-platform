import { Trash2 } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Thùng rác · Study Hub" };

export default function Page() {
  return (
    <PageShell>
      <PageHeader title="Thùng rác" />
      <EmptyState
        icon={Trash2}
        title="Thùng rác trống"
        hint="Mục đã xoá nằm ở đây cho tới khi bạn xoá hẳn."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
