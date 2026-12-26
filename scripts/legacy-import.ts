import "dotenv/config";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { convertBackup } from "../lib/study/legacy-import";
import { z } from "zod";
import { applyLegacy, switchLegacy } from "../lib/study/legacy-store";
import { settingsFor } from "../lib/study/personal-store";
import { dayFormatter } from "../lib/study/review";
import type { Actor } from "../lib/study/store";

// Preview by default. Works on a copy, never writes to the old app or its file.
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      profile: { type: "string" },
      builtin: { type: "string" },
      dictionary: { type: "string" },
      timezone: { type: "string" },
      demo: { type: "boolean" },
      apply: { type: "boolean" },
      hide: { type: "boolean" },
      show: { type: "boolean" },
    },
  });
  const profile = values.profile?.trim();
  if (!profile)
    throw Error("Cần --profile với một tên cố định cho máy cũ, ví dụ --profile may-nha.");
  const owner = process.env.STUDY_OWNER_ID?.trim();
  if (!values.demo && (values.apply || values.hide || values.show) && !owner)
    throw Error("Cần STUDY_OWNER_ID. Muốn thử trên kho mẫu thì thêm --demo.");
  const actor: Actor = values.demo ? { demo: true } : { demo: false, owner: owner ?? "" };
  if (values.hide || values.show) {
    const n = await switchLegacy(actor, profile, !!values.hide);
    return console.log(`Đã ${values.hide ? "ẩn" : "hiện"} ${n} từ và ghi chú. Không xóa gì.`);
  }
  const [file] = positionals;
  const stat = file ? lstatSync(file) : undefined;
  if (!stat?.isFile() || stat.size > 64 * 1024 * 1024)
    throw Error("Cần một tệp JSON LearnAndType v1 tối đa 64 MiB.");
  let dictionary: unknown[] = [];
  if (values.dictionary)
    dictionary = JSON.parse(readFileSync(values.dictionary, "utf8")).words;
  if (values.builtin) {
    const source = path.resolve(values.builtin, "src/renderer/src/data/builtin/index.ts");
    const { builtinEntities } = await import(pathToFileURL(source).href);
    dictionary = [...dictionary, ...builtinEntities().words];
  }
  const zone =
    values.timezone ??
    (values.demo || values.apply ? (await settingsFor(actor)).value.timezone : undefined) ??
    process.env.STUDY_TIMEZONE ??
    "Asia/Ho_Chi_Minh";
  const result = convertBackup(
    readFileSync(file, "utf8"),
    profile,
    dayFormatter(zone),
    dictionary,
  );
  console.log(`Hồ sơ ${profile} · múi giờ ${zone} · SHA-256 ${result.archive.sha256}`);
  console.table(result.tables);
  for (const h of result.held.slice(0, 20))
    console.log(`Chưa khớp · ${h.kind} ${h.oldId} · ${h.reason}`);
  if (result.held.length > 20) console.log(`… và ${result.held.length - 20} dòng nữa`);
  if (result.archive.images.length)
    console.log("Ảnh chỉ ghi mã đối chiếu, tệp ảnh giữ trong bản sao cũ.");
  if (result.held.length) {
    process.exitCode = 2;
    return console.log("Dừng lại. Bổ sung từ điển bằng --builtin hoặc --dictionary rồi xem lại.");
  }
  if (!values.apply)
    return console.log("Chỉ xem trước. Thêm --apply để ghi vào kho mới, bản cũ không đổi.");
  const report = await applyLegacy(actor, result);
  console.log(
    `Thêm ${report.added}, đã có ${report.known}, lịch sử cũ ${report.attempts} lượt. Lịch ôn giữ hạn cũ.`,
  );
}
main()
  .catch((e) => {
    console.error(e instanceof z.ZodError ? "Tệp sai định dạng LearnAndType v1." : e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (process.env.DATABASE_URL) {
      const { getDbUnfiltered } = await import("../lib/db");
      await getDbUnfiltered().$disconnect().catch(() => undefined);
    }
  });
