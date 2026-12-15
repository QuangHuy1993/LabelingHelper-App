"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cameraViewerBridge", {
  getSnapshot: () => ipcRenderer.invoke("camera:get-snapshot"),
  onStateUpdate: (cb) => ipcRenderer.on("camera:state-update", (_e, state) => cb(state)),
  getUiLanguage: () => ipcRenderer.invoke("app:ui-language-get"),
  onUiLanguageChanged: (cb) => ipcRenderer.on("app:ui-language-changed", (_e, lang) => cb(lang))
});
