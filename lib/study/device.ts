import { buildDeck, dayFormatter } from "./review";
import { answerOf, checkTyping } from "./practice";
import { flush, lostAnswers, type FlushResult, type Op } from "./sync";
import {
  cardItems,
  cardsOf,
  completedTopics,
  normalizeTyping,
  type Dashboard,
  type Lesson,
  type Receipt,
  type Submission,
} from "./types";
import { Vault } from "./vault";

// This machine: whether it is trusted, its encrypted pack and the answers still to send.
const IDLE = 15 * 60_000;
const OFFLINE_LIMIT = 24 * 3600_000;
const SHELL = "study-shell-v1";

export type DeviceState = {
  status: "loading" | "none" | "locked" | "open";
  owner?: string;
  // Answers still in the queue, also known while locked.
  waiting: number;
  ops: Op[];
  offline: boolean;
  syncing: boolean;
  // Why sending stopped and waits for the owner.
  stopped?: string;
  syncedAt?: string;
  lessons: number;
};
type Kept = { dashboard: Dashboard; syncedAt: string };
type Send = (body: Submission) => Promise<Receipt>;

let state: DeviceState = {
  status: "loading",
  waiting: 0,
  ops: [],
  offline: false,
  syncing: false,
  lessons: 0,
};
export const initialDevice = state;
let vault: Vault | undefined;
let kept: Kept | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<FlushResult> | undefined;
let seen = Date.now();
const listeners = new Set<() => void>();
const synced = new Set<() => void>();

export const getDevice = () => state;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export function onSynced(listener: () => void) {
  synced.add(listener);
  return () => void synced.delete(listener);
}
function set(change: Partial<DeviceState>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}
async function reload() {
  if (!vault) return;
  const ops = (await vault.all()).sort((a, b) => a.seq - b.seq);
  set({ ops, waiting: ops.length, lessons: (await vault.names("lesson:")).length });
}

export async function startDevice() {
  if (!("indexedDB" in window) || !crypto.subtle) return set({ status: "none" });
  const pack = await Vault.peek().catch(() => undefined);
  if (state.status === "loading")
    set({ status: pack ? "locked" : "none", ...pack });
}

// Locks after fifteen idle minutes, also when the machine slept through them.
export function watchIdle(onIdle: () => void) {
  const touch = () => {
    if (Date.now() - seen > IDLE) check();
    else seen = Date.now();
  };
  const check = () => {
    if (Date.now() - seen <= IDLE) return;
    seen = Date.now();
    onIdle();
  };
  const events = ["pointerdown", "keydown", "focus", "pageshow"];
  events.forEach((e) => window.addEventListener(e, touch, true));
  const every = setInterval(check, 30_000);
  return () => {
    events.forEach((e) => window.removeEventListener(e, touch, true));
    clearInterval(every);
  };
}

export function lock() {
  clearTimeout(timer);
  vault?.close();
  vault = undefined;
  kept = undefined;
  if (state.status === "open")
    set({ status: "locked", ops: [], syncing: false, stopped: undefined });
}

async function opened(next: Vault) {
  vault = next;
  kept = await vault.read<Kept>("dashboard");
  await reload();
  set({ status: "open", owner: vault.owner, syncedAt: kept?.syncedAt });
}

export async function trust(dashboard: Dashboard, code: string) {
  const next = await Vault.create(dashboard.owner, code);
  const first: Kept = { dashboard, syncedAt: new Date().toISOString() };
  await next.write({ dashboard: first });
  await opened(next);
}

// `current` is the signed-in owner, or undefined when there is no network to ask.
export async function unlock(code: string, current?: string) {
  const next = await Vault.unlock(code);
  try {
    if (current !== undefined && current !== next.owner)
      throw Error("Gói trên máy này thuộc chủ khác nên không mở.");
    if (current === undefined) {
      const last = (await next.read<Kept>("dashboard"))?.syncedAt;
      const age = last ? Date.now() - Date.parse(last) : Infinity;
      // A clock set back must not extend the day either.
      if (age > OFFLINE_LIMIT || age < -300_000)
        throw Error("Cần nối mạng để kiểm tra lại phiên trước khi mở.");
    }
  } catch (e) {
    next.close();
    throw e;
  }
  await opened(next);
}

