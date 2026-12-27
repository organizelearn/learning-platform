import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadWithBackup, saveWithBackup } from "./atomic.mjs";
import { LibraryError } from "./names.mjs";

// Decks written on this machine, one file each in .study-hub/drafts/. A file also holds what still has
// to be sent, so closing the app or losing the network never loses or doubles a deck.
//   value     what is on screen          approved  what the owner approved last
//   op        one send with its own ID   synced    the version both sides had last
//   theirs    a version of another machine that waits for a decision
const SCHEMA = 1;
const isKey = (k) => typeof k === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(k);
const check = (v) => v?.schema === SCHEMA && isKey(v.key) && Array.isArray(v.value?.cards) && Array.isArray(v.value?.questions);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (v) =>
  Array.isArray(v) ? v.map(sorted)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, sorted(v[k])]))
      : v;
// The server numbers every part. Those numbers are its own business.
const bare = (deck) => {
  const strip = (parts) => parts.map((p) => ({ ...p, version: undefined }));
  return JSON.parse(JSON.stringify({ ...deck, cards: strip(deck.cards), questions: strip(deck.questions) }));
};
function clean(value) {
  const raw = JSON.stringify(value ?? null);
  if (raw.length > 2_000_000 || !Array.isArray(value?.cards) || !Array.isArray(value?.questions) || typeof value.title !== "string")
    throw new LibraryError("Bộ bài quá lớn hoặc không hợp lệ.");
  return JSON.parse(raw);
}

