"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { GUIDE, NAV, TRASH, isActive } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { signOutAction } from "@/app/actions/auth";

type TagChip = { id: string; name: string; color: string; count: number };

export function Sidebar({ tags }: { tags: TagChip[] }) {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex w-[236px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex h-14 items-center gap-2 px-5">
        <span className="flex items-end gap-[3px]" aria-hidden="true">
          <span className="h-4 w-[2px] rounded-full bg-progress" />
          <span className="h-2.5 w-[2px] rounded-full bg-progress/45" />
          <span className="h-1.5 w-[2px] rounded-full bg-progress/25" />
        </span>
        <span className="font-display text-[15px] font-bold tracking-tight">Study Hub</span>
      </div>

      <nav aria-label="Thư viện" className="flex-1 overflow-y-auto px-2.5 pb-4">
        <ul className="space-y-0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-ui transition-colors",
                    active
                      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                  )}
                >
                  <Icon className="size-[17px] shrink-0" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Tags in the sidebar are a click-saver: tag to filtered view in one hop. */}
        {tags.length > 0 && (
          <div className="mt-6">
            <h2 className="px-2.5 pb-1.5 text-utility font-medium uppercase tracking-wide text-muted-foreground">
              Thẻ
            </h2>
            <ul className="space-y-0.5">
              {tags.map((tag) => {
                const href = `/the/${encodeURIComponent(tag.name)}`;
                const active = isActive(pathname, href);
                return (
                  <li key={tag.id}>
                    <Link
                      href={href}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta transition-colors",
                        active
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                      )}
                    >
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: tag.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{tag.name}</span>
                      <span className="tabular ml-auto text-utility text-muted-foreground">
                        {tag.count}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-2.5">
        <Link
          href={GUIDE.href}
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-ui text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
        >
          <GUIDE.icon className="size-[17px]" />
          {GUIDE.label}
        </Link>
        <Link
          href={TRASH.href}
          className={cn(
            "mb-2 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-ui transition-colors",
            isActive(pathname, TRASH.href)
              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
          )}
        >
          <TRASH.icon className="size-[17px]" />
          {TRASH.label}
        </Link>

        <div className="flex items-center justify-between gap-2 px-1">
          <ThemeToggle />
          <form action={signOutAction}>
            <button
              type="submit"
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <LogOut className="size-3.5" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