export async function forget() {
  lock();
  await Vault.destroy();
  await dropShell();
  set({
    status: "none",
    owner: undefined,
    ops: [],
    waiting: 0,
    lessons: 0,
    syncedAt: undefined,
  });
}

// After signing out or losing the session, opening needs the server again.
export async function expire() {
  if (vault && kept)
    await vault
      .write({ dashboard: { ...kept, syncedAt: new Date(0).toISOString() } })
      .catch(() => undefined);
  lock();
}

export async function dropShell() {
  const registration = await navigator.serviceWorker?.getRegistration("/");
  await registration?.unregister();
  await caches?.delete(SHELL);
}

// Stores the app itself, then proves it is there before calling the pack ready.
export async function keepShell() {
  if (!("serviceWorker" in navigator)) return false;
  await navigator.serviceWorker.register("/study-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const cache = await caches.open(SHELL);
  const page = await fetch("/hoc");
  if (!page.ok || page.redirected) return false;
  const html = await page.clone().text();
  // Every file that this exact page names, so the shell never mixes two releases.
  const needed = [
    ...new Set(
      [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) =>
        m[1].replaceAll("&amp;", "&"),
      ),
    ),
    "/study-mark.svg",
    "/study-hills.svg",
  ];
  // Fonts and lazy parts that this session already loaded.
  const loaded = performance
    .getEntriesByType("resource")
    .map((e) => new URL(e.name))
    .filter(
      (u) =>
        u.origin === location.origin &&
        u.pathname.startsWith("/_next/static/") &&
        !u.pathname.includes("hot-update"),
    )
    .map((u) => u.pathname + u.search);
  try {
    await cache.addAll(needed);
    await Promise.all(
      loaded.map((u) => cache.add(u).catch(() => undefined)),
    );
    await cache.put("/hoc", page);
    return true;
  } catch {
    return false;
  }
}

export async function keepLessons(
  lessons: Lesson[],
  onProgress: (n: number) => void,
) {
  if (!vault) throw Error("Hãy mở khóa trước.");
  await navigator.storage?.persist?.();
  for (const [i, lesson] of lessons.entries()) {
    // Question text only. Answers never reach the browser before a graded attempt.
    await vault.write({ ["lesson:" + lesson.item.id]: lesson });
    onProgress(i + 1);
  }
  await reload();
}
export async function dropLessons() {
  if (!vault) return;
  const names = await vault.names("lesson:");
  await vault.write(Object.fromEntries(names.map((n) => [n, undefined])));
  await reload();
}

export const readKept = <T>(name: string) => vault?.read<T>(name);
export const writeKept = (name: string, value: unknown) =>
  vault?.write({ [name]: value }) ?? Promise.resolve();

// What this machine can show for an answer the server has not confirmed yet.
export function provisional(
  body: Submission,
  dashboard: Dashboard,
  lesson?: Lesson,
): Receipt {
  const item = dashboard.items.find((i) => i.id === body.topicId);
  const cards = lesson ? cardsOf(lesson) : [];
  const card = body.cardId ? cards.find((c) => c.id === body.cardId) : cards[0];
  return {
    ...body,
    title: item?.title ?? body.topicId,
    track: item?.track ?? "FIFO",
    version: item?.version ?? 1,
    revision: item?.revision ?? "",
    at: body.occurredAt ?? new Date().toISOString(),
    pending: true,
    ...(body.cardId || body.questionId ? { named: true } : {}),
    ...(body.kind === "recall" ? { cardId: body.cardId ?? item?.cardId } : {}),
    // Typing is compared with a word the reader already has. A quiz waits for the server.
    ...(body.kind === "practice" && card
      ? {
          cardId: card.id,
          correct: checkTyping(card, body.practice!, body.response!),
          answer: answerOf(card, body.practice!.mode),
        }
      : {}),
    ...(body.kind === "typing" && card
      ? {
          correct:
            normalizeTyping(body.response!) === normalizeTyping(card.term),
          answer: card.term,
        }
      : {}),
  };
}

