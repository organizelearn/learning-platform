import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { CloudOff, Download, Lock, MonitorSmartphone, Trash2 } from "lucide-react";
import {
  listSessionsAction,
  revokeSessionAction,
  trustAction,
  type SessionInfo,
} from "@/app/actions/auth";
import {
  discard,
  dropLessons,
  forget,
  getDevice,
  initialDevice,
  keepLessons,
  keepShell,
  lock,
  readKept,
  subscribe,
  suggestPack,
  sync,
  trust,
  unlock,
  type DeviceState,
} from "@/lib/study/device";
import type { Dashboard, Lesson } from "@/lib/study/types";
import { request } from "./request";
import { BackupPanel, SettingsPanel, UsagePanel } from "./settings";

export const useDevice = () =>
  useSyncExternalStore(subscribe, getDevice, () => initialDevice);

export const kindNames = {
  complete: "Đã học",
  quiz: "Trắc nghiệm",
  typing: "Gõ trong bài",
  recall: "Ôn thẻ",
  practice: "Phiên gõ",
  passage: "Câu và đoạn",
  lab: "Thực hành",
};
export const stamp = (time: string) =>
  new Date(time).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  });
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Không thực hiện được.";

// Runs one action at a time and shows why it failed.
function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function LockScreen({
  device,
  owner,
  opened,
  removed,
}: {
  device: DeviceState;
  // The signed-in owner, unknown without a network.
  owner: () => Promise<string | undefined>;
  opened: () => void;
  removed: () => void;
}) {
  const { busy, error, run } = useTask();
  const [removing, setRemoving] = useState(false);
  return (
    <section className="sh-box sh-lock">
      <Lock size={26} />
      <h1>Gói học đang khóa</h1>
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const code = String(new FormData(e.currentTarget).get("code"));
          void run(async () => {
            await unlock(code, await owner());
            opened();
          });
        }}
      >
        <label>
          Mã mở của máy này
          <input
            name="code"
            type="password"
            autoComplete="off"
            className="sh-input"
            autoFocus
            required
          />
        </label>
        <button className="sh-primary" disabled={busy}>
          {busy ? "Đang mở…" : "Mở khóa"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {removing ? (
        <div role="alert">
          <p>
            Xóa gói khỏi máy này
            {device.waiting > 0 &&
              ` và mất ${device.waiting} lượt chưa gửi`}
            ? Dữ liệu đã đồng bộ vẫn còn trên máy chủ.
          </p>
          <div className="sh-start">
            <button
              className="sh-search"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await forget();
                  removed();
                })
              }
            >
              <Trash2 size={15} /> Xóa gói
            </button>
            <button className="sh-link" onClick={() => setRemoving(false)}>
              Giữ lại
            </button>
          </div>
        </div>
      ) : (
        <button className="sh-link" onClick={() => setRemoving(true)}>
          Quên mã mở
        </button>
      )}
    </section>
  );
}

export function SyncBar({ device }: { device: DeviceState }) {
  if (device.status !== "open" || (!device.offline && !device.ops.length))
    return null;
  const waiting = device.ops.filter((o) => o.state !== "blocked").length;
  const blocked = device.ops.length - waiting;
  return (
    <div className="sh-sync" role="status">
      <CloudOff size={17} />
      <span>
        {device.offline &&
          `Đang mất mạng, dùng gói lưu lúc ${device.syncedAt ? stamp(device.syncedAt) : "chưa rõ"}. `}
        {waiting > 0 && `${waiting} lượt chờ gửi. `}
        {blocked > 0 && `${blocked} lượt cần xem lại trong Cài đặt, phần Thiết bị. `}
        {device.stopped}
      </span>
      {waiting > 0 && (
        <button
          className="sh-link"
          disabled={device.syncing}
          onClick={() => void sync(true)}
        >
          {device.syncing ? "Đang gửi…" : "Gửi ngay"}
        </button>
      )}
    </div>
  );
}

