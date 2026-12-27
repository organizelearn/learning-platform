import { createHash, randomUUID } from "node:crypto";
import { createReadStream, watch } from "node:fs";
import { copyFile, lstat, mkdir, open, readdir, realpath, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Damaged, loadWithBackup, replace, saveWithBackup, writeAtomic } from "./atomic.mjs";
import { checkName, ignored, LibraryError, variants, viewOf } from "./names.mjs";

// A folder chosen by the owner. Everything they add lives next to the files in .study-hub/,
// so copying the whole folder also copies notes, labels, collections and canvases.
//   index.json  what the owner made: IDs, paths, notes, labels, collections, reading positions
//   scan.json   sizes, dates and fingerprints. Can be rebuilt from the files at any time.
export const HUB = ".study-hub";
const SCHEMA = 1;

export const checkIndex = (v) => {
  if (v?.schema > SCHEMA) throw new LibraryError("Thư viện này được tạo bằng bản Study Hub mới hơn. Hãy cập nhật ứng dụng.");
  const plain = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  return v?.schema === SCHEMA && typeof v.id === "string" && plain(v.items) && plain(v.collections) && plain(v.tags);
};
const emptyIndex = () => ({ schema: SCHEMA, id: randomUUID(), items: {}, collections: {}, tags: {} });
const checkScan = (v) => v?.schema === SCHEMA && !!v.files && typeof v.files === "object";

const outside = () => new LibraryError("Đường dẫn nằm ngoài thư viện.");
// Splits a path of the library and refuses everything that could lead out of it.
export function parts(relative) {
  if (typeof relative !== "string" || relative.includes("\0") || path.win32.isAbsolute(relative) || path.posix.isAbsolute(relative))
    throw outside();
  const list = relative.split(/[\\/]/).filter((p) => p && p !== ".");
  // ":" would name a drive or a hidden stream of a file.
  if (list.some((p) => p === ".." || p.includes(":")) || list[0]?.toLowerCase() === HUB) throw outside();
  return list;
}
const isInside = (root, target) => {
  const back = path.relative(root, target);
  return back !== ".." && !back.startsWith(".." + path.sep) && !path.isAbsolute(back);
};
const parentOf = (p) => p.split("/").slice(0, -1).join("/");
const nameOf = (p) => p.split("/").at(-1);
const join = (folder, name) => (folder ? folder + "/" + name : name);

export async function sha256(file, signal) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file, { signal })) hash.update(chunk);
  return hash.digest("hex");
}

// Every file and folder below the root. Links are never followed.
async function walk(root) {
  const files = new Map();
  const folders = [];
  const unreadable = [];
  async function visit(folder) {
    let entries;
    try {
      entries = await readdir(path.join(root, folder), { withFileTypes: true });
    } catch (e) {
      if (!folder) throw e;
      unreadable.push(folder + "/");
      return;
    }
    await Promise.all(
      entries.map(async (entry) => {
        if (ignored(entry.name) || entry.isSymbolicLink()) return;
        const relative = join(folder, entry.name);
        if (entry.isDirectory()) {
          folders.push(relative);
          return visit(relative);
        }
        if (!entry.isFile()) return;
        try {
          const s = await stat(path.join(root, relative), { bigint: true });
          files.set(relative, { size: Number(s.size), mtime: Number(s.mtimeMs), node: String(s.ino) });
        } catch {
          // Gone between the listing and the look at it.
        }
      }),
    );
  }
  await visit("");
  return { files, folders: folders.sort((a, b) => a.localeCompare(b, "vi", { numeric: true })), unreadable };
}

const used = (index, item) =>
  !!(item.notes?.length || item.tags?.length || item.title || item.description || item.position || item.favorite || item.archived || item.trashed || item.origin) ||
  Object.values(index.collections).some((c) => c.items.includes(item.id));

