import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { buildGroupClassifier, FALLBACK_GROUP } from "../lib/study/vocab/classify";
import { extractVocab, lemmaCandidates } from "../lib/study/vocab/extract";
import {
  classifyWithGemini,
  clearExplainCache,
  explainWordWithGemini,
  GeminiError,
  resetGeminiState,
} from "../lib/study/vocab/gemini";
import {
  geminiRequestSchema,
  runServerGemini,
  serverGeminiReady,
} from "../lib/study/vocab/gemini-server";
import { classifyVocab } from "../app/hoc/gemini-client";
import { autofillRows, clearLookupCache, lookupDictionary, translateVi } from "../lib/study/vocab/lookup";
import { parseSmart, wordsToCsv } from "../lib/study/vocab/smart-parse";
import { parseWordnetFile, wordnetTopicOf, type WordnetFile } from "../lib/study/vocab/wordnet";

test("parseSmart reads messy lists, swapped columns, alternating flashcards, and Excel pastes", () => {
  const mixed = parseSmart(
    [
      "1. laptop - máy tính xách tay",
      "meeting (n) /ˈmiːtɪŋ/: cuộc họp",
      "hạn chót | deadline",
      "negotiate, invoice",
    ].join("\n"),
  );
  assert.equal(mixed.rows.length, 4);
  assert.equal(mixed.rows[0].term, "laptop");
  assert.equal(mixed.rows[0].meaning, "máy tính xách tay");
  assert.equal(mixed.rows[1].term, "meeting");
  assert.equal(mixed.rows[1].partOfSpeech, "n");
  assert.equal(mixed.rows[1].pronunciation, "/ˈmiːtɪŋ/");
  assert.equal(mixed.rows[2].term, "deadline");
  assert.equal(mixed.rows[2].meaning, "hạn chót");
  assert.equal(mixed.rows[3].meaning, "invoice"); // comma separated fallback when doc has vi

  const plainEn = parseSmart("negotiate, deadline, invoice");
  assert.deepEqual(
    plainEn.rows.map((r) => r.term),
    ["negotiate", "deadline", "invoice"],
  );
  assert.equal(plainEn.needsMeaning, 3);

  const flashcard = parseSmart("deadline\nhạn chót\ninvoice\nhóa đơn\n");
  assert.equal(flashcard.rows.length, 2);
  assert.equal(flashcard.rows[0].term, "deadline");
  assert.equal(flashcard.rows[0].meaning, "hạn chót");
});

test("extractVocab filters common words, proper nouns, acronyms and keeps example sentences", () => {
  const passage =
    "NASA launched a sustainable satellite yesterday. The sustainable satellites orbit Earth to monitor agriculture in Vietnam.";
  const got = extractVocab(passage);
  const words = got.map((x) => x.word);
  assert.ok(!words.includes("nasa"));
  assert.ok(!words.includes("vietnam"));
  assert.ok(!words.includes("yesterday"));
  assert.ok(words.includes("sustainable"));
  assert.ok(words.includes("satellite"));
  assert.ok(!words.includes("satellites")); // folded plural
  const sat = got.find((x) => x.word === "satellite")!;
  assert.equal(sat.count, 2);
  assert.match(sat.sentence, /sustainable/i);
  assert.ok(lemmaCandidates("negotiating").includes("negotiate"));
});

