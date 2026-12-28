import { randomUUID } from "node:crypto";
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
  screen,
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

const startHidden = process.argv.includes("--hidden");
let window;
let workspace;
let quickWindow;
let tray;
let quitting = false;
let term = "";
let quickText = "";
const menu = () =>
  Menu.buildFromTemplate([
    // A menu has no place for an error. The launcher does: it shows how the server is.
    { label: "Học tập", accelerator: "CmdOrCtrl+1", click: async () => void ((await study()) && openWindow()) },
    { label: "Kho tài liệu máy", accelerator: "CmdOrCtrl+2", click: () => void library.open() },
    { label: "Tiện ích && Tra nhanh", accelerator: "CmdOrCtrl+3", click: openWindow },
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
  openStudy: () => study(), openHelper: () => openWindow(),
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
async function study(section, hash = "") {
  if (section === "library") {
    await library.open();
    window?.hide();
    return;
  }
  const origin = helper.settings.address;
  const target = origin + "/hoc" + hash;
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
    // Coming back from another window keeps the lesson that is open: its address is /hoc with a hash.
    if (hash || win.webContents.getURL().split("#")[0] !== origin + "/hoc") await win.loadURL(target);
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
const QUICK_W = 480;
const QUICK_H = 620;
function positionNearCursor(win) {
  const pt = screen.getCursorScreenPoint();
  const area = screen.getDisplayNearestPoint(pt).workArea;
  const [curW, curH] = win.getSize();
  const w = Math.min(curW || QUICK_W, area.width);
  const h = Math.min(curH || QUICK_H, area.height);
  const x = Math.min(Math.max(pt.x + 12, area.x), area.x + area.width - w);
  const y = Math.min(Math.max(pt.y + 12, area.y), area.y + area.height - h);
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: w, height: h });
}
function createQuickWindow() {
  const win = new BrowserWindow({
    width: QUICK_W,
    height: QUICK_H,
    minWidth: 400,
    minHeight: 460,
    show: false,
    frame: false,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    title: "Tra nhanh · Study Hub",
    icon,
    webPreferences: {
      preload: path.join(here, "quick-preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.on("blur", () => {
    if (!win.webContents.isDevToolsOpened()) win.hide();
  });
  win.on("closed", () => {
    if (quickWindow === win) quickWindow = undefined;
  });
  // The bridge of this window reaches the notebook and the key, so no other page may ever load in it.
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  void win.loadFile(path.join(here, "dist", "quick.html"));
  return win;
}
function openQuickPopup(text) {
  quickText = text;
  const fresh = !quickWindow || quickWindow.isDestroyed();
  if (fresh) quickWindow = createQuickWindow();
  const win = quickWindow;
  positionNearCursor(win);
  const reveal = () => {
    win.show();
    win.focus();
  };
  if (fresh) win.once("ready-to-show", reveal);
  else {
    win.webContents.send("quick:text", quickText);
    reveal();
  }
}
const readQuickConfig = () => {
  const saved = stored("quick.json");
  return {
    geminiApiKey: typeof saved.geminiApiKey === "string" ? saved.geminiApiKey : "",
    speechRate: typeof saved.speechRate === "number" && saved.speechRate >= 0.5 && saved.speechRate <= 1.5 ? saved.speechRate : 0.95,
  };
};

// This window has a bridge to Windows, so it only ever shows the local page.
function openWindow() {
  if (window && !window.isDestroyed()) {
    window.show();
    window.focus();
    return;
  }
  window = new BrowserWindow({
    width: 640,
    height: 720,
    minWidth: 460,
    minHeight: 560,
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
  window.setMenu(menu());
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (e) => e.preventDefault());
  window.on("close", (e) => {
    if (quitting || (!workspace && !library.alive && !helper.staysOnClose())) {
      if (quickWindow && !quickWindow.isDestroyed()) quickWindow.destroy();
      return;
    }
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
    showQuick: (text) => {
      openQuickPopup(text);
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
          { label: "Ôn tập ngay", click: () => void study("study", "#practice/due") },
          { type: "separator" },
          { label: "Thoát", click: () => app.quit() },
        ]),
      );
      tray.on("click", openWindow);
    },
    setAtLogin: (on) =>
      app.setLoginItemSettings({
        openAtLogin: on,
        path: process.execPath,
        args: app.isPackaged ? ["--hidden"] : [`"${here}"`, "--hidden"],
      }),
    openUrl: (url) => void shell.openExternal(url),
    notify: (body) => new Notification({ title: "Study Hub", body, icon }).show(),
    save: (settings) => writeFileSync(file(), JSON.stringify(settings, null, 1)),
  },
  // Only installer builds have a deployment default. Saved settings still win.
  {
    ...(app.isPackaged && { address: JSON.parse(readFileSync(path.join(here, "package.json"), "utf8")).studyServer }),
    ...stored(),
  },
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
  const ownQuick = (event) => event.senderFrame === quickWindow?.webContents.mainFrame;
  const handleQuick = (name, run) =>
    ipcMain.handle(name, (event, value) => {
      if (!ownQuick(event)) throw Error("Sai nguồn");
      return run(value);
    });
  handleQuick("quick:getText", () => quickText);
  handleQuick("quick:hide", () => quickWindow?.hide());
  handleQuick("quick:openStudy", (hash) => {
    quickWindow?.hide();
    return study("study", typeof hash === "string" && hash.startsWith("#") ? hash : "");
  });
  handleQuick("quick:getConfig", () => readQuickConfig());
  handleQuick("quick:setConfig", (patch) => {
    const cur = readQuickConfig();
    const next = {
      geminiApiKey: typeof patch?.geminiApiKey === "string" ? patch.geminiApiKey.trim() : cur.geminiApiKey,
      speechRate:
        typeof patch?.speechRate === "number" && patch.speechRate >= 0.5 && patch.speechRate <= 1.5
          ? patch.speechRate
          : cur.speechRate,
    };
    writeFileSync(file("quick.json"), JSON.stringify(next, null, 1));
    return next;
  });
  handleQuick("quick:wordnet", () => {
    try {
      return JSON.parse(readFileSync(path.join(here, "dist", "study-data", "wordnet-topics.json"), "utf8"));
    } catch {
      return null;
    }
  });
  handleQuick("quick:notebook", async () => {
    try {
      const r = await send("?notebook=1");
      if (r.status === 200 && Array.isArray(r.body?.words)) return { ok: true, words: r.body.words };
      return { ok: false, error: r.body?.error || "Chưa kết nối hoặc chưa đăng nhập Study Hub." };
    } catch {
      return { ok: false, error: "Không kết nối được máy chủ Study Hub." };
    }
  });
  handleQuick("quick:saveWord", async (wordValue) => {
    try {
      const r = await send("?my", {
        op: "words",
        id: randomUUID(),
        rows: [{ key: randomUUID(), value: wordValue }],
      });
      if (r.status === 200) return { ok: true };
      return { ok: false, error: r.body?.error || `Máy chủ báo lỗi (${r.status}).` };
    } catch {
      return { ok: false, error: "Không gửi được tới máy chủ Study Hub." };
    }
  });
  handleQuick("quick:saveNote", async (noteInput) => {
    try {
      const r = await send("?my", {
        op: "note",
        id: randomUUID(),
        baseVersion: 0,
        key: randomUUID(),
        value: {
          title: String(noteInput?.title ?? "").slice(0, 200),
          body: String(noteInput?.body ?? "").slice(0, 50_000),
          tags: Array.isArray(noteInput?.tags) ? noteInput.tags.slice(0, 20) : [],
          pinned: false,
          links: [],
        },
      });
      if (r.status === 200) return { ok: true };
      return { ok: false, error: r.body?.error || `Máy chủ báo lỗi (${r.status}).` };
    } catch {
      return { ok: false, error: "Không lưu được ghi chú." };
    }
  });
  if (!(startHidden && helper.settings.tray)) openWindow();
  setInterval(() => {
    const now = new Date();
    const two = (n) => String(n).padStart(2, "0");
    helper.tick(now.toDateString(), `${two(now.getHours())}:${two(now.getMinutes())}`);
  }, 30_000);
}
