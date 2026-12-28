import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Không tìm thấy trang · Study Hub" };

export default function NotFound() {
  return (
    <main className="mx-auto w-[92%] max-w-xl py-20">
      <h1 className="sr-only">Không tìm thấy trang</h1>
      <EmptyState
        icon={Compass}
        title="Không có trang nào ở địa chỉ này"
        hint="Có thể địa chỉ gõ thiếu hoặc trang đã được chuyển đi."
        action={
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Link href="/hoc" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground">Về Hôm nay <ArrowRight size={17} aria-hidden /></Link>
            <Link href="/huong-dan" className="inline-flex min-h-11 items-center font-medium text-primary">Xem hướng dẫn</Link>
          </div>
        }
      />
    </main>
  );
}
