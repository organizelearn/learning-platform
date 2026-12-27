// Change only the address read by the Windows Study Hub launcher at startup.
import { copyFileSync, constants, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { cleanAddress } from "../desktop/helper.mjs";

const target = "https://study-hub-test-01a2b721.vercel.app";
const file = join(process.env.APPDATA, "study-hub-helper", "helper.json");
const original = readFileSync(file, "utf8");
const settings = JSON.parse(original);
if (cleanAddress(settings.address) === target) {
  console.log("Desktop already connected.");
} else {
  if (settings.address !== "http://127.0.0.1:3147") throw Error("Address changed, keeping settings.");
  const probe = await fetch(target + "/api/study", { redirect:"manual",signal:AbortSignal.timeout(20000) });
  if (probe.status !== 401 || !probe.headers.get("content-type")?.includes("application/json"))
    throw Error("Study Hub endpoint unavailable.");
  const id = randomUUID();
  const backup = file + "." + id + ".bak";
  const tmp = file + "." + id + ".tmp";
  copyFileSync(file, backup, constants.COPYFILE_EXCL);
  writeFileSync(tmp, JSON.stringify({...settings, address:target},null,1), {flag:"wx"});
  if (readFileSync(file,"utf8") !== original || readFileSync(backup,"utf8") !== original)
    throw Error("Settings changed, stopped.");
  renameSync(tmp,file);
  if (JSON.parse(readFileSync(file,"utf8")).address !== target) throw Error("Verification failed.");
  console.log("Verified:", target, "Backup:",backup);
}