async function overlay(dashboard: Dashboard): Promise<Dashboard> {
  const have = new Set(dashboard.events.map((e) => e.id));
  const pending = state.ops.filter((op) => op.state !== "blocked" && !have.has(op.id));
  // Replaying an offline topic session needs the grade of each recall to rebuild its queue.
  const topics = new Set(pending
    .filter(({ body }) => body.practice?.mode === "topic")
    .map(({ body }) => body.topicId));
  const lessons = new Map(await Promise.all([...topics].map(async (id) =>
    [id, await readKept<Lesson>("lesson:" + id)] as const,
  )));
  const waiting = pending.map(({ body }) => provisional(body, dashboard, lessons.get(body.topicId)));
  return {
    ...dashboard,
    events: [...waiting, ...dashboard.events].sort((a, b) =>
      b.at.localeCompare(a.at),
    ),
  };
}

// Called with every fresh dashboard, which also proves that the session is still valid.
export async function received(dashboard: Dashboard): Promise<Dashboard> {
  set({ offline: false });
  if (!vault) return dashboard;
  if (dashboard.owner !== vault.owner) {
    lock();
    return dashboard;
  }
  const lost = lostAnswers(kept?.dashboard.events ?? [], dashboard.events).filter(
    (body) => !state.ops.some((o) => o.id === body.id),
  );
  let seq = Math.max(0, ...state.ops.map((o) => o.seq));
  // Queued before the old dashboard is replaced, so closing the app here loses nothing.
  for (const body of lost)
    await vault.put({ id: body.id, body, seq: ++seq, state: "pending", tries: 0 });
  kept = { dashboard, syncedAt: new Date().toISOString() };
  await vault.write({ dashboard: kept });
  if (lost.length) await reload();
  set({ syncedAt: kept.syncedAt });
  return overlay(dashboard);
}

// Answers a read from the pack when there is no network.
export async function fromPack(path: string): Promise<unknown> {
  set({ offline: true });
  if (!vault || !kept) return undefined;
  const day = dayFormatter(kept.dashboard.timezone)(new Date().toISOString());
  const dashboard = {
    ...kept.dashboard,
    today: day > kept.dashboard.today ? day : kept.dashboard.today,
  };
  const params = new URLSearchParams(path);
  if (path === "") return overlay(dashboard);
  const topic = params.get("topic");
  if (topic) {
    const lesson = await vault.read<Lesson>("lesson:" + topic);
    if (!lesson) throw Error("Bài này chưa được tải về máy.");
    return { lesson, digest: dashboard.digest };
  }
  if (params.has("review")) {
    const now = await overlay(dashboard);
    const deck = buildDeck(
      cardItems(now),
      now.events,
      now.today,
      now.timezone,
      now.rules,
    );
    const own = new Map(now.words.map((w) => [w.item.id, w.card]));
    const cards = await Promise.all(
      [...deck.due, ...deck.fresh, ...deck.later].map(async ({ item, cardId }) => {
        const lesson = own.has(item.id) ? undefined : await vault!.read<Lesson>("lesson:" + item.id);
        const card = own.get(item.id) ?? (lesson && cardsOf(lesson).find((c) => c.id === cardId));
        return card ? [{ topicId: item.id, title: item.title, deckVersion: lesson?.item.deckVersion, card }] : [];
      }),
    );
    return { digest: dashboard.digest, cards: cards.flat() };
  }
  return undefined;
}

