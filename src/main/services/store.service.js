"use strict";

const fs = require("fs");
const path = require("path");
const { app } = require("electron");

let data = null;
let saveTimer = null;
const listeners = new Set();

function getStorePath() {
  return path.join(app.getPath("userData"), "lh-storage.json");
}

function loadStore() {
  if (data !== null) return data;
  try {
    const raw = fs.readFileSync(getStorePath(), "utf8");
    const parsed = JSON.parse(raw);
    data = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    data = {};
  }
  return data;
}

function flushStore() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (data === null) return;
  try {
    fs.mkdirSync(path.dirname(getStorePath()), { recursive: true });
    fs.writeFileSync(getStorePath(), JSON.stringify(data), "utf8");
  } catch (err) {
    console.error("[Store] Flush failed:", err.message);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushStore, 150);
}

function onStoreChanged(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyChanges(changes) {
  if (!changes || Object.keys(changes).length === 0) return;
  for (const cb of listeners) {
    try {
      cb(changes);
    } catch {
      /* ignore listener errors */
    }
  }
}

function get(keys) {
  const store = loadStore();
  if (keys === null || keys === undefined) return { ...store };
  if (typeof keys === "string") {
    return Object.prototype.hasOwnProperty.call(store, keys) ? { [keys]: store[keys] } : {};
  }
  if (Array.isArray(keys)) {
    const out = {};
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(store, k)) out[k] = store[k];
    }
    return out;
  }
  if (typeof keys === "object") {
    const out = {};
    for (const k of Object.keys(keys)) {
      out[k] = Object.prototype.hasOwnProperty.call(store, k) ? store[k] : keys[k];
    }
    return out;
  }
  return {};
}

function set(items) {
  if (!items || typeof items !== "object") return;
  const store = loadStore();
  const changes = {};
  for (const k of Object.keys(items)) {
    const oldValue = store[k];
    const newValue = items[k];
    store[k] = newValue;
    changes[k] = { oldValue, newValue };
  }
  scheduleSave();
  notifyChanges(changes);
}

function remove(keys) {
  const list = Array.isArray(keys) ? keys : [keys];
  const store = loadStore();
  const changes = {};
  for (const k of list) {
    if (Object.prototype.hasOwnProperty.call(store, k)) {
      changes[k] = { oldValue: store[k], newValue: undefined };
      delete store[k];
    }
  }
  scheduleSave();
  notifyChanges(changes);
}

module.exports = { get, set, remove, flushStore, onStoreChanged };
