"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogDescription,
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
        toast.success("Đã thêm thẻ mới thành công!");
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
      <Button variant="default" size="sm" className="gap-2 rounded-xl" onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        Thêm thẻ mới
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Thêm thẻ Flashcard mới</DialogTitle>
            <DialogDescription>
              Tạo câu hỏi và câu trả lời để ôn tập hiệu quả.
            </DialogDescription>
          </DialogHeader>

          <form ref={formRef} id="add-card-form" onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="add-card-front">
                Mặt trước <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="add-card-front"
                name="front"
                rows={3}
                required
                disabled={isPending}
                placeholder="Từ vựng, câu hỏi, hoặc khái niệm…"
                className="rounded-xl resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="add-card-back">
                Mặt sau <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="add-card-back"
                name="back"
                rows={3}
                required
                disabled={isPending}
                placeholder="Nghĩa, câu trả lời, hoặc giải thích chi tiết…"
                className="rounded-xl resize-none"
              />
            </div>
          </form>

          <DialogFooter className="gap-2 sm:gap-0">
            <DialogClose asChild>
              <Button variant="outline" disabled={isPending} className="rounded-xl">
                Huỷ
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="add-card-form"
              disabled={isPending}
              className="gap-1.5 min-w-[100px] rounded-xl"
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
