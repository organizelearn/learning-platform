/* eslint-disable @typescript-eslint/no-require-imports -- a sandboxed preload cannot be a module */
const { contextBridge, ipcRenderer, webUtils } = require("electron");

// Only the library's own page, built into the app, has this bridge.
contextBridge.exposeInMainWorld("library", {
  call: (name, ...args) => ipcRenderer.invoke("library", name, args),
  // The page never names a path outside the library. It can only pass on files that were dropped on it.
  drop: (files, folder) =>
    ipcRenderer.invoke("library-drop", files.map((f) => webUtils.getPathForFile(f)).filter(Boolean), folder),
  onChange: (run) => {
    const listen = (_event, state) => run(state);
    ipcRenderer.on("library-state", listen);
    return () => ipcRenderer.removeListener("library-state", listen);
  },
});
