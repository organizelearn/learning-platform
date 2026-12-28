import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <div className="mx-auto w-[92%] max-w-xl py-16">
      <EmptyState
        icon={FileQuestion}
        title="Không có mục này trong thư viện"
        hint="Có thể mục đã bị xóa. Mục mới xóa còn nằm trong Thùng rác."
        action={
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">Về thư viện</Link>
            <Link href="/thung-rac" className="inline-flex min-h-11 items-center font-medium text-primary">Mở Thùng rác</Link>
          </div>
        }
      />
    </div>
  );
}
