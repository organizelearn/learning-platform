"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, BrainCircuit } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createDeck } from "@/app/actions/flashcard";

type Props = {
  trigger?: React.ReactNode;
};

export function CreateDeckDialog({ trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || pending) return;

    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", name.trim());
      if (desc.trim()) formData.set("description", desc.trim());

      const res = await createDeck(formData);
      if (!res.ok) {
        toast.error(res.error || "Không thể tạo bộ thẻ");
        return;
      }
      toast.success("Đã tạo bộ flashcard mới");
      setOpen(false);
      setName("");
      setDesc("");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" className="rounded-xl gap-1.5 shadow-xs" id="flashcard-new-btn">
            <Plus className="size-4" />
            Tạo bộ thẻ mới
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary mb-2">
            <BrainCircuit className="size-5" />
          </div>
          <DialogTitle>Tạo bộ Flashcard mới</DialogTitle>
          <DialogDescription>
            Tạo một bộ thẻ để luyện trí nhớ ngắt quãng (Spaced Repetition).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="deck-name">Tên bộ thẻ <span className="text-destructive">*</span></Label>
            <Input
              id="deck-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Từ vựng IELTS, Thuật toán & CTDL…"
              autoFocus
              required
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deck-desc">Mô tả (tuỳ chọn)</Label>
            <Textarea
              id="deck-desc"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mô tả mục tiêu hoặc phạm vi kiến thức…"
              rows={3}
              className="rounded-xl resize-none"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                className="rounded-xl"
              >
                Huỷ
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={!name.trim() || pending}
              className="rounded-xl"
              id="deck-create-submit-btn"
            >
              {pending ? "Đang tạo…" : "Tạo bộ thẻ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
