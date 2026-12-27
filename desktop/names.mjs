// Names and types that Windows and the library agree on.
export class LibraryError extends Error {}

const reserved = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\.|$)/i;
export function checkName(raw) {
  const name = typeof raw === "string" ? raw.normalize("NFC").trim() : "";
  if (!name || name.length > 200 || /[<>:"/\\|?*\x00-\x1f]/.test(name) || /[. ]$/.test(name) || name.startsWith(".") || reserved.test(name))
    throw new LibraryError("Tên không dùng được trên Windows. Tránh < > : \" / \\ | ? * và dấu chấm ở đầu hoặc cuối.");
  return name;
}
// The nearest name that Windows accepts, for names that come from elsewhere.
export function safeName(raw, fallback = "Tài liệu") {
  let name = String(raw ?? "")
    .normalize("NFC")
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "");
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 && name.length - dot <= 12 ? name.slice(dot) : "";
  if (name.length > 150) name = [...name.slice(0, name.length - ext.length)].slice(0, 150 - ext.length).join("").trim() + ext;
  if (!name) name = fallback;
  return reserved.test(name) ? "_" + name : name;
}
// "a.pdf", then "a (2).pdf", …
export function* variants(name) {
  yield name;
  const dot = name.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  for (let i = 2; ; ++i) yield base + " (" + i + ")" + ext;
}
// Never listed: hidden files, what Office and Windows leave behind.
export const ignored = (name) =>
  /^(\.|~\$|\$recycle\.bin$|system volume information$|desktop\.ini$|thumbs\.db$)/i.test(name);

const types = {
  pdf: "application/pdf",
  md: "text/markdown", markdown: "text/markdown",
  txt: "text/plain", csv: "text/plain", log: "text/plain",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  avif: "image/avif", bmp: "image/bmp", svg: "image/svg+xml", ico: "image/x-icon",
  mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska", ogv: "video/ogg",
  mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", flac: "audio/flac", aac: "audio/aac",
};
export const typeOf = (name) =>
  types[/\.([^.]+)$/.exec(name)?.[1].toLowerCase()] ?? "application/octet-stream";
export function viewOf(name) {
  const type = typeOf(name);
  if (type === "application/pdf") return "pdf";
  if (type === "text/markdown") return "markdown";
  const [family] = type.split("/");
  return ["image", "video", "audio", "text"].includes(family) ? family : "other";
}
