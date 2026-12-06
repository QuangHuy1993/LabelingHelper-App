"use strict";

const { BaseWindow, BrowserWindow, WebContentsView } = require("electron");
const path = require("path");
const CH = require("../shared/ipc-channels");
const store = require("./services/store.service");
const { injectIntoXiaomiWebView } = require("./services/injector.service");

const TARGET_URL = "http://global-autolabeling-service.evad.xiaomi.srv/appen/ui#/user/login";
const TOOLBAR_HEIGHT = 54;
const SIDEPANEL_WIDTH = 390;

const windows = new Set();
const wcToCtx = new Map();
let lastUpdaterStatus = null;

function layoutWindow(ctx) {
  if (!ctx || !ctx.mainWindow || ctx.mainWindow.isDestroyed()) return;
  const [width, height] = ctx.mainWindow.getContentSize();
  const full = ctx.isHtmlFullscreen || ctx.isWinFullscreen;
  const barH = full ? 0 : TOOLBAR_HEIGHT;
  const panelW = (ctx.sidePanelOpen && !full) ? SIDEPANEL_WIDTH : 0;
  const contentH = Math.max(0, height - barH);

  ctx.toolbarView.setBounds({ x: 0, y: 0, width: full ? 0 : width, height: barH });
  ctx.webView.setBounds({ x: 0, y: barH, width: Math.max(0, width - panelW), height: contentH });
  ctx.sidePanelView.setBounds({ x: Math.max(0, width - panelW), y: barH, width: panelW, height: contentH });
}

function createMainWindow(opts = {}) {
  const incognito = !!opts.incognito;
  const partition = incognito ? `incognito-xiaomi-${Date.now()}` : "persist:xiaomi";

  const mainWindow = new BaseWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: incognito ? "Labeling Helper — Cửa sổ Ẩn danh" : "Labeling Helper Desktop"
  });

  const toolbarView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, "../preload/toolbar.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  toolbarView.webContents.loadFile(path.join(__dirname, "../renderer/toolbar.html"), {
    query: incognito ? { incognito: "1" } : {}
  });

  const webView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, "../preload/xiaomi.js"),
      partition,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true,
      backgroundThrottling: false
    }
  });
  if (incognito) {
    webView.webContents.loadURL(TARGET_URL);
  } else {
    webView.webContents.loadFile(path.join(__dirname, "../renderer/welcome.html"));
  }

  const sidePanelView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, "../preload/sidepanel.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  sidePanelView.webContents.loadFile(path.join(__dirname, "../extension/sidepanel.html"));

  mainWindow.contentView.addChildView(toolbarView);
  mainWindow.contentView.addChildView(webView);
  mainWindow.contentView.addChildView(sidePanelView);

  const ctx = {
    incognito,
    partition,
    mainWindow,
    toolbarView,
    webView,
    sidePanelView,
    cameraWindow: null,
    cameraState: null,
    cameraCalibs: null,
    cameraFramesImages: null,
    sidePanelOpen: true,
    isHtmlFullscreen: false,
    isWinFullscreen: false,
    unsubscribeStore: null
  };

  windows.add(ctx);
  wcToCtx.set(toolbarView.webContents.id, ctx);
  wcToCtx.set(webView.webContents.id, ctx);
  wcToCtx.set(sidePanelView.webContents.id, ctx);

  mainWindow.on("resize", () => layoutWindow(ctx));
  mainWindow.on("enter-full-screen", () => {
    ctx.isWinFullscreen = true;
    layoutWindow(ctx);
  });
  mainWindow.on("leave-full-screen", () => {
    ctx.isWinFullscreen = false;
    layoutWindow(ctx);
  });
  webView.webContents.on("enter-html-full-screen", () => {
    ctx.isHtmlFullscreen = true;
    layoutWindow(ctx);
  });
  webView.webContents.on("leave-html-full-screen", () => {
    ctx.isHtmlFullscreen = false;
    layoutWindow(ctx);
  });
  layoutWindow(ctx);

  webView.webContents.setWindowOpenHandler(({ url }) => {
    if (url) webView.webContents.loadURL(url);
    return { action: "deny" };
  });

  const syncNavState = (extra) => {
    if (!isViewAlive(webView) || !isViewAlive(toolbarView)) return;
    const wc = webView.webContents;
    toolbarView.webContents.send(CH.APP_NAV_STATE, Object.assign({
      url: wc.getURL(),
      canGoBack: wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack(),
      canGoForward: wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward(),
      loading: wc.isLoading()
    }, extra || {}));
  };

  toolbarView.webContents.on("did-finish-load", () => {
    if (lastUpdaterStatus && isViewAlive(toolbarView)) {
      toolbarView.webContents.send(CH.UPDATER_STATUS, lastUpdaterStatus);
    }
  });

  webView.webContents.on("did-start-loading", () => {
    syncNavState({ loading: true });
  });
  webView.webContents.on("did-stop-loading", () => {
    syncNavState({ loading: false });
  });
  webView.webContents.on("dom-ready", () => {
    injectIntoXiaomiWebView(webView.webContents);
  });
  webView.webContents.on("did-frame-finish-load", () => {
    injectIntoXiaomiWebView(webView.webContents);
  });
  webView.webContents.on("did-finish-load", () => {
    syncNavState({ loading: false });
    injectIntoXiaomiWebView(webView.webContents);
  });
  webView.webContents.on("did-navigate-in-page", () => syncNavState());
  webView.webContents.on("did-fail-load", (_ev, code, desc, url) => {
    syncNavState({ loading: false });
    if (code === -3) return;
    if (isViewAlive(toolbarView)) {
      toolbarView.webContents.send(CH.APP_LOAD_ERROR, { code, desc, url });
    }
  });

  ctx.unsubscribeStore = store.onStoreChanged((changes) => {
    if (!webView.webContents.isDestroyed()) {
      const js = "window.__LH_APPLY_STORE_CHANGES__&&window.__LH_APPLY_STORE_CHANGES__(" + JSON.stringify(changes) + ")";
      for (const frame of webView.webContents.mainFrame.framesInSubtree) {
        try {
          if (/^https?:\/\/([a-z0-9-]+\.)*xiaomi\.srv\//i.test(frame.url || "")) {
            frame.executeJavaScript(js, true).catch(() => {});
          }
        } catch {}
      }
    }
    if (!sidePanelView.webContents.isDestroyed()) {
      sidePanelView.webContents.send(CH.STORE_CHANGED, changes);
    }
  });

  mainWindow.on("closed", () => {
    if (ctx.unsubscribeStore) ctx.unsubscribeStore();
    if (ctx.cameraWindow && !ctx.cameraWindow.isDestroyed()) {
      ctx.cameraWindow.close();
    }
    wcToCtx.delete(toolbarView.webContents.id);
    wcToCtx.delete(webView.webContents.id);
    wcToCtx.delete(sidePanelView.webContents.id);
    windows.delete(ctx);
  });

  return mainWindow;
}

