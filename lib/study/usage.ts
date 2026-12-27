import { getDbUnfiltered } from "@/lib/db";
import { blobBytes } from "@/lib/storage/blob";
import { latestDoc, saveDoc } from "./docs";
import { StudyError } from "./logic";
import type { Actor } from "./store";

// Keeps the project inside the free limits. It can only stop work, never buy more room.
export type Service = "db" | "files";
export type Reading = { used: number; limit: number; at: string };
export type Meter = (service: Service) => Promise<Reading | undefined>;
export type Lock = { since: string; reason: string };
export type Locks = Partial<Record<Service, Lock | null>>;
export type Usage = Record<
  Service,
  { reading?: Reading; lock?: Lock; level: "ok" | "tight" | "locked" }
>;
export const serviceNames: Record<Service, string> = {
  db: "Cơ sở dữ liệu",
  files: "Kho tệp",
};
const TIGHT = 0.8,
  FULL = 0.95;

// A lock stays until the owner opens it, whatever the next reading says.
export function judge(reading: Reading | undefined, lock: Lock | null | undefined) {
  if (lock) return { level: "locked" as const, reason: lock.reason };
  if (!reading) return { level: "locked" as const, reason: "Không đọc được số đo dung lượng" };
  const share = reading.used / reading.limit;
  if (share >= FULL)
    return { level: "locked" as const, reason: `Đã dùng ${Math.floor(share * 100)}% hạn mức` };
  return { level: share >= TIGHT ? ("tight" as const) : ("ok" as const) };
}

const limits: Record<Service, string> = {
  db: "STUDY_DB_LIMIT_MB",
  files: "STUDY_FILES_LIMIT_MB",
};
// An unknown limit counts as no reading, so a service nobody has checked stays off.
const measure: Meter = async (service) => {
  const limit = Number(process.env[limits[service]]) * 1024 * 1024;
  if (!Number.isFinite(limit) || !(limit > 0)) return undefined;
  if (service === "files" && process.env.STORAGE_DRIVER === "vercel-blob") {
    return { used: await blobBytes(), limit, at: new Date().toISOString() };
  }
  const db = getDbUnfiltered();
  const used =
    service === "db"
      ? Number(
          (await db.$queryRaw<{ size: bigint }[]>`SELECT pg_database_size(current_database()) AS size`)[0]
            .size,
        )
      : Number((await db.item.aggregate({ _sum: { size: true } }))._sum.size ?? 0);
  return { used, limit, at: new Date().toISOString() };
};
const FRESH = 5 * 60_000;
const recent = new Map<Service, Reading>();
export function forgetFileUsage() {
  recent.delete("files");
}
export const cached: Meter = async (service) => {
  const last = recent.get(service);
  if (last && Date.now() - Date.parse(last.at) < FRESH) return last;
  recent.delete(service);
  const reading = await measure(service).catch(() => undefined);
  if (reading) recent.set(service, reading);
  return reading;
};

const locksOf = async (actor: Actor) => {
  const doc = await latestDoc<Locks>(actor, "usage");
  return { version: doc?.version ?? 0, locks: doc?.value ?? {} };
};
async function storeLock(actor: Actor, service: Service, lock: Lock | null) {
  const { version } = await locksOf(actor);
  await saveDoc<Locks>(
    actor,
    "usage",
    { id: crypto.randomUUID(), baseVersion: version },
    (old) => ({ ...old, [service]: lock }),
  );
}

export async function usageFor(actor: Actor, meter: Meter = cached): Promise<Usage> {
  const { locks } = await locksOf(actor);
  const one = async (service: Service) => {
    const reading = await meter(service);
    const { level, reason } = judge(reading, locks[service]);
    const lock = locks[service] ?? (level === "locked" ? { since: "", reason: reason! } : undefined);
    return { ...(reading ? { reading } : {}), ...(lock ? { lock } : {}), level };
  };
  const [db, files] = await Promise.all([one("db"), one("files")]);
  return { db, files };
}

// Called before anything is written. `extra` marks work that can wait, which stops earlier.
export async function requireRoom(
  actor: Actor,
  service: Service,
  extra = false,
  meter: Meter = cached,
) {
  const { locks } = await locksOf(actor);
  const { level, reason } = judge(await meter(service), locks[service]);
  if (level === "locked") {
    // Remembered, so a later lower reading does not open it by itself.
    if (!locks[service])
      await storeLock(actor, service, { since: new Date().toISOString(), reason: reason! }).catch(
        () => undefined,
      );
    throw new StudyError(
      `${serviceNames[service]} đang khóa ghi. ${reason}. Mở Cài đặt, phần Thiết bị để kiểm tra lại.`,
      423,
    );
  }
  if (extra && level === "tight")
    throw new StudyError(`${serviceNames[service]} đã dùng trên 80%, tạm dừng việc phụ.`, 423);
}

// The owner checked the plan and wants to go on. Only a good new reading opens the lock.
export async function setLock(
  actor: Actor,
  service: Service,
  locked: boolean,
  meter: Meter = async (s) => {
    recent.delete(s);
    return cached(s);
  },
) {
  if (locked)
    await storeLock(actor, service, {
      since: new Date().toISOString(),
      reason: "Bạn đã tự khóa",
    });
  else {
    const { level, reason } = judge(await meter(service), null);
    if (level === "locked") throw new StudyError(`Chưa mở được. ${reason}.`, 409);
    await storeLock(actor, service, null);
  }
  return usageFor(actor, meter);
}
