import { getDbUnfiltered } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { lastImport } from "./import-store";
import { catalogFor } from "./store";
import { folderName, type Node, prefixesOf, parentOf } from "./knowledge";

type Destination = { id: string; branch: string; path: string; category: string; title: string };
type Lookup = { paths: Map<string, Destination>; lessons: Map<string, Destination> };
let cache: { owner: string; digest: string; version: number; lookup: Lookup } | undefined;

// Cache the public path projection only. Never send import records, quiz keys or answers to the client.
async function projection(owner: string) {
  const db = getDbUnfiltered();
  const marker = await db.studyDoc.findFirst({
    where: { ownerId: owner, key: "import" },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const catalog = await catalogFor({ demo: false, owner });
  if (cache && cache.owner === owner && cache.digest === catalog.digest && cache.version === marker?.version)
    return cache.lookup;
  const imported = marker && (await lastImport(db, owner))?.value;
  const paths = new Map<string, Destination>(),
    lessons = new Map<string, Destination>();
  const sources = new Map(
    (imported?.catalog === catalog.digest ? imported.records : []).map((r) => [r.metadata.id, r]),
  );
  for (const {
    lesson: { item },
  } of catalog.entries) {
    const source = sources.get(item.id);
    const m = source?.metadata;
    const files = m?.kind === "topic" ? m["x-materials"] : undefined;
    const path =
      files?.lesson ||
      (source?.path.startsWith("content/knowledge/")
        ? source.path.slice("content/".length)
        : ["knowledge", item.level, item.id + ".md"].map((s) => s.replaceAll("/", "-")).join("/"));
    const category = [item.track, item.level, ...path.split("/").slice(0, -1).map(folderName)].join(" ");
    const dest = { id: item.id, title: item.title, branch: "lesson", path, category };
    paths.set(path, dest);
    lessons.set(item.id, dest);
    if (source) paths.set(source.path, dest);
    for (const [branch, alias] of Object.entries(files ?? {})) paths.set(alias, { ...dest, branch });
  }
  const lookup = { paths, lessons };
  if (marker && imported?.catalog === catalog.digest)
    cache = { owner, digest: catalog.digest, version: marker.version, lookup };
  return lookup;
}

export async function knowledgeIndex(owner: string) {
  const db = getDbUnfiltered();
  const [ready] = await db.$queryRaw<
    { available: boolean }[]
  >`SELECT to_regclass('study_kb.documents') IS NOT NULL AS available`;
  const { paths, lessons } = await projection(owner);
  const source = ready.available
    ? Prisma.sql`SELECT path,title,category FROM study_kb.documents WHERE NOT (path = ANY(${[...paths.keys()]}::text[]))`
    : Prisma.sql`SELECT NULL::text AS path,NULL::text AS title,NULL::text AS category WHERE false`;
  // The same virtual directory drives search, breadcrumbs and sibling navigation.
  const listing = Prisma.sql`(${source} UNION ALL SELECT path,title,category FROM jsonb_to_recordset(${JSON.stringify([...lessons.values()])}::jsonb) AS l(path text,title text,category text))`;
  const children = (dir: string, directOnly = false) => db.$queryRaw<Node[]>`
    SELECT p.prefix, split_part(substr(path,length(p.prefix)+1),'/',1) AS name,
      bool_or(strpos(substr(path,length(p.prefix)+1),'/')>0) AS folder, count(*)::int AS n, min(title) AS title
    FROM unnest(${directOnly ? [dir+"/"] : prefixesOf(dir)}::text[]) AS p(prefix)
    JOIN ${listing} AS d ON starts_with(path,p.prefix)
    GROUP BY 1,2`;
  return { available: ready.available, listing, children, paths, lessons };
}

export async function navigationFor(owner: string, id: string) {
  const index = await knowledgeIndex(owner);
  const file = index.lessons.get(id)?.path ?? "";
  const dir = parentOf(file);
  const sources = Object.fromEntries(
    [...index.paths]
      .filter(([path, d]) => d.id === id && !path.startsWith("content/"))
      .map(([path, d]) => [d.branch, path]),
  );
  return { file, dir, sources, nodes: await index.children(dir) };
}
