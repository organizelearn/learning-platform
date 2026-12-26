import { lstatSync, readFileSync } from "node:fs";
import { inspectBackup } from "../lib/study/legacy";

try {
  const file = process.argv[2];
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > 64 * 1024 * 1024) throw Error();
  const report = inspectBackup(
    JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")),
  );
  console.log(JSON.stringify(report, null, 2));
  if (Object.values(report.missing).some(Boolean)) {
    console.warn(
      "Cần đối chiếu gói tích hợp và phiên gốc trước khi chuyển dữ liệu.",
    );
    process.exitCode = 2;
  }
} catch {
  console.error(
    "Cần một tệp JSON LearnAndType v1 tối đa 64 MiB. Kiểm tra định dạng và khóa trùng hoặc thiếu.",
  );
  process.exitCode = 1;
}
