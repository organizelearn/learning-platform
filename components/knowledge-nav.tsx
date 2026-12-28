"use client";

import { useEffect, useState, useId } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Folder, FolderOpen, FileText, RotateCw } from "lucide-react";
import { folderName, to, linkOf, nameOf, inOrder, prefixesOf, type Node } from "@/lib/study/knowledge";
import { Fold } from "./fold";

export type Branch = { nodes: Node[]; dir: string; file: string; sources?: Record<string, string> };
const pageSize = 10;
type TreeProps = Branch & { prefix: string };

function FolderRow({ node, tree }: { node: Node; tree: TreeProps }) {
  const path = node.prefix + node.name;
  const prefix = path + "/";
  const active = (tree.dir + "/").startsWith(prefix);
  const [open, setOpen] = useState(active);
  const [loaded, setLoaded] = useState<Node[]>();
  const [failed, setFailed] = useState(false);
  const id = useId();
  const name = nameOf(node);
  const nodes = active ? tree.nodes : loaded;
  useEffect(() => {
    if (!open || nodes || failed) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/study/knowledge?dir=" + encodeURIComponent(path), {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const result = await response.json();
        if (!controller.signal.aborted) setLoaded(result.nodes);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [open, nodes, path, failed]);
  const Icon = open ? FolderOpen : Folder;
  return (
    <li>
      <div className="kb-folder" data-active={active}>
        <button
          type="button"
          aria-controls={id}
          aria-expanded={open}
          aria-label={(open ? "Thu gọn " : "Mở rộng ") + name}
          title={open ? "Thu gọn" : "Mở rộng"}
          onClick={() => setOpen(!open)}
        >
          <ChevronRight size={16} aria-hidden />
        </button>
        <Link
          href={linkOf(node)}
          prefetch={false}
          aria-current={!tree.file && tree.dir === path ? "page" : undefined}
          title={name}
        >
          <Icon size={16} aria-hidden />
          <span>{name}</span>
          <small>{node.n}</small>
        </Link>
      </div>
      <div hidden={!open} id={id}>
        {nodes ? (
          <Tree {...tree} nodes={nodes} prefix={prefix} />
        ) : failed ? (
          <button className="kb-retry" onClick={() => setFailed(false)}>
            <RotateCw size={14} />
            Thử lại
          </button>
        ) : (
          open && <small role="status">Đang mở…</small>
        )}
      </div>
    </li>
  );
}

function Tree(tree: TreeProps) {
  const { nodes, dir, file, prefix } = tree;
  const items = inOrder(nodes.filter((n) => n.prefix === prefix));
  const current = items.findIndex((n) =>
    n.folder ? (dir + "/").startsWith(prefix + n.name + "/") : file === prefix + n.name,
  );
  const [page, turn] = useState(() => Math.max(0, Math.floor(current / pageSize)));
  const start = page * pageSize;
  const end = Math.min(start + pageSize, items.length);
  const list = useId();
  if (!items.length) return <small>Thư mục trống</small>;
  return (
    <>
      <ul id={list}>
        {items.slice(start, end).map((node) => {
          const path = node.prefix + node.name;
          if (node.folder) return <FolderRow key={path} node={node} tree={tree} />;
          return (
            <li key={path}>
              <Link
                className="kb-file"
                href={linkOf(node)}
                title={nameOf(node)}
                prefetch={false}
                aria-current={file === path ? "page" : undefined}
              >
                <FileText size={15} aria-hidden />
                <span>{nameOf(node)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {items.length > pageSize && (
        <div
          role="group"
          className="kb-tree-pages"
          aria-label={"Phân trang " + (prefix ? folderName(prefix.split("/").at(-2)!) : "Kho kiến thức")}
        >
          <button
            type="button"
            aria-label="Các mục trước"
            aria-controls={list}
            disabled={!page}
            onClick={() => turn(page - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <small aria-live="polite">
            {start + 1}–{end} / {items.length}
          </small>
          <button
            type="button"
            aria-label="Các mục sau"
            aria-controls={list}
            disabled={end >= items.length}
            onClick={() => turn(page + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </>
  );
}

export function KnowledgeTree(props: Branch) {
  return (
    <Fold title="Thư mục tài liệu" className="doc-tree">
      <nav aria-label="Thư mục tài liệu">
        <Link className="kb-root" href={to({})}>
          <FolderOpen size={17} />
          Kho kiến thức
        </Link>
        <Tree key={JSON.stringify([props.dir, props.file])} {...props} prefix="" />
      </nav>
    </Fold>
  );
}

export function KnowledgeNav({
  id = "",
  title,
  onLoad,
}: {
  id?: string;
  title?: string;
  onLoad?: (value: Branch) => void;
}) {
  const [branch, set] = useState<Branch>();
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/study/knowledge?id=" + encodeURIComponent(id), { signal: abort.signal })
      .then(async (r) => {
        if (r.ok) {
          const result = await r.json();
          if (!abort.signal.aborted) {
            set(result);
            onLoad?.(result);
          }
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [id, onLoad]);
  if (!branch?.nodes.length)
    return (
      <a className="kb-root" href={to({})}>
        Kho kiến thức
      </a>
    );
  return (
    <>
      <KnowledgeTree {...branch} />
      {title && (
        <nav className="kb-path" aria-label="Đường dẫn">
          {prefixesOf(branch.dir).map((prefix) => (
            <span key={prefix}>
              <Link href={to({ dir: prefix.slice(0, -1) })}>
                {prefix ? folderName(prefix.split("/").at(-2)!) : "Kho kiến thức"}
              </Link>
              <ChevronRight size={13} />
            </span>
          ))}
          {title}
        </nav>
      )}
    </>
  );
}

export function Neighbors({ nodes, file, dir }: Branch) {
  const files = inOrder(nodes.filter((n) => !n.folder && n.prefix === (dir ? dir + "/" : "")));
  const index = files.findIndex((n) => n.prefix + n.name === file);
  if (index < 0 || files.length < 2) return null;
  const prev = files[index - 1],
    next = files[index + 1];
  return (
    <nav className="doc-beside" aria-label="Tài liệu cùng thư mục">
      {prev && (
        <Link href={linkOf(prev)} prefetch={false}>
          <small>
            <ChevronLeft size={14} aria-hidden /> Trước
          </small>
          {prev.title}
        </Link>
      )}
      {next && (
        <Link data-next href={linkOf(next)} prefetch={false}>
          <small>
            Tiếp theo <ChevronRight size={14} aria-hidden />
          </small>
          {next.title}
        </Link>
      )}
    </nav>
  );
}

export function OpenLesson({ id, branch }: { id: string; branch: string }) {
  const href =
    "/hoc#lesson/" + encodeURIComponent(id) + (branch === "lesson" ? "" : "?branch=" + encodeURIComponent(branch));
  useEffect(() => {
    const anchor = location.hash.slice(1);
    location.replace(href + (anchor ? (href.includes("?") ? "&" : "?") + "section=" + anchor : ""));
  }, [href]);
  return <a href={href}>Mở bài học</a>;
}
