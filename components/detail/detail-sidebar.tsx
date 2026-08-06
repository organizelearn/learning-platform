"use client";

import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Plus, Trash2, Tag, Calendar, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { createNote, deleteNote } from "@/app/actions/notes";
import { updateItem } from "@/app/actions/items";
import { addTagToItem, removeTagFromItem } from "@/app/actions/tags";
import type { ItemType } from "@/lib/generated/prisma/enums";

type NoteItem = {
  id: string;
  contentText: string | null;
  createdAt: Date;
};

type TagItem = {
  id: string;
  name: string;
  color: string;
};

type Props = {
  itemId: string;
  type: ItemType;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  favorite: boolean;
  tags: TagItem[];
  notes: NoteItem[];
  createdAt: Date;
};

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d instanceof Date ? d : new Date(d));
}

export function DetailSidebar({
  itemId,
  type,
  title,
  tags,
  notes: initialNotes,
  description,
  favorite,
  createdAt,
}: Props) {
  const router = useRouter();
  const [notes, setNotes] = useState<NoteItem[]>(initialNotes);
  const [text, setText] = useState("");
  const [isPending, startTransition] = useTransition();
  const textRef = useRef<HTMLTextAreaElement>(null);

  function handleAddNote() {
    if (!text.trim()) return;
    const optimistic: NoteItem = {
      id: crypto.randomUUID(),
      contentText: text.trim(),
      createdAt: new Date(),
    };
    const saved = text.trim();
    setNotes((prev) => [optimistic, ...prev]);
    setText("");
    textRef.current?.focus();

    startTransition(async () => {
      const res = await createNote(itemId, saved);
      if (!res.ok) {
        toast.error(res.error ?? "Không lưu được ghi chú.");
        setNotes((prev) => prev.filter((n) => n.id !== optimistic.id));
      } else {
        router.refresh();
      }
    });
  }

  function handleDelete(noteId: string, content: string | null) {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    startTransition(async () => {
      const res = await deleteNote(noteId);
      if (!res.ok) {
        toast.error(res.error ?? "Không xoá được ghi chú.");
        // Restore on failure
        setNotes((prev) => [
          { id: noteId, contentText: content, createdAt: new Date() },
          ...prev,
        ]);
      }
    });
  }

  return (
    <aside className="flex flex-col gap-6 h-full">
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
        {/* Title editing */}
        <div 
          className="group relative cursor-pointer rounded-md -mx-2 px-2 py-1 hover:bg-secondary/50 transition-colors"
          onClick={() => {
            const newTitle = prompt("Đổi tên:", title);
            if (newTitle !== null && newTitle.trim() !== "" && newTitle !== title) {
              startTransition(async () => {
                const res = await updateItem(itemId, { title: newTitle.trim() });
                if (!res.ok) toast.error(res.error || "Không thể đổi tên");
              });
            }
          }}
          title="Nhấn để đổi tên"
        >
          <h2 className="text-ui font-semibold text-foreground line-clamp-3 leading-snug">{title}</h2>
          <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 bg-secondary px-1.5 py-0.5 rounded text-utility text-muted-foreground shadow-sm">
            Sửa
          </div>
        </div>

        {description && (
          <p className="text-meta text-muted-foreground line-clamp-4 leading-relaxed mt-1">
            {description}
          </p>
        )}

        <div className="flex items-center gap-2 text-utility text-muted-foreground">
          <Calendar className="size-3.5 shrink-0" />
          <span>Thêm {formatDate(createdAt)}</span>
          {favorite && (
            <>
              <span className="text-muted-foreground/30">·</span>
              <Star className="size-3.5 shrink-0 fill-progress text-progress" />
            </>
          )}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 items-center">
          <Tag className="size-3.5 shrink-0 text-muted-foreground mr-1" />
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="group/tag relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-utility font-medium transition-all"
              style={{ background: `${tag.color}22`, color: tag.color }}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ background: tag.color }}
                aria-hidden="true"
              />
              {tag.name}
              <button
                onClick={() => {
                  startTransition(async () => {
                    await removeTagFromItem(itemId, tag.id);
                  });
                }}
                className="opacity-0 group-hover/tag:opacity-100 hover:bg-black/10 rounded-full p-0.5 transition-all ml-1 -mr-1"
                aria-label="Xoá thẻ"
              >
                <Trash2 className="size-2.5" />
              </button>
            </span>
          ))}
          <button
            onClick={() => {
              const name = prompt("Tên thẻ mới:");
              if (name && name.trim() !== "") {
                startTransition(async () => {
                  const res = await addTagToItem(itemId, name.trim());
                  if (!res.ok) toast.error(res.error || "Không thể thêm thẻ");
                });
              }
            }}
            className="inline-flex items-center justify-center rounded-full border border-dashed border-border px-2 py-0.5 text-utility text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors ml-1"
            title="Thêm thẻ"
          >
            <Plus className="size-3" />
          </button>
        </div>
      </div>

      {/* Notes */}
      <div className="flex flex-col gap-3 flex-1 min-h-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-muted-foreground" />
          <h2 className="text-ui font-semibold">Ghi chú</h2>
          {notes.length > 0 && (
            <span className="tabular text-utility text-muted-foreground">{notes.length}</span>
          )}
        </div>

        {/* New note input */}
        <div className="rounded-xl border border-border bg-card overflow-hidden focus-within:ring-2 focus-within:ring-ring/50 transition-shadow">
          <textarea
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleAddNote();
              }
            }}
            placeholder="Thêm ghi chú… (Ctrl+Enter để lưu)"
            rows={3}
            className="w-full resize-none bg-transparent px-3 pt-3 pb-2 text-ui text-foreground placeholder:text-muted-foreground/60 outline-none"
          />
          <div className="flex justify-end px-3 pb-2">
            <button
              onClick={handleAddNote}
              disabled={isPending || !text.trim()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-utility font-medium transition-colors",
                text.trim()
                  ? "bg-primary text-primary-foreground hover:bg-primary/80"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
            >
              <Plus className="size-3.5" />
              Thêm
            </button>
          </div>
        </div>

        {/* Note list */}
        <div className="flex flex-col gap-2 overflow-y-auto flex-1 pr-0.5">
          {notes.length === 0 && (
            <p className="text-meta text-muted-foreground text-center py-6">
              Chưa có ghi chú nào.
            </p>
          )}
          {notes.map((note) => (
            <div
              key={note.id}
              className="group relative rounded-lg border border-border bg-card px-3 py-2.5 hover:border-border/80"
            >
              <p className="text-ui text-foreground whitespace-pre-wrap break-words leading-relaxed">
                {note.contentText}
              </p>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-utility text-muted-foreground">
                  {formatDate(note.createdAt)}
                </span>
                <button
                  onClick={() => handleDelete(note.id, note.contentText)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity rounded p-0.5 text-muted-foreground hover:text-destructive"
                  aria-label="Xoá ghi chú"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
