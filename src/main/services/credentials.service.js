"use strict";

const store = require("./store.service");

const STORE_KEY = "savedAppenAccountsV1";
const MAX_ACCOUNTS = 20;

function getSafeStorage() {
  try {
    const electron = require("electron");
    if (electron && electron.safeStorage && electron.safeStorage.isEncryptionAvailable()) {
      return electron.safeStorage;
    }
  } catch {}
  return null;
}

function encodeSecret(plain) {
  const ss = getSafeStorage();
  if (ss) {
    return "enc:" + ss.encryptString(String(plain)).toString("base64");
  }
  return "b64:" + Buffer.from(String(plain), "utf8").toString("base64");
}

function decodeSecret(stored) {
  const s = String(stored || "");
  if (s.startsWith("enc:")) {
    const ss = getSafeStorage();
    if (!ss) return "";
    try {
      return ss.decryptString(Buffer.from(s.slice(4), "base64"));
    } catch {
      return "";
    }
  }
  if (s.startsWith("b64:")) {
    try {
      return Buffer.from(s.slice(4), "base64").toString("utf8");
    } catch {
      return "";
    }
  }
  return s;
}

function readRawList() {
  const res = store.get(STORE_KEY) || {};
  return Array.isArray(res[STORE_KEY]) ? res[STORE_KEY] : [];
}

function listAccounts() {
  return readRawList()
    .map((item) => ({
      username: String((item && item.username) || "").trim(),
      password: decodeSecret(item && item.secret),
      updatedAt: Number(item && item.updatedAt) || 0
    }))
    .filter((item) => item.username && item.password)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function saveAccount(payload) {
  const username = String((payload && payload.username) || "").trim();
  const password = String((payload && payload.password) || "");
  if (!username || !password) return false;

  const list = readRawList().filter(
    (item) => String((item && item.username) || "").trim() !== username
  );
  list.unshift({
    username,
    secret: encodeSecret(password),
    updatedAt: Date.now()
  });
  store.set({ [STORE_KEY]: list.slice(0, MAX_ACCOUNTS) });
  return true;
}

function deleteAccount(username) {
  const target = String(username || "").trim();
  if (!target) return false;
  const list = readRawList().filter(
    (item) => String((item && item.username) || "").trim() !== target
  );
  store.set({ [STORE_KEY]: list });
  return true;
}

module.exports = {
  listAccounts,
  saveAccount,
  deleteAccount
};
