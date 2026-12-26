import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { comparePlans, mergePlans } from "../lib/study/merge";
import type { Plan, Step } from "../lib/study/plan";
import { flush, type Op, type OutboxStore } from "../lib/study/sync";

class Memory implements OutboxStore {
  ops = new Map<string, Op>();
  states: string[] = [];
  async all() {
    return [...this.ops.values()];
  }
  async put(op: Op) {
    this.ops.set(op.id, op);
    this.states.push(op.state);
  }
}
const add = (store: Memory, seq: number) => {
  const id = randomUUID();
  const body = { id, topicId: "topic-a", digest: "", kind: "complete" as const };
  store.ops.set(id, { id, body, seq, state: "pending", tries: 0 });
  return id;
};
const failure = (status?: number) => Object.assign(Error("lỗi"), { status });

test("TC-12 · Hàng chờ gửi theo thứ tự, mất phản hồi gửi lại cùng mã, một biên nhận", async () => {
  const store = new Memory();
  const [a, b] = [add(store, 1), add(store, 2)];
  const server = new Map<string, number>();
  const sent: string[] = [];
  let lose = true;
  const send = async (op: Op) => {
    sent.push(op.id);
    if (!server.has(op.id)) server.set(op.id, server.size + 1);
    // The server wrote it, the answer never came back.
    if (lose) throw failure();
    store.ops.delete(op.id);
  };
  let now = 1000;
  const options = { now: () => now, random: () => 0 };
  assert.deepEqual(await flush(store, send, options), { state: "wait", at: 3000 });
  assert.deepEqual(sent, [a]);
  lose = false;
  // Too early: nothing goes out.
  assert.equal((await flush(store, send, options)).state, "wait");
  assert.equal(sent.length, 1);
  now = 3000;
  // The app was closed while sending. The state left behind is sent again.
  store.ops.set(a, { ...store.ops.get(a)!, state: "sending" });
  assert.deepEqual(await flush(store, send, options), { state: "done" });
  assert.deepEqual(sent, [a, a, b]);
  assert.equal(server.size, 2);
  assert.equal(store.ops.size, 0);
});
test("Chờ 2, 4, 8, 16, 32 giây rồi dừng cho đến khi bấm gửi lại", async () => {
  const store = new Memory();
  const id = add(store, 1);
  let now = 0;
  const waits: number[] = [];
  const fail = async () => {
    throw failure(503);
  };
  for (;;) {
    const r = await flush(store, fail, { now: () => now, random: () => 0 });
    if (r.state !== "wait") break;
    waits.push((r.at - now) / 1000);
    now = r.at;
  }
  assert.deepEqual(waits, [2, 4, 8, 16, 32]);
  let calls = 0;
  const count = async () => void ++calls;
  assert.equal((await flush(store, count, { now: () => now + 1e9 })).state, "stop");
  assert.equal(calls, 0);
  assert.equal((await flush(store, count, { manual: true })).state, "done");
  assert.equal(calls, 1);
  assert.ok(store.ops.has(id));
});
test("Bị từ chối thì giữ lại và không chặn lượt sau, khóa hạn mức hoặc hết phiên thì dừng", async () => {
  const store = new Memory();
  const [a, b] = [add(store, 1), add(store, 2)];
  const send = async (op: Op) => {
    if (op.id === a) throw failure(409);
    store.ops.delete(op.id);
  };
  assert.equal((await flush(store, send)).state, "done");
  assert.equal(store.ops.get(a)?.state, "blocked");
  assert.ok(!store.ops.has(b));
  for (const status of [401, 423]) {
    const c = add(store, 3);
    const stopped = await flush(store, async () => {
      throw failure(status);
    });
    assert.deepEqual(stopped, { state: "stop", status });
    assert.equal(store.ops.get(c)?.state, "pending");
    assert.equal(store.ops.get(c)?.tries, 0);
    store.ops.delete(c);
  }
});
test("TC-12 · Ghép lịch từng mục giữ phần của cả hai máy và ngày thi trên máy chủ", () => {
  const goal = { id: "g", name: "TOEIC", type: "language" as const, priority: 2 as const };
  const step = (x: string, extra: Partial<Step> = {}): Step => ({
    topicId: "topic-" + x,
    goalIds: ["g"],
    minutes: 30,
    locked: false,
    ...extra,
  });
  const base: Plan = {
    goals: [goal],
    steps: [step("a"), step("b"), step("c")],
    budget: [30, 30, 30, 30, 30, 30, 30],
  };
  const cloud: Plan = {
    ...base,
    goals: [{ ...goal, examDate: "2027-05-01" }],
    steps: [step("a", { minutes: 40 }), step("b", { minutes: 15 }), step("c")],
  };
  const draft: Plan = {
    ...base,
    steps: [step("a", { minutes: 50 }), step("c"), step("b"), step("d")],
    budget: [60, 30, 30, 30, 30, 30, 30],
  };
  const choices = comparePlans(base, cloud, draft, (id) => id);
  assert.deepEqual(
    Object.fromEntries(choices.map((c) => [c.key, c.side])),
    {
      "step:topic-a": "both",
      "step:topic-b": "cloud",
      "step:topic-d": "draft",
      "budget:0": "draft",
      order: "draft",
    },
  );
  const merged = mergePlans(
    cloud,
    draft,
    new Set(choices.filter((c) => c.side === "draft").map((c) => c.key)),
  );
  assert.deepEqual(
    merged.steps.map((s) => [s.topicId, s.minutes]),
    [["topic-a", 40], ["topic-c", 30], ["topic-b", 15], ["topic-d", 30]],
  );
  assert.equal(merged.budget[0], 60);
  assert.equal(merged.goals[0].examDate, "2027-05-01");
  assert.deepEqual(mergePlans(cloud, draft, new Set()), cloud);
});
