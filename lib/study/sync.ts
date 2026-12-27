import type { Receipt, Submission } from "./types";

// One queued answer. `body.id` never changes, so any number of sends records it once.
export type Op = {
  id: string;
  body: Submission;
  // Order on this machine.
  seq: number;
  state: "pending" | "sending" | "blocked";
  tries: number;
  nextAt?: number;
  error?: string;
};
export interface OutboxStore {
  all(): Promise<Op[]>;
  put(op: Op): Promise<void>;
}

const fields = [
  "id",
  "topicId",
  "digest",
  "kind",
  "response",
  "cardId",
  "questionId",
  "deckVersion",
  "replaces",
  "occurredAt",
  "practice",
  "passage",
  "lab",
] as const;
// The server never removes an answer. One that this machine saw confirmed and the server no
// longer knows was lost with a restored copy, so it is sent again under its own ID.
export function lostAnswers(kept: Receipt[], fresh: Receipt[]): Submission[] {
  const known = new Set(fresh.map((e) => e.id));
  return kept
    .filter((e) => !e.pending && !known.has(e.id))
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((e) => ({
      ...(Object.fromEntries(
        fields.flatMap((k) =>
          // A card that only the server named was not in the answer, and must not appear in it now.
          e[k] === undefined || ((k === "cardId" || k === "questionId") && !e.named) ? [] : [[k, e[k]]],
        ),
      ) as Submission),
      occurredAt: e.occurredAt ?? e.at,
    }));
}

const MAX_TRIES = 5;
// Refused for good. The answer is kept and shown until the owner decides.
const refused = new Set([400, 403, 404, 409]);
export type FlushResult =
  | { state: "done" }
  | { state: "wait"; at: number }
  // Needs the owner: signed out, usage locked, or too many failed tries.
  | { state: "stop"; status?: number };

export async function flush(
  store: OutboxStore,
  // Resolves only after the receipt and the removal of the operation are stored together.
  send: (op: Op) => Promise<void>,
  options: { manual?: boolean; now?: () => number; random?: () => number } = {},
): Promise<FlushResult> {
  const { manual = false, now = Date.now, random = Math.random } = options;
  const ops = (await store.all()).sort((a, b) => a.seq - b.seq);
  for (const op of ops) {
    if (op.state === "blocked") continue;
    if (!manual) {
      if (op.tries > MAX_TRIES) return { state: "stop" };
      if (op.nextAt && op.nextAt > now()) return { state: "wait", at: op.nextAt };
    }
    const tries = manual ? 0 : op.tries;
    // "sending" left behind by a closed app is simply sent again with the same ID.
    await store.put({ ...op, state: "sending", tries });
    try {
      await send(op);
    } catch (e) {
      const status = (e as { status?: number }).status;
      const error = e instanceof Error ? e.message : "Mất kết nối.";
      if (status && refused.has(status)) {
        await store.put({ ...op, state: "blocked", tries, error });
        continue;
      }
      // Signed out or usage limit: keep everything and do not retry by itself.
      if (status === 401 || status === 423) {
        await store.put({ ...op, state: "pending", tries, error });
        return { state: "stop", status };
      }
      const next = tries + 1;
      const nextAt = now() + 1000 * 2 ** next * (1 + random() * 0.2);
      await store.put({ ...op, state: "pending", tries: next, nextAt, error });
      return next > MAX_TRIES
        ? { state: "stop", status }
        : { state: "wait", at: nextAt };
    }
  }
  return { state: "done" };
}
