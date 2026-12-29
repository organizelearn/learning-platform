import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText, Folder, Search, SearchX } from "lucide-react";
import { KnowledgeTree, Neighbors, OpenLesson } from "@/components/knowledge-nav";
import { knowledgeIndex } from "@/lib/study/knowledge-index";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { ReadingShelf } from "@/components/reading";
import { Pager } from "@/components/pager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/auth-guard";
import { getDbUnfiltered } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { pageFrom, place, paged } from "@/lib/paging";
import {
  folderName,
  inOrder,
  parentOf,
  plainSql,
  prefixesOf,
  wanted,
  to,
  linkOf,
  nameOf,
} from "@/lib/study/knowledge";
import Reader from "./reader";
import "@/components/doc.css";

export const metadata = { title: "Kho kiến thức · Study Hub", robots: { index: false, follow: false } };
const PER_PAGE = 30;
type Params = Record<string, string | string[] | undefined>;
const value = (input: Params[string], max: number) => (typeof input === "string" ? input : "").slice(0, max);
type Doc = { title: string; path: string; body: string };
type Asked = { file: string; dir: string; q: string; page: number; size: number; owner: string };

async function read(path: string) {
  const [doc] = await getDbUnfiltered().$queryRaw<
    Doc[]
  >`SELECT path, title, body FROM study_kb.documents WHERE path = ${path}`;
  return doc;
}

function Path({ dir, title }: { dir: string; title?: string }) {
  const parts = prefixesOf(dir).map((p) => p.slice(0, -1));
  return (
    <nav aria-label="Đường dẫn" className="doc-path">
      <ol>
        {parts.map((path, i) => {
          const name = path ? folderName(path.split("/").at(-1)!) : "Kho kiến thức";
          const last = !title && i === parts.length - 1;
          return (
            <li key={path}>
              {i > 0 && <ChevronRight size={14} aria-hidden />}
              {last ? (
                <span aria-current="page">{name}</span>
              ) : (
                <Link href={to({ dir: path })} prefetch={false}>
                  {name}
                </Link>
              )}
            </li>
          );
        })}
        {title && (
          <li>
            <ChevronRight size={14} aria-hidden />
            <span aria-current="page">{title}</span>
          </li>
        )}
      </ol>
    </nav>
  );
}

function Missing({ dir }: { dir: string }) {
  return (
    <div className="doc-empty">
      <SearchX size={28} strokeWidth={1.5} aria-hidden />
      <h1>Không có tài liệu này trong kho</h1>
      <p>Có thể tệp đã đổi tên hoặc chưa được công bố.</p>
      {dir && (
        <p>
          <Link href={to({ dir })}>Về thư mục cha</Link>
        </p>
      )}
      <Link href={to({})}>Về đầu kho tài liệu</Link>
    </div>
  );
}

