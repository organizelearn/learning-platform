import { homedir } from "node:os";
import path from "node:path";
import { BrowserWindow, dialog, ipcMain, session, shell } from "electron";
import { openLibrary } from "./library.mjs";
import { LibraryError } from "./names.mjs";
import { APP, SCHEME, serve } from "./protocol.mjs";

// Opening one of these would run it instead of showing it.
const programs = /\.(exe|com|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|msi|msp|scr|lnk|url|reg|cpl|jar|pif|appref-ms|chm|inf)$/i;
// What the page may ask for. Everything else in the library stays out of its reach.
const allowed = new Set([
  "createFolder", "rename", "move", "moveFolder", "addLink", "addNote", "addCanvas", "update", "remove", "relink",
  "addCollection", "renameCollection", "removeCollection", "collect",
]);

/**
 * The window of the library on this machine. It works without any server and has no network of its own.
 * `store` keeps the chosen folder. `more` adds calls that need the library, by name.
 * `openStudy` and `openHelper` only bring another window to the front.
 */
export function createLibraryWindow({ here, icon, store, menu, closed, openStudy, openHelper, more = {} }) {
  const dist = path.join(here, "dist");
  let win;
  let library;
  let problem;
  let starting;
  const tell = () => {
    if (win && !win.isDestroyed()) win.webContents.send("library-state", state());
  };
  const state = () =>
    library
      ? { status: "open", ...library.state(), ...more.state?.() }
      : { status: problem?.code?.toLowerCase() ?? "none", folder: store.get(), message: problem?.message };

  async function shut() {
    await more.closed?.();
    await library?.close();
    library = undefined;
  }
  async function start(folder, options = {}) {
    await shut();
    problem = undefined;
    try {
      const opened = await openLibrary(folder, { ...options, changed: () => tell() });
      library = opened;
      store.set(folder);
      more.opened?.(library);
    } catch (e) {
      problem = e instanceof LibraryError ? e : Object.assign(new LibraryError("Không đọc được thư mục này. Kiểm tra quyền truy cập."), { code: "GONE" });
    }
    tell();
    return state();
  }
  const reopen = () => {
    const folder = store.get();
    return folder && !library ? (starting ??= start(folder).finally(() => (starting = undefined))) : undefined;
  };
  async function choose() {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "Chọn thư mục thư viện", buttonLabel: "Dùng thư mục này", properties: ["openDirectory", "createDirectory"],
    });
    const folder = filePaths?.[0];
    if (canceled || !folder) return state();
    // A whole system drive or user profile is never meant, and would take minutes to read.
    const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
    const system = process.env.SystemRoot || "C:\\Windows";
    if (same(folder, homedir()) || same(folder, path.parse(system).root) || (path.resolve(folder) + path.sep).toLowerCase().startsWith(system.toLowerCase() + path.sep))
      throw new LibraryError("Hãy chọn hoặc tạo một thư mục riêng cho tài liệu học.");
    return start(folder, { create: true });
  }
  const need = () => {
    if (!library) throw new LibraryError("Chưa mở thư viện.");
    return library;
  };
  const calls = {
    // The page gets a line of text at most: nothing from the server, no cookie, no way to the network.
    openStudy: async () => (await openStudy?.()) ?? "",
    openHelper: async () => void openHelper?.(),
    state: async () => (await reopen(), state()),
    choose,
    retry: async () => (store.get() ? start(store.get()) : state()),
    rebuild: async () => (problem?.code === "DAMAGED" ? start(store.get(), { rebuild: true }) : state()),
    disconnect: async () => {
      await shut();
      problem = undefined;
      store.set(undefined);
      return state();
    },
    refresh: async () => void (await need().scan()),
    pickFiles: async (folder) => {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: "Thêm tệp vào thư viện", properties: ["openFile", "multiSelections"] });
      return canceled ? undefined : need().addFiles(filePaths, folder);
    },
    // With the program that Windows has for this type of file.
    openFile: async (id) => {
      const { path: file, name } = await need().fileOf(id);
      if (programs.test(name)) return void shell.showItemInFolder(file);
      const error = await shell.openPath(file);
      if (error) throw new LibraryError("Windows chưa có ứng dụng mở loại tệp này. Hãy chọn ứng dụng trong Explorer.");
    },
    showFile: async (id) => shell.showItemInFolder((await need().fileOf(id)).path),
    openLink: async (id) => {
      const { url } = need().record(id);
      if (!/^https?:\/\//i.test(url ?? "")) throw new LibraryError("Mục này không có liên kết.");
      await shell.openExternal(url);
    },
    openUrl: async (url) => {
      if (typeof url !== "string" || !/^(https?|mailto):/i.test(url.trim()))
        throw new LibraryError("Chỉ mở được liên kết web (http/https) hoặc email.");
      await shell.openExternal(url.trim());
    },
  };
  // Answers are data, so an unknown error never shows a path or a stack to the page.
  const reply = async (event, work) => {
    if (event.senderFrame !== win?.webContents.mainFrame || !event.senderFrame.url.startsWith(APP + "/")) throw Error("Sai nguồn");
    try {
      return { ok: true, value: await work() };
    } catch (e) {
      if (!(e instanceof LibraryError)) console.error("library", e?.code ?? e?.name);
      return { ok: false, code: e?.code, error: e instanceof LibraryError ? e.message : "Chưa làm được việc này. Kiểm tra tệp có đang mở ở ứng dụng khác không." };
    }
  };
  ipcMain.handle("library", (event, name, args) =>
    reply(event, () => {
      if (!Array.isArray(args)) throw new LibraryError("Yêu cầu không hợp lệ.");
      if (Object.hasOwn(calls, name)) return calls[name](...args);
      if (Object.hasOwn(more.calls ?? {}, name)) return more.calls[name](need(), ...args);
      if (allowed.has(name)) return need()[name](...args);
      throw new LibraryError("Yêu cầu không hợp lệ.");
    }),
  );
  ipcMain.handle("library-drop", (event, files, folder) =>
    reply(event, () => {
      if (!Array.isArray(files) || !files.length || !files.every((f) => typeof f === "string" && path.isAbsolute(f)))
        throw new LibraryError("Chỉ nhận tệp và thư mục từ Windows.");
      return need().addFiles(files, folder);
    }),
  );

  function prepare() {
    // A session of its own: the study window cannot reach these files, and this one cannot reach the network.
    const own = session.fromPartition("study-library");
    if (!own.protocol.isProtocolHandled(SCHEME)) {
      own.protocol.handle(SCHEME, (request) => serve(request, { library: () => library, dist }));
      own.setPermissionRequestHandler((_c, permission, answer) => answer(permission === "fullscreen"));
      own.webRequest.onBeforeRequest((details, answer) =>
        answer({ cancel: !/^(study-local|blob|data|devtools):/.test(details.url) }));
    }
    return own;
  }
  return {
    get alive() {
      return !!win && !win.isDestroyed();
    },
    get library() {
      return library;
    },
    tell,
    async pickFolder(title) {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, { title, properties: ["openDirectory", "createDirectory"] });
      return canceled ? undefined : filePaths[0];
    },
    async open() {
      if (!this.alive) {
        win = new BrowserWindow({
          width: 1280, height: 840, minWidth: 480, minHeight: 480,
          icon, title: "Kho tài liệu máy · Study Hub", autoHideMenuBar: true, show: false,
          webPreferences: {
            session: prepare(), preload: path.join(here, "library-preload.cjs"),
            sandbox: true, contextIsolation: true, nodeIntegration: false,
          },
        });
        win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
        win.webContents.on("will-navigate", (e) => e.preventDefault());
        // Something is not stored yet, such as the last move on a canvas. Without this the window just would not close.
        win.webContents.on("will-prevent-unload", (e) => {
          const leave = dialog.showMessageBoxSync(win, {
            type: "warning", message: "Còn thay đổi chưa lưu xong.", buttons: ["Ở lại", "Đóng và bỏ thay đổi"], defaultId: 0, cancelId: 0, noLink: true,
          });
          if (leave === 1) e.preventDefault();
        });
        win.on("closed", () => {
          win = undefined;
          closed();
        });
        win.setMenu(menu());
        await win.loadURL(APP + "/index.html");
      }
      win.show();
      win.focus();
    },
    focus: () => win?.webContents.focus(),
    stop: shut,
  };
}
