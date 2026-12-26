import { PageShell } from "../page-header";
import { DetailBack } from "./detail-back";
import { DetailSidebar } from "./detail-sidebar";
import type { DetailData } from "./load";

export function DetailLayout({ item, collections, children }: DetailData & { children?: React.ReactNode }) {
  return (
    <PageShell>
      <DetailBack type={item.type} title={item.title} />
      <h1 className="mb-5 break-words font-display text-section font-bold">{item.title}</h1>
      <div className={children ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" : "max-w-2xl"}>
        {children && <div className="min-w-0">{children}</div>}
        <DetailSidebar item={item} collections={collections} />
      </div>
    </PageShell>
  );
}
