// The Vercel launcher loads setup-node-env before it selects a route. Next 16's
// minimal server trace can omit that dependency even when page traces include it.
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { relative, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { nodeFileTrace } = require("next/dist/compiled/@vercel/nft");
const entry = require.resolve("next/dist/server/node-environment");
const { fileList } = await nodeFileTrace([entry], { base: process.cwd() });
const files = [...fileList].map(file => file.replaceAll("\\", "/"))
  .filter((file) => file.startsWith("node_modules/"));
if (!files.includes("node_modules/next/dist/server/node-environment.js"))
  throw Error("Missing Next.js startup dependency");
// The Vercel adapter only retains the minimal server trace.
for (const name of ["next-minimal-server"]) {
  const path = ".next/" + name + ".js.nft.json";
  const trace = JSON.parse(await readFile(path, "utf8"));
  trace.files = [...new Set([...trace.files, ...files.map((file) =>
    relative(".next", resolve(file)).replaceAll("\\", "/"))])];
  await writeFile(path, JSON.stringify(trace));
}
console.log("Verified Next.js launcher dependencies:", files.length);
