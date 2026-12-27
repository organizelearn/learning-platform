import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  Notification,
  protocol,
  session,
  shell,
  Tray,
} from "electron";
import { deckCalls } from "./drafts.mjs";
import { joinCalls, moveCalls } from "./move.mjs";
import { createHelper, describeServer } from "./helper.mjs";
import { createLibraryWindow } from "./library-window.mjs";
import { SCHEME } from "./protocol.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// Tests use a folder of their own.
if (process.env.STUDY_HELPER_DATA) app.setPath("userData", process.env.STUDY_HELPER_DATA);
// Has to be known before the app is ready. Files are streamed, so a long film never sits in memory.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);
const page = path.join(here, "index.html");
const file = (name = "helper.json") => path.join(app.getPath("userData"), name);
const stored = (name) => {
  try {
    return JSON.parse(readFileSync(file(name), "utf8"));
  } catch {
    return {};
  }
};
const icon = nativeImage.createFromPath(path.join(here, app.isPackaged ? "study-192.png" : "../public/study-192.png"));

let window;
let workspace;
let tray;
let quitting = false;
let term = "";
const menu = () =>
  Menu.buildFromTemplate([
    { label: "Học tập", click: () => void study() },
    { label: "Thư viện", click: () => void library.open() },
    { label: "Tiện ích", click: openWindow },
    { role: "editMenu" }, { role: "viewMenu" },
  ]);
// The launcher comes back when the last large window closes.
const back = () => {
  if (!quitting && !workspace && !library.alive) openWindow();
};
// Asks the study server as the account that is signed in in the study window. Only this process can do
// that: the library page has no network, and the study page has no way to the files.
function request(route, body, signal) {
  const { address } = helper.settings;
  return session.defaultSession.fetch(address + route, {
    cache: "no-store", redirect: "error", credentials: "include", signal,
    ...(body ? { method: "POST", headers: { "content-type": "application/json", origin: address }, body: JSON.stringify(body) } : {}),
  });
}
const asking = (route, wait) => async (query, body, signal) => {
  const limit = AbortSignal.timeout(query === "?suggest" ? 120_000 : wait);
  const response = await request(route + query, body, signal ? AbortSignal.any([limit, signal]) : limit);
  return { status: response.status, body: await response.json().catch(() => undefined) };
};
const send = asking("/api/study", 20_000);
const library = createLibraryWindow({
  here, icon, menu, closed: back,
  more: joinCalls(
    deckCalls({ send, folder: () => library.pickFolder("Chọn nơi đặt thư mục Markdown"), changed: () => library.tell() }),
    // The server reads whole files to compare them, which takes a while for a film.
    moveCalls({ ask: asking("/api/library-move", 600_000), download: (query, signal) => request("/api/library-move" + query, undefined, signal), changed: () => library.tell() }),
  ),
  store: {
    get: () => stored("library.json").folder,
    set: (folder) => writeFileSync(file("library.json"), JSON.stringify({ folder })),
  },
});
// The study window never receives a preload or an IPC bridge.
async function study(section) {
  if (section === "library") {
    await library.open();
    window?.hide();
    return;
  }
  const origin = helper.settings.address;
  const target = origin + "/hoc";
  if (!workspace || workspace.isDestroyed()) {
    const win = new BrowserWindow({
      width: 1280, height: 840, minWidth: 360, minHeight: 520,
      icon, title: "Study Hub", autoHideMenuBar: true, show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    workspace = win;
    const guard = (event, url) => {
      if (!URL.canParse(url) || new URL(url).origin !== origin) event.preventDefault();
    };
    win.webContents.on("will-navigate", guard);
    win.webContents.on("will-redirect", guard);
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
    win.on("closed", () => {
      workspace = undefined;
      back();
    });
    win.setMenu(menu());
  }
  const win = workspace;
  try {
    if (win.webContents.getURL() !== target) await win.loadURL(target);
    if (win.isDestroyed()) return;
    win.show();
    win.focus();
    window?.hide();
  } catch {
    if (!win.isDestroyed()) win.close();
    return "Không kết nối được. Kiểm tra địa chỉ Study Hub và máy chủ rồi thử lại.";
  }
}
// Asks with the study window's own session, so the answer matches what the owner will see there.
async function status() {
  const { address } = helper.settings;
  let reply;
  try {
    const response = await session.defaultSession.fetch(address + "/api/study", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    });
    reply = { status: response.status, body: await response.json().catch(() => undefined) };
  } catch {
    // Nothing answered.
  }
  return describeServer(reply, address, net.isOnline());
}
// This window has a bridge to Windows, so it only ever shows the local page.
function openWindow() {
  if (window && !window.isDestroyed()) {
    window.show();
    window.focus();
    return;
  }
  window = new BrowserWindow({
    width: 490,
    height: 860,
    title: "Tiện ích Study Hub",
    icon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (e) => e.preventDefault());
  window.on("close", (e) => {
    if (quitting || (!workspace && !library.alive && !helper.staysOnClose())) return;
    e.preventDefault();
    window.hide();
  });
  void window.loadFile(page);
}
const helper = createHelper(
  {
    readClipboard: () => clipboard.readText(),
    register: (keys, run) => {
      try {
        return globalShortcut.register(keys, run);
      } catch {
        return false;
      }
    },
    unregister: (keys) => globalShortcut.unregister(keys),
    show: (text) => {
      term = text;
      openWindow();
      window.webContents.send("term", text);
    },
    setTray: (on) => {
      tray?.destroy();
      tray = undefined;
      if (!on) return;
      tray = new Tray(icon.resize({ width: 16, height: 16 }));
      tray.setToolTip("Study Hub");
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: "Mở tiện ích", click: openWindow },
          { label: "Thoát", click: () => app.quit() },
        ]),
      );
      tray.on("click", openWindow);
    },
    setAtLogin: (on) =>
      app.setLoginItemSettings({
        openAtLogin: on,
        path: process.execPath,
        args: app.isPackaged ? [] : [`"${here}"`],
      }),
    openUrl: (url) => void shell.openExternal(url),
    notify: (body) => new Notification({ title: "Study Hub", body, icon }).show(),
    save: (settings) => writeFileSync(file(), JSON.stringify(settings, null, 1)),
  },
  stored(),
);

