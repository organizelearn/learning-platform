import { fold, type Summary, type Track } from "./types";

export const PAGE = 20;
export type Filter = { query: string; track?: Track | ""; level?: string; tag?: string };
// Whole title, then a title that starts with it, then a word anywhere. Ties go by ID.
export function searchLessons(items: Summary[], { query, track, level, tag }: Filter) {
  const wanted = fold(query);
  const kept = items.filter(
    (i) =>
      (!track || i.track === track) &&
      (!level || i.level === level) &&
      (!tag || i.tags?.includes(tag)) &&
      fold([i.title, i.keyword, i.track, i.level, ...(i.tags ?? []), ...(i.terms ?? [])].join(" ")).includes(wanted),
  );
  // Without words to look for, the order of the programme is the useful one.
  if (!wanted) return kept;
  const rank = (i: Summary) => {
    const names = [fold(i.title), fold(i.keyword)];
    return names.includes(wanted) ? 0 : names.some((n) => n.startsWith(wanted)) ? 1 : 2;
  };
  return kept.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
}
// Lessons that have to be finished before this one can be confirmed.
export const missingBefore = (item: Summary, items: Summary[], done: Set<string>) =>
  (item.prerequisites ?? []).flatMap((id) =>
    done.has(id) ? [] : (items.find((i) => i.id === id) ?? []),
  );
