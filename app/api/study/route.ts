import { z } from "zod";
import {
  examInput,
  listExams,
  listRuns,
  readRun,
  saveExam,
} from "@/lib/study/exam-store";
import { serve } from "@/lib/study/http";
import { StudyError, submission } from "@/lib/study/logic";
import {
  currentPlan,
  planInput,
  planRevisions,
  savePlan,
} from "@/lib/study/plan-store";
import {
  activeWords,
  gameFor,
  lastBackup,
  listNotes,
  listWords,
  personalInput,
  rulesFor,
  savePersonal,
  settingsFor,
  todayIn,
} from "@/lib/study/personal-store";
import { reviewAccess } from "@/lib/study/review";
import { makeCopy } from "@/lib/study/backup";
import { checkDraft } from "@/lib/study/draft";
import { listDecks, ownerOf, readDeck, studyCatalog } from "@/lib/study/deck-store";
import { historyFor, submit } from "@/lib/study/store";
import { suggest, suggestInput, suggestReady } from "@/lib/study/suggest";
import { geminiRequestSchema, runServerGemini } from "@/lib/study/vocab/gemini-server";
import { studyRows } from "@/lib/study/copy";
import { requireRoom, usageFor } from "@/lib/study/usage";
import { cardsOf } from "@/lib/study/types";
import { wordCardOf } from "@/lib/study/words";

// Everything under /hoc uses this one route. In development, compiling another route
// for the first time reloads the open page, which would drop an unsaved plan.
export function GET(request: Request) {
  return serve(request, async (actor) => {
    const params = new URL(request.url).searchParams;
    // ?plan lists the latest versions, newest first. ?plan=N returns one in full.
    const version = params.get("plan");
    if (version !== null) {
      const revisions = await planRevisions(actor);
      if (!version)
        return revisions.map(({ id, version, op, at, restored }) => ({
          id,
          version,
          op,
          at,
          restored,
        }));
      const found = revisions.find((r) => r.version === Number(version));
      if (!found) throw new StudyError("Không tìm thấy phiên bản.", 404);
      return found;
    }
    if (params.has("notebook")) {
      const [words, notes] = await Promise.all([
        listWords(actor),
        listNotes(actor),
      ]);
      return { words: words.filter((w) => !w.value.archived), notes };
    }
    if (params.has("copy")) {
      // Even a new account can have more than 4.5 MB of lesson material.
      const copy = makeCopy(await studyRows(actor), actor.demo);
      const body = new Blob([JSON.stringify(copy)], { type: "application/json" });
      return new Response(body.stream(), {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store, private" },
      });
    }
    // For the library on Windows, which writes the decks. Only the owner ever reads the answers.
    if (params.has("decks"))
      return { owner: ownerOf(actor), demo: actor.demo, ai: suggestReady(actor), decks: await listDecks(actor) };
    const deck = params.get("deck");
    if (deck) return readDeck(actor, deck);
    const run = params.get("run");
    if (run) return readRun(actor, run);
    const catalog = await studyCatalog(actor);
    const sheet = params.get("sheet");
    if (sheet) {
      const found = catalog.entries.find((x) => x.lesson.item.id === sheet);
      if (!found?.sheet) throw new StudyError("Bài này chưa có lời giải.", 404);
      return { sheet: found.sheet };
    }
    const topic = params.get("topic");
    if (topic) {
      const found = catalog.entries.find((x) => x.lesson.item.id === topic);
      if (!found) throw new StudyError("Không tìm thấy bài học.", 404);
      return { lesson: found.lesson, digest: catalog.digest };
    }
    const events = await historyFor(actor);
    if (params.has("review")) {
      const canReview = reviewAccess(events);
      const lessons = catalog.entries.flatMap(({ lesson }) =>
        cardsOf(lesson).flatMap((card) =>
          canReview(lesson.item.id, card.id) ? [{ item: lesson.item, card }] : [],
        ),
      );
      const words = (await activeWords(actor)).map(wordCardOf);
      return {
        digest: catalog.digest,
        cards: [...lessons, ...words].map(({ item, card }) => ({
          topicId: item.id,
          title: item.title,
          deckVersion: item.deckVersion,
          card,
        })),
      };
    }
    const [settings, words, plan, exams, runs, game, backup, usage] = await Promise.all([
      settingsFor(actor),
      activeWords(actor),
      currentPlan(actor),
      listExams(actor),
      listRuns(actor),
      gameFor(actor),
      lastBackup(actor),
      actor.demo ? undefined : usageFor(actor),
    ]);
    const { version: rulesVersion, rules } = await rulesFor(actor, words);
    const { timezone } = settings.value;
    return {
      demo: actor.demo,
      owner: actor.demo ? "demo" : actor.owner,
      digest: catalog.digest,
      timezone,
      today: todayIn(timezone),
      items: catalog.entries.map((e) => e.lesson.item),
      paths: catalog.paths ?? [],
      plan,
      exams,
      runs,
      words: words.map(wordCardOf),
      rules,
      rulesVersion,
      settings: settings.value,
      settingsVersion: settings.version,
      game,
      lastBackup: backup,
      usage,
      events,
    };
  });
}

