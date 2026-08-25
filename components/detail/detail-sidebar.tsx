"use client";

import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Plus, Trash2, Tag, Calendar, Star, Edit2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { createNote, deleteNote } from "@/app/actions/notes";
import { updateItem } from "@/app/actions/items";
import { addTagToItem, removeTagFromItem } from "@/app/actions/tags";
import type { ItemType } from "@/lib/generated/prisma/enums";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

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
        setNotes((prev) => [
          { id: noteId, contentText: content, createdAt: new Date() },
          ...prev,
        ]);
      }
    });
  }

  return (
    <aside className="flex flex-col gap-5 h-full">
      {/* Metadata Card */}
      <Card className="rounded-3xl border-border/80 bg-card p-4 sm:p-5 shadow-xs flex flex-col gap-3.5">
        {/* Title editing */}
        <div 
          className="group relative cursor-pointer rounded-xl -mx-2 px-2 py-1.5 hover:bg-secondary/60 transition-colors"
          onClick={() => {
            const newTitle = prompt("Đổi tên mục:", title);
            if (newTitle !== null && newTitle.trim() !== "" && newTitle !== title) {
              startTransition(async () => {
                const res = await updateItem(itemId, { title: newTitle.trim() });
                if (!res.ok) toast.error(res.error || "Không thể đổi tên");
              });
            }
          }}
          title="Nhấn để đổi tên"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm sm:text-base font-display font-bold text-foreground leading-snug">
              {title}
            </h2>
            <Edit2 className="size-3.5 text-muted-foreground/60 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-1" />
          </div>
        </div>

        {description && (
          <p className="text-xs text-muted-foreground line-clamp-4 leading-relaxed">
            {description}
          </p>
        )}

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="size-3.5 shrink-0" />
          <span>Thêm ngày {formatDate(createdAt)}</span>
          {favorite && (
            <>
              <span>·</span>
              <Star className="size-3.5 shrink-0 fill-progress text-progress" />
            </>
          )}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 items-center pt-2 border-t border-border/40">
          <Tag className="size-3.5 shrink-0 text-muted-foreground mr-0.5" />
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="group/tag relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-all"
              style={{ background: `${tag.color}18`, color: tag.color }}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ background: tag.color }}
                aria-hidden="true"
              />
              {tag.name}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  startTransition(async () => {
                    await removeTagFromItem(itemId, tag.id);
                  });
                }}
                className="opacity-0 group-hover/tag:opacity-100 hover:bg-black/10 rounded-full p-0.5 transition-all ml-0.5 -mr-1"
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
            className="inline-flex items-center justify-center rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors ml-1"
            title="Thêm thẻ"
          >
            <Plus className="size-3 mr-0.5" />
            <span>Thẻ</span>
          </button>
        </div>
      </Card>

      {/* Notes Section */}
      <div className="flex flex-col gap-3 flex-1 min-h-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="size-4 text-primary" />
            <h2 className="text-sm font-semibold font-display">Ghi chú cá nhân</h2>
          </div>
          {notes.length > 0 && (
            <Badge variant="secondary" className="font-mono text-xs px-2 py-0">
              {notes.length}
            </Badge>
          )}
        </div>

        {/* New Note Card */}
        <Card className="rounded-2xl border-border/80 bg-card p-3 shadow-xs focus-within:ring-2 focus-within:ring-primary/20">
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
            placeholder="Ghi lại ý tưởng hoặc tóm tắt… (Ctrl+Enter để lưu)"
            rows={3}
            className="w-full resize-none bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/60 outline-none leading-relaxed"
          />
          <div className="flex justify-end pt-2 border-t border-border/40">
            <Button
              size="xs"
              onClick={handleAddNote}
              disabled={isPending || !text.trim()}
              className="rounded-lg gap-1 shadow-xs"
            >
              <Plus className="size-3" />
              Thêm ghi chú
            </Button>
          </div>
        </Card>

        {/* Note List */}
        <div className="flex flex-col gap-2.5 overflow-y-auto flex-1 pr-1">
          {notes.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">
              Chưa có ghi chú nào.
            </p>
          ) : (
            notes.map((note) => (
              <Card
                key={note.id}
                className="group relative rounded-2xl border-border/70 bg-card/80 p-3 hover:border-border transition-all shadow-2xs"
              >
                <p className="text-xs sm:text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed">
                  {note.contentText}
                </p>
                <div className="mt-2 flex items-center justify-between pt-1.5 border-t border-border/30">
                  <span className="text-[11px] text-muted-foreground font-mono">
                    {formatDate(note.createdAt)}
                  </span>
                  <button
                    onClick={() => handleDelete(note.id, note.contentText)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity rounded p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    aria-label="Xoá ghi chú"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
