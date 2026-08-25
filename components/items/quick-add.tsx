"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Send, Paperclip, X, FileText, PlayCircle, BookOpen, Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { v7 as uuidv7 } from "uuid";
import { cn } from "@/lib/utils";
import { createFromText, createUploadItems, finalizeUploads } from "@/app/actions/items";
import type { PreparedUpload } from "@/app/actions/items";
import type { ItemType } from "@/lib/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type Props = {
  placeholder?: string;
  className?: string;
};

type DetectedType = {
  type: ItemType;
  label: string;
  icon: React.ElementType;
  colorClass: string;
};

/** Sniff the input text to give users instant visual feedback on what type will be created. */
function detectInputType(text: string): DetectedType | null {
  const t = text.trim();
  if (!t) return null;

  if (/youtube\.com\/watch|youtu\.be\/|youtube\.com\/shorts/.test(t)) {
    return { type: "video", label: "YouTube Video", icon: PlayCircle, colorClass: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20" };
  }
  if (/vimeo\.com/.test(t)) {
    return { type: "video", label: "Vimeo Video", icon: PlayCircle, colorClass: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20" };
  }
  if (/amazon\.com\/(dp|gp\/product)|goodreads\.com\/book|openlibrary\.org/.test(t)) {
    return { type: "book", label: "Sách", icon: BookOpen, colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" };
  }
  if (/^\d{9}[\dX]$|^\d{13}$/.test(t.replace(/[-\s]/g, ""))) {
    return { type: "book", label: "Mã ISBN Sách", icon: BookOpen, colorClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" };
  }
  if (/\.pdf($|\?)/i.test(t)) {
    return { type: "document", label: "Tài liệu PDF", icon: FileText, colorClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20" };
  }
  if (/\.(jpg|jpeg|png|gif|webp|avif|svg)($|\?)/i.test(t)) {
    return { type: "image", label: "Hình ảnh", icon: ImageIcon, colorClass: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20" };
  }
  // Generic URL
  if (/^https?:\/\//i.test(t)) {
    return { type: "document", label: "Liên kết Web", icon: FileText, colorClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20" };
  }
  return null;
}

const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

export function QuickAdd({ placeholder = "Dán liên kết, ISBN, hoặc gõ ghi chú…", className }: Props) {
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const detected = detectInputType(value);
  const DetectedIcon = detected?.icon;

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
      toast.success("Đã thêm thành công!");
      router.refresh();
    });
  }

  async function handleFiles(files: FileList | File[]) {
    const arr = Array.from(files);
    if (!arr.length) return;

    // Pre-validate file sizes and empty files
    const invalidFiles = arr.filter((f) => f.size <= 0 || f.size > MAX_FILE_SIZE);
    if (invalidFiles.length > 0) {
      toast.error("Một số tệp không hợp lệ (tệp rỗng hoặc vượt quá 2GB).");
      return;
    }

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
    <div className={cn("space-y-2.5", className)}>
      <form
        onSubmit={handleSubmit}
        className={cn(
          "relative flex items-center gap-2 rounded-2xl border border-border/90 bg-card p-1.5 pl-3.5 shadow-xs transition-all duration-200 focus-within:shadow-md focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20",
          dragging && "border-primary ring-4 ring-primary/20 scale-[1.01] bg-accent/40"
        )}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
        }}
      >
        <Plus className="size-4 shrink-0 text-muted-foreground/80" aria-hidden="true" />

        <input
          id="quick-add-input"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          disabled={pending}
          autoComplete="off"
          className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60 disabled:opacity-50 min-w-0"
          aria-label="Thêm mục mới"
        />

        {/* File picker */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              id="quick-add-file-btn"
              aria-label="Tải tệp lên"
              disabled={pending}
              onClick={() => fileRef.current?.click()}
              className="text-muted-foreground hover:text-foreground"
            >
              <Paperclip className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Tải tệp PDF, ảnh hoặc video lên</TooltipContent>
        </Tooltip>

        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            id="quick-add-clear-btn"
            aria-label="Xoá nội dung"
            onClick={() => setValue("")}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        )}

        <Button
          type="submit"
          size="sm"
          id="quick-add-submit-btn"
          aria-label={pending ? "Đang xử lý…" : "Thêm"}
          disabled={!value.trim() || pending}
          className="h-8 px-3 rounded-xl gap-1.5 shadow-xs font-medium"
        >
          {pending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <>
              <Send className="size-3.5" />
              <span className="hidden sm:inline text-xs">Thêm</span>
            </>
          )}
        </Button>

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

      {/* Detected type badge */}
      {detected && DetectedIcon && (
        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-all animate-in fade-in slide-in-from-top-1 duration-200",
            detected.colorClass
          )}
          aria-live="polite"
        >
          <DetectedIcon className="size-3.5 shrink-0" />
          <span>Sẽ tạo dạng: <strong>{detected.label}</strong></span>
        </div>
      )}
    </div>
  );
}
