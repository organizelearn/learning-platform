"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Layers } from "lucide-react";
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
import { createCollection } from "@/app/actions/collections";

type Props = {
  trigger?: React.ReactNode;
};

export function CreateCollectionDialog({ trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || pending) return;

    startTransition(async () => {
      const res = await createCollection({ name: name.trim(), description: desc.trim() || undefined });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã tạo bộ sưu tập mới");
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
          <Button size="sm" className="rounded-xl gap-1.5 shadow-xs" id="collection-create-btn">
            <Plus className="size-4" />
            Tạo bộ sưu tập
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary mb-2">
            <Layers className="size-5" />
          </div>
          <DialogTitle>Tạo bộ sưu tập mới</DialogTitle>
          <DialogDescription>
            Gom các tài liệu, video và sách liên quan vào cùng một chủ đề.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="col-name">Tên bộ sưu tập <span className="text-destructive">*</span></Label>
            <Input
              id="col-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vật lý đại cương, Tiếng Nhật N3…"
              autoFocus
              required
              className="rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="col-desc">Mô tả (tuỳ chọn)</Label>
            <Textarea
              id="col-desc"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mô tả ngắn về nội dung hoặc mục tiêu của bộ sưu tập…"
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
              id="col-create-submit-btn"
            >
              {pending ? "Đang tạo…" : "Tạo bộ sưu tập"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
