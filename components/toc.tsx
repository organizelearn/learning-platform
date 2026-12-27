"use client";

import { useEffect, useState, type RefObject } from "react";
import { Fold } from "./fold";

type Entry = { text: string; level: number; at: HTMLElement };
const slugOf = (text: string) =>
  text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu, "").replaceAll(" ", "-");

/**
 * The headings of a text, read from the page itself, so it also follows text that arrives later.
 * With `anchors` every heading gets an address. /hoc keeps its screens after the #, so it goes without.
 */
export function Toc({ area, anchors = false }: { area: RefObject<HTMLElement | null>; anchors?: boolean }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const root = area.current;
    if (!root) return;
    let landed = false;
    const read = () => {
      const all = [...root.querySelectorAll<HTMLElement>("h1, h2, h3")];
      if (anchors) {
        const used = new Set<string>();
        for (const h of root.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
          const base = slugOf(h.textContent ?? "");
          let id = base;
          for (let i = 1; used.has(id); i++) id = base + "-" + i;
          h.id = id;
          used.add(id);
        }
        if (!landed && all.length) {
          landed = true;
          try {
            if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
          } catch { /* Ignore malformed fragments in third-party notes. */ }
        }
      }
      // The title of the text is on the screen already.
      const parts = all[0]?.tagName === "H1" ? all.slice(1) : all;
      const top = Math.min(...parts.map((h) => Number(h.tagName[1])));
      setEntries(parts.map((at) => ({ at, text: at.textContent ?? "", level: Number(at.tagName[1]) - top })));
    };
    const first = requestAnimationFrame(read);
    const watch = new MutationObserver(read);
    watch.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(first);
      watch.disconnect();
    };
  }, [area, anchors]);
  useEffect(() => {
    if (!entries.length) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const past = entries.findLastIndex((e) => e.at.getBoundingClientRect().top < 140);
        // The last parts can be too short to reach the top.
        const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        setActive(end && window.scrollY > 0 ? entries.length - 1 : Math.max(0, past));
      });
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow);
    };
  }, [entries]);
  if (entries.length < 3) return null;
  return (
    <Fold title="Mục lục" className="toc">
      <nav aria-label="Mục lục">
        <ol>
          {entries.map((entry, i) => (
            <li key={i}>
              <button type="button" data-level={entry.level} aria-current={i === active ? "location" : undefined} onClick={() => {
                if (anchors) window.history.replaceState(null, "", "#" + encodeURIComponent(entry.at.id));
                entry.at.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                // Reading goes on from there with the keyboard and a screen reader too.
                entry.at.tabIndex = -1;
                entry.at.focus({ preventScroll: true });
              }}>{entry.text}</button>
            </li>
          ))}
        </ol>
      </nav>
    </Fold>
  );
}
