import type { LucideIcon } from "lucide-react";

/** Nothing here yet. Says what belongs here and offers the way to put it there. */
export function Empty({ icon: Icon, title, children, action }: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="sh-empty">
      <Icon size={28} strokeWidth={1.5} aria-hidden />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
