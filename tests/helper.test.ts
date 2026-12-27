import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSettings, createHelper, defaults, describeServer, lookupUrl } from "../desktop/helper.mjs";

function start(settings: object = {}, busy: string[] = []) {
  const log: string[] = [];
  const keys = new Map<string, () => void>();
  const system = {
    readClipboard: () => (log.push("read"), "  make   up for \nsecond line"),
    register: (k: string, run: () => void) => {
      if (busy.includes(k)) return false;
      keys.set(k, run);
      return true;
    },
    unregister: (k: string) => void keys.delete(k),
    show: (t: string) => log.push("show " + t),
    setTray: (on: boolean) => log.push("tray " + on),
    setAtLogin: (on: boolean) => log.push("login " + on),
    openUrl: (u: string) => log.push("open " + u),
    notify: () => log.push("notify"),
    save: () => log.push("save"),
  };
  return { helper: createHelper(system, settings), log, keys };
}

test("TC-24 · Tắt hết thì không phím, không clipboard, không chạy nền, không nhắc", () => {
  const { helper, log, keys } = start();
  assert.equal(helper.start(), "");
  helper.tick("hôm nay", "23:59");
  assert.deepEqual([keys.size, log, helper.staysOnClose()], [0, ["tray false"], false]);
  for (const key of ["lookup", "tray", "atLogin", "remind"] as const) assert.equal(defaults[key], false);
});
test("TC-24 · Bật tắt từng mục độc lập, chỉ đọc clipboard khi gọi, chỉ mở khi duyệt", async () => {
  const { helper, log, keys } = start();
  helper.start();
  helper.change({ ...helper.settings, lookup: true });
  assert.deepEqual([...keys.keys()], ["Control+Alt+L"]);
  assert.ok(!log.includes("read") && !log.some((l) => l.startsWith("login")));
  keys.get("Control+Alt+L")!();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(log.slice(-2), ["read", "show make up for"]);
  assert.ok(!log.some((l) => l.startsWith("open")));
  helper.open("make up for");
  assert.equal(log.at(-1), "open http://127.0.0.1:3147/hoc#tra=make%20up%20for");
  helper.change({ ...helper.settings, lookup: false, tray: true });
  assert.deepEqual([keys.size, helper.staysOnClose()], [0, true]);
  helper.change({ ...helper.settings, atLogin: true });
  assert.equal(log.filter((l) => l.startsWith("login")).join(), "login true");
});
test("TC-24 · Phím bị chiếm thì báo và để tắt, nhắc học một lần mỗi ngày", () => {
  const { helper, log } = start({ lookup: false }, ["Control+Alt+L"]);
  const result = helper.change({ ...helper.settings, lookup: true });
  assert.match(result.message, /đang được ứng dụng khác dùng/);
  assert.equal(result.settings.lookup, false);
  helper.change({ ...helper.settings, remind: true, remindAt: "20:00" });
  helper.tick("a", "19:59");
  helper.tick("a", "20:00");
  helper.tick("a", "20:01");
  helper.tick("b", "20:00");
  assert.equal(log.filter((l) => l === "notify").length, 2);
});
test("Tệp cài đặt lạ không bật gì, địa chỉ ngoài phải là https", () => {
  assert.deepEqual(cleanSettings({ lookup: "yes", shortcut: "A", address: "javascript:alert(1)" }), defaults);
  assert.equal(cleanSettings({ address: "http://example.com" }).address, defaults.address);
  assert.equal(cleanSettings({ address: "https://hoc.example.com/x?y" }).address, "https://hoc.example.com");
  assert.equal(lookupUrl("https://a.b", "你好 & #"), "https://a.b/hoc#tra=%E4%BD%A0%E5%A5%BD%20%26%20%23");
});

test("Ứng dụng Windows nói đúng trạng thái máy chủ, chỉ dùng câu của mình", () => {
  const home = "https://hoc.example.test";
  const at = (reply?: object, address = home, online = true) => describeServer(reply, address, online);
  const signedIn = (db: object) => at({ status: 200, body: { demo: false, usage: { db, files: { level: "ok" } } } });
  assert.equal(at().kind, "offline");
  assert.match(at(undefined, home, false).text, /Máy đang mất mạng/);
  // A server on this machine does not need the network.
  assert.doesNotMatch(at(undefined, "http://localhost:3000", false).text, /mất mạng\./);
  assert.equal(at(undefined, defaults.address).kind, "setup");
  assert.equal(at({ status: 503 }).kind, "setup");
  assert.equal(at({ status: 200, body: undefined }).kind, "setup");
  assert.equal(at({ status: 404, body: {} }).kind, "setup");
  assert.match(at({ status: 401, body: { error: "x" } }).text, /cần đăng nhập/);
  assert.match(at({ status: 200, body: { demo: true } }).text, /học thử/);
  assert.equal(signedIn({ level: "ok" }).kind, "ready");
    const imagesOff = at({ status: 200, body: { demo: false, usage: {
      db: { level: "ok" }, files: { level: "locked" },
    } } });
    assert.equal(imagesOff.kind, "tight");
    assert.match(imagesOff.text, /Đồng bộ học tập hoạt động/);
  assert.deepEqual(
    [signedIn({ level: "tight", reading: { used: 82, limit: 100 } })].map((s) => [s.kind, /82%/.test(s.text)]),
    [["tight", true]],
  );
  const full = signedIn({ level: "locked", reading: { used: 95.4, limit: 100 } });
  assert.equal(full.kind, "locked");
  assert.match(full.text, /Cơ sở dữ liệu đã dùng 95% hạn mức, đang khóa ghi/);
  // Locked by hand, or without a reading: no number is made up.
  assert.doesNotMatch(signedIn({ level: "locked" }).text, /%/);
  // Nothing the server wrote is shown.
  assert.doesNotMatch(JSON.stringify(at({ status: 500, body: { error: "chuỗi lạ" } })), /chuỗi lạ/);
});

test("Phím tắt toàn cục gọi showQuick nếu có, nút lấy clipboard vẫn gọi show", async () => {
  const events: string[] = [];
  const keys = new Map<string, () => void>();
  const helper = createHelper(
    {
      readClipboard: () => "negotiate",
      register: (k: string, run: () => void) => (keys.set(k, run), true),
      unregister: (k: string) => void keys.delete(k),
      show: (t: string) => events.push("launcher:" + t),
      showQuick: (t: string) => events.push("popup:" + t),
      setTray: () => {},
      setAtLogin: () => {},
      openUrl: () => {},
      notify: () => {},
      save: () => {},
    },
    { lookup: true },
  );
  helper.start();
  keys.get("Control+Alt+L")!();
  await new Promise((r) => setImmediate(r));
  await helper.look();
  assert.deepEqual(events, ["popup:negotiate", "launcher:negotiate"]);
});
