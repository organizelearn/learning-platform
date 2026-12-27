// Numbered pages for every list. Nothing here touches the window, so the tests can call it directly.
export type Paged<T> = { rows: T[]; page: number; pages: number; from: number; to: number; total: number };

export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / size));
/** A page that is not there any more, after a filter or an old link, becomes the nearest one. */
export const clampPage = (page: number, pages: number) =>
  Number.isFinite(page) ? Math.min(Math.max(1, Math.trunc(page)), pages) : 1;

/** Where a page stands when the rows themselves come from elsewhere, such as the database. */
export function place(total: number, page: number, size: number) {
  const pages = pageCount(total, size), at = clampPage(page, pages);
  return { page: at, pages, from: total ? (at - 1) * size + 1 : 0, to: Math.min(total, at * size), total };
}
export function paged<T>(list: T[], page: number, size: number): Paged<T> {
  const at = place(list.length, page, size);
  return { ...at, rows: list.slice((at.page - 1) * size, at.page * size) };
}

/** The numbers to show: both ends, the page itself and its neighbours. 0 is a gap. */
export function pageNumbers(page: number, pages: number): number[] {
  const near = page <= 3 ? [2, 3, 4] : page >= pages - 2 ? [pages - 3, pages - 2, pages - 1] : [page - 1, page, page + 1];
  const shown = [...new Set([1, ...near, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return shown.flatMap((n, i) => {
    const before = i ? shown[i - 1] : n - 1;
    // A gap of one page is no shorter than the page.
    return n - before === 2 ? [n - 1, n] : n - before > 2 ? [0, n] : [n];
  });
}
/** The page in an address. Anything that is not a whole number from 1 up is the first page. */
export const pageFrom = (text: string | null | undefined) => (/^[1-9]\d{0,4}$/.test(text ?? "") ? Number(text) : 1);
