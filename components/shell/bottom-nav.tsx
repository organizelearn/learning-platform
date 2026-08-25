"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { NAV, TRASH, isActive } from "@/lib/nav";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ThemeToggle } from "./theme-toggle";
import { signOutAction } from "@/app/actions/auth";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function BottomNav({ addButton }: { addButton?: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const primary = NAV.filter((n) => n.primary);
  const overflow = NAV.filter((n) => !n.primary);

  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/85 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] shadow-lg">
      <ul className="grid grid-cols-5 items-end">
        {primary.slice(0, 2).map((item) => (
          <NavCell key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}

        <li className="flex justify-center">
          <div className="-translate-y-3">{addButton}</div>
        </li>

        {primary.slice(2, 3).map((item) => (
          <NavCell key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}

        <li>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                aria-expanded={open}
                aria-label="Menu điều hướng mở rộng"
                className={cn(
                  "flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  overflow.some((n) => isActive(pathname, n.href))
                    ? "text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <MoreHorizontal className="size-5" />
                <span>Thêm</span>
              </button>
            </SheetTrigger>

            <SheetContent side="bottom" className="rounded-t-3xl pb-8 border-t border-border">
              <SheetHeader className="mb-4 text-left">
                <SheetTitle className="text-base font-display">Chuyển tới</SheetTitle>
              </SheetHeader>
              <ul className="grid grid-cols-2 gap-2.5">
                {[...overflow, TRASH].map(({ href, label, icon: Icon, color }) => {
                  const active = isActive(pathname, href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex min-h-[50px] items-center gap-3 rounded-xl px-3.5 text-sm transition-all",
                          active
                            ? "bg-primary/10 font-semibold text-primary border border-primary/20"
                            : "bg-secondary/60 hover:bg-secondary text-foreground"
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4 shrink-0 transition-colors",
                            active ? "text-primary" : (color || "text-muted-foreground")
                          )}
                        />
                        <span className="truncate">{label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Giao diện</span>
                  <ThemeToggle />
                </div>
                <form action={signOutAction}>
                  <Button variant="ghost" size="sm" type="submit" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                    Đăng xuất
                  </Button>
                </form>
              </div>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}

function NavCell({
  item,
  active,
}: {
  item: (typeof NAV)[number];
  active: boolean;
}) {
  const { href, label, icon: Icon, color } = item;
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
          active ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Icon
          className={cn(
            "size-5 transition-transform duration-200",
            active ? "text-primary scale-110" : (color || "text-muted-foreground")
          )}
        />
        <span className="max-w-full truncate px-1">{label}</span>
      </Link>
    </li>
  );
}
