import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { primaryEmail, studyGoogle } from "../lib/study-google";

test("Google sign-in shares one owner, rejects aliases, bad claims, cross-site requests and missing cookies", async () => {
  const origin="http://localhost:3100";
  const clientId="123456-test.apps.googleusercontent.com";
  process.env.GOOGLE_CLIENT_ID=clientId;
  process.env.STUDY_OWNER_ID="same-owner";
  const db = {user:[{id:"same-owner",name:"Owner",email:primaryEmail,emailVerified:true,createdAt:new Date(),updatedAt:new Date()}],
    account:[],session:[],verification:[]};
  const auth=betterAuth({
    baseURL:origin,secret:randomBytes(48).toString("hex"),database:memoryAdapter(db),
    rateLimit:{enabled:false},
    plugins:[studyGoogle(async ({token,audience,nonce})=>{
      assert.equal(audience,clientId);
      assert.ok(nonce);
      if (token==="invalid") return null;
      return {aud:clientId,email_verified:true,sub:"google-user",exp:Date.now()/1000+120,nonce,...JSON.parse(token)};
    })],
  });
  const post=(path:string,body:object,cookie="",from=origin)=>auth.handler(
    new Request(origin+"/api/auth/study-google/"+path,{method:"POST",
      headers:{origin:from,"content-type":"application/json",cookie},body:JSON.stringify(body)}));
  assert.equal((await post("challenge",{},"","https://other.invalid")).status,403);
  assert.equal((await post("login",{credential:"invalid"})).status,401);
  async function login(claims:object|string) {
    const res=await post("challenge",{});
    assert.equal(res.status,200);
    const cookie=res.headers.get("set-cookie")!.split(";")[0];
    return post("login",{credential:typeof claims==="string"?claims:JSON.stringify(claims)},cookie);
  }
  for (const wrong of ["invalid",{email:"unlisted@gmail.com"},{email:"nhatphanhk102+other@gmail.com"},
    {email:primaryEmail,email_verified:false},{email:primaryEmail,email_verified:"true"},
    {email:primaryEmail,aud:"untrusted"},{email:primaryEmail,azp:"another-client"},
    {email:primaryEmail,sub:""},{email:primaryEmail,nonce:"wrong"},{email:primaryEmail,exp:0}]) {
    assert.equal((await login(wrong)).status,401);
  }
  assert.equal(db.session.length,0);
  for(const email of ["Nhatphanhk102@gmail.com","nhatph102.work@gmail.com","nhatph.hk@gmail.com"]){
    const response=await login({email});
    assert.equal(response.status,200);
    const cookie=response.headers.getSetCookie().map(c=>c.split(";")[0]).join("; ");
    const session=await auth.api.getSession({headers:new Headers({cookie})});
    assert.equal(session?.user.id,"same-owner");
  }
  assert.equal(db.user.length,1);
  assert.equal(db.account.length,0);
  assert.equal(db.session.length,3);
  delete process.env.GOOGLE_CLIENT_ID;
  assert.equal((await post("challenge",{})).status,404);
});