function getWindowByWebContents(wc) {
  if (!wc) return windows.values().next().value || null;
  return wcToCtx.get(wc.id) || windows.values().next().value || null;
}

function sendUpdaterStatus(payload) {
  lastUpdaterStatus = payload;
  for (const ctx of windows) {
    if (ctx.toolbarView && !ctx.toolbarView.webContents.isDestroyed()) {
      ctx.toolbarView.webContents.send(CH.UPDATER_STATUS, payload);
    }
  }
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      win.webContents.send(CH.UPDATER_STATUS, payload);
    }
  }
}

function isViewAlive(view) {
  return Boolean(view && view.webContents && !view.webContents.isDestroyed());
}

function openXiaomi(wc) {
  const ctx = getWindowByWebContents(wc);
  if (ctx && isViewAlive(ctx.webView)) {
    ctx.webView.webContents.loadURL(TARGET_URL);
  }
}

function goBack(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx || !isViewAlive(ctx.webView)) return;
  const w = ctx.webView.webContents;
  if (w.navigationHistory ? w.navigationHistory.canGoBack() : w.canGoBack()) {
    w.navigationHistory ? w.navigationHistory.goBack() : w.goBack();
  }
}

function goForward(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx || !isViewAlive(ctx.webView)) return;
  const w = ctx.webView.webContents;
  if (w.navigationHistory ? w.navigationHistory.canGoForward() : w.canGoForward()) {
    w.navigationHistory ? w.navigationHistory.goForward() : w.goForward();
  }
}

function reloadWeb(wc) {
  const ctx = getWindowByWebContents(wc);
  if (ctx && isViewAlive(ctx.webView)) {
    ctx.webView.webContents.reload();
  }
}

function toggleSidePanel(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx) return;
  ctx.sidePanelOpen = !ctx.sidePanelOpen;
  layoutWindow(ctx);
}

