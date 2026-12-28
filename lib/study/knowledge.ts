import { fold } from "./types";

// Folders of the original documents, named the way the owner knows them. The rest keep their own names.
// The order here is the order on the screen.
const names: Record<string, string> = {
  english: "Tiếng Anh", chinese: "Tiếng Trung", vietnamese: "Tiếng Việt", "AWS_XBrain_Note-main": "AWS",
  answers:"Đáp án", skills:"Kỹ năng",
  docs: "Hướng dẫn soạn bài", templates: "Mẫu", examples: "Ví dụ",
  foundations: "Nhập môn", reference: "Tra cứu", practical: "Thực tiễn", topics: "Bài theo chủ đề",
  culture: "Văn hóa", history: "Lịch sử", knowledge: "Kiến thức",
};
const known = Object.keys(names);
const rank = (name: string) => known.indexOf(name) + 1 || known.length + 1;
const upper = new Set(["toeic", "ielts", "hsk"]);
export const folderName = (name: string) =>
  names[name] ?? (upper.has(name) ? name.toUpperCase() : name.replaceAll("_", " ").replace(/\s+/g, " ").trim());

/** Every folder above a path, from the root down, each with its closing slash. "" is the root. */
export function prefixesOf(dir: string) {
  const parts = dir.split("/").filter(Boolean);
  return ["", ...parts.map((_, i) => parts.slice(0, i + 1).join("/") + "/")];
}
export const parentOf = (path: string) => path.split("/").slice(0, -1).join("/");

export type Node = { prefix: string; name: string; folder: boolean; n: number; title: string };
const order = new Intl.Collator("vi", { numeric: true });
const first = (node: Node) => (node.folder ? 1 : node.name === "README.md" ? 0 : 2);
/** The page that opens a folder, then its folders, then the other files, numbers in counting order. */
export const inOrder = (nodes: Node[]) =>
  nodes.toSorted((a, b) => first(a) - first(b) || (a.folder ? rank(a.name) - rank(b.name) : 0) || order.compare(a.name, b.name));

/** Where a link inside a document goes. Undefined is a link that has nowhere to go here. */
export function targetOf(path: string, href?: string) {
  if (!href) return;
  if (href.startsWith("#")) return href;
  try {
    const base = new URL("https://kb.invalid/" + path.split("/").map(encodeURIComponent).join("/"));
    const url = new URL(href, base);
    if (url.origin !== base.origin) return /^https?:$/.test(url.protocol) ? url.href : undefined;
    const file = decodeURIComponent(url.pathname.slice(1));
    if (file.startsWith("content/") && !file.endsWith(".md")) return "/hoc#kien-thuc";
    if (!file) return "/hoc/tai-lieu";
    if (/\.(md|csv|json|pdf)$|LICENSE$/i.test(file)) return "/hoc/tai-lieu?file=" + encodeURIComponent(file) + url.hash;
    // No file ending, so it is a folder.
    if (!/\.[a-z]+$/i.test(file)) return "/hoc/tai-lieu?dir=" + encodeURIComponent(file.replace(/\/$/, ""));
  } catch { /* A damaged link in a note stays plain text. */ }
}
/** What is looked for, in the same form as `plainSql` gives in the database. */
export const wanted = (query: string) => fold(query);
/** The same as `fold`, for a column: no marks, no capitals. 768 to 879 are the combining marks. */
export const plainSql = (column: string) =>
  `replace(regexp_replace(normalize(lower(${column}), NFD), '[' || chr(768) || '-' || chr(879) || ']', '', 'g'), 'đ', 'd')`;

export function to(query: { file?: string; dir?: string; q?: string }) {
  const kept = Object.entries(query).filter(([,v]) => v);
  return "/hoc/tai-lieu" + (kept.length ? "?" + new URLSearchParams(kept) : "");
}
export const linkOf = (node: Node) => to(node.folder ? { dir: node.prefix + node.name } : { file: node.prefix + node.name });
export const nameOf = (node: Node) => node.folder ? folderName(node.name) : node.title;
