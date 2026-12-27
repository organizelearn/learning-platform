import { strict as assert } from "node:assert";
import { startDatabase } from "../tests/account/database";
import { createClient } from "../lib/db";
import { snapshot, publishSnapshot } from "./knowledge-snapshot";
async function test(){
  const s=snapshot();
  const db=createClient(await startDatabase());
  const owner="kb-local-test";
  try{
    await db.user.create({data:{id:owner,email:"owner@example.test",name:owner,emailVerified:true}});
    assert.equal(await publishSnapshot(db,owner,s),"published");
    assert.equal(await publishSnapshot(db,owner,s),"known");
    assert.equal(await db.studyDoc.count(),1);
    assert.equal(await db.studyEvent.count(),0);
    const rows=await db.$queryRaw<{path:string,body:string}[]>`SELECT path,body FROM study_kb.documents`;
    const data=new Map(rows.map(r=>[r.path,r.body]));
    assert.equal(data.size,s.docs.length);
    for (const d of s.docs) if(data.get(d.path)!==d.body) throw Error(d.path);
    console.log("Verified:",data.size,s.preview.records.length,s.batch);
  }finally{await db.$disconnect()}
}
test().then(()=>process.exit(0),e=>{console.error(e.message.slice(0,460));process.exit(1)});
