/* eslint-disable @typescript-eslint/no-require-imports -- a sandboxed preload cannot be a module */
const { contextBridge, ipcRenderer } = require("electron");

// Only the local launcher has this bridge.
contextBridge.exposeInMainWorld("helper", {
  study: (section) => ipcRenderer.invoke("study", section),
  status: () => ipcRenderer.invoke("status"),
  state: () => ipcRenderer.invoke("state"),
  change: (settings) => ipcRenderer.invoke("change", settings),
  look: () => ipcRenderer.invoke("look"),
  open: (term) => ipcRenderer.invoke("open", term),
  onTerm: (run) => ipcRenderer.on("term", (_event, term) => run(term)),
});
