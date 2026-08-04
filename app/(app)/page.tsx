import { Sparkles } from "lucide-react";
import { PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export default function TodayPage() {
  return (
    <PageShell>
      <header className="mb-6">
        <h1 className="text-greet font-display font-bold tracking-tight">Hôm nay</h1>
        <p className="mt-1.5 text-ui text-muted-foreground">
          Chỗ bạn dừng lại lần trước sẽ hiện ở đây.
        </p>
      </header>

      <EmptyState
        icon={Sparkles}
        title="Chưa có gì để tiếp tục"
        hint="Thêm một tài liệu, video hay cuốn sách rồi quay lại đây."
        action={<Button>Thêm mục đầu tiên</Button>}
      />
    </PageShell>
  );
}