export function POST(request: Request) {
  return serve(request, async (actor) => {
    const body = await request.json().catch(() => null);
    const params = new URL(request.url).searchParams;
    if (params.has("refresh")) {
      if (process.env.NODE_ENV !== "development" || !actor.demo)
        throw new StudyError("Chỉ nạp bản nháp trong chế độ thử trên máy.", 403);
      const { refreshDemo } = await import("@/lib/study/demo-catalog");
      try {
        return refreshDemo(process.env.STUDY_CONTENT_ROOT || "../kowledge-base");
      } catch (e) {
        const detail = e instanceof Error && !("code" in e) ? " " + e.message : " Kiểm tra đường dẫn kho.";
        throw new StudyError("Không nạp được. Kho cũ vẫn giữ nguyên." + detail);
      }
    }
    if (params.has("draft")) {
      const input = z.object({ text: z.string().max(262144) }).strict().safeParse(body);
      if (!input.success) throw new StudyError("Bản nháp quá dài hoặc trống.");
      return checkDraft(input.data.text);
    }
    if (params.has("suggest")) {
      const input = suggestInput.safeParse(body);
      if (!input.success) throw new StudyError("Đoạn gửi để gợi ý tối đa 4.000 ký tự.");
      return suggest(actor, input.data.text, request.signal);
    }
    if (params.has("gemini")) {
      const input = geminiRequestSchema.safeParse(body);
      if (!input.success) throw new StudyError("Yêu cầu Gemini AI không hợp lệ.");
      return runServerGemini(input.data, request.signal);
    }
    // Opening a lock and noting a finished copy must work while everything else is stopped.
    const op = params.has("my") && (body as { op?: unknown } | null)?.op;
    if (!actor.demo && op !== "usage" && op !== "backup") await requireRoom(actor, "db");
    if (params.has("exam")) {
      const input = examInput.safeParse(body);
      if (!input.success)
        throw new StudyError("Dữ liệu đề cương hoặc bài thi không hợp lệ.");
      return saveExam(actor, input.data);
    }
    if (params.has("my")) {
      const input = personalInput.safeParse(body);
      if (!input.success)
        throw new StudyError("Dữ liệu cá nhân không hợp lệ. Kiểm tra độ dài và ô bắt buộc.");
      return savePersonal(actor, input.data);
    }
    if (params.has("plan")) {
      const input = planInput.safeParse(body);
      if (!input.success)
        throw new StudyError("Dữ liệu lộ trình không hợp lệ.");
      return savePlan(actor, input.data);
    }
    const data = submission.safeParse(body);
    if (!data.success) throw new StudyError("Dữ liệu lượt học không hợp lệ.");
    return submit(actor, data.data);
  });
}
