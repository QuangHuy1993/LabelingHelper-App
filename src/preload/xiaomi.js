"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronBridge", {
  storageGet: (keys) => ipcRenderer.invoke("store:get", keys),
  storageSet: (items) => ipcRenderer.invoke("store:set", items),
  storageRemove: (keys) => ipcRenderer.invoke("store:remove", keys),
  onStorageChanged: (cb) => ipcRenderer.on("store:changed", (_e, changes) => cb(changes)),
  getLicenseStatus: () => ipcRenderer.invoke("license:status"),
  openXiaomi: () => ipcRenderer.send("app:open-xiaomi")
});
