import "dotenv/config";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { getDbUnfiltered } from "../lib/db";
import { storage } from "../lib/storage";
import { verifyBackup } from "../lib/study/backup";
import { openBackup, restoreAll } from "../lib/study/backup-files";

// Checks the copy by default. Writing needs --apply and an empty library with its owner seeded.
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { apply: { type: "boolean" } },
  });
  if (!positionals[0]) throw Error("Cần đường dẫn bản sao, ví dụ npm run restore -- D:/sao-luu/lan-1");
  const source = await openBackup(resolve(positionals[0]));
  const { manifest, rows } = await verifyBackup(source);
  console.log(`Bản sao lành, chụp lúc ${manifest.snapshotAt}, ${manifest.files.length} tệp đúng mã đối chiếu.`);
  console.table(manifest.counts);
  if (manifest.missing.length) console.log("Tệp đã thiếu từ lúc sao:", manifest.missing.join(", "));
  if (!values.apply) return console.log("Mới kiểm tra, chưa ghi gì. Thêm --apply để khôi phục vào kho trống.");
  const owner = process.env.STUDY_OWNER_ID?.trim();
  if (!process.env.DATABASE_URL || !owner) throw Error("Cần DATABASE_URL của kho đích và STUDY_OWNER_ID.");
  const start = Date.now();
  try {
    await restoreAll(getDbUnfiltered(), owner, source, manifest, rows, storage());
    console.log(`Khôi phục xong sau ${((Date.now() - start) / 1000).toFixed(1)} giây, đủ số dòng từng bảng.`);
  } finally {
    await getDbUnfiltered().$disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