test("lookup uses offline packs first and falls back to dictionaryapi.dev + MyMemory", async () => {
  clearLookupCache();
  const mockFetch = async (url: string) => {
    if (url.includes("dictionaryapi.dev")) {
      return new Response(
        JSON.stringify([
          {
            word: "ephemeral",
            phonetics: [{ text: "/ɪˈfem.ər.əl/", audio: "https://ex/ephemeral-us.mp3" }],
            meanings: [
              {
                partOfSpeech: "adjective",
                definitions: [
                  {
                    definition: "lasting for a very short time",
                    example: "Fame in social media is often ephemeral.",
                  },
                ],
              },
            ],
          },
        ]),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({ responseStatus: 200, responseData: { translatedText: "phù du" } }),
      { status: 200 },
    );
  };
  const dict = await lookupDictionary("ephemeral", { fetch: mockFetch });
  assert.equal(dict?.ipa, "/ɪˈfem.ər.əl/");
  assert.equal(dict?.audio.us, "https://ex/ephemeral-us.mp3");
  assert.equal(await translateVi("ephemeral", { fetch: mockFetch }), "phù du");

  const results: Record<number, { status: string; meaning?: string }> = {};
  await autofillRows(
    [
      { term: "department", meaning: "" }, // offline exam pack
      { term: "ephemeral", meaning: "" }, // online mock
    ],
    {
      fetch: mockFetch,
      onResult: (r) => {
        results[r.index] = { status: r.status, meaning: r.patch.meaning };
      },
    },
  );
  assert.equal(results[0].status, "builtin");
  assert.equal(results[0].meaning, "phòng ban");
  assert.equal(results[1].status, "online");
  assert.equal(results[1].meaning, "phù du");
});

test("WordNet file parses and classifier suggests user groups, template categories, and fallback", () => {
  const raw = JSON.parse(
    readFileSync(path.join(process.cwd(), "public/study-data/wordnet-topics.json"), "utf8"),
  ) as WordnetFile;
  const wn = parseWordnetFile(raw);
  assert.ok(wn.size > 10_000);
  const hit = wordnetTopicOf(wn, "stethoscope");
  assert.ok(hit && hit.topic);

  const cls = buildGroupClassifier({
    existingGroups: ["Văn phòng"],
    wordnet: wn,
  });
  const meeting = cls.suggest({ word: "deadline", meaningVi: "hạn chót" });
  assert.equal(meeting.group, "Văn phòng");
  assert.equal(meeting.isNew, false);

  const zebra = cls.suggest({ word: "zebra", meaningVi: "con ngựa vằn" });
  assert.equal(zebra.group, "Động vật");
  assert.equal(zebra.isNew, true);

  const unknown = cls.suggest({ word: "xyzzyplugh", meaningVi: "từ giả định" });
  assert.equal(unknown.group, FALLBACK_GROUP);
});

test("Gemini classify & explain work with mocked fetch and handle auth errors", async () => {
  resetGeminiState();
  clearExplainCache();
  await assert.rejects(
    () => classifyWithGemini([{ word: "cat", meaningVi: "mèo" }], [{ key: "a", label: "Animals" }], { apiKey: "" }),
    GeminiError,
  );
  const res = await classifyWithGemini(
    [{ word: "verdict", meaningVi: "phán quyết" }],
    [
      { key: "law", label: "Law" },
      { key: "food", label: "Food" },
    ],
    {
      apiKey: "test-key",
      fetch: async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify([{ i: 0, topic: "t0" }]) }] } }],
          }),
          { status: 200 },
        ),
    },
  );
  assert.deepEqual(res, ["law"]);

  const exp = await explainWordWithGemini(
    { word: "deadline", meaningVi: "hạn chót" },
    {
      apiKey: "test-key",
      fetch: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        senses: [
                          {
                            pos: "n",
                            meaningVi: "hạn chót",
                            explanationVi: "Thời hạn cuối phải nộp.",
                            example: "We met the deadline.",
                            exampleVi: "Chúng tôi kịp hạn chót.",
                          },
                        ],
                        usage: "meet/miss a deadline",
                        collocations: [{ en: "tight deadline", vi: "hạn gấp" }],
                        family: [],
                        confusables: [],
                        mistakes: [],
                        mnemonic: "dead + line",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
    },
  );
  assert.equal(exp.senses[0].meaningVi, "hạn chót");
  assert.equal(exp.collocations[0].en, "tight deadline");
});

