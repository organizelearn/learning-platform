"use client";

import {
  classifyWithGemini,
  explainWordWithGemini,
  type AiExplanation,
  type AiTopicOption,
  type AiWord,
  type ExplainInput,
} from "@/lib/study/vocab/gemini";
import { request } from "./request";

// What one request to the server may hold, see geminiRequestSchema. Rows being imported are not checked yet.
const PER_REQUEST = 40;
const cut = (s: string, max: number) => s.trim().slice(0, max);

/**
 * Dùng key cá nhân trong localStorage nếu người dùng đã nhập;
 * nếu trống thì gọi qua máy chủ (/api/study?gemini=1) dùng GEMINI_API_KEY trong .env.
 */
export async function classifyVocab(
  words: readonly AiWord[],
  topics: readonly AiTopicOption[],
  localApiKey: string,
): Promise<(string | null)[]> {
  if (localApiKey.trim()) {
    return classifyWithGemini(words, topics, { apiKey: localApiKey });
  }
  const groups: (string | null)[] = [];
  // One small request at a time, so a long list never outlasts the time a server gives one request.
  for (let at = 0; at < words.length; at += PER_REQUEST) {
    const res = await request<{ groups: (string | null)[] }>("?gemini=1", {
      action: "classify",
      words: words.slice(at, at + PER_REQUEST).map((w) => ({
        word: cut(w.word, 160),
        meaningVi: cut(w.meaningVi, 500),
        definitions: w.definitions?.slice(0, 2).map((d) => cut(d, 400)),
      })),
      topics,
    });
    groups.push(...res.groups);
  }
  return groups;
}

export async function explainVocab(
  input: ExplainInput,
  localApiKey: string,
): Promise<AiExplanation> {
  if (localApiKey.trim()) {
    return explainWordWithGemini(input, { apiKey: localApiKey });
  }
  return request<AiExplanation>("?gemini=1", {
    action: "explain",
    input,
  });
}

export async function testServerGemini(): Promise<void> {
  await request<{ ok: true }>("?gemini=1", { action: "test" });
}
