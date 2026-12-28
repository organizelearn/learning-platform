import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";

// The server a new install points at. Saved settings of an existing profile still win.
const server = process.env.STUDY_SERVER ?? "https://study-hub-test-01a2b721.vercel.app";
const windows = process.env.SystemRoot ?? "C:\\Windows";
// Every Windows 10 and 11 carries this compiler, so the installer needs no extra tool.
const csc = join(windows, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe");
const tar = join(windows, "System32", "tar.exe");
const manifest = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <assemblyIdentity version="1.0.0.0" name="StudyHub.Setup"/>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v2">
    <security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security>
  </trustInfo>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application><supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/></application>
  </compatibility>
</assembly>
`;

// An ICO of PNG images, which Windows reads since Vista.
async function icon(png) {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = await Promise.all(sizes.map((size) => sharp(png).resize(size, size).png().toBuffer()));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size % 256, at);
    head.writeUInt8(size % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(images[i].length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += images[i].length;
  });
  return Buffer.concat([head, ...images]);
}

export async function buildInstaller(dir) {
  const { version } = JSON.parse(await readFile("desktop/package.json", "utf8"));
  const own = join(dir, "resources", "app", "package.json");
  await writeFile(own, JSON.stringify({ ...JSON.parse(await readFile(own, "utf8")), studyServer: server }, null, 2) + "\n");
  const work = await mkdtemp(join(tmpdir(), "studyhub-setup-"));
  try {
    const ico = join(dir, "StudyHub.ico");
    await writeFile(ico, await icon("public/study-512.png"));
    const source = join(work, "setup.cs");
    await writeFile(source, (await readFile("scripts/desktop-installer.cs", "utf8")).replaceAll("__VERSION__", version));
    await writeFile(join(work, "app.manifest"), manifest);
    const compile = (out, extra) =>
      execFileSync(
        csc,
        [
          "/nologo", "/target:winexe", "/platform:x64", "/optimize+", "/codepage:65001",
          `/win32icon:${ico}`, `/win32manifest:${join(work, "app.manifest")}`,
          "/r:System.IO.Compression.dll", "/r:System.Windows.Forms.dll", "/r:System.Drawing.dll",
          `/out:${out}`, ...extra, source,
        ],
        { stdio: "inherit" },
      );
    compile(join(dir, "Uninstall.exe"), ["/define:UNINSTALLER"]);
    const payload = join(work, "payload.zip");
    execFileSync(tar, ["-a", "-cf", payload, "-C", dir, "."]);
    const out = resolve("build", `StudyHub-Setup-${version}-x64.exe`);
    compile(out, [`/resource:${payload},payload`]);
    const sum = createHash("sha256").update(await readFile(out)).digest("hex");
    console.log(out);
    console.log("SHA-256", sum);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