// Decides which known item every file is. An ID follows a file only when there is one possible answer.
async function reconcile(index, scan, found, hashOf) {
  const { files, unreadable } = found;
  const fresh = new Set(files.keys());
  const missing = [], touched = [], settled = [];
  for (const item of Object.values(index.items)) {
    if (item.kind !== "file") continue;
    const file = files.get(item.path);
    const old = scan[item.id];
    if (!file) {
      // A folder that cannot be read now says nothing about its files.
      if (!unreadable.some((f) => item.path.startsWith(f))) missing.push(item);
      continue;
    }
    fresh.delete(item.path);
    (old && (old.size !== file.size || old.mtime !== file.mtime) ? touched : settled).push(item);
  }
  const candidates = new Map();
  let changed = false;
  const now = new Date().toISOString();
  // One edited file cannot have changed places with another one.
  if (missing.length || touched.length > 1) {
    const hashes = new Map();
    const hash = async (p) => {
      if (!hashes.has(p)) hashes.set(p, await hashOf(p).catch(() => undefined));
      return hashes.get(p);
    };
    const open = [...missing];
    for (const item of touched) {
      if (scan[item.id].sha && (await hash(item.path)) === scan[item.id].sha) settled.push(item);
      else open.push(item);
    }
    const loose = new Set([...fresh, ...open.filter((i) => files.has(i.path)).map((i) => i.path)]);
    const kept = new Set(settled.map((i) => scan[i.id]?.sha).filter(Boolean));
    const sizes = new Set(open.map((i) => scan[i.id]?.size));
    const bySha = new Map();
    for (const p of loose)
      if (sizes.has(files.get(p).size)) {
        const h = await hash(p);
        if (h) bySha.set(h, [...(bySha.get(h) ?? []), p]);
      }
    const taken = new Map();
    for (const item of open) {
      const old = scan[item.id];
      if (!old) continue;
      const same = old.sha ? (bySha.get(old.sha) ?? []) : [...loose].filter((p) => files.get(p).size === old.size && files.get(p).mtime === old.mtime);
      const rivals = old.sha ? open.filter((o) => scan[o.id]?.sha === old.sha).length : 2;
      // The same file on the same disk keeps its number when it is renamed, even beside identical copies.
      const sameNode = same.filter((p) => old.node !== "0" && files.get(p).node === old.node && files.get(p).mtime === old.mtime);
      const to = same.length === 1 && rivals === 1 && !kept.has(old.sha) ? same[0] : sameNode.length === 1 ? sameNode[0] : undefined;
      if (to !== undefined && !taken.has(to)) taken.set(to, item);
      else if (same.length && !files.has(item.path)) candidates.set(item.id, same);
    }
    for (const [to, item] of taken) {
      const old = files.has(item.path) ? item.path : undefined;
      item.path = to;
      delete item.lostFrom;
      item.updatedAt = now;
      fresh.delete(to);
      changed = true;
      // Its former place holds another file now, which gets an item of its own.
      if (old && old !== to && !taken.has(old)) fresh.add(old);
    }
    // An item whose place was taken by a moved file has no file any more.
    for (const item of open)
      if (![...taken.values()].includes(item) && taken.has(item.path)) {
        item.lostFrom = item.path;
        item.path = item.path + "#" + item.id;
        changed = true;
      }
  }
  for (const p of fresh) {
    const id = randomUUID();
    index.items[id] = { id, kind: "file", path: p, createdAt: now, updatedAt: now };
    changed = true;
  }
  return { changed, candidates };
}

