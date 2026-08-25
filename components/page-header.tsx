import * as React from "react";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

type BreadcrumbEntry = {
  label: string;
  href?: string;
};

export function PageHeader({
  title,
  description,
  count,
  badge,
  breadcrumbs,
  children,
  className,
}: {
  title: string;
  description?: string;
  count?: number;
  badge?: string;
  breadcrumbs?: BreadcrumbEntry[];
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-2", className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumb className="mb-1">
          <BreadcrumbList>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.label + idx}>
                  <BreadcrumbItem>
                    {isLast || !crumb.href ? (
                      <BreadcrumbPage className="font-medium text-foreground">
                        {crumb.label}
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink href={crumb.href}>{crumb.label}</BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {!isLast && <BreadcrumbSeparator />}
                </React.Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h1 className="text-page font-display font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {count !== undefined && count > 0 && (
              <Badge variant="secondary" className="tabular font-semibold text-xs px-2 py-0.5">
                {count}
              </Badge>
            )}
            {badge && (
              <Badge variant="outline" className="text-xs px-2 py-0.5">
                {badge}
              </Badge>
            )}
          </div>
          {description && (
            <p className="text-ui text-muted-foreground max-w-2xl">{description}</p>
          )}
        </div>

        {children && <div className="flex items-center gap-2.5 shrink-0">{children}</div>}
      </div>
    </header>
  );
}

export function PageShell({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-8 transition-all",
        className
      )}
    >
      {children}
    </div>
  );
}
