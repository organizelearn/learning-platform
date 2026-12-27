import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  isPackTopic,
  lookupBuiltInWord,
  lookupCefr,
  lookupExamWord,
  PACK_IDS,
  PACK_INFOS,
  packCatalogFor,
  packEntries,
} from "../lib/study/packs";
import { grade } from "../lib/study/logic";
import { SAMPLE_NOTES } from "../lib/study/data/sample-notes";

test("built-in packs expose expected counts and valid IDs", () => {
  assert.equal(PACK_INFOS.length, PACK_IDS.length);
  const basic = packEntries(["basic"]);
  assert.equal(basic.length, 18);
  assert.equal(
    basic.reduce((n, e) => n + (e.lesson.cards?.length ?? (e.lesson.card ? 1 : 0)), 0),
    360,
  );

  const toeic = packEntries(["toeic"]);
  assert.equal(toeic.length, 16);
  assert.equal(
    toeic.reduce((n, e) => n + (e.lesson.cards?.length ?? 0), 0),
    543,
  );
  // TOEIC pack unlocks wordFamily, synonyms, collocations for Luyện theo kỹ năng
  assert.ok(toeic.some((e) => (e.lesson.item.skills?.wordFamily ?? 0) > 0));
  assert.ok(toeic.some((e) => (e.lesson.item.skills?.synonyms ?? 0) > 0));
  assert.ok(toeic.some((e) => (e.lesson.item.skills?.collocations ?? 0) > 0));

  const ielts = packEntries(["ielts"]);
  assert.equal(ielts.length, 17);
  assert.equal(
    ielts.reduce((n, e) => n + (e.lesson.cards?.length ?? 0), 0),
    513,
  );

  const idioms = packEntries(["idioms"]);
  assert.equal(idioms.length, 5);
  assert.equal(
    idioms.reduce((n, e) => n + (e.lesson.cards?.length ?? 0), 0),
    300,
  );

  const passages = packEntries(["texts-passages"]);
  assert.equal(passages.length, 50);
  assert.ok(passages.every((e) => (e.lesson.passages?.[0]?.lines.length ?? 0) > 0));
  assert.ok(passages.some((e) => (e.lesson.questions?.length ?? 0) > 0));

  const all = packEntries(PACK_IDS);
  const topicIds = new Set<string>();
  const partIds = new Set<string>();
  for (const e of all) {
    assert.ok(isPackTopic(e.lesson.item.id));
    assert.match(e.lesson.item.id, /^topic-[a-z0-9-]+$/);
    assert.ok(e.lesson.item.id.length <= 80);
    assert.ok(!topicIds.has(e.lesson.item.id), `duplicate topic ${e.lesson.item.id}`);
    topicIds.add(e.lesson.item.id);
    for (const c of e.lesson.cards ?? (e.lesson.card ? [e.lesson.card] : [])) {
      assert.match(c.id, /^[a-z][a-z0-9-]*$/);
      assert.ok(c.id.length <= 80);
      assert.ok(!partIds.has(c.id), `duplicate card ${c.id}`);
      partIds.add(c.id);
    }
    for (const q of e.lesson.questions ?? (e.lesson.question ? [e.lesson.question] : [])) {
      assert.match(q.id, /^[a-z][a-z0-9-]*$/);
      assert.ok(q.id.length <= 80);
      assert.ok(!partIds.has(q.id), `duplicate question ${q.id}`);
      partIds.add(q.id);
    }
  }
});

test("pack entries grade cleanly with logic.grade()", () => {
  const [entry] = packEntries(["toeic"]);
  const card = entry.lesson.cards![0];
  const digest = "a".repeat(64);
  const catalog = packCatalogFor(entry.lesson.item.id, digest)!;
  assert.ok(catalog);
  const receipt = grade(
    catalog,
    {
      id: randomUUID(),
      topicId: entry.lesson.item.id,
      digest,
      kind: "practice",
      cardId: card.id,
      response: card.term,
      practice: {
        session: randomUUID(),
        mode: "recall",
        phase: "test",
        hinted: false,
        ms: 1200,
      },
    },
    true,
  );
  assert.equal(receipt.correct, true);
  assert.equal(receipt.answer, card.term);
});

test("offline builtin, exam, CEFR lookups and sample notes work", () => {
  const dog = lookupBuiltInWord("dog");
  assert.ok(dog && dog.meaningVi && dog.topicId === "animals");
  const dept = lookupExamWord("department");
  assert.ok(dept && dept.exams.includes("toeic") && dept.cefr === "A2");
  assert.equal(lookupCefr("department"), "A2");
  assert.ok(SAMPLE_NOTES.length >= 10);
});