test("wordsToCsv outputs UTF-8 BOM CSV with proper quoting", () => {
  const csv = wordsToCsv([
    {
      lang: "en",
      term: "deadline",
      meaning: "hạn chót, thời hạn",
      pronunciation: "/ˈdedlaɪn/",
      group: "Văn phòng",
      cefr: "B2",
    },
  ]);
  assert.ok(csv.startsWith("\uFEFFword,meaning,"));
  assert.ok(csv.includes('"hạn chót, thời hạn"'));
});

test("server Gemini helper reads GEMINI_API_KEY from env and validates payloads", async () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    assert.equal(serverGeminiReady(), false);
    await assert.rejects(() => runServerGemini({ action: "test" }), /GEMINI_API_KEY/);

    process.env.GEMINI_API_KEY = "  demo-key  ";
    assert.equal(serverGeminiReady(), true);

    assert.equal(geminiRequestSchema.safeParse({ action: "test" }).success, true);
    assert.equal(
      geminiRequestSchema.safeParse({
        action: "explain",
        input: { word: "invoice", meaningVi: "hóa đơn" },
      }).success,
      true,
    );
    assert.equal(
      geminiRequestSchema.safeParse({
        action: "classify",
        words: [{ word: "invoice", meaningVi: "hóa đơn" }],
        topics: [{ key: "Finance", label: "Finance" }],
      }).success,
      true,
    );
    assert.equal(geminiRequestSchema.safeParse({ action: "unknown" }).success, false);
  } finally {
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
  }
});

test("server Gemini never answers 401, never names the key, and hides what the service wrote", async () => {
  const prev = process.env.GEMINI_API_KEY;
  const [real, log] = [globalThis.fetch, console.error];
  process.env.GEMINI_API_KEY = "khoa-bi-mat";
  console.error = () => {};
  const ask = (reply: () => Response | Promise<Response>, signal?: AbortSignal) => {
    resetGeminiState();
    globalThis.fetch = async () => reply();
    return runServerGemini({ action: "classify", words: [{ word: "cat", meaningVi: "mèo" }], topics: [{ key: "a", label: "Animals" }] }, signal);
  };
  try {
    // A 401 would sign the owner out and lock the offline copy, see app/hoc/request.ts.
    for (const status of [400, 401, 403])
      await assert.rejects(ask(() => new Response("API_KEY_INVALID khoa-bi-mat", { status })), (e: { status: number; message: string }) => {
        assert.equal(e.status, 502);
        assert.match(e.message, /GEMINI_API_KEY trên máy chủ/);
        assert.ok(!e.message.includes("khoa-bi-mat"));
        return true;
      });
    const stop = new AbortController();
    stop.abort();
    await assert.rejects(ask(() => Promise.reject(new Error("chi tiết nội bộ")), stop.signal), (e: { status: number; message: string }) => {
      assert.equal(e.status, 502);
      assert.ok(!e.message.includes("nội bộ"));
      return true;
    });
    const text = JSON.stringify([{ i: 0, topic: "t0" }]);
    assert.deepEqual(await ask(() => Response.json({ candidates: [{ content: { parts: [{ text }] } }] })), { groups: ["a"] });
  } finally {
    globalThis.fetch = real;
    console.error = log;
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
  }
});

test("classifying without a personal key sends small requests the server accepts, in order", async () => {
  const real = globalThis.fetch;
  const sizes: number[] = [];
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/study?gemini=1");
    const body = geminiRequestSchema.parse(JSON.parse(String(init?.body)));
    assert.equal(body.action, "classify");
    if (body.action !== "classify") throw Error();
    sizes.push(body.words.length);
    return Response.json({ groups: body.words.map((w) => w.word) });
  };
  try {
    const words = Array.from({ length: 90 }, (_, i) => ({ word: "w" + i, meaningVi: "n".repeat(900), definitions: Array(9).fill("d".repeat(900)) }));
    const groups = await classifyVocab(words, [{ key: "a", label: "A" }], "");
    assert.deepEqual(groups, words.map((w) => w.word));
    assert.deepEqual(sizes, [40, 40, 10]);
  } finally {
    globalThis.fetch = real;
  }
});
