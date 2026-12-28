import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText, Folder, FolderOpen, Search, SearchX } from "lucide-react";
import { Fold } from "@/components/fold";
import { Pager } from "@/components/pager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/auth-guard";
import { getDbUnfiltered } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { pageFrom, place } from "@/lib/paging";
import { folderName, inOrder, parentOf, plainSql, prefixesOf, wanted, type Node } from "@/lib/study/knowledge";
import Reader from "./reader";
import "@/components/doc.css";

export const metadata = { title: "Tài liệu gốc · Study Hub", robots: { index: false, follow: false } };
const PER_PAGE = 30;
type Params = Record<string, string | string[] | undefined>;
const value = (input: Params[string], max: number) => (typeof input === "string" ? input : "").slice(0, max);
type Doc = { title: string; path: string; body: string };
type Asked = { file: string; dir: string; q: string; page: number };

const to = (query: { file?: string; dir?: string; q?: string }) => {
  const kept = Object.entries(query).filter(([, v]) => v) as [string, string][];
  return "/hoc/tai-lieu" + (kept.length ? "?" + new URLSearchParams(kept) : "");
};
const linkOf = (node: Node) => to(node.folder ? { dir: node.prefix + node.name } : { file: node.prefix + node.name });
const nameOf = (node: Node) => (node.folder ? folderName(node.name) : node.title);

// Only the folders on the way to what is open, so thousands of documents cost a few rows.
function childrenOf(dir: string) {
  return getDbUnfiltered().$queryRaw<Node[]>`
    SELECT d.prefix, split_part(substr(path, length(d.prefix) + 1), '/', 1) AS name,
      bool_or(strpos(substr(path, length(d.prefix) + 1), '/') > 0) AS folder,
      count(*)::int AS n, min(title) AS title
    FROM unnest(${prefixesOf(dir)}::text[]) AS d(prefix)
    JOIN study_kb.documents ON starts_with(path, d.prefix)
    GROUP BY 1, 2`;
}
async function read(path: string) {
  const [doc] = await getDbUnfiltered().$queryRaw<Doc[]>`SELECT path, title, body FROM study_kb.documents WHERE path = ${path}`;
  return doc;
}

function Tree({ nodes, dir, file, prefix = "" }: { nodes: Node[]; dir: string; file: string; prefix?: string }) {
  return (
    <ul>
      {inOrder(nodes.filter((n) => n.prefix === prefix)).map((node) => {
        const path = node.prefix + node.name;
        const open = node.folder && (dir + "/").startsWith(path + "/");
        const here = node.folder ? !file && dir === path : file === path;
        return (
          <li key={path}>
            <Link href={linkOf(node)} prefetch={false} aria-current={here ? "page" : undefined}>
              {!node.folder ? <FileText size={15} aria-hidden /> : open ? <FolderOpen size={15} aria-hidden /> : <Folder size={15} aria-hidden />}
              <span>{nameOf(node)}</span>
              {node.folder && <small>{node.n}</small>}
            </Link>
            {open && <Tree nodes={nodes} dir={dir} file={file} prefix={path + "/"} />}
          </li>
        );
      })}
    </ul>
  );
}

function Path({ dir, title }: { dir: string; title?: string }) {
  const parts = prefixesOf(dir).map((p) => p.slice(0, -1));
  return (
    <nav aria-label="Đường dẫn" className="doc-path">
      <ol>
        {parts.map((path, i) => {
          const name = path ? folderName(path.split("/").at(-1)!) : "Tài liệu gốc";
          const last = !title && i === parts.length - 1;
          return (
            <li key={path}>
              {i > 0 && <ChevronRight size={14} aria-hidden />}
              {last ? <span aria-current="page">{name}</span> : <Link href={to({ dir: path })} prefetch={false}>{name}</Link>}
            </li>
          );
        })}
        {title && <li><ChevronRight size={14} aria-hidden /><span aria-current="page">{title}</span></li>}
      </ol>
    </nav>
  );
}

function Missing() {
  return (
    <div className="doc-empty">
      <SearchX size={28} strokeWidth={1.5} aria-hidden />
      <h1>Không có tài liệu này trong kho</h1>
      <p>Có thể tệp đã đổi tên hoặc chưa được công bố.</p>
      <Link href={to({})}>Về đầu kho tài liệu</Link>
    </div>
  );
}