let sender: Send;
let signedOut: () => Promise<void>;
export function setSender(send: Send, expired: () => Promise<void>) {
  sender = send;
  signedOut = expired;
}

export async function sync(manual = false): Promise<FlushResult | undefined> {
  if (!vault || !kept) return undefined;
  if (running) {
    await running;
    if (!manual) return sync();
  }
  clearTimeout(timer);
  const active = vault;
  let acked = 0;
  set({ syncing: true, stopped: undefined });
  running = flush(
    active,
    async (op) => {
      const receipt = await sender(op.body);
      const { dashboard, syncedAt } = kept!;
      const events = [
        receipt,
        ...dashboard.events.filter((e) => e.id !== receipt.id),
      ];
      const next = { dashboard: { ...dashboard, events }, syncedAt };
      await active.write({ ["op:" + op.id]: undefined, dashboard: next });
      kept = next;
      ++acked;
    },
    { manual },
  );
  let result: FlushResult;
  try {
    result = await running;
  } catch (e) {
    // Locking closes the pack. Whatever was being sent stays queued with the same ID.
    if (vault !== active) return undefined;
    set({ syncing: false });
    throw e;
  } finally {
    running = undefined;
  }
  if (vault !== active) return result;
  await reload();
  set({
    syncing: false,
    stopped:
      result.state === "stop"
        ? result.status === 423
          ? "Đang khóa gửi vì gần hết hạn mức."
          : "Đã thử nhiều lần chưa được."
        : undefined,
  });
  if (result.state === "stop" && result.status === 401) await signedOut();
  if (result.state === "wait")
    timer = setTimeout(() => void sync(), result.at - Date.now());
  if (acked) synced.forEach((l) => l());
  return result;
}

// Writes the answer on this machine first, then tries to send it.
export async function submitThroughQueue(body: Submission): Promise<Receipt> {
  const seq = Math.max(0, ...state.ops.map((o) => o.seq)) + 1;
  let queued = state.ops.find((o) => o.id === body.id)?.body;
  if (!queued) {
    queued = { ...body, occurredAt: new Date().toISOString() };
    await vault!.put({
      id: body.id,
      body: queued,
      seq,
      state: "pending",
      tries: 0,
    });
    await reload();
  }
  await sync(true);
  if (!vault || !kept) throw Error("Đã khóa máy. Lượt vẫn nằm trong hàng chờ.");
  const receipt = kept.dashboard.events.find((e) => e.id === body.id);
  if (receipt) return receipt;
  const op = state.ops.find((o) => o.id === body.id);
  if (op?.state === "blocked")
    throw Object.assign(
      Error(op.error + " Lượt được giữ trong Cài đặt, phần Thiết bị."),
      { status: 409 },
    );
  const own = kept.dashboard.words.find((w) => w.item.id === body.topicId);
  const lesson: Lesson | undefined = own
    ? { ...own, reading: "" }
    : await vault.read<Lesson>("lesson:" + body.topicId);
  return provisional(queued, kept.dashboard, lesson);
}
export const usesQueue = () => !!vault && !!kept;

export async function discard(id: string) {
  await vault?.write({ ["op:" + id]: undefined });
  await reload();
  synced.forEach((l) => l());
}

// Lessons worth taking along: the next open steps of the path, or of one programme.
export function suggestPack(dashboard: Dashboard, scope: string, limit: number) {
  const done = completedTopics(dashboard.items, dashboard.events);
  const planned = dashboard.plan?.plan.steps.map((s) => s.topicId) ?? [];
  const byId = new Map(dashboard.items.map((i) => [i.id, i]));
  const list =
    scope === "plan"
      ? planned.flatMap((id) => byId.get(id) ?? [])
      : dashboard.items.filter((i) => i.track + " " + i.level === scope);
  // Studied lessons come too, because their cards can become due.
  return [
    ...list.filter((i) => !done.has(i.id)),
    ...list.filter((i) => done.has(i.id)),
  ].slice(0, limit);
}