function openCameraViewer(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx) return;
  if (ctx.cameraWindow && !ctx.cameraWindow.isDestroyed()) {
    if (ctx.cameraWindow.isMinimized()) ctx.cameraWindow.restore();
    ctx.cameraWindow.show();
    ctx.cameraWindow.focus();
    return;
  }

  const saved = store.get("cameraWindowBounds") || {};
  const bounds = (saved && typeof saved.cameraWindowBounds === "object") ? saved.cameraWindowBounds : {};
  const winOpts = {
    width: Number(bounds.width) >= 640 ? Number(bounds.width) : 1140,
    height: Number(bounds.height) >= 480 ? Number(bounds.height) : 780,
    minWidth: 640,
    minHeight: 480,
    title: ctx.incognito ? "Camera Realtime (Ẩn danh)" : "Camera Realtime — Labeling Helper",
    webPreferences: {
      preload: path.join(__dirname, "../preload/camera-viewer.js"),
      partition: ctx.partition,
      contextIsolation: true,
      nodeIntegration: false
    }
  };
  if (Number.isFinite(bounds.x) && Number.isFinite(bounds.y)) {
    winOpts.x = bounds.x;
    winOpts.y = bounds.y;
  }

  const camWin = new BrowserWindow(winOpts);
  camWin.setMenuBarVisibility(false);
  const camWcId = camWin.webContents.id;
  ctx.cameraWindow = camWin;
  wcToCtx.set(camWcId, ctx);

  let saveBoundsTimer = null;
  const persistBounds = () => {
    if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (camWin.isDestroyed() || camWin.isMinimized() || camWin.isMaximized()) return;
      try {
        store.set({ cameraWindowBounds: camWin.getBounds() });
      } catch {}
    }, 300);
  };
  camWin.on("moved", persistBounds);
  camWin.on("resized", persistBounds);
  camWin.on("closed", () => {
    if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
    wcToCtx.delete(camWcId);
    if (ctx.cameraWindow === camWin) ctx.cameraWindow = null;
  });

  camWin.loadFile(path.join(__dirname, "../renderer/camera-viewer.html"));

  if (ctx.webView && isViewAlive(ctx.webView)) {
    injectIntoXiaomiWebView(ctx.webView.webContents).then(() => {
      if (!isViewAlive(ctx.webView)) return;
      const frames = ctx.webView.webContents.mainFrame ? ctx.webView.webContents.mainFrame.framesInSubtree : [];
      for (const f of frames) {
        try {
          if (/^https?:\/\/([a-z0-9-]+\.)*xiaomi\.srv\//i.test(f.url || "")) {
            f.executeJavaScript("window.__LH_CAMERA_FORCE_EMIT__&&window.__LH_CAMERA_FORCE_EMIT__()", true).catch(() => {});
          }
        } catch {}
      }
    }).catch(() => {});
  }
}

function pushCameraState(wc, payload) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx || !payload || typeof payload !== "object") return;

  if (Array.isArray(payload.calibs) && payload.calibs.length) {
    ctx.cameraCalibs = payload.calibs;
  }
  if (Array.isArray(payload.framesImages) && payload.framesImages.length) {
    ctx.cameraFramesImages = payload.framesImages;
  }

  const prev = ctx.cameraState || {};
  const usePayloadLidar = Boolean(payload.hasLidar) || !prev.hasLidar;
  const frame = usePayloadLidar ? (Number(payload.frame) || 0) : (Number(prev.frame) || 0);
  const framesList = ctx.cameraFramesImages;

  const merged = {
    hasLidar: Boolean(prev.hasLidar || payload.hasLidar),
    metaVersion: Math.max(Number(prev.metaVersion) || 0, Number(payload.metaVersion) || 0),
    frame,
    totalFrames: framesList ? framesList.length : (payload.totalFrames || prev.totalFrames || 0),
    selectedId: usePayloadLidar ? payload.selectedId : prev.selectedId,
    displayId: usePayloadLidar ? payload.displayId : prev.displayId,
    category: usePayloadLidar ? payload.category : prev.category,
    labels: usePayloadLidar ? payload.labels : prev.labels,
    cube: usePayloadLidar ? payload.cube : prev.cube,
    sourceKind: usePayloadLidar ? payload.sourceKind : prev.sourceKind,
    nearFrame: usePayloadLidar ? payload.nearFrame : prev.nearFrame,
    objectList: usePayloadLidar ? payload.objectList : prev.objectList,
    record: payload.record || prev.record || null,
    calibs: ctx.cameraCalibs || null,
    frameImages: (framesList && framesList[frame]) || payload.frameImages || prev.frameImages || null,
    adjacentImages: framesList
      ? { prev: framesList[frame - 1] || null, next: framesList[frame + 1] || null }
      : (payload.adjacentImages || prev.adjacentImages || null),
    at: payload.at || Date.now()
  };

  ctx.cameraState = merged;
  if (ctx.cameraWindow && !ctx.cameraWindow.isDestroyed()) {
    ctx.cameraWindow.webContents.send(CH.CAMERA_STATE_UPDATE, merged);
  }
}

function getCameraSnapshot(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx || !ctx.cameraState) return null;
  return Object.assign({}, ctx.cameraState, {
    calibs: ctx.cameraState.calibs || ctx.cameraCalibs || null
  });
}

module.exports = {
  createMainWindow,
  getWindowByWebContents,
  sendUpdaterStatus,
  openXiaomi,
  goBack,
  goForward,
  reloadWeb,
  toggleSidePanel,
  openCameraViewer,
  pushCameraState,
  getCameraSnapshot
};
