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
  session,
  shell,
  Tray,
} from "electron";
import { createHelper, describeServer } from "./helper.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// Tests use a folder of their own.
if (process.env.STUDY_HELPER_DATA) app.setPath("userData", process.env.STUDY_HELPER_DATA);
const page = path.join(here, "index.html");
const file = () => path.join(app.getPath("userData"), "helper.json");
const stored = () => {
  try {
    return JSON.parse(readFileSync(file(), "utf8"));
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
// The study window never receives the local helper's preload or its IPC bridge.
async function study(section) {
  const origin = helper.settings.address;
  const target = origin + (section === "library" ? "/" : "/hoc");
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
      if (!quitting) openWindow();
    });
    win.setMenu(Menu.buildFromTemplate([
      { label: "Học tập", click: () => void study("study") },
      { label: "Thư viện", click: () => void study("library") },
      { label: "Tiện ích", click: openWindow },
      { role: "editMenu" }, { role: "viewMenu" },
    ]));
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
    if (quitting || (!workspace && !helper.staysOnClose())) return;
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
  app.on("will-quit", () => helper.stop());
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
