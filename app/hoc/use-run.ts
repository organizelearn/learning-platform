import { useEffect, useRef, useState } from "react";
import type { Runs } from "./route-state";

/**
 * An exercise that is open on this screen. What it asks lives here, and the address only says that one is open.
 * So Back closes it, and after F5, when nothing is left to show, the address is put right.
 */
export function useRun<T>({ on, start, stop }: Runs) {
  const [value, set] = useState<T>();
  // An exercise that was still loading when its screen was left must not pull the learner back.
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);
  if (!on && value !== undefined) set(undefined);
  const lost = on && value === undefined;
  useEffect(() => {
    if (lost) stop();
  }, [lost, stop]);
  return [
    on ? value : undefined,
    (next: T) => {
      if (!here.current) return;
      set(() => next);
      if (!on) start();
    },
    () => {
      set(undefined);
      stop();
    },
  ] as const;
}
