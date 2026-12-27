import { createHash } from "node:crypto";
import {
  buildCatalog,
  checkLinks,
  fingerprint,
  scan,
  type Issue,
  type Scope,
  type Source,
} from "./content";
import type { Catalog } from "./logic";

// What one publication left behind. The newest one is what the next import is compared with.
export type ImportState = {
  // Names the batch that was confirmed, so a repeated command is recognised.
  batch: string;
  commit: string;
  scope: string;
  catalog: string;
  counts: Record<string, number>;
  // Published and retired files in full, so a lost file never removes a lesson.
  records: Source[];
};
export type Change = {
  type: "new" | "changed" | "moved" | "hidden" | "same";
  id: string;
  kind: string;
  title: string;
  path: string;
  from?: string;
};
export type Preview = {
  batch: string;
  commit: string;
  scope: string;
  baseVersion: number;
  changes: Change[];
  counts: Record<string, number>;
  drafts: number;
  materials: number;
  issues: Issue[];
  catalog?: Catalog;
  records: Source[];
};
export const changeNames: Record<Change["type"], string> = {
  new: "mới",
  changed: "đổi",
  moved: "đổi tên tệp",
  hidden: "ẩn",
  same: "không đổi",
};

export function previewImport(
  root: string,
  // Folders to read. Lessons published from other folders stay as they are.
  scopes: Scope[],
  previous: { version: number; value: ImportState } | undefined,
  commit: string,
  approveDraft?: (source: Source) => boolean,
): Preview {
  const { sources, issues } = scan(root, scopes);
  // Approval applies to this snapshot only. Include it in the batch fingerprint.
  for (const record of sources) {
    if (record.metadata.status === "draft" && approveDraft?.(record)) {
      record.metadata = { ...record.metadata, status: "published" };
      record.digest = fingerprint(record);
    }
  }
  const before = previous?.value.records ?? [];
  const old = new Map(before.map((r) => [r.metadata.id, r]));
  const next = new Map(old);
  const changes: Change[] = [];
  const report = (s: Source, code: Issue["code"], level: Issue["level"], hint: string, field?: string) =>
    issues.push({ path: s.path, id: s.metadata.id, code, level, hint, ...(field ? { field } : {}) });
  for (const s of sources) {
    const { id, status, version, kind, title } = s.metadata;
    const last = old.get(id);
    const add = (type: Change["type"]) =>
      changes.push({
        type,
        id,
        kind,
        title,
        path: s.path,
        ...(last && last.path !== s.path ? { from: last.path } : {}),
      });
    if (status === "draft") {
      if (last?.metadata.status === "published")
        report(s, "VALUE", "warning", "Tệp đang là draft, giữ bản đã công bố", "status");
      continue;
    }
    // Never published, so there is nothing to hide.
    if (!last && status === "retired") continue;
    // Also when the version is wrong, so one look shows every problem of the batch.
    next.set(id, s);
    if (last) {
      if (last.metadata.kind !== kind) {
        report(s, "KIND", "error", `ID này đang là ${last.metadata.kind}`, "kind");
        continue;
      }
      if (version < last.metadata.version || (version === last.metadata.version && s.digest !== last.digest)) {
        report(s, "VERSION", "error", `Nội dung đã đổi, tăng version trên ${last.metadata.version}`, "version");
        continue;
      }
    }
    if (!last) add("new");
    else if (version > last.metadata.version) add(status === "retired" ? "hidden" : "changed");
    else add(last.path === s.path ? "same" : "moved");
  }
  const found = new Set(sources.map((s) => s.metadata.id));
  const read = new Set(scopes.map((s) => s.folder));
  for (const r of before)
    if (read.has(r.scope.folder) && !found.has(r.metadata.id) && r.metadata.status === "published")
      report(r, "MISSING_FILE", "warning", "Không thấy tệp, bài vẫn giữ. Muốn ẩn thì công bố bản retired");

  const published = [...next.values()].filter((s) => s.metadata.status === "published");
  // Drafts are checked together with what they would join, and never published by this.
  const drafts = sources.filter((s) => s.metadata.status === "draft");
  const draftIds = new Set(drafts.map((d) => d.metadata.id));
  const known = new Set<string>();
  for (const issue of [
    ...checkLinks(published),
    ...checkLinks([...published.filter((p) => !draftIds.has(p.metadata.id)), ...drafts]).filter(
      (i) => draftIds.has(i.id!),
    ),
  ]) {
    const key = [issue.path, issue.code, issue.field, issue.hint].join("\n");
    if (!known.has(key)) issues.push(issue);
    known.add(key);
  }

  const counts: Record<string, number> = {};
  for (const type of Object.keys(changeNames))
    counts[type] = changes.filter((c) => c.type === type).length;
  const records = [...next.values()].sort((a, b) => (a.metadata.id < b.metadata.id ? -1 : 1));
  const scope = scopes.length === 1 ? scopes[0].folder : "all";
  const baseVersion = previous?.version ?? 0;
  const failed = issues.some((i) => i.level === "error");
  let catalog: Catalog | undefined;
  if (!failed)
    try {
      catalog = buildCatalog(published);
    } catch (e) {
      issues.push({ path: scope, code: "VALUE", level: "error", hint: (e as Error).message });
    }
  return {
    // Covers the source, the commit and the catalogue it was compared with.
    batch: createHash("sha256")
      .update(
        JSON.stringify([
          baseVersion,
          commit,
          scope,
          records.map((r) => [r.metadata.id, r.path, r.digest]),
          issues.map((i) => [i.path, i.code, i.field]),
        ]),
      )
      .digest("hex")
      .slice(0, 24),
    commit,
    scope,
    baseVersion,
    changes,
    counts,
    drafts: drafts.length,
    materials: sources.reduce((n, s) => n + Object.keys(s.materials).length, 0),
    issues,
    catalog,
    records,
  };
}
