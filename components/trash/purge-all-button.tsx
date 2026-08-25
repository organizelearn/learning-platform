"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Flame, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { purgeItem } from "@/app/actions/items";

export function PurgeAllButton({ ids }: { ids: string[] }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handlePurge() {
    if (!confirm(`Xoá vĩnh viễn ${ids.length} mục? Không thể hoàn tác.`)) return;

    startTransition(async () => {
      let failed = 0;
      for (const id of ids) {
        const res = await purgeItem(id);
        if (!res.ok) failed++;
      }
      if (failed) {
        toast.error(`Không xoá được ${failed} mục.`);
      } else {
        toast.success("Đã dọn sạch thùng rác");
      }
      router.refresh();
    });
  }

  return (
    <Button
      id="purge-all-btn"
      variant="destructive"
      size="sm"
      disabled={pending}
      onClick={handlePurge}
      className="rounded-xl gap-1.5 shadow-xs"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Flame className="size-4" />}
      {pending ? "Đang dọn…" : "Dọn sạch thùng rác"}
    </Button>
  );
}
