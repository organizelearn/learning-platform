import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSettings, createHelper, defaults, lookupUrl } from "../desktop/helper.mjs";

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