async function Results({ q, page }: Asked) {
  const db = getDbUnfiltered();
  // Compared without marks, the way every other search in the app is.
  const match = Prisma.sql`strpos(${Prisma.raw(plainSql("title || ' ' || path"))}, ${wanted(q)}) > 0`;
  const [{ total }] = await db.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM study_kb.documents WHERE ${match}`;
  const at = place(total, page, PER_PAGE);
  // A match in the title goes before one in the path alone.
  const rows = total ? await db.$queryRaw<{ path: string; title: string }[]>`
    SELECT path, title FROM study_kb.documents WHERE ${match}
    ORDER BY strpos(${Prisma.raw(plainSql("title"))}, ${wanted(q)}) = 0, path
    LIMIT ${PER_PAGE} OFFSET ${(at.page - 1) * PER_PAGE}` : [];
  return (
    <>
      <div className="doc-head">
        <h1>Kết quả cho “{q}”</h1>
        <p>{total.toLocaleString("vi-VN")} tài liệu · <Link href={to({})}>Xóa từ khóa</Link></p>
      </div>
      {!total && (
        <div className="doc-empty">
          <SearchX size={28} strokeWidth={1.5} aria-hidden />
          <h2>Không tìm thấy tài liệu</h2>
          <p>Thử từ ngắn hơn. Ô này tìm trong tiêu đề và đường dẫn, không cần gõ dấu.</p>
          <Link href={to({})}>Xem theo thư mục</Link>
        </div>
      )}
      {total > 0 && (
        <ul className="doc-list">
          {rows.map((doc) => (
            <li key={doc.path}>
              <Link href={to({ file: doc.path })} prefetch={false}>
                <FileText size={18} aria-hidden />
                <span><strong>{doc.title}</strong><small>{parentOf(doc.path).split("/").filter(Boolean).map(folderName).join(" / ")}</small></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager at={at} hrefs={{ base: "/hoc/tai-lieu", query: { q } }} />
    </>
  );
}

async function Content(asked: Asked) {
  const { file, q } = asked;
  const db = getDbUnfiltered();
  const [ready] = await db.$queryRaw<{ available: boolean }[]>`SELECT to_regclass('study_kb.documents') IS NOT NULL AS available`;
  if (!ready.available)
    return (
      <div className="doc-empty">
        <FolderOpen size={28} strokeWidth={1.5} aria-hidden />
        <h1>Chưa có tài liệu được công bố</h1>
        <p>Tài liệu xuất hiện ở đây sau khi kho kiến thức được nhập vào máy chủ.</p>
        <a href="/hoc#kien-thuc">Về kho bài học</a>
      </div>
    );
  const dir = file ? parentOf(file) : asked.dir;
  const [nodes, doc] = await Promise.all([
    childrenOf(dir),
    q ? undefined : read(file || (dir ? dir + "/" : "") + "README.md"),
  ]);
  const inside = inOrder(nodes.filter((n) => n.prefix === (dir ? dir + "/" : "")));
  const files = inside.filter((n) => !n.folder);
  const index = files.findIndex((n) => n.prefix + n.name === file);
  const listed = inside.filter((n) => n.name !== "README.md");
  const beside = index < 0 ? [] : [files[index - 1], files[index + 1]];
  return (
    <div className="doc-layout">
      <Fold title="Thư mục tài liệu" className="doc-tree">
        <nav aria-label="Thư mục tài liệu"><Tree nodes={nodes} dir={dir} file={file} /></nav>
      </Fold>
      <div className="doc-main">
        {q ? <Results {...asked} /> : file ? (
          <>
            <Path dir={dir} title={doc?.title ?? file.split("/").at(-1)} />
            {doc ? <Reader key={file} path={file} text={doc.body} /> : <Missing />}
            {doc && (beside[0] || beside[1]) && (
              <nav className="doc-beside" aria-label="Tài liệu cùng thư mục">
                {beside[0] && <Link href={linkOf(beside[0])} prefetch={false}><small><ChevronLeft size={14} aria-hidden /> Trước</small>{beside[0].title}</Link>}
                {beside[1] && <Link data-next href={linkOf(beside[1])} prefetch={false}><small>Tiếp theo <ChevronRight size={14} aria-hidden /></small>{beside[1].title}</Link>}
              </nav>
            )}
          </>
        ) : !inside.length ? <Missing /> : (
          <>
            {dir && <Path dir={dir} />}
            <div className="doc-head">
              <h1>{dir ? folderName(dir.split("/").at(-1)!) : "Tài liệu gốc"}</h1>
              <p>{inside.reduce((sum, n) => sum + n.n, 0).toLocaleString("vi-VN")} tài liệu</p>
            </div>
            {listed.length > 0 && (
              <ul className="doc-folder" aria-label="Trong thư mục này">
                {listed.map((node) => (
                  <li key={node.name}>
                    <Link href={linkOf(node)} prefetch={false}>
                      {node.folder ? <Folder size={18} aria-hidden /> : <FileText size={18} aria-hidden />}
                      <span><strong>{nameOf(node)}</strong></span>
                      {node.folder && <small>{node.n.toLocaleString("vi-VN")}</small>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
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
      <div className="grid content-start gap-4"><Skeleton className="h-9 w-2/3" /><Skeleton className="h-96" /></div>
    </div>
  );
}

export default async function Library({ searchParams }: { searchParams: Promise<Params> }) {
  await requireSession();
  const params = await searchParams;
  const asked: Asked = {
    file: value(params.file, 1200),
    dir: value(params.dir, 1200).split("/").filter(Boolean).join("/"),
    q: value(params.q, 160).trim(),
    page: pageFrom(value(params.page, 6)),
  };
  if (asked.file) asked.q = "";
  return (
    <main className="doc">
      <header className="doc-bar">
        {/* A full load: /hoc keeps its own screens and its own offline copy. */}
        <a href="/hoc#kien-thuc"><ChevronLeft size={17} aria-hidden /> Kho bài học</a>
        <form action="/hoc/tai-lieu" role="search">
          <Search size={17} aria-hidden />
          <input key={asked.q} type="search" aria-label="Tìm tài liệu" name="q" placeholder="Tìm trong mọi tài liệu" maxLength={160} defaultValue={asked.q} />
          <button>Tìm</button>
        </form>
      </header>
      <Suspense fallback={<Waiting />}><Content {...asked} /></Suspense>
    </main>
  );
}
