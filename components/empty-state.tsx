import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  action?: React.ReactNode | null;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/80 bg-card/50 backdrop-blur-xs px-6 py-12 md:py-20 text-center shadow-xs">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary/80 text-muted-foreground/80 border border-border/40 shadow-xs mb-4">
        <Icon className="size-7" strokeWidth={1.5} />
      </div>
      <h2 className="max-w-md font-display text-lg font-bold text-foreground tracking-tight">{title}</h2>
      {hint && <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">{hint}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

