// One-time bootstrap for the isolated Study Hub test deployment. No dotenv
// fallback, no passwords in command arguments, no overwrite on subsequent runs.
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { Client } from "pg";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = join(root, "build", "studyhub-web-check-01a2b721");
const project = "study-hub-test-01a2b721";
const neonId = "wild-feather-44784851";
const role = "study_test_web";
const neonCli = join(process.env.LOCALAPPDATA, "npm-cache", "_npx",
  "c58b2a555394695b", "node_modules", "neon", "dist", "cli.js");
const vercelCli = join(process.env.APPDATA, "npm", "node_modules", "vercel", "dist", "vc.js");
let step = "kiểm tra dự án";

function check(condition, reason) {
  if (!condition) throw Error(reason);
}

function cli(file, args, input = "") {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd: web, input, encoding: "utf8", timeout: 45000, windowsHide: true,
    env: { ...process.env, NEON_PROFILE: "DEFAULT", NO_COLOR: "1", VERCEL_TELEMETRY_DISABLED: "1" },
  });
  // The connection command returns credentials, so never forward raw output.
  check(result.status === 0, "CLI không thành công. Kiểm tra trạng thái trước khi thử lại.");
  return result.stdout.trim();
}

const grants = `
  GRANT CONNECT ON DATABASE neondb TO study_test_web;
  GRANT USAGE ON SCHEMA public TO study_test_web;
  GRANT SELECT ON public."user", public."account", public."StudyPointer",
    public."Item", public."Tag", public."ItemTag", public."Collection",
    public."CollectionItem", public."Note", public."Board" TO study_test_web;
  GRANT SELECT, INSERT ON public."StudyDoc", public."StudyEvent",
    public."StudyEdition" TO study_test_web;
  GRANT SELECT, INSERT, UPDATE, DELETE ON public."session", public."rateLimit"
    TO study_test_web;
`;

async function verify(client) {
  const { rows: [p] } = await client.query(`
    SELECT current_user = 'study_test_web' AS correct_role,
      NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AND NOT pg_has_role(current_user, 'neon_superuser', 'MEMBER') AS restricted,
      NOT has_database_privilege(current_database(), 'CREATE')
      AND NOT has_schema_privilege('public', 'CREATE') AS no_ddl,
      NOT has_table_privilege('public._prisma_migrations', 'SELECT,INSERT,UPDATE,DELETE') AS no_migrations,
      NOT has_table_privilege('public."StudyEvent"', 'DELETE,UPDATE,TRUNCATE') AS append_only,
      NOT has_table_privilege('public."user"', 'INSERT,UPDATE,DELETE') AS no_signup,
      has_table_privilege('public."StudyEvent"', 'INSERT') AS can_review,
      has_table_privilege('public."session"', 'INSERT') AS can_login
    FROM pg_roles WHERE rolname = current_user
  `);
  for (const [name, ok] of Object.entries(p)) check(ok, "Sai quyền: " + name);
  const id = randomUUID();
  await client.query("BEGIN");
  try {
    await client.query(`INSERT INTO public."StudyDoc" ("ownerId",key,version,id,doc)
      VALUES ($1,'probe',1,$1,'{}')`, [id]);
    const result = await client.query('SELECT 1 FROM public."StudyDoc" WHERE id=$1', [id]);
    check(result.rowCount === 1, "Không đọc được bản ghi thử.");
  } finally {
    await client.query("ROLLBACK");
  }
  check((await client.query('SELECT 1 FROM public."StudyDoc" WHERE id=$1', [id])).rowCount === 0,
    "Chưa xác nhận hoàn tác.");
}

