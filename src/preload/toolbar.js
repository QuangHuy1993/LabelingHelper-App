"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronApp", {
  openXiaomi: () => ipcRenderer.send("app:open-xiaomi"),
  goBack: () => ipcRenderer.send("app:go-back"),
  goForward: () => ipcRenderer.send("app:go-forward"),
  reloadWeb: () => ipcRenderer.send("app:reload-web"),
  toggleSidePanel: () => ipcRenderer.send("app:toggle-sidepanel"),
  openIncognito: () => ipcRenderer.send("app:open-incognito"),
  openCameraViewer: () => ipcRenderer.send("app:open-camera-viewer"),
  openChangelog: () => ipcRenderer.send("app:open-changelog"),
  newTab: () => ipcRenderer.send("app:tab-new"),
  switchTab: (tabId) => ipcRenderer.send("app:tab-switch", tabId),
  closeTab: (tabId) => ipcRenderer.send("app:tab-close", tabId),
  installUpdate: () => ipcRenderer.send("updater:install"),
  getUpdaterInfo: () => ipcRenderer.invoke("updater:get-info"),
  onNavState: (cb) => ipcRenderer.on("app:nav-state", (_e, state) => cb(state)),
  onTabList: (cb) => ipcRenderer.on("app:tab-list", (_e, payload) => cb(payload)),
  onLoadError: (cb) => ipcRenderer.on("app:load-error", (_e, err) => cb(err)),
  onUpdaterStatus: (cb) => ipcRenderer.on("updater:status", (_e, status) => cb(status)),
  getUiLanguage: () => ipcRenderer.invoke("app:ui-language-get"),
  onUiLanguageChanged: (cb) => ipcRenderer.on("app:ui-language-changed", (_e, lang) => cb(lang))
});