export async function openLibrary(folder, { create = false, rebuild = false, changed = () => undefined, wait = 300 } = {}) {
  let root;
  try {
    root = await realpath(folder);
    if (!(await stat(root)).isDirectory()) throw Error();
  } catch {
    throw Object.assign(new LibraryError("Không mở được thư mục thư viện. Kiểm tra ổ đĩa hoặc chọn lại thư mục."), { code: "GONE" });
  }
  const hub = path.join(root, HUB);
  const file = path.join(hub, "index.json");
  const scanFile = path.join(hub, "scan.json");
  let recovered = false;
  let index;
  try {
    const loaded = await loadWithBackup(file, checkIndex);
    index = loaded?.value;
    recovered = !!loaded?.recovered;
  } catch (e) {
    if (!(e instanceof Damaged) || !rebuild) throw e instanceof Damaged ? Object.assign(new LibraryError(e.message), { code: "DAMAGED" }) : e;
    // Kept for a repair by hand.
    const at = Date.now();
    for (const name of [file, file + ".bak"]) await rename(name, name + ".hong-" + at).catch(() => undefined);
  }
  if (!index) {
    if (!create && !rebuild)
      throw Object.assign(new LibraryError("Thư mục này chưa có dữ liệu thư viện."), { code: "NEW" });
    index = emptyIndex();
    await mkdir(hub, { recursive: true });
    await saveWithBackup(file, index, checkIndex);
  }
  // Half-written files of a session that ended badly.
  const temp = path.join(hub, "tmp");
  await rm(temp, { recursive: true, force: true }).catch(() => undefined);
  await mkdir(temp, { recursive: true });
  for (const name of await readdir(hub)) if (name.endsWith(".tmp")) await rm(path.join(hub, name), { force: true });

  let scan = (await loadWithBackup(scanFile, checkScan).catch(() => undefined))?.value.files ?? {};
  let found = { files: new Map(), folders: [], unreadable: [] };
  let candidates = new Map();
  let connected = true;
  let closed = false;
  let watcher, timer, retry;
  const stop = new AbortController();
  const stampOf = async () => {
    const s = await stat(file);
    return s.mtimeMs + ":" + s.size;
  };
  let stamp = await stampOf();

  // One change at a time, in the order they were asked for.
  let queue = Promise.resolve();
  const run = (work) => {
    const next = queue.then(() => {
      if (closed) throw new LibraryError("Thư viện đã đóng.");
      return work();
    });
    queue = next.catch(() => undefined);
    return next;
  };
  async function save(next) {
    await saveWithBackup(file, next, checkIndex);
    stamp = await stampOf();
    index = next;
  }
  // Another program, such as a sync client, may have brought a newer index.
  async function reload() {
    if ((await stampOf().catch(() => "")) === stamp) return;
    index = (await loadWithBackup(file, checkIndex))?.value ?? index;
    stamp = await stampOf();
  }
  async function resolve(relative) {
    const full = path.join(root, ...parts(relative));
    const real = await realpath(full).catch((e) => {
      throw e.code === "ENOENT" ? new LibraryError("Không còn thấy tệp ở chỗ cũ.") : e;
    });
    if (!isInside(root, real) || isInside(hub, real)) throw outside();
    return real;
  }
  async function resolveFolder(relative) {
    const real = await resolve(relative);
    if (!(await stat(real)).isDirectory()) throw new LibraryError("Đây không phải thư mục.");
    return real;
  }

  async function refresh() {
    let next;
    try {
      next = await walk(root);
      await stat(file);
    } catch {
      // The drive is gone. Nothing is concluded about the files on it.
      if (!connected) return;
      connected = false;
      watcher?.close();
      watcher = undefined;
      changed();
      return;
    }
    connected = true;
    await reload();
    const work = structuredClone(index);
    const result = await reconcile(work, scan, next, async (p) => sha256(await resolve(p), stop.signal));
    if (result.changed) await save(work);
    found = next;
    candidates = result.candidates;
    let dirty = false;
    for (const item of Object.values(index.items)) {
      const now = item.kind === "file" && next.files.get(item.path);
      const old = scan[item.id];
      if (!now || (old && old.size === now.size && old.mtime === now.mtime && old.node === now.node)) continue;
      // Moving a file to another disk changes its number, not what is in it.
      const same = old && old.size === now.size && old.mtime === now.mtime;
      scan[item.id] = { ...now, ...(same && old.sha ? { sha: old.sha } : {}) };
      dirty = true;
    }
    for (const id of Object.keys(scan))
      if (!index.items[id]) {
        delete scan[id];
        dirty = true;
      }
    if (dirty) await saveScan();
    listen();
    changed();
    void fingerprint();
  }
  const saveScan = () => writeAtomic(scanFile, JSON.stringify({ schema: SCHEMA, files: scan }));

  // Reads whole files in the background, so a later rename can be recognised.
  let hashing = false;
  async function fingerprint() {
    if (hashing) return;
    hashing = true;
    let count = 0;
    try {
      for (;;) {
        const item = Object.values(index.items).find((i) => scan[i.id] && !scan[i.id].sha && !scan[i.id].failed && found.files.has(i.path));
        if (!item || closed || !connected) break;
        const record = scan[item.id];
        try {
          const sha = await sha256(await resolve(item.path), stop.signal);
          if (scan[item.id] === record) record.sha = sha;
        } catch {
          record.failed = true;
        }
        if (++count % 50 === 0 && !closed) await run(saveScan);
      }
      if (count && !closed) await run(saveScan);
    } catch {
      // Closing or losing the drive. The next opening goes on from here.
    } finally {
      hashing = false;
    }
  }

  function later() {
    clearTimeout(timer);
    timer = setTimeout(() => void run(refresh).catch(() => undefined), wait);
  }
  function listen() {
    if (watcher || closed) return;
    try {
      watcher = watch(root, { recursive: true }, (_event, name) => {
        if (name && String(name).split(path.sep)[0].toLowerCase() === HUB) return;
        later();
      });
      watcher.on("error", () => {
        watcher?.close();
        watcher = undefined;
        later();
      });
    } catch {
      watcher = undefined;
    }
  }
  retry = setInterval(() => {
    if (!connected || !watcher) later();
  }, 4000);
  retry.unref?.();

  const change = (work, { rescan = false } = {}) =>
    run(async () => {
      if (!connected) throw new LibraryError("Thư mục đang mất kết nối. Dữ liệu đã lưu vẫn giữ nguyên.");
      await reload();
      const next = structuredClone(index);
      const result = await work(next);
      await save(next);
      if (rescan) await refresh();
      else changed();
      return result;
    });
  const find = (next, id) => {
    const item = Object.hasOwn(next.items, id) && next.items[id];
    if (!item) throw new LibraryError("Mục này không còn trong thư viện.");
    return item;
  };
  const findCollection = (next, id) => {
    const c = Object.hasOwn(next.collections, id) && next.collections[id];
    if (!c) throw new LibraryError("Bộ sưu tập này không còn.");
    return c;
  };
  const label = (raw, max = 200) => {
    const text = typeof raw === "string" ? raw.normalize("NFC").trim() : "";
    if (!text || text.length > max) throw new LibraryError("Tên trống hoặc quá dài.");
    return text;
  };
  const add = (next, item) => {
    const id = randomUUID();
    const at = new Date().toISOString();
    next.items[id] = { id, ...item, createdAt: at, updatedAt: at };
    return id;
  };

  // Takes a free name first, then puts the finished file there. Nothing is ever overwritten.
  async function place(folder, name, make) {
    for (const next of variants(name)) {
      const target = path.join(folder, next);
      try {
        await (await open(target, "wx")).close();
      } catch (e) {
        if (e.code === "EEXIST") continue;
        // A folder with this name answers EISDIR or EPERM.
        if (await lstat(target).then(() => true, () => false)) continue;
        throw e;
      }
      const part = path.join(temp, randomUUID());
      try {
        await make(part);
        await replace(part, target);
        return next;
      } catch (e) {
        await rm(part, { force: true });
        await rm(target, { force: true });
        throw e;
      }
    }
  }
  async function copyIn(source, folder, done) {
    const s = await lstat(source);
    const name = checkName(path.basename(source));
    if (s.isSymbolicLink()) return void ++done.skipped;
    if (s.isDirectory()) {
      if (isInside(await realpath(source), root)) throw new LibraryError("Không thể chép thư mục đang chứa thư viện.");
      let target;
      for (const next of variants(name)) {
        target = path.join(folder, next);
        try {
          await mkdir(target);
          break;
        } catch (e) {
          if (e.code !== "EEXIST") throw e;
        }
      }
      for (const entry of await readdir(source)) {
        if (ignored(entry)) ++done.skipped;
        else await copyIn(path.join(source, entry), target, done);
      }
      return;
    }
    if (!s.isFile()) return void ++done.skipped;
    const placed = await place(folder, name, (part) => copyFile(source, part));
    ++done.added;
    if (placed !== name) done.renamed.push(placed);
  }
  // Renames inside the library. The index follows at once instead of waiting for a scan.
  async function relocate(next, from, to) {
    const source = await resolve(from);
    await resolveFolder(parentOf(to));
    const target = path.join(root, ...parts(to));
    const there = await lstat(target).catch(() => undefined);
    // Only the case of the letters may differ.
    if (there && from.toLowerCase() !== to.toLowerCase()) throw new LibraryError("Ở đó đã có tệp hoặc thư mục cùng tên.");
    await rename(source, target).catch((e) => {
      throw ["EPERM", "EBUSY", "EACCES"].includes(e.code)
        ? new LibraryError("Windows đang giữ tệp này. Đóng ứng dụng đang mở nó rồi thử lại.")
        : e;
    });
    for (const item of Object.values(next.items))
      if (item.kind === "file" && (item.path === from || item.path.startsWith(from + "/"))) {
        item.path = to + item.path.slice(from.length);
        item.updatedAt = new Date().toISOString();
      }
  }

  const library = {
    get id() {
      return index.id;
    },
    root,
    hub,
    get recovered() {
      return recovered;
    },
    get connected() {
      return connected;
    },
    scan: () => run(refresh),
    /** Waits for the fingerprints that a later rename needs. */
    async settle() {
      await queue;
      while (hashing) await new Promise((r) => setTimeout(r, 10));
      await queue;
    },
    state() {
      const at = (item) => (item.kind === "file" ? found.files.get(item.path) : undefined);
      return {
        connected,
        recovered,
        root,
        name: path.basename(root) || root,
        folders: found.folders,
        tags: index.tags,
        collections: Object.values(index.collections),
        items: Object.values(index.items).map((item) => {
          const now = at(item);
          return {
            ...item,
            ...(item.kind === "file"
              ? {
                  path: item.lostFrom ?? item.path,
                  name: nameOf(item.lostFrom ?? item.path),
                  folder: parentOf(item.lostFrom ?? item.path),
                  view: viewOf(item.lostFrom ?? item.path),
                  ...(now ? { size: now.size, mtime: now.mtime } : { missing: true, candidates: candidates.get(item.id) ?? [] }),
                }
              : {}),
          };
        }),
      };
    },
    /** The real path of an item's file, checked again at every use. */
    async fileOf(id) {
      const item = find(index, id);
      if (item.kind !== "file" || !connected) throw new LibraryError("Mục này không có tệp.");
      return { path: await resolve(item.path), name: nameOf(item.path) };
    },
    resolve,

    createFolder: (parent, name) =>
      run(async () => {
        const dir = await resolveFolder(parent);
        const clean = checkName(name);
        await mkdir(path.join(dir, clean)).catch((e) => {
          throw e.code === "EEXIST" ? new LibraryError("Đã có thư mục này.") : e;
        });
        await refresh();
        return join(parts(parent).join("/"), clean);
      }),
    addFiles: (sources, folder) =>
      run(async () => {
        const dir = await resolveFolder(folder);
        const done = { added: 0, skipped: 0, renamed: [], failed: [] };
        for (const source of sources)
          try {
            await copyIn(source, dir, done);
          } catch (e) {
            done.failed.push({ name: path.basename(source), reason: e instanceof LibraryError ? e.message : "Không chép được tệp." });
          }
        await refresh();
        return done;
      }),
    /** A file made by the app itself, such as a migrated one. Returns the name it got. */
    put: (folder, name, make) => run(async () => place(await resolveFolder(folder), checkName(name), make)),
    rename: (id, name) =>
      change(async (next) => {
        const item = find(next, id);
        if (item.kind !== "file") return void (item.title = label(name));
        await relocate(next, item.path, join(parentOf(item.path), checkName(name)));
      }, { rescan: true }),
    move: (id, folder) =>
      change(async (next) => {
        const item = find(next, id);
        if (item.kind !== "file") throw new LibraryError("Mục này không nằm trong thư mục nào.");
        const to = join(parts(folder).join("/"), nameOf(item.path));
        if (to !== item.path) await relocate(next, item.path, to);
      }, { rescan: true }),
    moveFolder: (from, parent, name) =>
      change(async (next) => {
        const source = parts(from).join("/");
        const to = join(parts(parent).join("/"), name === undefined ? nameOf(source) : checkName(name));
        if (!source || (to + "/").startsWith(source + "/") && to !== source) throw new LibraryError("Không thể đặt thư mục vào chính nó.");
        if (to !== source) await relocate(next, source, to);
        return to;
      }, { rescan: true }),

    addLink: (raw, title) =>
      change((next) => {
        const url = typeof raw === "string" && URL.canParse(raw.trim()) ? new URL(raw.trim()) : undefined;
        if (!url || !/^https?:$/.test(url.protocol) || url.href.length > 2000) throw new LibraryError("Liên kết cần bắt đầu bằng http hoặc https.");
        return add(next, { kind: "link", url: url.href, title: title ? label(title) : url.href.replace(/^https?:\/\//, "").slice(0, 120) });
      }),
    addNote: (title) => change((next) => add(next, { kind: "note", title: label(title), notes: [] })),
    addCanvas: (title) => change((next) => add(next, { kind: "canvas", title: label(title), canvas: { nodes: [], edges: [] } })),
    update: (id, patch) =>
      change((next) => {
        const item = find(next, id);
        const clean = cleanPatch(patch, item);
        for (const [key, value] of Object.entries(clean)) {
          if (value === undefined) delete item[key];
          else item[key] = value;
        }
        for (const tag of clean.tags ?? []) next.tags[tag] ??= { color: tagColor(tag) };
        // Reading on is not an edit of the item.
        if (Object.keys(clean).some((k) => k !== "position")) item.updatedAt = new Date().toISOString();
        else item.openedAt = new Date().toISOString();
      }),
    /** Only the record. A file on disk is never deleted from here. */
    remove: (id) =>
      change((next) => {
        const item = find(next, id);
        if (item.kind === "file" && found.files.has(item.path)) throw new LibraryError("Tệp vẫn còn trong thư mục. Hãy xóa tệp bằng Explorer trước.");
        delete next.items[id];
        for (const c of Object.values(next.collections)) c.items = c.items.filter((i) => i !== id);
      }),
    /** Gives a lost item the file of an item that has nothing of its own yet. */
    relink: (id, to) =>
      change((next) => {
        const item = find(next, id);
        if (item.kind !== "file" || found.files.has(item.path)) throw new LibraryError("Mục này vẫn còn tệp.");
        const target = parts(to).join("/");
        if (!found.files.has(target)) throw new LibraryError("Không còn thấy tệp vừa chọn.");
        const holder = Object.values(next.items).find((i) => i.kind === "file" && i.path === target);
        if (holder && used(next, holder)) throw new LibraryError("Tệp này đã có ghi chú hoặc nhãn riêng nên không thể gộp.");
        if (holder) {
          delete next.items[holder.id];
          delete scan[holder.id];
        }
        item.path = target;
        delete item.lostFrom;
        delete scan[id];
      }, { rescan: true }),

    addCollection: (name) =>
      change((next) => {
        const id = randomUUID();
        next.collections[id] = { id, name: label(name, 120), items: [] };
        return id;
      }),
    renameCollection: (id, name) => change((next) => void (findCollection(next, id).name = label(name, 120))),
    removeCollection: (id) => change((next) => void (findCollection(next, id), delete next.collections[id])),
    collect: (id, item, on) =>
      change((next) => {
        const c = findCollection(next, id);
        find(next, item);
        c.items = c.items.filter((i) => i !== item);
        if (on) c.items.push(item);
      }),
    /** An item that comes with its ID from the older library. Its place in a collection follows `before`. */
    adopt: (item, groups = []) =>
      change(async (next) => {
        if (item.kind === "file") {
          const holder = Object.values(next.items).find((i) => i.kind === "file" && i.path === item.path && i.id !== item.id);
          if (holder) {
            if (used(next, holder)) throw new LibraryError("Tệp này đã thuộc một mục khác.");
            delete next.items[holder.id];
            delete scan[holder.id];
          }
          const s = await stat(await resolve(item.path), { bigint: true });
          found.files.set(item.path, { size: Number(s.size), mtime: Number(s.mtimeMs), node: String(s.ino) });
        }
        next.items[item.id] = item;
        for (const tag of item.tags ?? []) next.tags[tag] ??= { color: tagColor(tag) };
        for (const { id, before } of groups) {
          const c = next.collections[id];
          if (!c || c.items.includes(item.id)) continue;
          const at = Math.max(-1, ...before.map((b) => c.items.indexOf(b)));
          c.items.splice(at + 1, 0, item.id);
        }
      }),
    /** Several items and relations at once, all or none. Used when moving an older library here. */
    merge: (work) => change(work, { rescan: true }),
    record: (id) => structuredClone(find(index, id)),
    shaOf: async (id) => sha256((await library.fileOf(id)).path),
    async close() {
      closed = true;
      stop.abort();
      clearTimeout(timer);
      clearInterval(retry);
      watcher?.close();
      await queue;
      await rm(temp, { recursive: true, force: true }).catch(() => undefined);
    },
  };
  await library.scan();
  return library;
}

const colors = ["#0E6B57", "#1D5FA8", "#7A4BB5", "#A33B6B", "#8A5A00", "#4A6572"];
const tagColor = (tag) => colors[[...tag].reduce((n, c) => n + c.codePointAt(0), 0) % colors.length];

const text = (value, max) => {
  if (typeof value !== "string" || value.length > max) throw new LibraryError("Nội dung quá dài hoặc không hợp lệ.");
  return value.normalize("NFC");
};
const number = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new LibraryError("Vị trí không hợp lệ.");
  return value;
};
const anchorOf = (a) =>
  a?.page !== undefined ? { page: number(a.page) } : a?.seconds !== undefined ? { seconds: number(a.seconds) } : undefined;
// Only known fields reach the index, whatever the page sends.
export function cleanPatch(patch, item) {
  const out = {};
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (key === "title") out.title = value ? text(value, 200).trim() || undefined : undefined;
    else if (key === "description") out.description = value ? text(value, 5000).trim() || undefined : undefined;
    else if (key === "favorite" || key === "archived" || key === "trashed") out[key] = value ? true : undefined;
    else if (key === "tags") {
      if (!Array.isArray(value) || value.length > 50) throw new LibraryError("Quá nhiều nhãn.");
      out.tags = [...new Set(value.map((t) => text(t, 60).trim()).filter(Boolean))];
    } else if (key === "position")
      out.position = {
        ...(anchorOf(value) ?? (value?.scroll !== undefined ? { scroll: number(value.scroll) } : {})),
        ...(value?.total !== undefined ? { total: number(value.total) } : {}),
      };
    else if (key === "notes") {
      if (!Array.isArray(value) || value.length > 2000) throw new LibraryError("Quá nhiều ghi chú.");
      const old = new Map((item.notes ?? []).map((n) => [n.id, n]));
      const at = new Date().toISOString();
      out.notes = value.map((n) => {
        const before = old.get(n.id);
        const body = text(n.text, 200_000);
        if (before && before.text === body) return before;
        // The older rich text no longer matches once the words change.
        return {
          id: before?.id ?? randomUUID(),
          text: body,
          ...(before?.anchor ?? anchorOf(n.anchor) ? { anchor: before?.anchor ?? anchorOf(n.anchor) } : {}),
          createdAt: before?.createdAt ?? at,
          updatedAt: at,
        };
      });
    } else if (key === "canvas" && item.kind === "canvas") {
      const raw = JSON.stringify({ nodes: value?.nodes, edges: value?.edges });
      if (!Array.isArray(value?.nodes) || !Array.isArray(value?.edges) || raw.length > 2_000_000) throw new LibraryError("Canvas quá lớn hoặc không hợp lệ.");
      out.canvas = JSON.parse(raw);
    } else throw new LibraryError("Không sửa được trường này.");
  }
  return out;
}
