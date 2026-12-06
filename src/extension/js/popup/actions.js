(function () {
  "use strict";

  var P = globalThis.__FC_POPUP__;
  if (!P) return;

  var K = P.K;
  var el = P.el;

  var manifestPollId = null;

  function restartManifestPolling() {
    if (manifestPollId) {
      clearInterval(manifestPollId);
      manifestPollId = null;
    }
    var ms = P.__fcUiLowPower ? 60000 : 10000;
    manifestPollId = setInterval(function () {
      chrome.storage.local.get([K.INJECT_STATUS_KEY], function (r) {
        if (chrome.runtime && chrome.runtime.lastError) return;
        P.refreshManifestUi(r[K.INJECT_STATUS_KEY], { pingFirst: true });
      });
    }, ms);
  }

  function loadAndRender() {
    chrome.storage.local.get(
      [
        K.INJECT_STATUS_KEY,
        K.UI_LOW_POWER_KEY,
        K.AUTO_VALID_ENABLED_KEY,
        K.REMAP_INSERT_ENABLED_KEY,
        K.ATTRIBUTE_HOTKEYS_KEY
      ],
      function (result) {
        if (chrome.runtime && chrome.runtime.lastError) return;

        var lowPower = result[K.UI_LOW_POWER_KEY] === true;
        if (el.fcUiLowPowerToggle) el.fcUiLowPowerToggle.checked = lowPower;
        if (el.fcLowPowerHint) el.fcLowPowerHint.hidden = !lowPower;
        if (typeof document !== "undefined" && document.body) {
          document.body.classList.toggle("fc-ui-low-power", lowPower);
        }
        var lowPowerChanged = P.__fcUiLowPower !== lowPower;
        P.__fcUiLowPower = lowPower;
        if (lowPowerChanged || manifestPollId == null) {
          restartManifestPolling();
        }

        if (el.cfgAutoValidEnabled) {
          el.cfgAutoValidEnabled.checked = result[K.AUTO_VALID_ENABLED_KEY] === true;
        }
        if (el.cfgRemapInsertEnabled) {
          el.cfgRemapInsertEnabled.checked = result[K.REMAP_INSERT_ENABLED_KEY] !== false;
        }
        applyAttributeHotkeysToInputs_(result[K.ATTRIBUTE_HOTKEYS_KEY]);

        P.refreshManifestUi(result[K.INJECT_STATUS_KEY]);
      }
    );
  }

  function pingActiveTabAndRefresh() {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if ((chrome.runtime && chrome.runtime.lastError) || !tabs || !tabs[0] || !tabs[0].id) {
        loadAndRender();
        return;
      }
      var tabId = tabs[0].id;
      try {
        chrome.tabs.sendMessage(tabId, { type: "FC_PING" }, function () {
          setTimeout(function () {
            loadAndRender();
          }, 180);
        });
      } catch (e) {
        loadAndRender();
      }
    });
  }

  if (el.btnPanelRefresh) {
    el.btnPanelRefresh.addEventListener("click", function () {
      pingActiveTabAndRefresh();
    });
  }

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName !== "local") return;
      if (
        !changes[K.INJECT_STATUS_KEY] &&
        !changes[K.UI_LOW_POWER_KEY] &&
        !changes[K.AUTO_VALID_ENABLED_KEY] &&
        !changes[K.REMAP_INSERT_ENABLED_KEY] &&
        !changes[K.ATTRIBUTE_HOTKEYS_KEY]
      ) {
        return;
      }
      loadAndRender();
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    chrome.storage.local.get([K.INJECT_STATUS_KEY], function (r) {
      if (chrome.runtime && chrome.runtime.lastError) return;
      P.refreshManifestUi(r[K.INJECT_STATUS_KEY], { pingFirst: true });
    });
  });

  if (el.fcUiLowPowerToggle) {
    el.fcUiLowPowerToggle.addEventListener("change", function () {
      var on = el.fcUiLowPowerToggle.checked;
      var payload = {};
      payload[K.UI_LOW_POWER_KEY] = on;
      chrome.storage.local.set(payload, function () {
        if (P.__fcUiLowPower !== on) {
          P.__fcUiLowPower = on;
          if (document.body) document.body.classList.toggle("fc-ui-low-power", on);
          if (el.fcLowPowerHint) el.fcLowPowerHint.hidden = !on;
          restartManifestPolling();
        }
        chrome.storage.local.get([K.INJECT_STATUS_KEY], function (r) {
          if (chrome.runtime && chrome.runtime.lastError) return;
          P.refreshManifestUi(r[K.INJECT_STATUS_KEY], { pingFirst: true });
        });
      });
    });
  }

  if (el.cfgAutoValidEnabled) {
    el.cfgAutoValidEnabled.addEventListener("change", function () {
      var payload = {};
      payload[K.AUTO_VALID_ENABLED_KEY] = el.cfgAutoValidEnabled.checked === true;
      chrome.storage.local.set(payload);
    });
  }

  if (el.cfgRemapInsertEnabled) {
    el.cfgRemapInsertEnabled.addEventListener("change", function () {
      var payload = {};
      payload[K.REMAP_INSERT_ENABLED_KEY] = el.cfgRemapInsertEnabled.checked === true;
      chrome.storage.local.set(payload);
    });
  }

  function normalizeAttributeHotkeyInput_(raw, fallback) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return fallback;
    return s.toLowerCase();
  }

  function displayAttributeHotkey_(raw, fallback) {
    if (raw == null || raw === "") raw = fallback;
    var s = String(raw).trim();
    if (!s) return fallback;
    if (s.toLowerCase() === "pageup") return "PageUp";
    if (s.toLowerCase() === "pagedown") return "PageDown";
    if (s.length === 1) return s.toUpperCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function getAttributeHotkeysFromInputs_() {
    return {
      valid: normalizeAttributeHotkeyInput_(el.cfgHotkeyValid && el.cfgHotkeyValid.value, "h"),
      invalid: normalizeAttributeHotkeyInput_(el.cfgHotkeyInvalid && el.cfgHotkeyInvalid.value, "k"),
      toggleMotion: normalizeAttributeHotkeyInput_(el.cfgHotkeyToggleMotion && el.cfgHotkeyToggleMotion.value, "i"),
      relationChecker: normalizeAttributeHotkeyInput_(el.cfgHotkeyRelationChecker && el.cfgHotkeyRelationChecker.value, "pageup"),
      snapFront: normalizeAttributeHotkeyInput_(el.cfgHotkeySnapFront && el.cfgHotkeySnapFront.value, "b"),
      snapBack: normalizeAttributeHotkeyInput_(el.cfgHotkeySnapBack && el.cfgHotkeySnapBack.value, "n"),
      deleteAllFrames: normalizeAttributeHotkeyInput_(el.cfgHotkeyDeleteAllFrames && el.cfgHotkeyDeleteAllFrames.value, "pagedown")
    };
  }

  function applyAttributeHotkeysToInputs_(cfg) {
    var c = cfg && typeof cfg === "object" ? cfg : {};
    if (el.cfgHotkeyValid) el.cfgHotkeyValid.value = displayAttributeHotkey_(c.valid, "h");
    if (el.cfgHotkeyInvalid) el.cfgHotkeyInvalid.value = displayAttributeHotkey_(c.invalid, "k");
    if (el.cfgHotkeyToggleMotion) el.cfgHotkeyToggleMotion.value = displayAttributeHotkey_(c.toggleMotion, "i");
    if (el.cfgHotkeyRelationChecker) el.cfgHotkeyRelationChecker.value = displayAttributeHotkey_(c.relationChecker, "pageup");
    if (el.cfgHotkeySnapFront) el.cfgHotkeySnapFront.value = displayAttributeHotkey_(c.snapFront, "b");
    if (el.cfgHotkeySnapBack) el.cfgHotkeySnapBack.value = displayAttributeHotkey_(c.snapBack, "n");
    if (el.cfgHotkeyDeleteAllFrames) el.cfgHotkeyDeleteAllFrames.value = displayAttributeHotkey_(c.deleteAllFrames, "pagedown");
  }

  function saveAttributeHotkeysFromInputs_() {
    var payload = {};
    var cfg = getAttributeHotkeysFromInputs_();
    payload[K.ATTRIBUTE_HOTKEYS_KEY] = cfg;
    if (el.cfgHotkeyValid) el.cfgHotkeyValid.value = displayAttributeHotkey_(cfg.valid, "h");
    if (el.cfgHotkeyInvalid) el.cfgHotkeyInvalid.value = displayAttributeHotkey_(cfg.invalid, "k");
    if (el.cfgHotkeyToggleMotion) el.cfgHotkeyToggleMotion.value = displayAttributeHotkey_(cfg.toggleMotion, "i");
    if (el.cfgHotkeyRelationChecker) el.cfgHotkeyRelationChecker.value = displayAttributeHotkey_(cfg.relationChecker, "pageup");
    if (el.cfgHotkeySnapFront) el.cfgHotkeySnapFront.value = displayAttributeHotkey_(cfg.snapFront, "b");
    if (el.cfgHotkeySnapBack) el.cfgHotkeySnapBack.value = displayAttributeHotkey_(cfg.snapBack, "n");
    if (el.cfgHotkeyDeleteAllFrames) el.cfgHotkeyDeleteAllFrames.value = displayAttributeHotkey_(cfg.deleteAllFrames, "pagedown");
    chrome.storage.local.set(payload);
  }

  [
    { input: el.cfgHotkeyValid, fallback: "h" },
    { input: el.cfgHotkeyInvalid, fallback: "k" },
    { input: el.cfgHotkeyToggleMotion, fallback: "i" },
    { input: el.cfgHotkeyRelationChecker, fallback: "pageup" },
    { input: el.cfgHotkeySnapFront, fallback: "b" },
    { input: el.cfgHotkeySnapBack, fallback: "n" },
    { input: el.cfgHotkeyDeleteAllFrames, fallback: "pagedown" }
  ].forEach(function (entry) {
    var input = entry && entry.input;
    if (!input) return;
    input.addEventListener("keydown", function (ev) {
      if (!ev) return;
      if (ev.key === "Tab") return;
      if (ev.key === "Escape") {
        input.blur();
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      ev.preventDefault();
      input.value = displayAttributeHotkey_(ev.key, entry.fallback);
      saveAttributeHotkeysFromInputs_();
    });
    input.addEventListener("change", saveAttributeHotkeysFromInputs_);
    input.addEventListener("blur", saveAttributeHotkeysFromInputs_);
  });

  P.setAppReady(false);
  loadAndRender();
})();
