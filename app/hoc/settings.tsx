import { useEffect, useState } from "react";
import { BellRing, Download } from "lucide-react";
import type { Copy } from "@/lib/study/backup";
import { readKept, writeKept, type DeviceState } from "@/lib/study/device";
import type { PersonalInput } from "@/lib/study/personal-store";
import { dayFormatter } from "@/lib/study/review";
import { backupDue, type Settings } from "@/lib/study/settings";
import type { Dashboard } from "@/lib/study/types";
import type { Service, Usage } from "@/lib/study/usage";
import { saveFile } from "./notebook";
import { request } from "./request";
import { useSubmit } from "./use-submit";

const stamp = (time: string) =>
  new Date(time).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

const hex = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

// Compares every part with its checksum before the copy is saved and noted as complete.
async function saveCopy() {
  const copy = await request<Copy>("?copy=1");
  for (const { path, sha256 } of copy.manifest.files)
    if ((await hex(copy.files[path] ?? "")) !== sha256)
      throw Error("Bản sao tải về không đủ. Hãy thử lại.");
  const text = JSON.stringify(copy);
  saveFile(
    `study-hub-${copy.manifest.snapshotAt.slice(0, 10)}.json`,
    text,
    "application/json",
  );
  await request("?my", {
    op: "backup",
    id: crypto.randomUUID(),
    counts: copy.manifest.counts,
    digest: await hex(text),
  });
}
function useCopy(done: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      await saveCopy();
      done();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa tạo được bản sao.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function BackupPanel({
  data,
  device,
  refresh,
}: {
  data: Dashboard;
  device: DeviceState;
  refresh: () => void;
}) {
  const { busy, error, run } = useCopy(refresh);
  return (
    <section className="sh-box">
      <h2>Bản sao dữ liệu học</h2>
      <p>
        {data.lastBackup
          ? `Lần gần nhất ${stamp(data.lastBackup)}.`
          : "Chưa có bản sao nào."}{" "}
        Tệp gồm lượt học, lộ trình, từ, ghi chú và kho bài. Không có mật khẩu hay
        phiên đăng nhập. Để sao lưu cả ảnh từ vựng và tệp thư viện, dùng lệnh export trên máy quản trị.
      </p>
      {device.waiting > 0 && (
        <p>{device.waiting} lượt chưa gửi sẽ không có trong bản sao này.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        className="sh-search"
        disabled={busy || device.offline || device.status !== "open"}
        onClick={() => void run()}
      >
        <Download size={16} /> {busy ? "Đang kiểm tra…" : "Tải bản sao"}
      </button>
      {device.status !== "open" && <p>Chỉ tải được trên máy đã tin cậy.</p>}
    </section>
  );
}

const size = (n: number) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
export function UsagePanel({ usage, refresh }: { usage: Usage; refresh: () => void }) {
  const { busy, error, send, pending } = useSubmit<PersonalInput, unknown>(refresh, "?my");
  const names: Record<Service, string> = { db: "Cơ sở dữ liệu", files: "Kho tệp" };
  return (
    <section className="sh-box sh-gap">
      <h2>Dung lượng</h2>
      <p>
        Trên 80% dừng việc phụ, từ 95% khóa ghi. Khóa chỉ mở khi bạn bấm kiểm tra
        lại. App không bao giờ tự nâng gói.
      </p>
      <ul className="sh-list sh-rows">
        {(["db", "files"] as const).map((service) => {
          const { reading, lock, level } = usage[service];
          return (
            <li key={service}>
              <span>
                <strong>{names[service]}</strong>
                <small>
                  {reading
                    ? `${size(reading.used)} trên ${size(reading.limit)} · đo lúc ${stamp(reading.at)}`
                    : "Chưa có số đo, cần khai hạn mức trong cấu hình"}
                </small>
                <small>
                  {level === "locked"
                    ? `Đang khóa ghi. ${lock?.reason}`
                    : level === "tight"
                      ? "Đang dừng việc phụ, nên sao lưu sớm"
                      : "Bình thường"}
                </small>
              </span>
              <button
                className="sh-link"
                disabled={busy}
                onClick={() =>
                  void send({ op: "usage", service, locked: level !== "locked" })
                }
              >
                {pending
                  ? "Gửi lại"
                  : level === "locked"
                    ? "Đo lại và mở"
                    : "Khóa ghi"}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function SettingsPanel({ data, refresh }: { data: Dashboard; refresh: () => void }) {
  // Kept outside the form: a save brings a new version, which starts the form afresh.
  const [saved, setSaved] = useState(false);
  return (
    <SettingsForm
      key={data.settingsVersion}
      data={data}
      refresh={refresh}
      saved={saved}
      setSaved={setSaved}
    />
  );
}
function SettingsForm({
  data,
  refresh,
  saved,
  setSaved,
}: {
  data: Dashboard;
  refresh: () => void;
  saved: boolean;
  setSaved: (saved: boolean) => void;
}) {
  const [value, setValue] = useState<Settings>(data.settings);
  const { pending, busy, error, send } = useSubmit<PersonalInput, unknown>(() => {
    setSaved(true);
    refresh();
  }, "?my");
  const change = (part: Partial<Settings>) => {
    setSaved(false);
    setValue({ ...value, ...part });
  };
  const zones = [...new Set([value.timezone, ...Intl.supportedValuesOf("timeZone")])];
  return (
    <form
      className="sh-box sh-form sh-gap"
      onSubmit={(e) => {
        e.preventDefault();
        void send({ op: "settings", baseVersion: data.settingsVersion, value });
      }}
    >
      <h2>Cài đặt học</h2>
      <fieldset className="sh-plan sh-form" disabled={busy || !!pending}>
        <div className="sh-fields">
          <label>
            Múi giờ
            <select
              className="sh-input"
              value={value.timezone}
              onChange={(e) => change({ timezone: e.target.value })}
            >
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label>
            Nhắc sao lưu
            <select
              className="sh-input"
              value={value.backupDays}
              onChange={(e) => change({ backupDays: Number(e.target.value) })}
            >
              <option value={0}>Tắt</option>
              <option value={7}>Mỗi 7 ngày</option>
              <option value={14}>Mỗi 14 ngày</option>
              <option value={30}>Mỗi 30 ngày</option>
            </select>
          </label>
          <label>
            Nhắc học khi app đang mở
            <input
              type="time"
              className="sh-input"
              value={value.studyAt ?? ""}
              onChange={(e) => change({ studyAt: e.target.value || undefined })}
            />
          </label>
        </div>
        <label>
          Mục tiêu mỗi ngày
          <select
            className="sh-input"
            value={value.dailyGoal ?? 0}
            onChange={(e) => change({ dailyGoal: Number(e.target.value) || undefined })}
          >
            <option value={0}>Không đặt</option>
            {[5, 10, 20, 30, 50].map((n) => <option key={n} value={n}>{n} mục học hoặc luyện</option>)}
          </select>
        </label>
        <p>Múi giờ quyết định lúc nào thẻ đến hạn. Đổi múi giờ không sửa lượt cũ.</p>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={value.games}
            onChange={(e) => change({ games: e.target.checked })}
          />{" "}
          Trò chơi ghép cặp và thử thách tốc độ, điểm chơi tách khỏi kết quả học
        </label>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={value.drafts}
            onChange={(e) => change({ drafts: e.target.checked })}
          />{" "}
          Trang kiểm bản nháp Markdown, không gửi cho dịch vụ nào
        </label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="sh-primary" disabled={busy}>
        {pending ? "Gửi lại" : "Lưu cài đặt"}
      </button>
      {saved && <p role="status">Đã lưu.</p>}
    </form>
  );
}

// Shown only while the app is open. Nothing runs in the background and nothing is sent.
export function Reminders({
  data,
  device,
  refresh,
  study,
}: {
  data: Dashboard;
  device: DeviceState;
  refresh: () => void;
  study: () => void;
}) {
  const open = device.status === "open";
  // undefined until this machine's own note has been read.
  const [skipped, setSkipped] = useState<string | null>();
  const [closed, setClosed] = useState("");
  const [clock, setClock] = useState("");
  const { busy, error, run } = useCopy(refresh);
  const { settings, today, timezone } = data;
  const dayOf = dayFormatter(timezone);
  useEffect(() => {
    if (!open) return;
    let current = true;
    void Promise.resolve(readKept<string>("backup-skip")).then((v) => {
      if (current) setSkipped(v ?? null);
    });
    return () => {
      current = false;
    };
  }, [open]);
  useEffect(() => {
    if (!settings.studyAt) return;
    const tick = () =>
      setClock(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: timezone,
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
      );
    const first = setTimeout(tick, 0);
    const every = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [settings.studyAt, timezone]);
  const copy =
    open &&
    !device.offline &&
    skipped !== undefined &&
    backupDue(settings, data.lastBackup, skipped ?? undefined, today, dayOf);
  const learn =
    !!settings.studyAt &&
    clock >= settings.studyAt &&
    closed !== today &&
    !data.events.some((e) => dayOf(e.at) === today);
  return (
    <>
      {copy && (
        <div className="sh-sync" role="status">
          <Download size={17} />
          <span>
            {data.lastBackup
              ? `Bản sao gần nhất từ ${stamp(data.lastBackup)}.`
              : "Chưa có bản sao dữ liệu học."}{" "}
            {error}
          </span>
          <button className="sh-link" disabled={busy} onClick={() => void run()}>
            {busy ? "Đang tạo…" : "Tải bản sao"}
          </button>
          <button
            className="sh-link"
            onClick={() => {
              setSkipped(today);
              void writeKept("backup-skip", today);
            }}
          >
            Để sau
          </button>
        </div>
      )}
      {learn && (
        <div className="sh-sync" role="status">
          <BellRing size={17} />
          <span>Đã tới giờ học bạn chọn, {settings.studyAt}.</span>
          <button className="sh-link" onClick={study}>
            Học ngay
          </button>
          <button className="sh-link" onClick={() => setClosed(today)}>
            Để sau
          </button>
        </div>
      )}
    </>
  );
}
