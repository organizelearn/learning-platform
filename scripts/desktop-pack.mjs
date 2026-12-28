import { copyFile, cp, mkdir, readdir, rename } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

if (process.platform !== "win32") throw Error("Hãy đóng gói trên Windows.");
const installer = process.argv.includes("--installer");
if (installer && process.arch !== "x64") throw Error("Bộ cài này cần Node.js Windows x64.");
// Electron no longer downloads itself on npm ci. Its own script fetches the pinned version
// and checks it against the checksums in the package. It does nothing when already there.
execFileSync(process.execPath, ["install.js"], { cwd: "desktop/node_modules/electron", stdio: "inherit" });
execFileSync(process.execPath, ["scripts/desktop-ui.mjs"], { stdio: "inherit" });
const dir = join("build", "StudyHub-" + Date.now());
const target = join(dir, "resources", "app");
await cp("desktop/node_modules/electron/dist", dir, {
  recursive: true,
  filter: (src) => !src.endsWith("default_app.asar"),
});
await rename(join(dir, "electron.exe"), join(dir, "StudyHub.exe"));
await mkdir(target, { recursive: true });
const own = (await readdir("desktop")).filter((name) => /\.(mjs|cjs|js|css|html)$/.test(name));
for (const name of [...own, "package.json"]) await copyFile(join("desktop", name), join(target, name));
await cp("desktop/dist", join(target, "dist"), { recursive: true });
await copyFile("public/study-192.png", join(target, "study-192.png"));
await copyFile("desktop/README.md", join(dir, "README.md"));
if (installer) {
  const { buildInstaller } = await import("./desktop-installer.mjs");
  await buildInstaller(dir);
} else {
// The tar that comes with Windows writes ZIP. The one in Git Bash would write a tar under that name.
  execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-a", "-cf", dir + ".zip", "-C", dir, "."]);
  console.log(dir + ".zip");
}
