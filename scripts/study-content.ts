import "dotenv/config";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { describeIssue, listScopes } from "../lib/study/content";
import { refreshDemo } from "../lib/study/demo-catalog";
import { changeNames, previewImport } from "../lib/study/import";

const git = (root: string, ...args: string[]) => {
  try {
    return execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
  } catch {
    return undefined;
  }
};

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      demo: { type: "boolean" },
      publish: { type: "boolean" },
      // One leaf folder, for example content/languages/zh/hsk/01
      scope: { type: "string" },
    },
  });
  const root = resolve(process.env.STUDY_CONTENT_ROOT || "../kowledge-base");
  if (values.demo) {
    if (values.publish) throw Error("Không được công bố dữ liệu thử.");
    const catalog = refreshDemo(root);
    console.log("Số bài có thể đọc", catalog.total, "· Kiến thức", catalog.knowledge);
    return console.log("Kho mẫu trên máy, xem /hoc. Không dùng dữ liệu thật.");
  }
  const all = listScopes(root, false);
  const wanted = values.scope?.replaceAll("\\", "/").replace(/\/+$/, "");
  const scopes = wanted ? all.filter((s) => s.folder === wanted) : all;
  if (!scopes.length)
    throw Error("Không thấy thư mục nội dung. Ví dụ --scope content/languages/zh/hsk/01");
  const folders = ["content", "english", "chinese"];
  const head = git(root, "rev-parse", "HEAD") ?? "không có Git";
  const clean = git(root, "status", "--porcelain", "--", ...folders) === "";
  const commit = clean ? head : head + "+sửa";

  const owner = process.env.STUDY_OWNER_ID?.trim();
  const online = !!process.env.DATABASE_URL && !!owner;
  if (values.publish && !online) throw Error("Cần DATABASE_URL và STUDY_OWNER_ID để công bố.");
  const { getDbUnfiltered } = await import("../lib/db");
  const { lastImport, publishImport } = await import("../lib/study/import-store");
  try {
    const previous = online ? await lastImport(getDbUnfiltered(), owner!) : undefined;
    const preview = previewImport(root, scopes, previous, commit);
    for (const c of preview.changes)
      if (c.type !== "same")
        console.log(`${changeNames[c.type]} · ${c.path} · ${c.title}${c.from ? " · từ " + c.from : ""}`);
    for (const i of preview.issues)
      console.log(`${i.level === "error" ? "LỖI" : "Cảnh báo"} · ${describeIssue(i)}`);
    console.log(
      Object.entries(preview.counts)
        .map(([type, n]) => `${n} ${changeNames[type as keyof typeof changeNames]}`)
        .join(", ") +
        ` · ${preview.drafts} draft bỏ qua · ${preview.materials} tài liệu đi kèm`,
    );
    console.log(
      `Phạm vi ${preview.scope} · commit ${commit} · so với ${online ? "bản công bố " + preview.baseVersion : "kho trống, chưa nối DB"}`,
    );
    if (preview.issues.some((i) => i.level === "error")) {
      process.exitCode = 2;
      return console.log("Lô có lỗi. Kho đang học không đổi.");
    }
    if (!values.publish) return console.log("Mã lô " + preview.batch + " · mới xem trước, chưa ghi gì.");
    if (!clean) throw Error("Kho nội dung có tệp chưa commit. Hãy commit rồi xem lại.");
    const { state, version } = await publishImport(
      getDbUnfiltered(),
      owner!,
      preview,
      positionals[0] ?? "",
    );
    console.log(
      state === "published"
        ? `Đã công bố bản ${version}, ${preview.catalog!.entries.length} bài đang mở.`
        : state === "known"
          ? `Lô này đã được công bố ở bản ${version}.`
          : "Không có gì mới để công bố.",
    );
  } finally {
    if (online) await getDbUnfiltered().$disconnect();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
