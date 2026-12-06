"use strict";

const { BaseWindow, WebContentsView } = require("electron");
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
    mainWindow,
    toolbarView,
    webView,
    sidePanelView,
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

  const syncNavState = () => {
    if (webView.webContents.isDestroyed() || toolbarView.webContents.isDestroyed()) return;
    const wc = webView.webContents;
    toolbarView.webContents.send(CH.APP_NAV_STATE, {
      url: wc.getURL(),
      canGoBack: wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack(),
      canGoForward: wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward()
    });
  };

  toolbarView.webContents.on("did-finish-load", () => {
    if (lastUpdaterStatus && !toolbarView.webContents.isDestroyed()) {
      toolbarView.webContents.send(CH.UPDATER_STATUS, lastUpdaterStatus);
    }
  });

  webView.webContents.on("dom-ready", () => {
    injectIntoXiaomiWebView(webView.webContents);
  });
  webView.webContents.on("did-frame-finish-load", () => {
    injectIntoXiaomiWebView(webView.webContents);
  });
  webView.webContents.on("did-finish-load", () => {
    syncNavState();
    injectIntoXiaomiWebView(webView.webContents);
  });
  webView.webContents.on("did-navigate-in-page", syncNavState);
  webView.webContents.on("did-fail-load", (_ev, code, desc, url) => {
    if (code === -3) return;
    if (!toolbarView.webContents.isDestroyed()) {
      toolbarView.webContents.send(CH.APP_LOAD_ERROR, { code, desc, url });
    }
  });

  ctx.unsubscribeStore = store.onStoreChanged((changes) => {
    if (!webView.webContents.isDestroyed()) {
      const js = "window.__LH_APPLY_STORE_CHANGES__&&window.__LH_APPLY_STORE_CHANGES__(" + JSON.stringify(changes) + ")";
      for (const frame of webView.webContents.mainFrame.framesInSubtree) {
        try {
          if (/^https?:\/\/global-autolabeling-service\.evad\.xiaomi\.srv\//i.test(frame.url || "")) {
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
}

function openXiaomi(wc) {
  const ctx = getWindowByWebContents(wc);
  if (ctx && ctx.webView && !ctx.webView.webContents.isDestroyed()) {
    ctx.webView.webContents.loadURL(TARGET_URL);
  }
}

function goBack(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx || !ctx.webView || ctx.webView.webContents.isDestroyed()) return;
  const w = ctx.webView.webContents;
  if (w.navigationHistory ? w.navigationHistory.canGoBack() : w.canGoBack()) {
    w.navigationHistory ? w.navigationHistory.goBack() : w.goBack();
  }
}

function goForward(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx || !ctx.webView || ctx.webView.webContents.isDestroyed()) return;
  const w = ctx.webView.webContents;
  if (w.navigationHistory ? w.navigationHistory.canGoForward() : w.canGoForward()) {
    w.navigationHistory ? w.navigationHistory.goForward() : w.goForward();
  }
}

function reloadWeb(wc) {
  const ctx = getWindowByWebContents(wc);
  if (ctx && ctx.webView && !ctx.webView.webContents.isDestroyed()) {
    ctx.webView.webContents.reload();
  }
}

function toggleSidePanel(wc) {
  const ctx = getWindowByWebContents(wc);
  if (!ctx) return;
  ctx.sidePanelOpen = !ctx.sidePanelOpen;
  layoutWindow(ctx);
}

module.exports = {
  createMainWindow,
  getWindowByWebContents,
  sendUpdaterStatus,
  openXiaomi,
  goBack,
  goForward,
  reloadWeb,
  toggleSidePanel
};