async function Results({ q, page, size, dir, listing }: Asked & { listing: Prisma.Sql }) {
  const db = getDbUnfiltered();
  // Compared without marks, the way every other search in the app is.
  const match = Prisma.sql`starts_with(path,${dir ? dir + "/" : ""}) AND strpos(${Prisma.raw(plainSql("title || ' ' || path || ' ' || category"))}, ${wanted(q)}) > 0`;
  const [{ total }] = await db.$queryRaw<
    { total: number }[]
  >`SELECT count(*)::int AS total FROM ${listing} AS docs WHERE ${match}`;
  const at = place(total, page, size);
  // A match in the title goes before one in the path alone.
  const rows = total
    ? await db.$queryRaw<{ path: string; title: string }[]>`
    SELECT path, title FROM ${listing} AS docs WHERE ${match}
    ORDER BY strpos(${Prisma.raw(plainSql("title"))}, ${wanted(q)}) = 0, path
    LIMIT ${size} OFFSET ${(at.page - 1) * size}`
    : [];
  return (
    <>
      <div className="doc-head">
        <h1>Kết quả cho “{q}”</h1>
        <p>
          {total.toLocaleString("vi-VN")} tài liệu · <Link href={to({ dir })}>Xóa từ khóa</Link>
        </p>
      </div>
      {!total && (
        <div className="doc-empty">
          <SearchX size={28} strokeWidth={1.5} aria-hidden />
          <h2>Không tìm thấy tài liệu</h2>
          <p>Thử từ ngắn hơn. Ô này tìm trong tiêu đề, chuyên mục và đường dẫn, không cần gõ dấu.</p>
          <Link href={to({ dir })}>Xem theo thư mục</Link>
        </div>
      )}
      {total > 0 && (
        <ul className="doc-list">
          {rows.map((doc) => (
            <li key={doc.path}>
              <Link href={to({ file: doc.path })} prefetch={false}>
                <FileText size={18} aria-hidden />
                <span>
                  <strong>{doc.title}</strong>
                  <small>{parentOf(doc.path).split("/").filter(Boolean).map(folderName).join(" / ")}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager at={at} size={size} hrefs={{ base: "/hoc/tai-lieu", query: { q, dir, size: String(size) } }} />
    </>
  );
}

async function Content(asked: Asked) {
  const { file, q } = asked;
  const indexData = await knowledgeIndex(asked.owner);
  const target = indexData.paths.get(file);
  if (target) return <OpenLesson id={target.id} branch={target.branch} />;
  const dir = file ? parentOf(file) : asked.dir;
  const [nodes, doc] = await Promise.all([
    indexData.children(dir),
    q || !indexData.available ? undefined : read(file || (dir ? dir + "/" : "") + "README.md"),
  ]);
  const inside = inOrder(nodes.filter((n) => n.prefix === (dir ? dir + "/" : "")));
  const listed = paged(
    inside.filter((n) => n.name !== "README.md"),
    asked.page,
    asked.size,
  );
  return (
    <div className="doc-layout">
      <KnowledgeTree nodes={nodes} dir={dir} file={file} />
      <div className="doc-main">
        {q ? (
          <Results {...asked} listing={indexData.listing} />
        ) : file ? (
          <>
            <Path dir={dir} title={doc?.title ?? file.split("/").at(-1)} />
            {doc ? <Reader key={file} path={file} text={doc.body} /> : <Missing dir={dir} />}
            {doc && <Neighbors nodes={nodes} dir={dir} file={file} />}
          </>
        ) : !inside.length ? (
          <Missing dir={parentOf(dir)} />
        ) : (
          <>
            {dir && <Path dir={dir} />}
            <div className="doc-head">
              <h1>{dir ? folderName(dir.split("/").at(-1)!) : "Kho kiến thức"}</h1>
              <p>{inside.reduce((sum, n) => sum + n.n, 0).toLocaleString("vi-VN")} tài liệu</p>
            </div>
            {!dir && <ReadingShelf />}
            {listed.total > 0 && (
              <ul className="doc-folder" aria-label="Trong thư mục này">
                {listed.rows.map((node) => (
                  <li key={node.name}>
                    <Link href={linkOf(node)} prefetch={false}>
                      {node.folder ? <Folder size={18} aria-hidden /> : <FileText size={18} aria-hidden />}
                      <span>
                        <strong>{nameOf(node)}</strong>
                      </span>
                      {node.folder && <small>{node.n.toLocaleString("vi-VN")}</small>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Pager
              at={listed}
              size={asked.size}
              hrefs={{ base: "/hoc/tai-lieu", query: { dir, size: String(asked.size) } }}
            />
            {doc && <Reader key={dir} path={doc.path} text={doc.body} />}
          </>
        )}
      </div>
    </div>
  );
}

function Waiting() {
  return (
    <div className="doc-layout" role="status" aria-label="Đang mở tài liệu">
      <Skeleton className="h-72" />
      <div className="grid content-start gap-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}

export default async function Library({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await requireSession();
  const params = await searchParams;
  const asked: Asked = {
    file: value(params.file, 1200),
    dir: value(params.dir, 1200).split("/").filter(Boolean).join("/"),
    q: value(params.q, 160).trim(),
    owner: session.user.id,
    size: [10, 20, 30, 50].includes(Number(params.size)) ? Number(params.size) : PER_PAGE,
    page: pageFrom(value(params.page, 6)),
  };
  if (asked.file) asked.q = "";
  return (
    <main className="doc">
      <header className="doc-bar">
        {/* A full load: /hoc keeps its own screens and its own offline copy. */}
        <a href="/hoc#library">
          <ChevronLeft size={17} aria-hidden /> Kho bài học
        </a>
        <nav className="doc-nav" aria-label="Khu học">
          <a href="/hoc#today">Hôm nay</a>
          <a href="/hoc#practice">Luyện tập</a>
          <a href="/hoc#library">Bài học</a>
          <a href="/hoc#plan">Lộ trình</a>
          <a href="/hoc#report">Tiến độ</a>
        </nav>
        <ThemeToggle />
        <form action="/hoc/tai-lieu" role="search">
          {asked.dir && (
            <label className="kb-scope">
              <input type="checkbox" name="dir" value={asked.dir} defaultChecked />
              Trong thư mục
            </label>
          )}
          <Search size={17} aria-hidden />
          <input
            key={asked.q}
            type="search"
            aria-label="Tìm tài liệu"
            name="q"
            placeholder={asked.dir ? "Tìm trong thư mục" : "Tìm trong mọi tài liệu"}
            maxLength={160}
            defaultValue={asked.q}
          />
          <button>Tìm</button>
        </form>
      </header>
      <Suspense fallback={<Waiting />}>
        <Content {...asked} />
      </Suspense>
    </main>
  );
}
