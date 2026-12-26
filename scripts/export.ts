import "dotenv/config";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { exportFolder } from "../lib/study/backup-files";
import { sha256 } from "../lib/study/backup";
import { getDbUnfiltered } from "../lib/db";
import { storage } from "../lib/storage";
import { saveBackupMark } from "../lib/study/personal-store";

// npm run export -- D:/sao-luu/2026-12-26
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { "skip-missing": { type: "boolean" } },
  });
  const owner = process.env.STUDY_OWNER_ID?.trim();
  if (!process.env.DATABASE_URL || !owner) throw Error("Cần DATABASE_URL và STUDY_OWNER_ID.");
  if (!positionals[0]) throw Error("Cần thư mục đích mới, ví dụ npm run export -- D:/sao-luu/lan-1");
  const target = resolve(positionals[0]);
  try {
    const manifest = await exportFolder(
      getDbUnfiltered(),
      owner,
      target,
      storage(),
      values["skip-missing"],
    );
    console.table(manifest.counts);
    if (manifest.missing.length) console.log("Không có trong bản sao:", manifest.missing.join(", "));
    await saveBackupMark(
      { demo: false, owner },
      { counts: manifest.counts as Record<string, number>, digest: sha256(JSON.stringify(manifest)) },
    );
    console.log(`Xong, ${manifest.files.length} tệp ở ${target}. Bản sao có dữ liệu riêng, hãy cất nơi an toàn.`);
  } finally {
    await getDbUnfiltered().$disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
