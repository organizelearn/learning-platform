import { createHash } from "node:crypto";
import { mkdir, open, readFile, rename, rm, stat, statfs } from "node:fs/promises";
import path from "node:path";
import { loadWithBackup, saveWithBackup, writeAtomic } from "./atomic.mjs";
import { sha256 } from "./library.mjs";
import { LibraryError, safeName, variants, viewOf } from "./names.mjs";

// Moves the older library from the server into this folder, item by item.
//   .study-hub/move.json        what happened to every item, so a second run goes on where the first ended
//   .study-hub/moved/<id>.json  the item exactly as the server had it: rich notes, trash, order, everything
// Nothing on the server changes before the owner confirms, and then only what was checked on both sides.
const SCHEMA = 1;
const FOLDER = "Từ thư viện cũ";
const folders = { document: "Tài liệu", book: "Sách", image: "Hình ảnh", video: "Video", note: "Ghi chú", board: "Canvas" };
const check = (v) => v?.schema === SCHEMA && !!v.items && typeof v.items === "object";
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9-]{1,80}$/.test(id);
const sorted = (v) =>
  Array.isArray(v) ? v.map(sorted)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, sorted(v[k])]))
      : v;
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false));

const kindOf = ({ item }) => (item.type === "board" ? "canvas" : item.storageKey ? "file" : item.url && /^https?:/i.test(item.url) ? "link" : "note");
const fileName = ({ item }) => {
  const ext = /\.([a-z0-9]{1,8})$/.exec(item.storageKey ?? "")?.[1];
  return safeName(item.title + (ext && !item.title.toLowerCase().endsWith("." + ext) ? "." + ext : ""));
};
/** The same item in the words of the library on Windows. `at` is the path of its file. */
export function toLocal(source, library, at) {
  const { item, notes, board } = source;
  const kind = kindOf(source);
  const tags = source.tags.map((id) => library.tags.find((t) => t.row.id === id)?.row).filter((t) => t && !t.deletedAt).map((t) => t.name).sort((a, b) => a.localeCompare(b, "vi"));
  const view = kind === "file" ? viewOf(at) : undefined;
  const current = item.progressCurrent ?? undefined;
  const live = notes.filter((n) => !n.deletedAt).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const plainName = at?.split("/").at(-1).replace(/\.[^.]+$/, "");
  return defined({
    id: item.id,
    kind,
    path: at,
    // A name that Windows would not take stays readable as the title.
    title: kind === "file" && plainName === item.title ? undefined : item.title,
    description: item.description || undefined,
    url: item.url || undefined,
    canvas: kind === "canvas" ? { nodes: linked(board?.nodes ?? []), edges: board?.edges ?? [] } : undefined,
    notes: live.length || kind === "note"
      ? live.map((n) => defined({
          id: n.id, text: n.contentText,
          anchor: n.anchor?.page !== undefined ? { page: n.anchor.page } : n.anchor?.seconds !== undefined ? { seconds: n.anchor.seconds } : undefined,
          createdAt: n.createdAt, updatedAt: n.updatedAt,
        }))
      : undefined,
    tags: tags.length ? tags : undefined,
    position: current === undefined ? undefined
      : { ...(view === "video" || view === "audio" || item.type === "video" ? { seconds: current } : { page: current }), ...(item.progressTotal ? { total: item.progressTotal } : {}) },
    favorite: item.favorite, archived: !!item.archivedAt, trashed: !!item.deletedAt,
    createdAt: item.createdAt, updatedAt: item.updatedAt, openedAt: item.lastOpenedAt,
    origin: "server",
  });
}
// Pictures on a canvas pointed to the server. They keep their ID, so they point to the same item here.
const linked = (nodes) =>
  nodes.map((n) => {
    const id = /\/api\/files\/([A-Za-z0-9-]+)/.exec(n.data?.url ?? "")?.[1];
    return id ? { ...n, data: { ...n.data, url: "study-local://item/" + id } } : n;
  });

