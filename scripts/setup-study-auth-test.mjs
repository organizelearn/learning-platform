// Only the linked, isolated test project. Never load .env or print credentials.
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { Client } from "pg";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = join(root, "build", "studyhub-web-check-01a2b721");
const project = "study-hub-test-01a2b721";
const projectId = "prj_vaPljguNtF2DcjGf3E6TakiBsP25";
const team = "team_qOy6t5uwk7MrwYmW4BTVfkT4";
const neon = join(process.env.LOCALAPPDATA, "npm-cache", "_npx", "c58b2a555394695b",
  "node_modules", "neon", "dist", "cli.js");
const vercel = join(process.env.APPDATA, "npm", "node_modules", "vercel", "dist", "vc.js");
const email = "study-test@example.test";
const folder = join(root, ".storage", "test-auth");
const protectedFile = join(folder, project + ".dpapi");
let step = "kiểm tra đích";

class SetupError extends Error {}
function check(ok, message) {
  if (!ok) throw new SetupError(message);
}
function run(program, args, input = "") {
  const r = spawnSync(program, args, {
    cwd: web, encoding: "utf8", windowsHide: true, timeout: 45000, input,
    env: { ...process.env, NEON_PROFILE: "DEFAULT", NO_COLOR: "1", VERCEL_TELEMETRY_DISABLED: "1" },
  });
  check(r.status === 0, "Lệnh không thành công, cần kiểm tra lại trạng thái.");
  return r.stdout.trim();
}
const vc = (args, input) => run(process.execPath, [vercel, ...args], input);
const envNames = () => vc(["env", "ls", "production"]);
const has = (list, key) => new RegExp("\\b" + key + "\\b").test(list);

// Only this Windows profile can unlock the test login. The Vercel session
// secret is generated separately and never saved to this file.
function getLogin() {
  const shell = join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const dpapi = (action, input) => run(shell, ["-NoProfile", "-NonInteractive", "-Command",
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; " +
    "$s=[Console]::In.ReadToEnd(); $u=[System.Text.Encoding]::UTF8; " + action], input);
  if (!existsSync(protectedFile)) {
    const plain = JSON.stringify({ owner: randomUUID(), password: randomBytes(32).toString("base64url") });
    const encrypted = dpapi("[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($u.GetBytes($s),$null,'CurrentUser'))", plain);
    check(encrypted.length > 100, "Không thể bảo vệ thông tin tài khoản thử.");
    mkdirSync(folder, { recursive: true });
    writeFileSync(protectedFile, encrypted, { flag: "wx", mode: 0o600 });
  }
  const login = JSON.parse(dpapi("$u.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($s),$null,'CurrentUser'))",
    readFileSync(protectedFile, "utf8")));
  check(/^[0-9a-f-]{36}$/.test(login.owner) && /^[A-Za-z0-9_-]{43}$/.test(login.password),
    "Thông tin đăng nhập thử không hợp lệ.");
  return login;
}

async function verifyOwner(db, login) {
  const result = await db.query('SELECT u.id,u.email,a.password,a."providerId",a."accountId" ' +
    'FROM public."user" u FULL JOIN public.account a ON u.id=a."userId"');
  const row = result.rows[0];
  check(result.rowCount === 1 && row.id === login.owner && row.email === email &&
    row.providerId === "credential" && row.accountId === row.id &&
    await verifyPassword({ hash: row.password, password: login.password }),
    "Không xác minh được chủ thử. Không thay đổi mật khẩu.");
}