/** `send(path, body?, signal?)` asks the study server and answers { status, body }, or throws without one. */
export async function openDrafts(hub, { send, changed = () => undefined }) {
  const dir = path.join(hub, "drafts");
  await mkdir(dir, { recursive: true });
  const drafts = new Map();
  let broken = 0;
  let account;
  let closed = false;
  for (const name of await readdir(dir)) {
    if (name.endsWith(".tmp")) await rm(path.join(dir, name), { force: true });
    if (!name.endsWith(".json")) continue;
    try {
      const { value } = await loadWithBackup(path.join(dir, name), check);
      drafts.set(value.key, value);
    } catch {
      // Left in place for a repair by hand. The other decks still open.
      ++broken;
    }
  }
  let queue = Promise.resolve();
  const run = (work) => {
    const next = queue.then(() => {
      if (closed) throw new LibraryError("Thư viện đã đóng.");
      return work();
    });
    queue = next.catch(() => undefined);
    return next;
  };
  const store = async (draft) => {
    await saveWithBackup(path.join(dir, draft.key + ".json"), draft, check).catch((e) => {
      throw ["ENOENT", "EIO", "ENXIO"].includes(e.code) ? new LibraryError("Thư mục đang mất kết nối nên nháp chưa được lưu.") : e;
    });
    drafts.set(draft.key, draft);
    changed();
    return draft;
  };
  const get = (key) => {
    const draft = drafts.get(key);
    if (!draft) throw new LibraryError("Bộ bài này không còn trên máy.");
    return draft;
  };
  const edit = (key, work) =>
    run(async () => {
      const next = structuredClone(get(key));
      if (work(next) === false) return next;
      return store(next);
    });
  const wait = (d, message) => {
    d.state = "waiting";
    d.message = message;
  };
  // What is approved but not yet known to the server.
  const pending = (d) => !!d.op || (!!d.approved && !same(d.approved, d.synced?.value));

  async function sendOne(key) {
    for (let i = 0; i < 4; ++i) {
      let draft = get(key);
      if (draft.state === "conflict" || !pending(draft)) return;
      if (draft.owner && draft.owner !== account.owner) {
        await edit(key, (d) => {
          d.state = "error";
          d.code = "owner";
          d.message = "Bộ bài này đã gắn với một tài khoản khác nên không gửi.";
        });
        return;
      }
      // Written down before it is sent. After a lost answer exactly the same operation goes out again.
      draft = await edit(key, (d) => {
        d.owner = account.owner;
        d.op ??= { id: randomUUID(), baseVersion: d.synced?.version ?? 0, value: d.approved };
        delete d.code;
      });
      const { op } = draft;
      const reply = await send("?my", { op: "deck", id: op.id, baseVersion: op.baseVersion, key, owner: account.owner, value: op.value });
      // A cut answer counts as none: the same operation is asked again.
      if (reply.status === 200 && Number.isInteger(reply.body?.version)) {
        await edit(key, (d) => {
          d.synced = { version: reply.body.version, value: op.value };
          d.sentAt = new Date().toISOString();
          delete d.op;
          delete d.message;
          d.state = pending(d) ? "waiting" : "synced";
        });
        continue;
      }
      if (reply.status === 409) {
        const theirs = await send("?deck=" + key);
        if (theirs.status === 200)
          await edit(key, (d) => {
            // The refused operation was never stored, so it can go.
            delete d.op;
            d.theirs = { version: theirs.body.version, value: bare(theirs.body.value) };
            d.state = "conflict";
            d.message = "Máy khác đã lưu một bản mới hơn. Hãy chọn cách ghép.";
          });
        else await edit(key, (d) => wait(d, "Máy chủ chưa trả lời đủ. Sẽ thử lại."));
        return;
      }
      const reason = typeof reply.body?.error === "string" ? reply.body.error.slice(0, 300) : "Máy chủ chưa nhận.";
      await edit(key, (d) => {
        if ([400, 403, 404].includes(reply.status)) {
          // Refused for what it says: after mending it, a new operation goes out.
          const mended = !same(d.approved, op.value);
          delete d.op;
          d.message = reason;
          d.state = mended ? "waiting" : "error";
        } else wait(d, reply.status === 401 ? "Cần đăng nhập lại trong cửa sổ Học tập." : reason);
      });
      return;
    }
  }
  async function meet() {
    const reply = await send("?decks");
    if (reply.status !== 200 || typeof reply.body?.owner !== "string" || !Array.isArray(reply.body.decks)) {
      account = undefined;
      throw new LibraryError(reply.status === 401 ? "Cần đăng nhập trong cửa sổ Học tập." : "Máy chủ chưa sẵn sàng nhận bộ bài.");
    }
    account = { owner: reply.body.owner, ai: reply.body.ai === true, demo: reply.body.demo === true, decks: reply.body.decks };
  }
  let syncing;
  let again;
  // Asked while a pass is still on its way: that one may already be past the deck or about to fail,
  // so one more follows it.
  const sync = (manual = false) => {
    if (!syncing) return (syncing = pass(manual).finally(() => (syncing = undefined)));
    if (again) again.manual ||= manual;
    else {
      const next = (again = { manual });
      next.done = syncing.then(() => {
        again = undefined;
        return sync(next.manual);
      });
    }
    return again.done;
  };
  async function pass(manual) {
    if (closed) return;
    const waiting = () => [...drafts.values()].filter((d) => pending(d) && d.state === "waiting");
    if (!manual && !waiting().length) return;
    let problem;
    try {
      await meet();
      // The right account is back.
      for (const d of drafts.values())
        if (d.code === "owner" && d.owner === account.owner)
          await edit(d.key, (n) => {
            delete n.code;
            wait(n, undefined);
          });
      for (const { key } of waiting()) await sendOne(key);
      if (manual) await meet();
    } catch (e) {
      if (closed) return;
      problem = e instanceof LibraryError ? e.message : "Chưa nối được máy chủ. Bộ bài nằm trên máy và sẽ tự gửi lại.";
      for (const { key } of waiting()) await edit(key, (d) => d.message !== problem && wait(d, problem));
    }
    changed();
    return problem;
  }

  return {
    sync,
    get waiting() {
      return [...drafts.values()].some((d) => pending(d) && d.state === "waiting");
    },
    list() {
      return {
        broken,
        account: account && { ai: account.ai, demo: account.demo },
        decks: [...drafts.values()]
          .map((d) => ({
            key: d.key, title: d.value.title, cards: d.value.cards.length, questions: d.value.questions.length,
            state: d.state, message: d.message, code: d.code, updatedAt: d.updatedAt, version: d.synced?.version,
            archived: !!d.synced?.value.archived,
            // Changed on screen since the last approval.
            edited: !!d.approved && !same(d.value, d.approved),
            newer: (account?.owner === d.owner && account?.decks.find((r) => r.key === d.key && r.version > (d.synced?.version ?? 0))?.version) || undefined,
          }))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        elsewhere: (account?.decks ?? []).filter((r) => !drafts.has(r.key) && !r.archived).map(({ key, title, version }) => ({ key, title, version })),
      };
    },
    read: (key) => structuredClone(get(key)),
    create: (value, source) =>
      run(async () => {
        const now = new Date().toISOString();
        const key = randomUUID();
        // Where the text came from stays in this file. It is never part of what is sent.
        const from = source && {
          sourceDocId: String(source.sourceDocId ?? "").slice(0, 80), snippet: String(source.snippet ?? "").slice(0, 20_000),
          ...(source.headingContext ? { headingContext: String(source.headingContext).slice(0, 200) } : {}),
        };
        await store({ schema: SCHEMA, key, value: clean(value), ...(from ? { source: from } : {}), state: "draft", createdAt: now, updatedAt: now });
        return key;
      }),
    save: (key, value) =>
      edit(key, (d) => {
        d.value = clean(value);
        d.updatedAt = new Date().toISOString();
      }),
    async approve(key, value) {
      await edit(key, (d) => {
        if (d.state === "conflict") throw new LibraryError("Hãy chọn cách ghép với bản của máy khác trước.");
        d.value = clean(value);
        d.approved = d.value;
        d.updatedAt = new Date().toISOString();
        delete d.code;
        delete d.message;
        d.state = pending(d) ? "waiting" : "synced";
      });
      void sync();
    },
    async resolve(key, how, value) {
      await edit(key, (d) => {
        if (!d.theirs) throw new LibraryError("Không còn bản nào cần ghép.");
        const { theirs } = d;
        // What is on screen, not an older approval: that one may be what the other machine already replaced.
        const mine = how === "theirs" ? undefined : clean(value);
        d.synced = theirs;
        delete d.theirs;
        delete d.message;
        if (how === "mine") {
          d.value = d.approved = mine;
          d.state = pending(d) ? "waiting" : "synced";
        } else if (how === "theirs") {
          d.value = d.approved = theirs.value;
          d.state = "synced";
        } else {
          // A mix is something new, so it has to be read and approved first.
          d.value = mine;
          delete d.approved;
          d.state = "draft";
        }
        d.updatedAt = new Date().toISOString();
      });
      void sync();
    },
    /** A deck of another machine, or a newer version of one that is here. */
    async pull(key) {
      if (!isKey(key)) throw new LibraryError("Mã bộ bài không hợp lệ.");
      if (!account) await meet();
      const reply = await send("?deck=" + key);
      if (reply.status !== 200) throw new LibraryError("Chưa lấy được bộ bài này.");
      const { version } = reply.body, value = bare(reply.body.value), now = new Date().toISOString();
      if (!drafts.has(key))
        return void (await run(() => store({ schema: SCHEMA, key, value, approved: value, synced: { version, value }, owner: account.owner, state: "synced", createdAt: now, updatedAt: now })));
      await edit(key, (d) => {
        if (d.owner && d.owner !== account.owner) throw new LibraryError("Bộ bài này đã gắn với một tài khoản khác.");
        if (d.op) return false;
        if (same(d.value, d.synced?.value)) Object.assign(d, { value, approved: value, synced: { version, value }, state: "synced", updatedAt: now });
        else Object.assign(d, { theirs: { version, value }, state: "conflict", message: "Máy khác đã lưu một bản mới hơn. Hãy chọn cách ghép." });
      });
    },
    /** Starts over for the account that is signed in now, for example after trying the demo. */
    async adopt(key) {
      await edit(key, (d) => {
        if (d.code !== "owner") return false;
        for (const k of ["owner", "synced", "op", "theirs", "code", "message"]) delete d[k];
        d.state = "waiting";
      });
      void sync();
    },
    drop: (key) =>
      run(async () => {
        const d = get(key);
        if (d.op || d.synced) throw new LibraryError("Bộ này đã gửi. Hãy dùng Cất bộ bài.");
        await rm(path.join(dir, key + ".json"));
        await rm(path.join(dir, key + ".json.bak"), { force: true });
        drafts.delete(key);
        changed();
      }),
    async close() {
      closed = true;
      await queue;
    },
  };
}

