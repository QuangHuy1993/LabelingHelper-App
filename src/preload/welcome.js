"use strict";

const { contextBridge, ipcRenderer } = require("electron");
const CH = require("../shared/ipc-channels");

contextBridge.exposeInMainWorld("electronWelcome", {
  openXiaomi: () => ipcRenderer.send(CH.APP_OPEN_XIAOMI)
});
