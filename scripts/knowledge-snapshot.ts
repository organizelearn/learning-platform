import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Prisma } from "../lib/generated/prisma/client";
import { listScopes } from "../lib/study/content";
import { previewImport } from "../lib/study/import";
import { publishImport } from "../lib/study/import-store";
import type { createClient } from "../lib/db";

const aws = "AWS_XBrain_Note-main/";
const root = resolve("../kowledge-base");
const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], {encoding:"utf8",maxBuffer:8_000_000}).trim();
const groups: Record<string,string> = {
  english:"Tiếng Anh", chinese:"Tiếng Trung", vietnamese:"Tiếng Việt",
  docs:"Hướng dẫn và mẫu", examples:"Hướng dẫn và mẫu", templates:"Hướng dẫn và mẫu",
  "catalog.md":"Tổng quan", "README.md":"Tổng quan", "study-log.md":"Tổng quan", LICENSE:"Tổng quan",
};
function section(path: string) {
  if (path.startsWith(aws)) {
    const name = path.slice(aws.length);
    if (/^(?:AGENTS|CLAUDE|implementation_plan|walkthrough)\.md$|^(?:scratch|udemy-transcript-extension)\//.test(name)) return;
    if (/^AWS_Resources\/.*\.md$/i.test(name)) return "AWS · Bản chép lời";
    if (/^Practices_Test\/.*(?:\.md|_metadata\.json)$/i.test(name)) return "AWS · Luyện thi";
    if (/\.(md|csv|pdf)$/i.test(name) || name === "LICENSE") return "AWS · Ghi chú và thực hành";
  } else if (path.endsWith(".md") || path === "LICENSE") return groups[path.split("/")[0]];
}
const sensitive = /A[KS]IA(?!IOSFODNN7EXAMPLE)[A-Z0-9]{16}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY|github_pat_|ghp_[a-zA-Z0-9]{30}|postgres(?:ql)?:\/\/\S+:\S+@|sk-[a-zA-Z0-9]{28}|AIza[A-Za-z0-9_-]{35}|\x00/;
export function snapshot() {
  const commit = git("rev-parse","HEAD");
  if (git("status","--porcelain")) throw Error("Kho nguồn có thay đổi chưa xác nhận.");
  const files = git("ls-files","-z").split("\0").filter(Boolean).sort();
  const approved: string[] = [];
  const preview = previewImport(root,listScopes(root,false),undefined,commit, source => {
    if (!source.path.startsWith("content/knowledge/aws/clf-c02/")) return false;
    approved.push(source.path);
    return true;
  });
  if (preview.issues.length || preview.drafts || !preview.catalog || approved.length !== 40 ||
      preview.records.length !== 623 || preview.catalog.entries.length !== 297)
    throw Error("Kiểm tra nội dung thất bại: " + JSON.stringify([preview.counts,approved.length,preview.issues.slice(0,2)]));
  const hash = createHash("sha256").update(preview.batch);
  const decoder = new TextDecoder("utf-8",{fatal:true});
  const docs = [];
  for (const path of files) {
    const category = section(path);
    if (!category) continue;
    const file = join(root,path);
    if (!lstatSync(file).isFile()) throw Error(path);
    const bytes = readFileSync(file);
    const pdf = path.endsWith(".pdf");
    const body = pdf ? bytes.toString("base64") : decoder.decode(bytes);
    if ((!pdf && sensitive.test(body)) || (pdf && bytes.subarray(0,5).toString() !== "%PDF-") ||
        bytes.length > 600_000 || !body.trim()) throw Error("Cần kiểm tra tệp " + path);
    const heading = path.endsWith(".md") && body.match(/^#\s+(.+)$/m)?.[1];
    const title = (heading || path.split("/").at(-1)!).replaceAll("**","").trim().slice(0,180);
    hash.update(JSON.stringify([path,category,title,body]));
    docs.push({path,category,title,body});
  }
  const batch = hash.digest("hex").slice(0,24);
  return {preview,docs,batch,approved:approved.length};
}

type Snapshot = ReturnType<typeof snapshot>;
/** Dedicated schema outside Prisma public and the user's progress backups. */
export async function insertDocuments(tx: Pick<Prisma.TransactionClient, "$executeRaw">, docs: Snapshot["docs"], batch: string) {
  await tx.$executeRaw`CREATE SCHEMA study_kb`;
  await tx.$executeRaw`CREATE TABLE study_kb.documents (
    path text PRIMARY KEY, category text NOT NULL, title text NOT NULL,
    body text NOT NULL, batch text NOT NULL)`;
  for (let i=0;i<docs.length;i+=100) {
    const chunk = JSON.stringify(docs.slice(i,i+100));
    await tx.$executeRaw`INSERT INTO study_kb.documents
      SELECT path,category,title,body,${batch} FROM jsonb_to_recordset(${chunk}::jsonb)
      AS r(path text,category text,title text,body text)`;
  }
}
async function insertReferences(tx: Prisma.TransactionClient, s: Snapshot, cloud: boolean) {
  await insertDocuments(tx, s.docs, s.batch);
  if (cloud) {
    await tx.$executeRaw`GRANT USAGE ON SCHEMA study_kb TO study_test_web`;
    await tx.$executeRaw`GRANT SELECT ON study_kb.documents TO study_test_web`;
    const [access] = await tx.$queryRaw<{ok:boolean}[]>`SELECT
      has_table_privilege('study_test_web','study_kb.documents','SELECT') AND NOT
      has_table_privilege('study_test_web','study_kb.documents','INSERT,UPDATE,DELETE,TRUNCATE') AS ok`;
    if (!access.ok) throw Error("Quyền truy cập kho không phù hợp.");
  }
}

export async function publishSnapshot(db: ReturnType<typeof createClient>, owner: string, s: Snapshot, cloud=false) {
  const known = await db.studyPointer.findUnique({where:{id:"main"}});
  if (known && known.digest !== s.preview.catalog!.digest) throw Error("Đã có dữ liệu khác.");
  if (!known) {
    if (await db.studyDoc.count({where:{key:"import"}})) throw Error("Đã có lịch sử nhập.");
    await publishImport(db,owner,s.preview,s.preview.batch,tx=>insertReferences(tx,s,cloud));
  }
  const [count] = await db.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM study_kb.documents WHERE batch=${s.batch}`;
  if (count.n !== s.docs.length || (await db.studyPointer.findUnique({where:{id:"main"}}))?.digest !== s.preview.catalog!.digest)
    throw Error("Kho không khớp bản duyệt.");
  return known ? "known" : "published";
}
