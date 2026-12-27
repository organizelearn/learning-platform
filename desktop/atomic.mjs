import { randomUUID } from "node:crypto";
import { open, readFile, rename, rm } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

// Files of the library's own folder. A power cut leaves the old file or the new one, never half of one.
const busy = new Set(["EPERM", "EACCES", "EBUSY"]);
export async function replace(from, to) {
  for (let i = 0; ; ++i)
    try {
      return await rename(from, to);
    } catch (e) {
      // Windows refuses while a virus scanner or the search index still reads the file.
      if (i > 7 || !busy.has(e.code)) throw e;
      await sleep(15 * 2 ** i);
    }
}
export async function writeAtomic(file, text) {
  const temp = file + "." + randomUUID() + ".tmp";
  try {
    const handle = await open(temp, "wx");
    try {
      await handle.writeFile(text);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await replace(temp, file);
  } catch (e) {
    await rm(temp, { force: true });
    throw e;
  }
}

export class Damaged extends Error {}
// `check` throws for text that parses but is not the expected file.
async function read(file, check) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return { state: "none" };
    throw e;
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return { state: "bad" };
  }
  return check(value) ? { state: "ok", value, text } : { state: "bad" };
}
export async function loadWithBackup(file, check) {
  const main = await read(file, check);
  if (main.state === "ok") return { value: main.value, recovered: false };
  const spare = await read(file + ".bak", check);
  if (spare.state === "ok") {
    await writeAtomic(file, spare.text);
    return { value: spare.value, recovered: true };
  }
  if (main.state === "none" && spare.state === "none") return undefined;
  throw new Damaged("Tệp chỉ mục và bản lưu gần nhất đều hỏng.");
}
export async function saveWithBackup(file, value, check) {
  const old = await read(file, check);
  // A damaged file must not push out the last good copy.
  if (old.state === "ok") await writeAtomic(file + ".bak", old.text);
  await writeAtomic(file, JSON.stringify(value));
}