/** What the library page may ask about decks. `more` of the library window. */
export function deckCalls({ send, folder, changed }) {
  let opening;
  let current;
  let ready;
  const asking = new Set();
  const need = async (library) => {
    if (current !== library) start(library);
    return opening;
  };
  function start(library) {
    void closed();
    current = library;
    const mine = (opening = openDrafts(library.hub, { send, changed }));
    mine.then((d) => {
      if (opening !== mine) return;
      ready = d;
      changed();
      return d.sync(true);
    }).catch(() => undefined);
  }
  async function closed() {
    const old = opening;
    opening = current = ready = undefined;
    asking.forEach((s) => s.abort());
    await old?.then((d) => d.close(), () => undefined);
  }
  const timer = setInterval(() => void opening?.then((d) => d.waiting && d.sync()).catch(() => undefined), 30_000);
  timer.unref?.();
  const plain = (name) => async (library, ...args) => (await need(library))[name](...args);
  return {
    opened: start,
    closed,
    state: () => ({ decks: ready?.list() }),
    calls: {
      ...Object.fromEntries(["read", "create", "save", "approve", "resolve", "pull", "adopt", "drop"].map((n) => ["deck." + n, plain(n)])),
      "deck.sync": async (library) => (await need(library)).sync(true),
      "deck.suggest": async (_library, text) => {
        if (typeof text !== "string" || !text.trim() || text.length > 4000) throw new LibraryError("Đoạn gửi tối đa 4.000 ký tự.");
        const stop = new AbortController();
        asking.add(stop);
        try {
          const reply = await send("?suggest", { text }, stop.signal);
          if (reply.status !== 200) throw new LibraryError(typeof reply.body?.error === "string" ? reply.body.error.slice(0, 300) : "Chưa nhận được gợi ý.");
          return reply.body;
        } catch (e) {
          if (stop.signal.aborted) return undefined;
          throw e instanceof LibraryError ? e : new LibraryError("Chưa nối được máy chủ để xin gợi ý. Bản nháp vẫn giữ nguyên.");
        } finally {
          asking.delete(stop);
        }
      },
      "deck.stop": async () => asking.forEach((s) => s.abort()),
      // Into a new folder of its own, so no file of the owner is ever replaced.
      "deck.export": async (_library, name, files) => {
        const ok = typeof name === "string" && /^[a-z0-9-]{1,80}$/.test(name) && Array.isArray(files) && files.length <= 500 &&
          files.every((f) => /^[a-z0-9-]{1,80}\.md$/.test(f?.name) && typeof f.text === "string" && f.text.length < 300_000);
        if (!ok) throw new LibraryError("Không xuất được bộ này.");
        const chosen = await folder();
        if (!chosen) return undefined;
        for (let i = 1; ; ++i) {
          const target = path.join(chosen, i === 1 ? name : name + "-" + i);
          try {
            await mkdir(target);
          } catch (e) {
            if (e.code === "EEXIST") continue;
            throw e;
          }
          for (const f of files) await writeFile(path.join(target, f.name), f.text, { flag: "wx" });
          return { folder: path.basename(target), files: files.length };
        }
      },
    },
  };
}
