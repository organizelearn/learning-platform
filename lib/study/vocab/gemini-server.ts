import { z } from "zod";
import { StudyError } from "../logic";
import {
  classifyWithGemini,
  explainWordWithGemini,
  GeminiError,
  geminiErrorMessage,
  testGeminiKey,
} from "./gemini";

const key = () => process.env.GEMINI_API_KEY?.trim() || "";
export const serverGeminiReady = () => !!key();

const aiWordSchema = z
  .object({
    word: z.string().min(1).max(160),
    meaningVi: z.string().max(500),
    definitions: z.array(z.string().max(400)).max(6).optional(),
  })
  .strict();

const aiTopicSchema = z
  .object({
    key: z.string().min(1).max(120),
    label: z.string().min(1).max(120),
  })
  .strict();

export const geminiRequestSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("classify"),
      words: z.array(aiWordSchema).min(1).max(500),
      topics: z.array(aiTopicSchema).min(1).max(200),
    })
    .strict(),
  z
    .object({
      action: z.literal("explain"),
      input: z
        .object({
          word: z.string().min(1).max(160),
          pos: z.string().max(40).optional(),
          meaningVi: z.string().max(500).optional(),
          definitions: z.array(z.string().max(400)).max(6).optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      action: z.literal("test"),
    })
    .strict(),
]);

export type GeminiServerRequest = z.infer<typeof geminiRequestSchema>;

// Never 401 here: the page reads that as its own session ending, locks the offline copy and signs out.
function toStudyError(e: unknown): StudyError {
  // Names only: a message of the service can quote what was sent.
  console.error("gemini", e instanceof GeminiError ? e.kind : "unreadable");
  if (!(e instanceof GeminiError)) return new StudyError("Chưa nhận được trả lời từ Gemini. Hãy thử lại.", 502);
  if (e.kind === "auth") return new StudyError("GEMINI_API_KEY trên máy chủ không dùng được. Kiểm tra cấu hình máy chủ.", 502);
  return new StudyError(geminiErrorMessage(e), e.kind === "quota" ? 429 : 502);
}

export async function runServerGemini(
  req: GeminiServerRequest,
  signal?: AbortSignal,
): Promise<unknown> {
  const apiKey = key();
  if (!apiKey) {
    throw new StudyError(
      "Máy chủ chưa cấu hình GEMINI_API_KEY trong file .env.",
      409,
    );
  }
  try {
    switch (req.action) {
      case "classify": {
        const groups = await classifyWithGemini(req.words, req.topics, {
          apiKey,
          signal,
        });
        return { groups };
      }
      case "explain":
        return await explainWordWithGemini(req.input, { apiKey, signal });
      case "test":
        await testGeminiKey(apiKey);
        return { ok: true };
    }
  } catch (e) {
    throw toStudyError(e);
  }
}
