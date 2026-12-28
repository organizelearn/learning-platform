"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Folder, FolderOpen, FileText } from "lucide-react";
import { folderName, to, linkOf, nameOf, inOrder, prefixesOf, type Node } from "@/lib/study/knowledge";
import { Fold } from "./fold";

export type Branch = { nodes: Node[]; dir: string; file: string; sources?: Record<string, string> };
function Tree({ nodes, dir, file, prefix = "" }: Branch & { prefix?: string }) {
  return (
    <ul>
      {inOrder(nodes.filter((n) => n.prefix === prefix)).map((node) => {
        const path = node.prefix + node.name;
        const open = node.folder && (dir + "/").startsWith(path + "/");
        const Icon = node.folder ? (open ? FolderOpen : Folder) : FileText;
        return (
          <li key={path}>
            <Link
              href={linkOf(node)}
              prefetch={false}
              aria-current={(node.folder ? !file && dir === path : file === path) ? "page" : undefined}
            >
              <Icon size={15} aria-hidden />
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

export function KnowledgeTree(props: Branch) {
  return (
    <Fold title="Thư mục tài liệu" className="doc-tree">
      <nav aria-label="Thư mục tài liệu">
        <Link className="kb-root" href={to({})}>
          <FolderOpen size={17} />
          Kho kiến thức
        </Link>
        <Tree {...props} />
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
