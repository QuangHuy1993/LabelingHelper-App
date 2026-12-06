(function () {
  "use strict";

  var api = window.electronSidePanel;
  if (!api || window.__LH_CHROME_SHIM__) return;
  window.__LH_CHROME_SHIM__ = true;

  var storageListeners = [];
  var tabUpdatedListeners = [];

  api.onStorageChanged(function (changes) {
    storageListeners.forEach(function (fn) {
      try { fn(changes, "local"); } catch (e) {}
    });
  });

  function wrapCallback(promise, cb) {
    if (typeof cb === "function") {
      promise.then(function (res) { cb(res); }, function () { cb(undefined); });
      return;
    }
    return promise;
  }

  window.chrome = window.chrome || {};

  window.chrome.runtime = {
    lastError: null,
    getManifest: function () {
      return { version: "2.1", name: "Labeling Helper" };
    },
    sendMessage: function (msg, cb) {
      var p;
      if (msg && msg.type === "FC_ACTIVATE_LICENSE") {
        p = api.activateLicense(msg);
      } else if (msg && msg.type === "FC_VERIFY_LICENSE") {
        p = api.verifyLicense();
      } else if (msg && msg.type === "FC_GET_LICENSE_STATUS") {
        p = api.getLicenseStatus();
      } else if (msg && msg.type === "FC_LOGOUT_LICENSE") {
        p = api.logoutLicense();
      } else if (msg && msg.type === "frame-api-source") {
        p = Promise.resolve({ ok: false });
      } else {
        p = Promise.resolve(null);
      }
      return wrapCallback(p, cb);
    }
  };

  window.chrome.storage = {
    local: {
      get: function (keys, cb) {
        return wrapCallback(api.storageGet(keys), cb);
      },
      set: function (items, cb) {
        return wrapCallback(api.storageSet(items), cb);
      },
      remove: function (keys, cb) {
        return wrapCallback(api.storageRemove(keys), cb);
      }
    },
    onChanged: {
      addListener: function (fn) {
        if (typeof fn === "function") storageListeners.push(fn);
      }
    }
  };

  window.chrome.tabs = {
    query: function (_q, cb) {
      var p = api.getWebViewInfo().then(function (info) {
        return info && info.url ? [info] : [];
      });
      return wrapCallback(p, cb);
    },
    get: function (_tabId, cb) {
      return wrapCallback(api.getWebViewInfo(), cb);
    },
    sendMessage: function (_tabId, msg, cb) {
      if (msg && msg.type === "FC_PING") {
        var p = api.execInWebView({ code: "window.__FC_PING__ ? window.__FC_PING__() : { ok: true }", allFrames: true })
          .catch(function () { return null; });
        return wrapCallback(p, cb);
      }
      return wrapCallback(Promise.resolve(null), cb);
    },
    onUpdated: {
      addListener: function (fn) {
        if (typeof fn === "function") tabUpdatedListeners.push(fn);
      }
    }
  };

  window.chrome.scripting = {
    executeScript: function (opts) {
      if (opts && Array.isArray(opts.files) && opts.files.length) {
        return Promise.resolve([{ frameId: 0, result: null }]);
      }
      if (opts && typeof opts.func === "function") {
        var argsJson = JSON.stringify(Array.isArray(opts.args) ? opts.args : []);
        var code = "(" + opts.func.toString() + ").apply(null, " + argsJson + ")";
        var target = opts.target || {};
        return api.execInWebView({
          code: code,
          allFrames: !!target.allFrames,
          frameIds: Array.isArray(target.frameIds) ? target.frameIds : null
        });
      }
      return Promise.resolve([{ frameId: 0, result: null }]);
    }
  };
})();