function Sessions() {
  const [rows, setRows] = useState<SessionInfo[]>();
  const { busy, error, run } = useTask();
  useEffect(() => {
    listSessionsAction().then(setRows, () => setRows([]));
  }, []);
  return (
    <>
      <div className="sh-section">
        <h2>Phiên đăng nhập</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      <ul className="sh-list sh-rows">
        {rows?.map((s) => (
          <li key={s.id}>
            <span>
              <strong>
                {s.current ? "Máy này" : s.agent.slice(0, 70) || "Không rõ máy"}
              </strong>
              <small>Dùng gần nhất {stamp(s.seenAt)}</small>
            </span>
            {!s.current && (
              <button
                className="sh-link"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await revokeSessionAction(s.id);
                    setRows(await listSessionsAction());
                  })
                }
              >
                Thu hồi
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Trust({ data }: { data: Dashboard }) {
  const { busy, error, run } = useTask();
  return (
    <form
      className="sh-box sh-form"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const code = String(form.get("code"));
        void run(async () => {
          if (code !== form.get("again")) throw Error("Hai mã mở không khớp.");
          if (!data.demo) {
            const { error, old } = await trustAction(
              String(form.get("password")),
            );
            if (error) throw Error(error);
            if (old) await revokeSessionAction(old);
          }
          await trust(data, code);
        });
      }}
    >
      <h2>Tin cậy máy này</h2>
      <p>
        Chỉ bật trên máy riêng. Bài tải về được mã hóa bằng mã mở và tự khóa sau
        15 phút không dùng. Mã mở không lưu ở đâu cả, quên mã thì phải xóa gói.
      </p>
      {!data.demo && (
        <label>
          Mật khẩu đăng nhập
          <input
            name="password"
            type="password"
            className="sh-input"
            autoComplete="current-password"
            required
          />
        </label>
      )}
      <div className="sh-fields">
        <label>
          Mã mở mới (từ 8 ký tự)
          <input
            name="code"
            type="password"
            className="sh-input"
            autoComplete="off"
            minLength={8}
            required
          />
        </label>
        <label>
          Nhập lại mã mở
          <input
            name="again"
            type="password"
            className="sh-input"
            autoComplete="off"
            minLength={8}
            required
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="sh-primary" disabled={busy}>
        {busy ? "Đang tạo khóa…" : "Tin cậy máy này"}
      </button>
    </form>
  );
}

function Pack({ data, device }: { data: Dashboard; device: DeviceState }) {
  const groups = [
    ...new Set(data.items.map((i) => i.track + " " + i.level)),
  ];
  const [scope, setScope] = useState(
    data.plan?.plan.steps.length ? "plan" : groups[0],
  );
  const [count, setCount] = useState(20);
  const [progress, setProgress] = useState("");
  const { busy, error, run } = useTask();
  const download = () =>
    run(async () => {
      setProgress("Đang lưu ứng dụng…");
      if (!(await keepShell()))
        throw Error("Chưa lưu được ứng dụng để mở khi mất mạng. Hãy thử lại.");
      const items = suggestPack(data, scope, count);
      const lessons: Lesson[] = [];
      for (let i = 0; i < items.length; i += 6) {
        setProgress(`Đang tải ${i}/${items.length} bài…`);
        lessons.push(
          ...(await Promise.all(
            items
              .slice(i, i + 6)
              .map(async (item) =>
                (
                  await request<{ lesson: Lesson }>(
                    "?topic=" + encodeURIComponent(item.id),
                  )
                ).lesson,
              ),
          )),
        );
      }
      await keepLessons(lessons, (n) =>
        setProgress(`Đang mã hóa ${n}/${lessons.length} bài…`),
      );
      setProgress(`Đã sẵn sàng dùng khi mất mạng, ${lessons.length} bài.`);
    });
  return (
    <section className="sh-box">
      <h2>Gói học khi mất mạng</h2>
      <p>
        {device.lessons} bài trên máy
        {device.syncedAt && ` · cập nhật ${stamp(device.syncedAt)}`}. Đáp án trắc
        nghiệm không nằm trong gói, máy chủ chấm khi có mạng.
      </p>
      <div className="sh-fields">
        <label>
          Phần muốn tải
          <select
            className="sh-input"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            {data.plan && <option value="plan">Lộ trình của tôi</option>}
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Số bài tối đa
          <input
            type="number"
            className="sh-input"
            min={1}
            max={60}
            value={count}
            onChange={(e) =>
              setCount(Math.min(60, Math.max(1, Number(e.target.value) || 1)))
            }
          />
        </label>
      </div>
      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        <button
          className="sh-primary"
          disabled={busy || device.offline}
          onClick={download}
        >
          <Download size={16} /> Tải về máy
        </button>
        {device.lessons > 0 && (
          <button
            className="sh-link"
            disabled={busy}
            onClick={() => run(dropLessons)}
          >
            Xóa bài đã tải
          </button>
        )}
      </div>
    </section>
  );
}

function Queue({ data, device }: { data: Dashboard; device: DeviceState }) {
  const [asking, setAsking] = useState("");
  const { busy, error, run } = useTask();
  if (!device.ops.length) return null;
  const title = (id: string) =>
    data.items.find((i) => i.id === id)?.title ?? id;
  return (
    <>
      <div className="sh-section">
        <h2>Lượt chưa gửi</h2>
        <button
          onClick={() =>
            run(async () => {
              const copy = {
                app: "StudyHub",
                kind: "unsent",
                exportedAt: new Date().toISOString(),
                answers: device.ops,
                draft: await readKept("draft"),
                draftBefore: await readKept("draft-before"),
              };
              const link = document.createElement("a");
              link.href = URL.createObjectURL(
                new Blob([JSON.stringify(copy, null, 2)], {
                  type: "application/json",
                }),
              );
              link.download = "study-hub-chua-gui.json";
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
            })
          }
        >
          <Download size={16} /> Lưu bản sao
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <ul className="sh-list sh-rows">
        {device.ops.map((op) => (
          <li key={op.id}>
            <span>
              <strong>{title(op.body.topicId)}</strong>
              <small>
                {kindNames[op.body.kind]}
                {op.body.kind !== "recall" &&
                  op.body.response &&
                  ` “${op.body.response}”`}{" "}
                · {op.body.occurredAt && stamp(op.body.occurredAt)} ·{" "}
                {op.state === "blocked" ? "Bị từ chối: " : "Đang chờ. "}
                {op.error}
              </small>
            </span>
            {op.state === "blocked" &&
              (asking === op.id ? (
                <button
                  className="sh-link"
                  disabled={busy}
                  onClick={() => run(() => discard(op.id))}
                >
                  Bấm lần nữa để bỏ hẳn
                </button>
              ) : (
                <button className="sh-link" onClick={() => setAsking(op.id)}>
                  Bỏ lượt này
                </button>
              ))}
          </li>
        ))}
      </ul>
    </>
  );
}

export function DevicePanel({
  data,
  device,
  refresh,
  hideSettings,
}: {
  data: Dashboard;
  device: DeviceState;
  refresh: () => void;
  // The learning settings have a tab of their own.
  hideSettings?: boolean;
}) {
  const { busy, error, run } = useTask();
  const [removing, setRemoving] = useState(false);
  const mine = device.owner === data.owner;
  return (
    <>
      <div className="sh-heading">
        <h1>Thiết bị</h1>
        <small className="sh-finished">
          <MonitorSmartphone size={15} />{" "}
          {device.status === "open" ? "Máy tin cậy" : "Máy chưa tin cậy"}
        </small>
      </div>
      {device.status === "none" && <Trust data={data} />}
      {device.status === "locked" && !mine && (
        <p>
          Máy này còn gói đã mã hóa của một tài khoản khác. Gói đó không được mở
          và không được gửi từ tài khoản này.
        </p>
      )}
      {device.status === "open" && (
        <>
          <Queue data={data} device={device} />
          <Pack data={data} device={device} />
        </>
      )}
      {device.status !== "none" && (
        <div className="sh-start">
          {device.status === "open" && (
            <button className="sh-search" onClick={lock}>
              <Lock size={15} /> Khóa ngay
            </button>
          )}
          {removing ? (
            <button
              className="sh-link"
              disabled={busy}
              onClick={() => run(forget)}
            >
              {device.waiting
                ? `Bỏ ${device.waiting} lượt chưa gửi và xóa gói`
                : "Bấm lần nữa để xóa gói"}
            </button>
          ) : (
            <button className="sh-link" onClick={() => setRemoving(true)}>
              <Trash2 size={14} /> Bỏ tin cậy máy này
            </button>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!device.offline && (
        <>
          {!hideSettings && <SettingsPanel data={data} refresh={refresh} />}
          <div className="sh-gap">
            <BackupPanel data={data} device={device} refresh={refresh} />
          </div>
          {data.usage && <UsagePanel usage={data.usage} refresh={refresh} />}
        </>
      )}
      {!data.demo && !device.offline && <Sessions />}
    </>
  );
}