async function main() {
  const link = JSON.parse(readFileSync(join(web, ".vercel", "project.json"), "utf8"));
  check(link.projectId === projectId && link.orgId === team && link.projectName === project &&
    !process.env.VERCEL_PROJECT_ID && !process.env.VERCEL_ORG_ID && !process.env.NEON_API_KEY,
    "Không khớp dự án đã duyệt.");
  check(/disableSignUp:\s*true/.test(readFileSync(join(web, "lib/auth.ts"), "utf8")) &&
    readFileSync(join(web, "lib/auth-guard.ts"), "utf8").includes("session?.user.id === owner"),
    "Chưa xác nhận giới hạn đăng nhập.");
  step = "xác minh tên miền của dự án thử";
  const { domains } = JSON.parse(vc(["api", "/v9/projects/" + projectId + "/domains?teamId=" + team]));
  const domain = domains.find(d => d.name === project + ".vercel.app" && d.verified &&
    !d.gitBranch && !d.redirect && !d.customEnvironmentId);
  check(domain, "Chưa xác nhận được tên miền mặc định. Số tên miền: " + domains.length);
  const origin = "https://" + domain.name;
  console.log("Tên miền đã xác minh trên Vercel:", origin);
  step = "kiểm tra cấu hình hiện có";
  const before = envNames();
  check(has(before, "DATABASE_URL") && has(before, "STUDY_DB_LIMIT_MB"), "Thiếu cấu hình database.");
  const keys = ["BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "STUDY_OWNER_ID"];
  const continuing = existsSync(protectedFile);
  check(continuing || !keys.some(k => has(before, k)), "Đã có cấu hình xác thực. Không ghi đè.");
  step = "kiểm tra Neon thử nghiệm";
  const url = new URL(run(process.execPath, [neon, "connection-string", "--project-id", "wild-feather-44784851"]));
  check(/^postgres(ql)?:$/.test(url.protocol) && url.pathname === "/neondb" &&
    /^ep-[a-z0-9-]+\.(?:c-\d+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(url.hostname) &&
    !url.hostname.includes("-pooler.") && (!url.port || url.port === "5432") && url.username && url.password,
    "Sai kết nối Neon.");
  url.search = "?sslmode=verify-full";
  const db = new Client({ connectionString: url.href, connectionTimeoutMillis: 15000 });
  try {
    await db.connect();
    const { rows: [state] } = await db.query(`
      SELECT (SELECT count(*)::int FROM public."user") AS users,
        (SELECT count(*)::int FROM public.account) AS accounts,
        (SELECT count(*)::int FROM public."StudyEvent") AS events,
        has_table_privilege('study_test_web','public."user"','INSERT,UPDATE,DELETE') AS can_edit_users,
        has_table_privilege('study_test_web','public.account','INSERT,UPDATE,DELETE') AS can_edit_auth
    `);
    check(!state.can_edit_users && !state.can_edit_auth && state.events === 0,
      "Quyền hoặc dữ liệu thử không phù hợp.");
    check((state.users === 0 && state.accounts === 0) ||
      (continuing && state.users === 1 && state.accounts === 1), "Kho đã có tài khoản khác.");
    step = "bảo vệ mật khẩu thử bằng Windows DPAPI";
    const login = getLogin();
    step = "tạo và xác minh tài khoản chủ thử";
    if (!state.users) {
      const hash = await hashPassword(login.password);
      await db.query("BEGIN");
      await db.query('LOCK TABLE public."user", public.account IN SHARE ROW EXCLUSIVE MODE');
      check(!(await db.query('SELECT 1 FROM public."user" UNION ALL SELECT 1 FROM public.account')).rowCount,
        "Đã có tài khoản mới. Không ghi đè.");
      await db.query('INSERT INTO public."user" (id,name,email,"emailVerified","updatedAt") VALUES ($1,$2,$3,true,now())',
        [login.owner, "Study Hub Test", email]);
      await db.query('INSERT INTO public.account (id,"userId","accountId","providerId",password,"updatedAt") VALUES ($1,$2,$2,$3,$4,now())',
        [randomUUID(), login.owner, "credential", hash]);
      await verifyOwner(db, login);
      await db.query("COMMIT");
    }
    await verifyOwner(db, login);
    console.log("Đã xác minh đúng một tài khoản thử, 0 lượt học. Vai trò web không thể tạo tài khoản.");
    for (const key of keys) {
      if (has(before, key)) continue;
      step = "lưu " + key;
      const value = key === "STUDY_OWNER_ID" ? login.owner :
        key === "BETTER_AUTH_URL" ? origin : randomBytes(48).toString("base64url");
      const output = vc(["env", "add", key, "--environment", "production", "--yes"], value);
      check(!/error|failed/i.test(output), "Kiểm tra lại kết quả trên Vercel.");
      console.log("Đã gửi", key);
    }
    step = "xác minh cấu hình Vercel";
    const after = envNames();
    check(keys.every(k => has(after, k)), "Thiếu biến xác thực.");
    console.log("Đã xác nhận đủ ba biến xác thực trong môi trường production của dự án thử.");
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error(step, error instanceof SetupError ? error.message : "Lỗi " +
    (/^[0-9A-Z_]+$/.test(error.code ?? "") ? error.code : "khi xử lý"));
  process.exitCode = 1;
});
