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

/**
 * Mobile navigation is a real bottom bar, not a hamburger: every target is a
 * 44px+ tap area inside thumb reach. The centre slot is reserved for the quick-add
 * button, which the shell slots in.
 */
export function BottomNav({ addButton }: { addButton?: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const primary = NAV.filter((n) => n.primary);
  const overflow = NAV.filter((n) => !n.primary);

  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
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
            <SheetTrigger
              className={cn(
                "flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-utility",
                overflow.some((n) => isActive(pathname, n.href))
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="size-[22px]" />
              Thêm
            </SheetTrigger>

            {/* Bottom sheet rather than a modal — rule 10. */}
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Chuyển tới</SheetTitle>
              </SheetHeader>
              <ul className="grid grid-cols-2 gap-2 px-4">
                {[...overflow, TRASH].map(({ href, label, icon: Icon, color }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-[52px] items-center gap-3 rounded-xl px-3.5 text-ui",
                        isActive(pathname, href)
                          ? "bg-accent font-medium text-accent-foreground"
                          : "bg-secondary text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-[18px] transition-colors",
                          isActive(pathname, href) && color ? color : ""
                        )}
                      />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-border px-4 pt-4 pb-2">
                <ThemeToggle />
                <form action={signOutAction}>
                  <button type="submit" className="text-meta text-muted-foreground underline-offset-4 hover:underline">
                    Đăng xuất
                  </button>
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
          "flex min-h-[56px] flex-col items-center justify-center gap-1 text-utility transition-colors",
          active ? "text-foreground" : "text-muted-foreground"
        )}
      >
        <Icon
          className={cn(
            "size-[22px] transition-colors",
            active && color ? color : ""
          )}
        />
        <span className="max-w-full truncate px-1">{label}</span>
      </Link>
    </li>
  );
}