/** `ask(query, body?)` answers { status, body }, `download(query, signal)` a Response. */
export async function openMove(library, { ask, download, changed = () => undefined }) {
  const file = path.join(library.hub, "move.json");
  const records = path.join(library.hub, "moved");
  const temp = path.join(library.hub, "tmp");
  let ledger = (await loadWithBackup(file, check))?.value ?? { schema: SCHEMA, items: {} };
  let source;
  let work;
  let revision = 0;
  const tell = () => {
    ++revision;
    changed();
  };
  const save = async () => {
    await saveWithBackup(file, ledger, check);
    tell();
  };
  const mark = async (id, patch) => {
    ledger.items[id] = JSON.parse(JSON.stringify({ ...ledger.items[id], ...patch, at: new Date().toISOString() }));
    await save();
  };
  const recordFile = (id) => path.join(records, id + ".json");
  const recordOf = async (id) => JSON.parse(await readFile(recordFile(id), "utf8").catch(() => "null"));
  // From the disk, not from memory: this is what will be there tomorrow.
  const stored = async () => JSON.parse(await readFile(path.join(library.hub, "index.json"), "utf8"));

  async function look() {
    const reply = await ask("").catch(() => {
      throw new LibraryError("Không nối được máy chủ. Bật máy chủ rồi thử lại.");
    });
    if (reply.status !== 200 || !Array.isArray(reply.body?.items))
      throw new LibraryError(reply.status === 401 ? "Cần đăng nhập trong cửa sổ Học tập trước." : typeof reply.body?.error === "string" ? reply.body.error.slice(0, 300) : "Máy chủ chưa trả danh sách thư viện.");
    const next = reply.body;
    if (!next.items.every((s) => isId(s.item?.id) && typeof s.digest === "string")) throw new LibraryError("Danh sách từ máy chủ không hợp lệ.");
    if (ledger.owner && ledger.owner !== next.owner) throw new LibraryError("Thư mục này đang nhận thư viện của một tài khoản khác. Hãy đăng nhập đúng tài khoản hoặc chọn thư mục khác.");
    source = next;
    for (const s of source.items) {
      const known = ledger.items[s.item.id];
      if (known && ["ok", "partial"].includes(known.state) && known.digest !== s.digest)
        Object.assign(known, { state: "changed", message: "Mục trên máy chủ đã đổi sau khi đối chiếu." });
    }
    tell();
  }
  const seen = () => {
    if (!source) throw new LibraryError("Hãy xem danh sách trước.");
    return source;
  };
  /** The place of every file, shown before anything is copied. */
  function places() {
    const taken = new Set(library.state().items.filter((i) => i.path).map((i) => i.path.toLowerCase()));
    const out = new Map();
    for (const s of source.items) {
      if (kindOf(s) !== "file") continue;
      const known = ledger.items[s.item.id]?.path;
      const folder = FOLDER + "/" + folders[s.item.type];
      let to = known;
      if (!to) for (const name of variants(fileName(s))) if (!taken.has((to = folder + "/" + name).toLowerCase())) break;
      taken.add(to.toLowerCase());
      out.set(s.item.id, to);
    }
    return out;
  }
  async function list() {
    seen();
    const at = places();
    const rows = source.items.map((s) => {
      const { item } = s;
      const known = ledger.items[item.id];
      return defined({
        id: item.id, title: item.title, type: item.type, kind: kindOf(s), bytes: item.storageKey ? (known?.bytes ?? item.size ?? 0) : 0,
        to: at.get(item.id), renamed: at.has(item.id) && at.get(item.id).split("/").at(-1).replace(/\.[^.]+$/, "") !== item.title,
        trashed: !!item.deletedAt, archived: !!item.archivedAt, notes: s.notes.length,
        state: known?.state ?? "new", message: known?.message, parts: known?.parts, digest: s.digest,
      });
    });
    const gone = Object.entries(ledger.items).filter(([id]) => !source.items.some((s) => s.item.id === id));
    const disk = await statfs(library.root).catch(() => undefined);
    return {
      rows, cleaned: gone.filter(([, v]) => v.state === "cleaned").length, elsewhere: gone.filter(([, v]) => v.state !== "cleaned").length,
      free: disk && disk.bavail * disk.bsize, db: source.db, lastBackup: source.lastBackup,
    };
  }

  async function ensure(folder) {
    let parent = "";
    for (const name of folder.split("/")) {
      const next = parent ? parent + "/" + name : name;
      if (!library.state().folders.some((f) => f.toLowerCase() === next.toLowerCase()))
        await library.createFolder(parent, name).catch(async (e) => {
          if (!(await stat(path.join(library.root, next)).catch(() => undefined))?.isDirectory()) throw e;
        });
      parent = next;
    }
  }
  async function fetchFile(id, signal) {
    const target = path.join(temp, "move-" + id);
    const reply = await download("?file=" + encodeURIComponent(id), signal);
    if (reply.status === 410 || reply.status === 404) return undefined;
    if (reply.status !== 200 || !reply.body) throw Object.assign(new LibraryError(reply.status === 401 ? "Phiên đã hết hạn. Đăng nhập lại rồi chuyển tiếp." : "Máy chủ chưa gửi được tệp."), { stop: reply.status === 401 });
    const hash = createHash("sha256");
    let bytes = 0;
    const handle = await open(target, "w");
    try {
      for await (const chunk of reply.body) {
        signal.throwIfAborted();
        await handle.writeFile(chunk);
        hash.update(chunk);
        bytes += chunk.length;
      }
      await handle.sync();
    } catch (e) {
      await handle.close();
      await rm(target, { force: true });
      throw e;
    }
    await handle.close();
    return { target, sha256: hash.digest("hex"), bytes };
  }
  // After a stop between placing the file and noting it: the finished file is taken, not copied again.
  async function already(folder, name, want) {
    const claimed = new Set(Object.entries(ledger.items).filter(([id, v]) => id !== want.id && v.path).map(([, v]) => v.path.toLowerCase()));
    const index = await stored();
    for (const next of variants(name)) {
      const at = folder + "/" + next;
      const s = await stat(path.join(library.root, at)).catch(() => undefined);
      if (!s) return undefined;
      const holder = Object.values(index.items).find((i) => i.kind === "file" && i.path === at);
      const free = !holder || holder.id === want.id || !(holder.notes?.length || holder.tags?.length || holder.origin || holder.title || holder.favorite || holder.position || Object.values(index.collections).some((c) => c.items.includes(holder.id)));
      if (free && !claimed.has(at.toLowerCase()) && s.size === want.bytes && (await sha256(path.join(library.root, at))) === want.sha256) return at;
    }
  }
  const localHash = async (id) => {
    const item = library.state().items.find((i) => i.id === id);
    if (!item) return undefined;
    if (item.kind !== "file") return null;
    return library.shaOf(id).catch(() => undefined);
  };
  const groupsOf = (s) =>
    s.collections.map(({ id }) => {
      const order = source.items
        .flatMap((x) => x.collections.filter((c) => c.id === id).map((c) => ({ id: x.item.id, order: c.order, at: x.item.createdAt })))
        .sort((a, b) => a.order - b.order || (a.at < b.at ? -1 : 1) || (a.id < b.id ? -1 : 1))
        .map((x) => x.id);
      return { id, before: order.slice(0, order.indexOf(s.item.id)) };
    });

  async function moveOne(s, at, signal) {
    const { id } = s.item;
    const known = ledger.items[id];
    const isFile = kindOf(s) === "file";
    const here = library.state().items.find((i) => i.id === id);
    const now = here && (await localHash(id));
    // Already here with its file. Only what the server changed since is still open.
    if (here && now !== undefined && known?.sourceHash !== undefined) {
      const before = await recordOf(id);
      const index = await stored();
      const mine = index.items[id];
      if (now !== known.localHash)
        return mark(id, { state: "changed", both: true, message: "Tệp trên máy đã đổi sau khi đối chiếu. Chọn Giữ bản trên máy nếu bạn chủ ý sửa." });
      if (known.digest !== s.digest || before?.digest !== s.digest) {
        // Reading on, or giving the file another place, is no edit that the server's version could undo.
        const loose = { path: undefined, openedAt: undefined, position: undefined };
        const old = before && toLocal(before, before.library, known.path);
        if (!old || !same({ ...old, ...loose }, { ...mine, ...loose }))
          return mark(id, { state: "changed", both: true, message: "Mục đã đổi ở cả máy chủ lẫn máy này. Chọn Giữ bản trên máy, bản của máy chủ vẫn được lưu kèm." });
        const fresh = await ask("?check=" + encodeURIComponent(id));
        if (fresh.status !== 200 || fresh.body.digest !== s.digest) return mark(id, { state: "changed", message: "Mục vừa đổi lần nữa. Hãy xem lại danh sách." });
        if (isFile && fresh.body.object && fresh.body.object.sha256 !== known.sourceHash) return mark(id, { state: "wrong", message: "Tệp trên máy chủ khác bản đã chuyển." });
        const next = toLocal(s, source, mine.path);
        const read = !same(mine.position, old.position);
        return finish(s, mine.path, { sha256: known.sourceHash, bytes: known.bytes }, { ...next, ...(read ? { position: mine.position, openedAt: mine.openedAt } : {}) });
      }
      return finish(s, mine.path, { sha256: known.sourceHash, bytes: known.bytes }, mine);
    }
    let got;
    let to;
    if (isFile) {
      const folder = at.split("/").slice(0, -1).join("/"), name = at.split("/").at(-1);
      await ensure(folder);
      const fresh = await ask("?check=" + encodeURIComponent(id));
      if (fresh.status !== 200) throw Object.assign(new LibraryError(fresh.status === 404 ? "Mục này không còn trên máy chủ." : "Máy chủ chưa đối chiếu được."), { stop: fresh.status === 401 });
      if (fresh.body.digest !== s.digest) return mark(id, { state: "changed", message: "Mục trên máy chủ vừa đổi. Hãy xem lại danh sách." });
      if (!fresh.body.object) return mark(id, { state: "missing", message: "Tệp gốc không còn trên máy chủ. Mục được giữ nguyên ở đó." });
      const want = { id, ...fresh.body.object };
      to = await already(folder, name, want);
      if (!to) {
        got = await fetchFile(id, signal);
        if (!got) return mark(id, { state: "missing", message: "Tệp gốc không còn trên máy chủ. Mục được giữ nguyên ở đó." });
        if (got.sha256 !== want.sha256 || got.bytes !== want.bytes) {
          await rm(got.target, { force: true });
          return mark(id, { state: "wrong", message: `Tệp nhận được khác tệp trên máy chủ (${got.bytes} so với ${want.bytes} byte). Chưa ghi vào thư viện.` });
        }
        // Noted before the file appears, so a stop right after it does not lead to a second copy.
        await mark(id, { state: "placing", path: at, sourceHash: want.sha256, bytes: want.bytes });
        to = folder + "/" + (await library.put(folder, name, (part) => rename(got.target, part)));
      }
      got = want;
      await mark(id, { state: "placing", path: to, sourceHash: want.sha256, bytes: want.bytes, message: undefined });
    }
    signal.throwIfAborted();
    // Only the file was lost here. What the owner added since stays.
    const mine = known?.state === "lost" && (await stored()).items[id];
    return finish(s, to, got, mine ? defined({ ...mine, path: to, lostFrom: undefined }) : toLocal(s, source, to));
  }
  async function finish(s, to, got, mine) {
    const { id } = s.item;
    const kept = { digest: s.digest, item: s.item, tags: s.tags, notes: s.notes, board: s.board, collections: s.collections, library: { tags: source.tags.filter((t) => s.tags.includes(t.row.id)) } };
    await mkdir(records, { recursive: true });
    await writeAtomic(recordFile(id), JSON.stringify(kept));
    const groups = groupsOf(s);
    await library.adopt(mine, groups);
    // Read back from the disk: file, record and every relation.
    const [index, record, local] = [await stored(), await recordOf(id), await localHash(id)];
    const there = index.items[id];
    const whole =
      same(there, mine) && same(record, kept) &&
      groups.every((g) => !index.collections[g.id] || index.collections[g.id].items.includes(id)) &&
      (mine.tags ?? []).every((t) => index.tags[t]) &&
      (kindOf(s) !== "file" || local === got.sha256);
    if (!whole) return mark(id, { state: "wrong", message: "Đọc lại trên máy không khớp. Hãy chuyển lại mục này." });
    await mark(id, { state: "ok", both: undefined, message: undefined, parts: undefined, digest: s.digest, path: to, sourceHash: got?.sha256 ?? null, localHash: local ?? null, bytes: got?.bytes ?? 0 });
  }
  // Collections and labels first, also the empty ones. One that was removed here later does not come back.
  async function groupsFirst() {
    await mkdir(records, { recursive: true });
    await writeAtomic(path.join(records, "groups.json"), JSON.stringify({ tags: source.tags, collections: source.collections }));
    // Remembered with their version, because only a version that is stored here may be cleaned there.
    const made = new Set(Object.keys(ledger.groups ?? {}));
    await library.merge((next) => {
      for (const { row } of source.collections)
        if (!row.deletedAt && !made.has(row.id)) next.collections[row.id] ??= defined({ id: row.id, name: row.name, description: row.description || undefined, items: [] });
      for (const { row } of source.tags) if (!row.deletedAt && !made.has(row.id)) next.tags[row.name] ??= { color: row.color };
    });
    ledger.owner = source.owner;
    ledger.groups = { ...ledger.groups, ...Object.fromEntries([...source.collections, ...source.tags].map((g) => [g.row.id, g.digest])) };
    await save();
  }

  // One long piece of work at a time. What is on screen comes from `progress`.
  const begin = (name, run) => {
    if (work) throw new LibraryError("Đang chuyển hoặc kiểm tra. Hãy đợi hoặc bấm Dừng.");
    const stop = new AbortController();
    const mine = (work = { name, done: 0, total: 0, stop });
    tell();
    mine.end = run(mine, stop.signal).finally(() => {
      work = undefined;
      tell();
    });
    return mine.end;
  };
  const each = async (mine, ids, signal, run) => {
    mine.total = ids.length;
    for (const id of ids) {
      if (signal.aborted) return;
      try {
        await run(id);
      } catch (e) {
        if (signal.aborted) return;
        await mark(id, { ...(ledger.items[id]?.state === "ok" || ledger.items[id]?.state === "partial" ? {} : { state: "failed" }), message: e instanceof LibraryError ? e.message : e?.code === "ENOSPC" ? "Ổ đĩa đã đầy." : "Bị ngắt giữa chừng. Bấm chuyển lại, phần đã xong được giữ." });
        if (e?.stop || e?.code === "ENOSPC") throw e instanceof LibraryError ? e : new LibraryError("Ổ đĩa đã đầy.");
      }
      ++mine.done;
      tell();
    }
  };

  /** Both sides once more, without changing either. */
  async function verify(id) {
    const known = ledger.items[id];
    if (!known || !["ok", "changed", "partial", "lost"].includes(known.state)) return false;
    const now = await localHash(id);
    const record = await recordOf(id);
    if (now === undefined || record?.item?.id !== id) return void (await mark(id, { state: "lost", message: "Bản trên máy không còn đủ. Hãy chuyển lại mục này." })) ?? false;
    if (now !== known.localHash) return void (await mark(id, { state: "changed", both: true, message: "Tệp trên máy đã đổi sau khi đối chiếu. Chọn Giữ bản trên máy nếu bạn chủ ý sửa." })) ?? false;
    const s = source.items.find((x) => x.item.id === id);
    if (s && (s.digest !== known.digest || record.digest !== known.digest)) return void (await mark(id, { state: "changed", message: known.message ?? "Mục trên máy chủ đã đổi sau khi đối chiếu." })) ?? false;
    if (known.state !== "partial") await mark(id, { state: "ok", both: undefined, message: undefined });
    return true;
  }

  return {
    get progress() {
      return { revision, running: work && { name: work.name, done: work.done, total: work.total } };
    },
    async plan() {
      await look();
      return list();
    },
    list,
    start: (ids) =>
      begin("move", async (mine, signal) => {
        await look();
        const at = places();
        await groupsFirst();
        const open = source.items.filter((s) => !["ok", "partial"].includes(ledger.items[s.item.id]?.state) && (!ids || ids.includes(s.item.id)));
        // What was half done counts as open again.
        await each(mine, open.map((s) => s.item.id), signal, (id) => moveOne(source.items.find((s) => s.item.id === id), at.get(id), signal));
      }),
    check: () =>
      begin("check", async (mine, signal) => {
        await look();
        await each(mine, source.items.map((s) => s.item.id).filter((id) => ledger.items[id]), signal, verify);
      }),
    /** The version on this machine wins. The one of the server stays in moved/. */
    async keep(id) {
      seen();
      const s = source.items.find((x) => x.item.id === id);
      const known = ledger.items[id];
      const now = await localHash(id);
      if (!s || known?.state !== "changed" || now === undefined) throw new LibraryError("Mục này không còn cần chọn.");
      const old = await recordOf(id);
      await writeAtomic(recordFile(id), JSON.stringify({ digest: s.digest, item: s.item, tags: s.tags, notes: s.notes, board: s.board, collections: s.collections, library: { tags: source.tags.filter((t) => s.tags.includes(t.row.id)) }, earlier: old }));
      await mark(id, { state: "ok", both: undefined, message: undefined, digest: s.digest, localHash: now });
    },
    /** `confirmed` is the list the owner agreed to: these items in exactly these versions. */
    clean: (confirmed) =>
      begin("clean", async (mine, signal) => {
        if (!Array.isArray(confirmed) || !confirmed.length || !confirmed.every((c) => isId(c?.id) && typeof c.digest === "string")) throw new LibraryError("Chưa có mục nào được xác nhận.");
        ledger.confirmed = { at: new Date().toISOString(), items: confirmed.map(({ id, digest }) => ({ id, digest })) };
        await save();
        await look();
        await groupsFirst();
        await each(mine, confirmed.map((c) => c.id), signal, async (id) => {
          const { digest } = confirmed.find((c) => c.id === id);
          if (!(await verify(id)) || ledger.items[id].digest !== digest) return;
          const reply = await ask("", { op: "clean", owner: source.owner, id, digest, sha256: ledger.items[id].sourceHash });
          if (reply.status !== 200) throw Object.assign(new LibraryError(typeof reply.body?.error === "string" ? reply.body.error.slice(0, 300) : "Máy chủ chưa dọn được."), { stop: [401, 403].includes(reply.status) });
          const { state, object, thumb, row } = reply.body;
          const parts = { object, thumb, row };
          if (state === "done") await mark(id, { state: "cleaned", parts, message: undefined });
          else if (state === "changed") await mark(id, { state: "changed", parts, message: "Mục trên máy chủ đã đổi nên không bị dọn." });
          else await mark(id, { state: "partial", parts, message: "Mới dọn được một phần. Bấm dọn lại để làm tiếp phần còn lại." });
        });
        if (signal.aborted) return;
        await look();
        const left = new Set(source.items.flatMap((s) => [...s.tags, ...s.collections.map((c) => c.id)]));
        const done = (list) => list.filter((g) => ledger.groups[g.row.id] === g.digest && !left.has(g.row.id)).map((g) => ({ id: g.row.id, digest: g.digest }));
        const [tags, collections] = [done(source.tags), done(source.collections)];
        if (tags.length || collections.length) await ask("", { op: "groups", owner: source.owner, tags, collections });
        await look();
      }),
    stop: async () => void work?.stop.abort(),
    async close() {
      work?.stop.abort();
      await work?.end?.catch(() => undefined);
    },
  };
}

/** What the library page may ask about the older library. */
export function moveCalls({ ask, download, changed }) {
  let current;
  let opening;
  let ready;
  const need = (library) => {
    if (current !== library) {
      current = library;
      const mine = (opening = openMove(library, { ask, download, changed }));
      mine.then((m) => opening === mine && (ready = m), () => undefined);
    }
    return opening;
  };
  // Long work answers at once with its outcome or its problem, both in words.
  const plain = (name) => async (library, ...args) => (await need(library))[name](...args);
  return {
    state: () => ({ move: ready?.progress }),
    async closed() {
      const old = opening;
      current = opening = ready = undefined;
      await old?.then((m) => m.close(), () => undefined);
    },
    calls: Object.fromEntries(["plan", "list", "start", "check", "keep", "clean", "stop"].map((n) => ["move." + n, plain(n)])),
  };
}

/** Several parts behind the one window of the library. */
export const joinCalls = (...all) => ({
  opened: (library) => all.forEach((a) => a.opened?.(library)),
  closed: () => Promise.all(all.map((a) => a.closed?.())),
  state: () => Object.assign({}, ...all.map((a) => a.state?.())),
  calls: Object.assign({}, ...all.map((a) => a.calls)),
});
