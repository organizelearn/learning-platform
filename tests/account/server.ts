import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { join } from "node:path";
import { startDatabase } from "./database";
import { documents } from "./documents";
import { withLessons } from "./lessons";
import { OTHER, OWNER, PASSWORD } from "./people";

async function main() {
  const preview = process.argv.includes("--preview");
  const port = preview ? process.env.STUDY_PREVIEW_PORT || "3161" : "3160";
  if (!/^\d{4,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535)
    throw Error("STUDY_PREVIEW_PORT cần nằm trong khoảng 1024–65535.");
  const address = "http://localhost:" + port;
  const env = {
    DATABASE_URL: await startDatabase(),
    BETTER_AUTH_SECRET: randomBytes(48).toString("base64url"),
    BETTER_AUTH_URL: address,
    STUDY_TEST_FILES: "trial-" + randomBytes(12).toString("hex"),
    STUDY_OWNER_ID: OWNER.id,
    STUDY_TIMEZONE: "Asia/Ho_Chi_Minh",
    STORAGE_DRIVER: "local",
    STUDY_DB_LIMIT_MB: "512",
    STUDY_FILES_LIMIT_MB: "1024",
    // Never the real service, also when the machine has a key for it.
    STUDY_AI_KEY: preview ? "" : "khoa-thu",
    STUDY_AI_URL: "http://127.0.0.1:3162",
    GEMINI_API_KEY: "",
  };
  // Stands in for the AI service. The test reads back what it received.
  if (!preview) {
    const asked: string[] = [];
    createServer((request, reply) => {
      let body = "";
      request.on("data", (d) => (body += d));
      request.on("end", () => {
        reply.setHeader("content-type", "application/json");
        if (request.method === "GET") return void reply.end(JSON.stringify(asked));
        asked.push(body);
        const text = JSON.stringify({
          cards: [{ term: "SKU", meaning: "mã hàng", pronunciation: null, context: null }],
          questions: [{ type: "fill", prompt: "____ là mã hàng", choices: [], answer: "SKU", explanation: "Theo đoạn" }],
        });
        reply.end(JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "fake", content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
      });
    }).listen(3162, "127.0.0.1");
  }
  // Before the app modules load, and never from a .env file.
  Object.assign(process.env, env);
  const { auth } = await import("../../lib/auth");
  const { getDbUnfiltered } = await import("../../lib/db");
  const { compile, listScopes, scan } = await import("../../lib/study/content");
  const db = getDbUnfiltered();
  const password = await (await auth.$context).password.hash(PASSWORD);
  for (const { id, email } of preview ? [OWNER] : [OWNER, OTHER])
    await db.user.create({
      data: {
        id,
        email,
        name: id,
        emailVerified: true,
        accounts: {
          create: { id, accountId: id, providerId: "credential", password },
        },
      },
    });
  // Drafts are only readable in this throwaway database.
  const real = compile(process.env.STUDY_CONTENT_ROOT || "../kowledge-base", true);
  const catalog = preview ? real : withLessons(real);
  await db.studyEdition.create({
    data: {
      digest: catalog.digest,
      catalog: JSON.parse(JSON.stringify(catalog)),
    },
  });
  await db.studyPointer.create({ data: { id: "main", digest: catalog.digest } });
  // The original documents. A preview shows the real ones when their folder is there and committed.
  const { insertDocuments, snapshot } = await import("../../scripts/knowledge-snapshot");
  let shown = documents;
  if (preview)
    try {
      shown = snapshot().docs;
    } catch (e) {
      console.log("Tài liệu gốc dùng bản mẫu:", e instanceof Error ? e.message.slice(0, 120) : e);
    }
  // Match the published path projection on an isolated catalog, without importing into a real database.
  const root = process.env.STUDY_CONTENT_ROOT || "../kowledge-base";
  const records = scan(root, listScopes(root, true)).sources.filter(s => s.metadata.kind === "topic")
    .map(({path, metadata})=>({path, metadata}));
  await db.studyDoc.create({data:{ownerId:OWNER.id,key:"import",version:1,id:"fixture-import",
    doc:JSON.parse(JSON.stringify({key:"import",version:1,value:{catalog:catalog.digest,records}}))}});
  await insertDocuments(db, shown, "thu");
  await db.$disconnect();
  if (preview) {
    console.log("Study Hub · Dùng dữ liệu giả. Dừng máy chủ sẽ mất phiên và DB thử.");
    console.log("Mở", address + "/gioi-thieu", "hoặc nhập", address, "trong ứng dụng Windows.");
    console.log("Tài khoản mẫu", OWNER.email, "· mật khẩu mẫu", PASSWORD);
    console.log("Tệp thử nằm trong thư mục tạm", join(".storage", env.STUDY_TEST_FILES));
  }
  const app = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "start", "-p", port, "-H", "localhost"],
    { stdio: "inherit", env: { ...process.env, ...env, NODE_ENV: "production" } },
  );
  const stop = () => {
    app.kill();
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  app.on("exit", (code) => process.exit(code ?? 1));
}
void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
