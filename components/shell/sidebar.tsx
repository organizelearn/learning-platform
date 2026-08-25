"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Sparkles } from "lucide-react";
import { NAV, TRASH, isActive } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { signOutAction } from "@/app/actions/auth";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type TagChip = { id: string; name: string; color: string; count: number };

export function Sidebar({ tags }: { tags: TagChip[] }) {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex w-[240px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar select-none">
      {/* Brand header */}
      <div className="flex h-16 items-center gap-3 px-5 border-b border-sidebar-border/60">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Sparkles className="size-4" />
        </div>
        <div className="flex flex-col">
          <span className="font-display text-base font-bold tracking-tight text-foreground">
            Study Hub
          </span>
          <span className="text-[11px] text-muted-foreground -mt-0.5">Không gian học tập</span>
        </div>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            Khám phá
          </div>
          <ul className="space-y-1">
            {NAV.map(({ href, label, icon: Icon, color }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-xs"
                        : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                        active ? (color || "text-primary") : "text-muted-foreground"
                      )}
                    />
                    <span className="truncate">{label}</span>
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div>
            <div className="flex items-center justify-between px-3 pb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                Thẻ
              </span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                {tags.length}
              </Badge>
            </div>
            <ul className="space-y-0.5">
              {tags.map((tag) => {
                const href = `/the/${encodeURIComponent(tag.name)}`;
                const active = isActive(pathname, href);
                return (
                  <li key={tag.id}>
                    <Link
                      href={href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs transition-colors",
                        active
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                      )}
                    >
                      <span
                        className="size-2 shrink-0 rounded-full shadow-xs"
                        style={{ background: tag.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate flex-1">{tag.name}</span>
                      <span className="tabular text-[11px] text-muted-foreground/80 font-mono">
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

      {/* Footer controls */}
      <div className="border-t border-sidebar-border p-3 space-y-2 bg-sidebar">
        <Link
          href={TRASH.href}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(pathname, TRASH.href)
              ? "bg-sidebar-accent text-sidebar-accent-foreground"
              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
          )}
        >
          <TRASH.icon className="size-4 shrink-0" />
          <span className="truncate">{TRASH.label}</span>
        </Link>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-sidebar-border/40 px-1">
          <ThemeToggle />
          <Tooltip>
            <TooltipTrigger asChild>
              <form action={signOutAction}>
                <button
                  type="submit"
                  aria-label="Đăng xuất"
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LogOut className="size-4" />
                </button>
              </form>
            </TooltipTrigger>
            <TooltipContent side="right">Đăng xuất</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </aside>
  );
}
