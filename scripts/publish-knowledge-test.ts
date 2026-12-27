import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { createClient } from "../lib/db";
import { snapshot, publishSnapshot } from "./knowledge-snapshot";

async function main() {
  const s = snapshot();
  console.log({batch:s.batch,approved:s.approved,records:s.preview.records.length,lessons:s.preview.catalog!.entries.length,
    paths:s.preview.catalog!.paths?.length,refs:s.docs.length,bytes:Buffer.byteLength(JSON.stringify(s.docs)),
    groups:Object.fromEntries([...new Set(s.docs.map(d=>d.category))].map(k=>[k,s.docs.filter(d=>d.category===k).length]))});
  if (!process.argv[2]) return;
  if (process.argv[2] !== "--publish" || process.argv[3] !== s.batch || process.env.NEON_API_KEY) throw Error("Unexpected batch or credentials");
  const cli=join(process.env.LOCALAPPDATA!, "npm-cache","_npx","c58b2a555394695b","node_modules","neon","dist","cli.js");
  const result=execFileSync(process.execPath,[cli,"connection-string","--project-id","wild-feather-44784851"],{
    env:{...process.env,NEON_PROFILE:"DEFAULT"},encoding:"utf8",windowsHide:true,stdio:["ignore","pipe","pipe"],timeout:45000});
  const url=new URL(result.trim());
  if(!/^postgres(ql)?:$/.test(url.protocol) || url.pathname!=="/neondb" ||
    !/^ep-[a-z0-9-]+\.(?:c-\d+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(url.hostname) ||
    url.hostname.includes("-pooler.") || (url.port && url.port!=="5432") || !url.username || !url.password) throw Error("Wrong project");
  url.search="?sslmode=verify-full";
  const db=createClient(url.href);
  try {
    const users=await db.user.findMany({select:{id:true,email:true},take:2});
    const [size]=await db.$queryRaw<{mb:number}[]>`SELECT (pg_database_size(current_database())/1048576)::int AS mb`;
    if(users.length!==1 || users[0].email!=="study-test@example.test" || size.mb>250 || s.docs.length<4000 ||
       Buffer.byteLength(JSON.stringify(s.docs))>60_000_000) throw Error("Target check failed");
    console.log(await publishSnapshot(db,users[0].id,s,true));
    console.log(await db.$queryRaw`SELECT (pg_database_size(current_database())/1048576)::int AS mb,
      (SELECT count(*)::int FROM study_kb.documents) AS docs, (SELECT count(*)::int FROM "StudyEvent") AS events`);
  } finally {await db.$disconnect()}
}
main().catch(err=>{
  console.error(process.argv[2] ? "Không thể xác nhận nhập kho. Mã lỗi: " + (err?.code ?? "kiểm tra an toàn") : err.message.slice(0,500));
  process.exitCode=1;
});
