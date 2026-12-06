"use strict";

const { app } = require("electron");
const { autoUpdater } = require("electron-updater");

const DEFAULT_CHANGELOG = [
  "• Camera Realtime (nút Camera): Xem 4 khung (2 Cam chính + 2 Focus) hoặc 7 Camera ở cửa sổ rời cho màn hình phụ, chiếu 3D→2D tức thời kể cả xe mới tạo/sửa, cache thông minh siêu nhẹ cho máy 8GB RAM.",
  "• Bố cục tự động vừa khít màn hình (Full & nửa màn hình không cần cuộn ở chế độ 4 khung).",
  "• Lưu & tự điền tài khoản Appen (mã hóa bằng Keychain/DPAPI, dùng chung cho cả cửa sổ Ẩn danh).",
  "• Thanh URL cho phép bấm copy đường dẫn dễ dàng.",
  "• Fix popup xác nhận nộp bài không bị lặp lại sau khi đã tích xác nhận."
].join("\n");

let statusCallback = null;
let checkTimer = null;
let currentInfo = {
  state: app.isPackaged ? "idle" : "dev",
  currentVersion: app.getVersion() || "2.1.0",
  latestVersion: app.getVersion() || "2.1.0",
  releaseNotes: DEFAULT_CHANGELOG,
  percent: null,
  message: ""
};

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function normalizeReleaseNotes(notes) {
  if (!notes) return DEFAULT_CHANGELOG;
  if (typeof notes === "string") {
    return decodeHtmlEntities(notes) || DEFAULT_CHANGELOG;
  }
  if (Array.isArray(notes)) {
    return notes
      .map((n) => (n && (n.note || n.version)) ? decodeHtmlEntities(n.note || n.version) : "")
      .filter(Boolean)
      .join("\n\n") || DEFAULT_CHANGELOG;
  }
  return DEFAULT_CHANGELOG;
}

function emit(patch) {
  currentInfo = Object.assign({}, currentInfo, patch, {
    currentVersion: app.getVersion() || "2.1.0"
  });
  if (typeof statusCallback === "function") {
    try {
      statusCallback(currentInfo);
    } catch {
      /* ignore */
    }
  }
}

function initUpdater(onStatus) {
  statusCallback = onStatus;
  if (!app.isPackaged) {
    emit({ state: "dev" });
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () => emit({ state: "checking", message: "" }));
  autoUpdater.on("update-available", (info) => {
    emit({
      state: "downloading",
      latestVersion: info.version,
      releaseNotes: normalizeReleaseNotes(info.releaseNotes)
    });
  });
  autoUpdater.on("update-not-available", (info) => {
    emit({
      state: "idle",
      latestVersion: (info && info.version) || app.getVersion(),
      releaseNotes: normalizeReleaseNotes(info && info.releaseNotes)
    });
  });
  autoUpdater.on("download-progress", (p) => {
    emit({
      state: "downloading",
      percent: Math.round((p && p.percent) || 0),
      transferred: (p && p.transferred) || 0,
      total: (p && p.total) || 0,
      bytesPerSecond: (p && p.bytesPerSecond) || 0
    });
  });
  autoUpdater.on("update-downloaded", (info) => {
    emit({
      state: "downloaded",
      latestVersion: info.version,
      releaseNotes: normalizeReleaseNotes(info.releaseNotes),
      percent: 100
    });
  });
  autoUpdater.on("error", (err) => {
    emit({ state: "error", message: err ? err.message : "Lỗi kiểm tra cập nhật." });
  });

  setTimeout(() => checkForUpdates(), 4000);
  checkTimer = setInterval(() => checkForUpdates(), 30 * 60 * 1000);
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    emit({ state: "dev" });
    return { ok: true, dev: true, info: currentInfo };
  }
  if (
    currentInfo.state === "checking" ||
    currentInfo.state === "downloading" ||
    currentInfo.state === "downloaded"
  ) {
    return { ok: true, info: currentInfo };
  }
  try {
    await autoUpdater.checkForUpdates();
    return { ok: true, info: currentInfo };
  } catch (err) {
    const msg = err ? err.message : "Không thể kiểm tra cập nhật.";
    emit({ state: "error", message: msg });
    return { ok: false, message: msg, info: currentInfo };
  }
}

function getUpdaterInfo() {
  return currentInfo;
}

function quitAndInstall() {
  if (!app.isPackaged) return;
  autoUpdater.quitAndInstall(true, true);
}

function stopUpdater() {
  if (checkTimer) {
    clearInterval(checkTimer);
    checkTimer = null;
  }
}

module.exports = { initUpdater, checkForUpdates, getUpdaterInfo, quitAndInstall, stopUpdater };
