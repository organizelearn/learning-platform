import { useSyncExternalStore } from "react";

const query = () => window.matchMedia("(prefers-color-scheme: dark)");
const listen = (run: () => void) => {
  const q = query();
  q.addEventListener("change", run);
  return () => q.removeEventListener("change", run);
};
/** Follows Windows. */
export const useDark = () => useSyncExternalStore(listen, () => query().matches);
