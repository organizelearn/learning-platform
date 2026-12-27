import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { classifyMistake, mistakeReport } from "../lib/study/analytics/mistakes";
import {
  activityHeatmap,
  dailySeries,
  srsBoxDistribution,
  startOfWeek,
  weeklyReport,
} from "../lib/study/analytics/series";
import type { Dashboard, Receipt } from "../lib/study/types";

function makePractice(partial: Partial<Receipt> & { answer: string; response: string; correct: boolean }): Receipt {
  return {
    id: randomUUID(),
    topicId: "topic-toeic-1",
    cardId: "card-1",
    digest: "a".repeat(64),
    kind: "practice",
    track: "TOEIC",
    title: "Test",
    version: 1,
    revision: "rev1",
    at: "2026-12-27T03:00:00.000Z",
    practice: {
      session: randomUUID(),
      mode: "recall",
      phase: "test",
      hinted: false,
      ms: 2000,
    },
    ...partial,
  };
}

test("classifyMistake identifies all 10 spelling mistake categories", () => {
  assert.equal(classifyMistake("receive", ""), "forgot");
  assert.equal(classifyMistake("receive", "completelywrong"), "forgot");
  assert.equal(classifyMistake("decision", "decition"), "suffix");
  assert.equal(classifyMistake("receive", "recieve"), "ie-ei");
  assert.equal(classifyMistake("address", "adress"), "double-letter");
  assert.equal(classifyMistake("knife", "nife"), "silent-letter");
  assert.equal(classifyMistake("friend", "freind"), "ie-ei");
  assert.equal(classifyMistake("form", "from"), "transposition");
  assert.equal(classifyMistake("separate", "seperate"), "vowel");
  assert.equal(classifyMistake("budget", "budgt"), "missing");
  assert.equal(classifyMistake("budget", "budgetx"), "extra");
  assert.equal(classifyMistake("budget", "bxgget"), "other");
});

test("mistakeReport groups English errors and aggregates wrongKeys while skipping Chinese", () => {
  const events: Receipt[] = [
    makePractice({
      cardId: "c-receive",
      answer: "receive",
      response: "recieve",
      correct: false,
      practice: { session: randomUUID(), mode: "recall", phase: "test", hinted: false, ms: 2000, wrongKeys: ["e>i", "i>e"] },
    }),
    makePractice({
      cardId: "c-address",
      answer: "address",
      response: "adress",
      correct: false,
      practice: { session: randomUUID(), mode: "recall", phase: "test", hinted: false, ms: 2000, wrongKeys: ["e>i"] },
    }),
    makePractice({
      track: "HSK",
      cardId: "c-zh",
      answer: "你好",
      response: "您",
      correct: false,
    }),
  ];
  const report = mistakeReport(events, "2026-12-27", "Asia/Ho_Chi_Minh", 90);
  assert.equal(report.total, 2);
  assert.ok(report.groups.some((g) => g.kind === "ie-ei" && g.cardIds.includes("c-receive")));
  assert.ok(report.groups.some((g) => g.kind === "double-letter" && g.cardIds.includes("c-address")));
  assert.equal(report.keys[0].expected, "e");
  assert.equal(report.keys[0].typed, "i");
  assert.equal(report.keys[0].count, 2);
});

test("dailySeries, heatmap 16w, srsBoxDistribution, and weeklyReport compute accurately", () => {
  const events: Receipt[] = [
    makePractice({ at: "2026-12-27T02:00:00.000Z", answer: "deadline", response: "deadline", correct: true }),
    makePractice({ at: "2026-12-20T02:00:00.000Z", answer: "invoice", response: "invoce", correct: false }),
  ];
  const base = {
    today: "2026-12-27",
    timezone: "Asia/Ho_Chi_Minh",
    events,
    items: [],
    words: [],
    rules: {},
  } as unknown as Dashboard;

  assert.equal(startOfWeek("2026-12-27"), "2026-12-21"); // Sunday -> Monday Dec 21
  const series = dailySeries(base, 14);
  assert.equal(series.length, 14);
  assert.equal(series.at(-1)?.date, "2026-12-27");
  assert.equal(series.at(-1)?.accuracy, 100);
  assert.ok((series.at(-1)?.wpm ?? 0) > 0);

  const hm = activityHeatmap(base, 16);
  assert.equal(hm.length, 112);
  assert.equal(hm.at(-1)?.count, 1);

  const boxes = srsBoxDistribution(base);
  assert.equal(boxes.length, 5);
  assert.equal(boxes[3].mastered, true);

  const wk = weeklyReport(base, 0);
  assert.equal(wk.week.start, "2026-12-21");
  assert.equal(wk.week.practiced, 1);
  assert.equal(wk.previous.practiced, 1);
  assert.equal(wk.previous.hardCards[0]?.term, "invoice");
});
