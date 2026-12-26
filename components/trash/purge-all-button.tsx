"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { purgeItem } from "@/app/actions/items";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";
import { Input } from "../ui/input";

/** R-03: nothing here can be undone, so it takes a warning and then the number typed by hand. */
export function PurgeAllButton({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [open, show] = useState(false);
  const [sure, confirm] = useState(false);
  const [typed, type] = useState("");
  const [done, count] = useState<number>();
  const busy = done !== undefined;
  const ready = typed.trim() === String(ids.length);

  async function purge() {
    if (busy || !ready) return;
    const all = [...ids];
    let failed = 0;
    count(0);
    for (const [i, id] of all.entries()) {
      const result = await purgeItem(id).catch(() => ({ ok: false }));
      if (!result.ok) failed++;
      count(i + 1);
    }
    count(undefined);
    show(false);
    if (failed) toast.error(`Còn ${failed} mục chưa xóa được. Hãy thử lại.`);
    else toast.success("Đã dọn thùng rác");
    router.refresh();
  }
  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (busy) return;
      confirm(false);
      type("");
      show(value);
    }}>
      <DialogTrigger asChild><Button variant="destructive" className="h-10"><Trash2 /> Dọn thùng rác</Button></DialogTrigger>
      <DialogContent>
        <DialogTitle>Xóa hẳn {ids.length} mục trong thùng rác?</DialogTitle>
        <DialogDescription>
          Ghi chú, canvas và tệp kèm theo cũng mất, không lấy lại được. Hãy xuất một bản sao trước nếu còn cần.
        </DialogDescription>
        {!sure ? (
          <Button variant="outline" onClick={() => confirm(true)}>Tôi đã hiểu, tiếp tục</Button>
        ) : (
          <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void purge(); }}>
            <label>Gõ số {ids.length} để xác nhận
              <Input autoFocus inputMode="numeric" autoComplete="off" value={typed} disabled={busy}
                onChange={(e) => type(e.target.value)} />
            </label>
            <Button variant="destructive" disabled={!ready || busy}>
              {busy ? `Đang xóa ${done}/${ids.length}…` : "Xóa hẳn tất cả"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
