"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { paged, pageNumbers, type Paged } from "@/lib/paging";

export function useListPage<T>(items: T[], filter = "", initial = 20) {
  const [state, set] = useState({ page: 1, size: initial, filter });
  if (filter !== state.filter) set({ page: 1, size: state.size, filter });
  const page = filter === state.filter ? state.page : 1;
  const onPage = (page: number) => set({ page, size: state.size, filter });
  return {
    at: paged(items, page, state.size),
    onPage,
    size: state.size,
    resize: (size: number) => set({ size, page: 1, filter }),
  };
}

type Props = {
  size?: number;
  resize?: (size: number) => void;
  at: Omit<Paged<unknown>, "rows">;
  // Which list, when a screen has more than one.
  label?: string;
} & (
  | { onPage: (page: number) => void; hrefs?: never }
  | { hrefs: { base: string; query: Record<string, string> }; onPage?: never }
);

/** Goes right after the list it turns: a new page starts at the top of that list. */
export function Pager({ at, label, onPage, hrefs, size, resize }: Props) {
  const nav = useRef<HTMLElement>(null);
  const { page, pages, from, to, total } = at;
  if (pages < 2 && (!size || total <= 10)) return null;
  const top = () =>
    requestAnimationFrame(() => nav.current?.previousElementSibling?.scrollIntoView({ block: "start" }));
  const link = (n: number, name: string, children: React.ReactNode, extra?: string) => {
    const current = n === page && !extra;
    if (n < 1 || n > pages)
      return (
        <span className="pager-off" data-step={extra} aria-hidden>
          {children}
        </span>
      );
    const props = {
      "aria-label": name,
      "aria-current": current ? ("page" as const) : undefined,
      "data-step": extra,
    };
    return hrefs ? (
      <Link
        {...props}
        prefetch={false}
        href={hrefs.base + "?" + new URLSearchParams({ ...hrefs.query, page: String(n) })}
      >
        {children}
      </Link>
    ) : (
      <button
        type="button"
        {...props}
        onClick={() => {
          if (current) return;
          onPage(n);
          top();
        }}
      >
        {children}
      </button>
    );
  };
  return (
    <nav ref={nav} className="pager" aria-label={label ?? "Phân trang"}>
      <p aria-live="polite">
        {from.toLocaleString("vi-VN")}–{to.toLocaleString("vi-VN")} trong {total.toLocaleString("vi-VN")}
      </p>
      {size && (
        <label className="page-size">
          Mỗi trang
          <select
            value={size}
            onChange={(e) => {
              if (resize) resize(Number(e.target.value));
              else if (hrefs)
                location.assign(hrefs.base + "?" + new URLSearchParams({ ...hrefs.query, size: e.target.value }));
              top();
            }}
          >
            {[10, 20, 30, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {pages > 1 && (
        <ul>
          <li>{link(page - 1, "Trang trước", <ChevronLeft size={17} />, "previous")}</li>
          {pageNumbers(page, pages).map((n, i) => (
            <li key={n || "gap" + i} data-number>
              {n ? (
                link(n, "Trang " + n, n)
              ) : (
                <span className="pager-off" aria-hidden>
                  …
                </span>
              )}
            </li>
          ))}
          <li className="pager-short" aria-hidden>
            Trang {page} / {pages}
          </li>
          <li>{link(page + 1, "Trang sau", <ChevronRight size={17} />, "next")}</li>
        </ul>
      )}
    </nav>
  );
}