async function main() {
  const linked = JSON.parse(readFileSync(join(web, ".vercel", "project.json"), "utf8"));
  check(linked.projectName === project && linked.projectId === "prj_vaPljguNtF2DcjGf3E6TakiBsP25"
    && linked.orgId === "team_qOy6t5uwk7MrwYmW4BTVfkT4", "Sai dự án Vercel.");
  check(!process.env.VERCEL_PROJECT_ID && !process.env.VERCEL_ORG_ID &&
    !process.env.NEON_API_KEY, "Có cấu hình ưu tiên khác với tài khoản đã xác minh.");
  step = "kiểm tra biến môi trường Vercel";
  const envList = () => cli(vercelCli, ["env", "ls", "production"]);
  const before = envList();
  check(/\bSTUDY_DB_LIMIT_MB\b/.test(before), "Không nhận diện được cấu hình thử nghiệm.");
  check(!/\bDATABASE_URL\b/.test(before), "DATABASE_URL đã tồn tại. Không ghi đè.");

  step = "kết nối Neon thử nghiệm";
  const direct = new URL(cli(neonCli, ["connection-string", "--project-id", neonId]));
  check(/^postgres(ql)?:$/.test(direct.protocol), "Không phải địa chỉ PostgreSQL.");
  check(direct.pathname === "/neondb", "Sai tên database.");
  check(direct.username && direct.password, "Thiếu tên hoặc mật khẩu.");
  check(!direct.hostname.includes("-pooler."), "Đã nhận địa chỉ pooler thay vì kết nối trực tiếp.");
  // Neon may insert a cell label between the endpoint and the AWS region.
  check(/^ep-[a-z0-9-]+\.(?:c-\d+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(direct.hostname)
    && (!direct.port || direct.port === "5432"), "Sai vùng hoặc tên miền của máy chủ Neon.");
  direct.search = "?sslmode=verify-full";
  const pooled = new URL(direct);
  pooled.hostname = direct.hostname.replace(".", "-pooler.");
  pooled.username = role;
  pooled.password = randomBytes(36).toString("base64url");
  const connect = (url) => new Client({ connectionString: url.href, connectionTimeoutMillis: 15000 });
  const admin = connect(direct);
  try {
    await admin.connect();
    step = "kiểm tra quyền và cấu trúc";
    const applied = await admin.query('SELECT 1 FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL');
    check(applied.rowCount === 3, "Không khớp ba migration của bản thử.");
    check(!(await admin.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role])).rowCount,
      "Vai trò đã tồn tại. Không thay mật khẩu.");
    step = "tạo vai trò PostgreSQL";
    await admin.query("BEGIN");
    await admin.query("SET LOCAL password_encryption = 'scram-sha-256'");
    await admin.query("CREATE ROLE study_test_web LOGIN NOCREATEDB NOCREATEROLE PASSWORD " +
      admin.escapeLiteral(pooled.password));
    await admin.query(grants);
    step = "kiểm tra quyền trước khi lưu";
    const audit = await admin.query(`SELECT
      NOT has_schema_privilege('study_test_web','public','CREATE') AS limited,
      has_table_privilege('study_test_web','public."StudyDoc"','INSERT') AS writable`);
    check(audit.rows[0].limited && audit.rows[0].writable, "Quyền chưa phù hợp.");
    step = "lưu DATABASE_URL vào Vercel";
    cli(vercelCli, ["env", "add", "DATABASE_URL", "--environment", "production", "--yes"], pooled.href);
    // Never rotate or overwrite an existing secret on a retry.
    step = "xác nhận vai trò";
    await admin.query("COMMIT");
    console.log("Đã tạo vai trò study_test_web và gửi DATABASE_URL vào dự án thử nghiệm.");
  } finally {
    await admin.end();
  }
  step = "xác minh biến đã lưu";
  check(/\bDATABASE_URL\b/.test(envList()), "Không tìm thấy DATABASE_URL.");
  step = "kiểm tra kết nối qua pooler";
  for (let attempt = 0; attempt < 3; attempt++) {
    const client = connect(pooled);
    try {
      await client.connect();
      step = "kiểm tra quyền bằng tài khoản web";
      await verify(client);
      console.log("Đã kiểm tra quyền, ghi và đọc qua pooler, hoàn tác thành công.");
      return;
    } catch (error) {
      if (attempt === 2 || error.code !== "28P01") throw error;
      await sleep(1500);
    } finally {
      await client.end();
    }
  }
}

main().catch((error) => {
  // Never include CLI output, SQL or connection details in the diagnostic.
  const code = /^[A-Z0-9_]+$/.test(error.code ?? "") ? error.code : "";
  const reason = error.message.startsWith("Sai quyền: ") || error.stack?.split("\n")[1]?.includes("at check (")
    ? error.message : "Không hoàn thành.";
  console.error(step, code, reason);
  process.exitCode = 1;
});
