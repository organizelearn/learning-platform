import type { Op, OutboxStore } from "./sync";

// The only durable personal data in the browser. It exists after the owner trusts this
// machine, and every record is encrypted with a key that lives in memory until lock.
const DB = "study-hub";
const ITERATIONS = 600_000;
type Sealed = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };
type Meta = {
  owner: string;
  salt: Uint8Array<ArrayBuffer>;
  iterations: number;
  check: Sealed;
};

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

function database() {
  const open = indexedDB.open(DB, 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore("meta");
    open.result.createObjectStore("box");
  };
  return done(open);
}

async function derive(code: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(code.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return { iv, data };
}
async function unseal<T>(key: CryptoKey, { iv, data }: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
  return JSON.parse(new TextDecoder().decode(plain));
}

export class Vault implements OutboxStore {
  private constructor(
    private db: IDBDatabase,
    private key: CryptoKey,
    readonly owner: string,
  ) {}

  // Whose pack is on this machine and how many answers wait. Readable while locked.
  static async peek() {
    // Looking must not create anything on a machine that nobody has trusted.
    const known = await indexedDB.databases?.();
    if (known && !known.some((d) => d.name === DB)) return undefined;
    const db = await database();
    const meta = (await done(
      db.transaction("meta").objectStore("meta").get("vault"),
    )) as Meta | undefined;
    const waiting = await done(
      db
        .transaction("box")
        .objectStore("box")
        .count(IDBKeyRange.bound("op:", "op:\uffff")),
    );
    db.close();
    return meta && { owner: meta.owner, waiting };
  }

  static async create(owner: string, code: string) {
    await Vault.destroy();
    const db = await database();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await derive(code, salt, ITERATIONS);
    const check = await seal(key, owner);
    const meta: Meta = { owner, salt, iterations: ITERATIONS, check };
    await done(
      db.transaction("meta", "readwrite").objectStore("meta").put(meta, "vault"),
    );
    return new Vault(db, key, owner);
  }

  static async unlock(code: string) {
    const db = await database();
    const meta = (await done(
      db.transaction("meta").objectStore("meta").get("vault"),
    )) as Meta;
    try {
      const key = await derive(code, meta.salt, meta.iterations);
      if ((await unseal<string>(key, meta.check)) !== meta.owner) throw Error();
      return new Vault(db, key, meta.owner);
    } catch {
      db.close();
      throw Error("Mã mở không đúng.");
    }
  }

  static destroy() {
    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(DB);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () =>
        reject(Error("Hãy đóng các tab Study Hub khác rồi thử lại."));
    });
  }

  close() {
    this.db.close();
  }

  // All or nothing, so an acknowledged answer and its receipt can never get apart.
  async write(changes: Record<string, unknown>) {
    const sealed = await Promise.all(
      Object.entries(changes).map(
        async ([name, value]) =>
          [name, value === undefined ? undefined : await seal(this.key, value)] as const,
      ),
    );
    const tx = this.db.transaction("box", "readwrite", { durability: "strict" });
    const box = tx.objectStore("box");
    for (const [name, value] of sealed)
      if (value) box.put(value, name);
      else box.delete(name);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      const fail = () =>
        reject(
          tx.error?.name === "QuotaExceededError"
            ? Error("Máy hết dung lượng. Chưa lưu được, hãy giải phóng bớt.")
            : (tx.error ?? Error("Không ghi được trên máy.")),
        );
      tx.onabort = fail;
      tx.onerror = fail;
    });
  }

  async read<T>(name: string): Promise<T | undefined> {
    const sealed = (await done(
      this.db.transaction("box").objectStore("box").get(name),
    )) as Sealed | undefined;
    return sealed && unseal<T>(this.key, sealed);
  }

  async names(prefix: string) {
    const range = IDBKeyRange.bound(prefix, prefix + "\uffff");
    const keys = await done(
      this.db.transaction("box").objectStore("box").getAllKeys(range),
    );
    return keys.map(String);
  }

  async all() {
    const names = await this.names("op:");
    const ops = await Promise.all(names.map((n) => this.read<Op>(n)));
    return ops.filter((o): o is Op => !!o);
  }
  put(op: Op) {
    return this.write({ ["op:" + op.id]: op });
  }
  remove(id: string) {
    return this.write({ ["op:" + id]: undefined });
  }
}
