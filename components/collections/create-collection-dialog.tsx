"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
      toast.success("Đã tạo bộ sưu tập");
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
          <Button size="sm" id="collection-create-btn">
            <Plus className="mr-1.5 size-4" />
            Tạo mới
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo bộ sưu tập</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="col-name">Tên</Label>
            <Input
              id="col-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vật lý đại cương, Tiếng Nhật N3…"
              autoFocus
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="col-desc">Mô tả (tuỳ chọn)</Label>
            <Textarea
              id="col-desc"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mô tả ngắn về bộ sưu tập…"
              rows={3}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Huỷ
            </Button>
            <Button type="submit" disabled={!name.trim() || pending} id="col-create-submit-btn">
              Tạo
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
