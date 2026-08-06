"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Send, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { v7 as uuidv7 } from "uuid";
import { cn } from "@/lib/utils";
import { createFromText, createUploadItems, finalizeUploads } from "@/app/actions/items";
import type { PreparedUpload } from "@/app/actions/items";

type Props = {
  placeholder?: string;
  className?: string;
};

export function QuickAdd({ placeholder = "Dán liên kết, ISBN, hoặc gõ ghi chú…", className }: Props) {
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (!text || pending) return;

    startTransition(async () => {
      const id = uuidv7();
      const res = await createFromText({ id, text });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setValue("");
      toast.success("Đã thêm");
      router.refresh();
    });
  }

  async function handleFiles(files: FileList | File[]) {
    const arr = Array.from(files);
    if (!arr.length) return;

    startTransition(async () => {
      const specs = arr.map((f) => ({
        id: uuidv7(),
        filename: f.name,
        mime: f.type || "application/octet-stream",
        size: f.size,
      }));

      const res = await createUploadItems(specs);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.promise(uploadAll(res.items, arr), {
        loading: `Đang tải lên ${arr.length} tệp…`,
        success: "Tải lên hoàn tất!",
        error: "Có tệp tải lên thất bại.",
      });
    });
  }

  async function uploadAll(items: PreparedUpload[], files: File[]) {
    const presignRes = await fetch("/api/upload/presign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: items.map((it) => it.id) }),
    });
    if (!presignRes.ok) throw new Error("Presign failed");
    const { targets } = (await presignRes.json()) as {
      targets: { id: string; url: string; method: string; headers: Record<string, string> }[];
    };

    await Promise.all(
      items.map(async (it, i) => {
        const target = targets.find((t) => t.id === it.id);
        if (!target) return;
        await fetch(target.url, {
          method: target.method,
          headers: target.headers,
          body: files[i],
        });
      })
    );

    await finalizeUploads(items.map((it) => it.id));
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "relative flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm transition-shadow focus-within:shadow-md focus-within:border-ring",
        dragging && "border-ring shadow-md",
        className
      )}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
      }}
    >
      <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />

      <input
        id="quick-add-input"
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        disabled={pending}
        autoComplete="off"
        className="flex-1 bg-transparent text-ui text-foreground outline-none placeholder:text-muted-foreground/70 disabled:opacity-50"
        aria-label="Thêm mục mới"
      />

      {/* File picker */}
      <button
        type="button"
        id="quick-add-file-btn"
        aria-label="Tải tệp lên"
        disabled={pending}
        onClick={() => fileRef.current?.click()}
        className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
      >
        <Paperclip className="size-4" />
      </button>

      {value && (
        <button
          type="button"
          id="quick-add-clear-btn"
          aria-label="Xoá"
          onClick={() => setValue("")}
          className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      )}

      <button
        type="submit"
        id="quick-add-submit-btn"
        aria-label="Thêm"
        disabled={!value.trim() || pending}
        className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground transition-opacity disabled:opacity-30"
      >
        <Send className="size-3.5" />
      </button>

      <input
        ref={fileRef}
        type="file"
        multiple
        accept="*/*"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </form>
  );
}
