"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronChangelog", {
  getInfo: () => ipcRenderer.invoke("updater:get-info"),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  installUpdate: () => ipcRenderer.send("updater:install"),
  onStatus: (cb) => ipcRenderer.on("updater:status", (_e, st) => cb(st))
});
