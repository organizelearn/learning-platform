import type { LucideIcon } from "lucide-react";

/**
 * Rule 8: an empty state is an invitation, not an apology. One sentence naming
 * what belongs here, plus a control that puts it there — never a dead end.
 */
export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  action: React.ReactNode | null;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-16 text-center">
      <Icon className="size-7 text-muted-foreground/70" strokeWidth={1.5} />
      <h2 className="mt-4 max-w-md font-display text-card font-semibold">{title}</h2>
      {hint && <p className="mt-1.5 max-w-sm text-ui text-muted-foreground">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

