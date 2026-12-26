import { randomUUID } from "node:crypto";
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compile } from "./content";

// Build first and swap only a valid catalogue. Attempts live in a separate directory.
export function refreshDemo(root: string) {
  const catalog = compile(root, true);
  const folder = path.join(process.cwd(), ".storage", "study-demo");
  mkdirSync(folder, { recursive: true });
  const temp = path.join(folder, randomUUID() + ".tmp");
  try {
    writeFileSync(temp, JSON.stringify(catalog), { flag: "wx" });
    renameSync(temp, path.join(folder, "catalog.json"));
  } finally {
    rmSync(temp, { force: true });
  }
  return {
    total: catalog.entries.length,
    knowledge: catalog.entries.filter((e) => e.lesson.item.track === "Kiến thức").length,
  };
}
