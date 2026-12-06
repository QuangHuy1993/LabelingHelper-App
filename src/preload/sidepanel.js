"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronSidePanel", {
  storageGet: (keys) => ipcRenderer.invoke("store:get", keys),
  storageSet: (items) => ipcRenderer.invoke("store:set", items),
  storageRemove: (keys) => ipcRenderer.invoke("store:remove", keys),
  onStorageChanged: (cb) => ipcRenderer.on("store:changed", (_e, changes) => cb(changes)),

  activateLicense: (payload) => ipcRenderer.invoke("license:activate", payload),
  verifyLicense: () => ipcRenderer.invoke("license:verify"),
  getLicenseStatus: () => ipcRenderer.invoke("license:status"),
  logoutLicense: () => ipcRenderer.invoke("license:logout"),

  execInWebView: (code) => ipcRenderer.invoke("webview:exec", code),
  getWebViewInfo: () => ipcRenderer.invoke("webview:get-info"),

  listSavedAccounts: () => ipcRenderer.invoke("auth:list-accounts"),
  saveAccount: (payload) => ipcRenderer.invoke("auth:save-account", payload),
  deleteSavedAccount: (username) => ipcRenderer.invoke("auth:delete-account", username)
});
