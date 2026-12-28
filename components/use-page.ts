"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { pageFrom } from "@/lib/paging";

/** The page of a list, kept as ?page= so Back and F5 come back to it. The filters are not in the address. */
export function usePage() {
  const page = pageFrom(useSearchParams().get("page"));
  const pathname = usePathname();
  const turn = (to: number, { replace = false, filtered = false } = {}) => {
    // Next.js follows these two calls, so nothing is read from the server again.
    window.history[replace ? "replaceState" : "pushState"](filtered ? { filtered } : null, "", to > 1 ? pathname + "?page=" + to : pathname);
  };
  useEffect(() => {
    // The filter this page belonged to is gone.
    if (window.history.state?.filtered) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return { page, turn, first: () => { if (page > 1) turn(1, { replace: true }); } };
}
