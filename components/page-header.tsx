export function PageHeader({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-2.5 [overflow-wrap:anywhere]">
        <h1 className="text-page font-display font-bold">{title}</h1>
        {count !== undefined && count > 0 && (
          <span className="tabular text-meta text-muted-foreground">{count}</span>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-[1360px] px-4 py-5 md:px-7 md:py-8 xl:px-12">{children}</div>;
}
