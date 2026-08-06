"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Star, StarOff, Trash2, RotateCcw, Flame, Edit2 } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { softDeleteItem, restoreItem, purgeItem, updateItem } from "@/app/actions/items";
import type { ItemType } from "@/lib/generated/prisma/enums";

type Props = {
  id: string;
  type: ItemType;
  favorite: boolean;
  inTrash: boolean;
  title?: string;
};

export function ItemMenu({ id, type, favorite, inTrash, title }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  function act(fn: () => Promise<{ ok: boolean; error?: string }>, successMsg?: string) {
    setOpen(false);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error((res as { error?: string }).error ?? "Có lỗi xảy ra.");
      } else if (successMsg) {
        toast.success(successMsg);
      }
      router.refresh();
    });
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        id={`item-menu-${id}`}
        aria-label="Tuỳ chọn"
        disabled={pending}
        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-secondary hover:text-foreground data-[state=open]:opacity-100"
        onClick={(e) => e.preventDefault()}
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-48">
        {inTrash ? (
          <>
            <DropdownMenuItem
              id={`item-restore-${id}`}
              onSelect={() =>
                act(() => restoreItem(id), "Đã khôi phục")
              }
            >
              <RotateCcw className="mr-2 size-4" />
              Khôi phục
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              id={`item-purge-${id}`}
              className="text-destructive focus:text-destructive"
              onSelect={() => {
                if (confirm("Xoá hẳn mục này? Không thể hoàn tác.")) {
                  act(() => purgeItem(id), "Đã xoá vĩnh viễn");
                }
              }}
            >
              <Flame className="mr-2 size-4" />
              Xoá vĩnh viễn
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem
              id={`item-favorite-${id}`}
              onSelect={() =>
                act(
                  () => updateItem(id, { favorite: !favorite }),
                  favorite ? "Đã bỏ yêu thích" : "Đã thêm vào yêu thích"
                )
              }
            >
              {favorite ? (
                <>
                  <StarOff className="mr-2 size-4" />
                  Bỏ yêu thích
                </>
              ) : (
                <>
                  <Star className="mr-2 size-4" />
                  Yêu thích
                </>
              )}
            </DropdownMenuItem>
            {title !== undefined && (
              <DropdownMenuItem
                id={`item-rename-${id}`}
                onSelect={() => {
                  const newTitle = prompt("Đổi tên:", title);
                  if (newTitle !== null && newTitle.trim() !== "" && newTitle !== title) {
                    act(() => updateItem(id, { title: newTitle.trim() }), "Đã đổi tên");
                  }
                }}
              >
                <Edit2 className="mr-2 size-4" />
                Đổi tên
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              id={`item-delete-${id}`}
              className="text-destructive focus:text-destructive"
              onSelect={() =>
                act(() => softDeleteItem(id), "Đã chuyển vào thùng rác")
              }
            >
              <Trash2 className="mr-2 size-4" />
              Xoá
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
