"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { createCard } from "@/app/actions/flashcard";

export function AddCardDialog({ deckId }: { deckId: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const front = (formData.get("front") as string).trim();
    const back = (formData.get("back") as string).trim();
    if (!front || !back) {
      toast.error("Vui lòng điền cả mặt trước và mặt sau.");
      return;
    }

    startTransition(async () => {
      const res = await createCard(deckId, formData);
      if (res.ok) {
        toast.success("Đã thêm thẻ mới!");
        formRef.current?.reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error || "Có lỗi xảy ra");
      }
    });
  }

  return (
    <>
      <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        Thêm thẻ mới
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Thêm thẻ mới</DialogTitle>
          </DialogHeader>

          <form ref={formRef} id="add-card-form" onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label
                htmlFor="add-card-front"
                className="text-sm font-medium text-foreground"
              >
                Mặt trước <span className="text-destructive">*</span>
              </label>
              <textarea
                id="add-card-front"
                name="front"
                rows={3}
                required
                disabled={isPending}
                placeholder="Từ, câu hỏi, hoặc khái niệm…"
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-ring focus:ring-2 focus:ring-ring/20 transition-all disabled:opacity-50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="add-card-back"
                className="text-sm font-medium text-foreground"
              >
                Mặt sau <span className="text-destructive">*</span>
              </label>
              <textarea
                id="add-card-back"
                name="back"
                rows={3}
                required
                disabled={isPending}
                placeholder="Định nghĩa, đáp án, hoặc giải thích…"
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-ring focus:ring-2 focus:ring-ring/20 transition-all disabled:opacity-50"
              />
            </div>
          </form>

          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="ghost" disabled={isPending} className="gap-1.5">
                <X className="size-3.5" />
                Huỷ
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="add-card-form"
              disabled={isPending}
              className="gap-1.5 min-w-[100px]"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              {isPending ? "Đang lưu…" : "Thêm thẻ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