const own = (event) => event.senderFrame === window?.webContents.mainFrame;
const handle = (name, run) =>
  ipcMain.handle(name, (event, value) => {
    if (!own(event)) throw Error("Sai nguồn");
    return run(value);
  });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", openWindow);
  app.on("before-quit", () => (quitting = true));
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", (e) => {
    helper.stop();
    if (!library.library) return;
    // Lets the last note reach the disk before the process ends, but never hangs on a drive that is gone.
    e.preventDefault();
    void Promise.race([library.stop(), new Promise((done) => setTimeout(done, 3000))]).finally(() => app.exit());
  });
  // Not awaited here: Electron only becomes ready once this module has finished loading.
  void app.whenReady().then(ready);
}
function ready() {
  session.defaultSession.setPermissionRequestHandler((_c, _p, answer) => answer(false));
  let message = helper.start();
  handle("state", () => {
    const state = { settings: helper.settings, message, term };
    message = "";
    return state;
  });
  handle("change", (value) => {
    const old = helper.settings.address;
    const result = helper.change({ ...helper.settings, ...value });
    if (old !== result.settings.address) workspace?.close();
    return result;
  });
  handle("status", status);
  handle("study", study);
  handle("look", () => helper.look());
  handle("open", (value) => helper.open(value));
  openWindow();
  setInterval(() => {
    const now = new Date();
    const two = (n) => String(n).padStart(2, "0");
    helper.tick(now.toDateString(), `${two(now.getHours())}:${two(now.getMinutes())}`);
  }, 30_000);
}
