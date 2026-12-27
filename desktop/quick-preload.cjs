/* eslint-disable @typescript-eslint/no-require-imports -- a sandboxed preload cannot be a module */
const { contextBridge, ipcRenderer } = require("electron");

// Dedicated bridge for the frameless floating Quick Lookup popup window.
contextBridge.exposeInMainWorld("quickApi", {
  getText: () => ipcRenderer.invoke("quick:getText"),
  onText: (cb) => {
    const handler = (_event, text) => cb(text);
    ipcRenderer.on("quick:text", handler);
    return () => ipcRenderer.removeListener("quick:text", handler);
  },
  hide: () => ipcRenderer.invoke("quick:hide"),
  openStudy: (hash) => ipcRenderer.invoke("quick:openStudy", hash),
  getConfig: () => ipcRenderer.invoke("quick:getConfig"),
  setConfig: (patch) => ipcRenderer.invoke("quick:setConfig", patch),
  getNotebook: () => ipcRenderer.invoke("quick:notebook"),
  saveWord: (word) => ipcRenderer.invoke("quick:saveWord", word),
  saveNote: (note) => ipcRenderer.invoke("quick:saveNote", note),
  getWordnet: () => ipcRenderer.invoke("quick:wordnet"),
});
