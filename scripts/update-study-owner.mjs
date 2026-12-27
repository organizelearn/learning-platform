import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { Client } from "pg";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

const primary = "nhatphanhk102@gmail.com";
const previous = "study-test@example.test";
function check(value) { if (!value) throw Error("Guard failed"); }
async function main() {
  check(!process.env.NEON_API_KEY && process.stdin.isTTY);
  const input = createInterface({input:process.stdin,output:new Writable({
    write(_chunk,_encoding,done) { done(); }
  }),terminal:true});
  console.log("Waiting for hidden input");
  const password = await input.question("");
  input.close();
  check(password.length >= 12 && password.length <= 128);
  const hash = await hashPassword(password);
  const cli=join(process.env.LOCALAPPDATA, "npm-cache","_npx","c58b2a555394695b","node_modules","neon","dist","cli.js");
  const result=execFileSync(process.execPath,[cli,"connection-string","--project-id","wild-feather-44784851"],{
    env:{...process.env,NEON_PROFILE:"DEFAULT"},encoding:"utf8",windowsHide:true,stdio:["ignore","pipe","pipe"],timeout:45000});
  const url=new URL(result.trim());
  check(/^postgres(ql)?:$/.test(url.protocol) && url.pathname==="/neondb" &&
    /^ep-[a-z0-9-]+\.(?:c-\d+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(url.hostname) &&
    !url.hostname.includes("-pooler.") && (!url.port || url.port==="5432") && url.username && url.password);
  url.search="?sslmode=verify-full";
  const db = new Client({ connectionString:url.href,connectionTimeoutMillis:15000 });
  try {
    await db.connect();
    await db.query("BEGIN");
    await db.query("SET LOCAL lock_timeout = '5s'");
    await db.query('LOCK TABLE public."user", public.account IN SHARE ROW EXCLUSIVE MODE');
    const { rows } = await db.query(`SELECT u.id,u.email,a.password,a."accountId",a."providerId"
      FROM public."user" u FULL JOIN public.account a ON a."userId"=u.id`);
    const [owner]=rows;
    check(rows.length===1 && owner.id && owner.id===owner.accountId && owner.providerId==="credential");
    const data=await db.query("SELECT count(*)::int n FROM study_kb.documents WHERE batch='2a7b087aca682ccab7911f67'");
    check(data.rows[0].n===4092);
    if(owner.email===previous){
      check((await db.query('UPDATE public."user" SET email=$1,name=$2,"updatedAt"=now() WHERE id=$3',[primary,"Study Hub",owner.id])).rowCount===1);
      check((await db.query('UPDATE public.account SET password=$1,"updatedAt"=now() WHERE "userId"=$2',[hash,owner.id])).rowCount===1);
      await db.query('DELETE FROM public.session WHERE "userId"=$1',[owner.id]);
    }
    const {rows:[after]}=await db.query(`SELECT u.id,a.password FROM public."user" u JOIN public.account a ON a."userId"=u.id WHERE u.email=$1`,[primary]);
    check(after.id===owner.id && await verifyPassword({hash:after.password,password}));
    await db.query("COMMIT");
    console.log("Owner verified, ID preserved, 4092 references.");
  } catch (e) {
    await db.query("ROLLBACK").catch(()=>{});
    throw e;
  } finally { await db.end(); }
}
main().catch(e=>{console.error("Owner update failed",e.code??"validation");process.exitCode=1});
