import { readFile, rm, cp, copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

// Builds the library window of the Windows app into desktop/dist. It shares components with the web
// and carries everything it needs, because it opens without a server and without a network.
const ui = join("desktop", "ui");
const dist = join("desktop", "dist");
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await build({
  entryPoints: { main: join(ui, "main.tsx"), quick: join(ui, "quick.tsx") },
  outdir: dist,
  bundle: true,
  format: "esm",
  splitting: true,
  minify: true,
  target: "chrome140",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".woff2": "file", ".woff": "file" },
  chunkNames: "part-[hash]",
  assetNames: "font-[hash]",
  legalComments: "none",
  logLevel: "warning",
});
const css = join(ui, "app.css");
const styled = await postcss([tailwind({ optimize: true })]).process(await readFile(css, "utf8"), { from: css, to: join(dist, "app.css") });
await writeFile(join(dist, "app.css"), styled.css);
await copyFile(join(ui, "index.html"), join(dist, "index.html"));
await copyFile(join(ui, "quick.html"), join(dist, "quick.html"));
await mkdir(join(dist, "study-data"), { recursive: true });
await copyFile(
  join("public", "study-data", "wordnet-topics.json"),
  join(dist, "study-data", "wordnet-topics.json"),
);
for (const name of ["study-mark.svg", "study-hills.svg"]) await copyFile(join("public", name), join(dist, name));
// PDF.js reads these while drawing: its worker, character maps for Chinese, fonts that files leave out.
const pdf = join("node_modules", "pdfjs-dist");
await copyFile(join(pdf, "build", "pdf.worker.min.mjs"), join(dist, "pdf.worker.min.mjs"));
for (const name of ["cmaps", "standard_fonts", "wasm"]) await cp(join(pdf, name), join(dist, name), { recursive: true });
console.log("Đã dựng", dist);
