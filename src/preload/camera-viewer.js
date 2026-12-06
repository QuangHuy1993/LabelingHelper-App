"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cameraViewerBridge", {
  getSnapshot: () => ipcRenderer.invoke("camera:get-snapshot"),
  onStateUpdate: (cb) => ipcRenderer.on("camera:state-update", (_e, state) => cb(state))
});
