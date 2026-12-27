import type { Item } from "./bridge";

export type TocEntry = {
  id: string;
  text: string;
  level: number;
};

export type ResolvedLink =
  | { kind: "external"; url: string }
  | { kind: "anchor"; hash: string }
  | { kind: "item"; item: Item; hash?: string }
  | { kind: "missing"; target: string; hash?: string }
  | { kind: "unsafe" };

/** GitHub-compatible heading slugger supporting Vietnamese diacritics and Unicode letters. */
export function slugifyHeading(text: string): string {
  return text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

export function createSlugger() {
  const seen = new Map<string, number>();
  return (text: string): string => {
    const base = slugifyHeading(text) || "muc";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

const collapseHyphens = (value: string) =>
  value
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

/** Finds a heading element ID matching a URL hash, tolerating encoding and punctuation differences. */
export function matchHeadingId(entries: TocEntry[], rawHash: string): string | undefined {
  const decoded = safeDecode(rawHash.replace(/^#/, "")).normalize("NFC").trim();
  if (!decoded) return undefined;

  const exact = entries.find((entry) => entry.id === decoded);
  if (exact) return exact.id;

  const lower = decoded.toLowerCase();
  const byLower = entries.find((entry) => entry.id.toLowerCase() === lower);
  if (byLower) return byLower.id;

  const slug = slugifyHeading(decoded);
  const bySlug = entries.find((entry) => entry.id === slug);
  if (bySlug) return bySlug.id;

  const compact = collapseHyphens(slug || decoded);
  const byCompact = entries.find((entry) => collapseHyphens(entry.id) === compact);
  if (byCompact) return byCompact.id;

  return undefined;
}

/** Resolves a relative path from a library file's folder. Returns undefined if it escapes the library root. */
export function resolveRelativePath(currentFolder: string | undefined, rawPath: string): string | undefined {
  const normalized = rawPath.replace(/\\/g, "/");
  const base = normalized.startsWith("/")
    ? []
    : (currentFolder ?? "").replace(/\\/g, "/").split("/").filter(Boolean);

  for (const segment of normalized.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!base.length) return undefined;
      base.pop();
    } else {
      base.push(segment);
    }
  }
  return base.join("/");
}

/** Classifies and resolves a Markdown link href within the library context. */
export function resolveLibraryLink(currentFolder: string | undefined, rawHref: string, items: Item[]): ResolvedLink {
  const trimmed = rawHref.trim();
  if (!trimmed) return { kind: "unsafe" };

  if (/^(https?|mailto):/i.test(trimmed)) {
    return { kind: "external", url: trimmed };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith("//")) {
    return { kind: "unsafe" };
  }

  const hashIndex = trimmed.indexOf("#");
  const beforeHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const hash = hashIndex >= 0 ? safeDecode(trimmed.slice(hashIndex + 1)) : undefined;

  if (!beforeHash) {
    return hash ? { kind: "anchor", hash } : { kind: "unsafe" };
  }

  const queryIndex = beforeHash.indexOf("?");
  const rawPath = safeDecode(queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash);
  const resolved = resolveRelativePath(currentFolder, rawPath);
  if (resolved === undefined) {
    return { kind: "missing", target: rawPath, ...(hash ? { hash } : {}) };
  }

  const activeFiles = items.filter((item) => item.kind === "file" && item.path && !item.trashed);
  const candidates = [
    resolved,
    ...(resolved && !/\.[a-z0-9]+$/i.test(resolved) ? [`${resolved}.md`, `${resolved}.markdown`] : []),
    resolved ? `${resolved}/README.md` : "README.md",
    resolved ? `${resolved}/index.md` : "index.md",
  ];

  for (const candidate of candidates) {
    const exact = activeFiles.find((item) => item.path === candidate);
    if (exact) return { kind: "item", item: exact, ...(hash ? { hash } : {}) };
  }
  for (const candidate of candidates) {
    const lower = candidate.toLowerCase();
    const insensitive = activeFiles.find((item) => item.path?.toLowerCase() === lower);
    if (insensitive) return { kind: "item", item: insensitive, ...(hash ? { hash } : {}) };
  }

  return { kind: "missing", target: resolved || rawPath, ...(hash ? { hash } : {}) };
}
