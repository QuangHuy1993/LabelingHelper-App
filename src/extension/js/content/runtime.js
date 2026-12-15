/**
 * Shared MV3 runtime, storage, DOM & vehicle resolution helpers for content scripts.
 * Attaches globalThis.__FC_CONTENT__.
 */
(function () {
  "use strict";

  var K = globalThis.FC_KEYS || {};
  var INJECT_STATUS_KEY = K.INJECT_STATUS_KEY || "frameCounterInjectStatus";
  var AUTO_VALID_ENABLED_KEY = K.AUTO_VALID_ENABLED_KEY || "frameCounterAutoValidEnabled";
  var REMAP_INSERT_ENABLED_KEY = K.REMAP_INSERT_ENABLED_KEY || "frameCounterRemapInsertEnabled";
  var ATTRIBUTE_HOTKEYS_KEY = K.ATTRIBUTE_HOTKEYS_KEY || "frameCounterAttributeHotkeys";

  /** MV3: sau khi reload extension, script cũ vẫn chạy — chrome.runtime.id có thể throw. */
  function fcExtensionContextOk() {
    try {
      return !!(chrome && chrome.runtime && typeof chrome.runtime.id === "string");
    } catch (e) {
      return false;
    }
  }

  /** Truy cập chrome.storage.* có thể throw "Extension context invalidated" — luôn bọc. */
  function fcTryGetChromeStorageLocal() {
    try {
      return chrome && chrome.storage && chrome.storage.local ? chrome.storage.local : null;
    } catch (e) {
      return null;
    }
  }

  function fcTryGetChromeStorageOnChanged() {
    try {
      return chrome && chrome.storage && chrome.storage.onChanged ? chrome.storage.onChanged : null;
    } catch (e) {
      return null;
    }
  }

  function fcTryGetRuntime() {
    try {
      return chrome ? chrome.runtime : null;
    } catch (e) {
      return null;
    }
  }

  function fcStorageHasRuntimeError() {
    try {
      return !!(chrome.runtime && chrome.runtime.lastError);
    } catch (e) {
      return true;
    }
  }

  function fcSafeStorageGet(keys, callback) {
    if (!fcExtensionContextOk()) return;
    var local = fcTryGetChromeStorageLocal();
    if (!local) return;
    try {
      local.get(keys, function (result) {
        if (!fcExtensionContextOk()) return;
        if (fcStorageHasRuntimeError()) return;
        try {
          callback(result);
        } catch (eCb) {
          /* ignore */
        }
      });
    } catch (e) {
      /* ignore — invalidated sync throw */
    }
  }

  function fcSafeStorageSet(payload, callback) {
    if (!fcExtensionContextOk()) return;
    var local = fcTryGetChromeStorageLocal();
    if (!local) return;
    try {
      local.set(payload, function () {
        if (!fcExtensionContextOk()) return;
        if (callback) {
          try {
            callback();
          } catch (eCb) {
            /* ignore */
          }
        }
      });
    } catch (e) {
      /* ignore — invalidated sync throw */
    }
  }

  function touchInjectStatus(extra) {
    try {
      if (!fcExtensionContextOk()) return;
      if (!fcTryGetChromeStorageLocal()) return;
      var payload = {};
      payload[INJECT_STATUS_KEY] = Object.assign(
        {
          href: typeof location !== "undefined" ? location.href : "",
          origin: typeof location !== "undefined" ? location.origin : "",
          updatedAt: Date.now()
        },
        extra || {}
      );
      fcSafeStorageSet(payload, function () {
        if (fcStorageHasRuntimeError()) {
          try {
            console.error(
              "[Frame Counter] inject status set:",
              chrome.runtime.lastError && chrome.runtime.lastError.message
            );
          } catch (eLog) {
            /* ignore */
          }
        }
      });
    } catch (e) {
      try {
        var msg = e && e.message ? String(e.message) : "";
        if (msg.indexOf("Extension context invalidated") !== -1) return;
        console.error("[Frame Counter] touchInjectStatus", e);
      } catch (e2) {
        /* ignore */
      }
    }
  }

  touchInjectStatus({ phase: "script-start" });

  var logic = typeof globalThis !== "undefined" ? globalThis.FrameCounterLogic : null;
  if (!logic) {
    console.error("[Frame Counter] logic-core did not load; FrameCounterLogic missing.");
    touchInjectStatus({
      phase: "error",
      message:
        "FrameCounterLogic missing — kiểm tra thứ tự js trong manifest (js/logic-core.js trước js/content/runtime.js)."
    });
    return;
  }

  function getAccessibleDocs() {
    var docs = [];
    function add(doc) {
      if (!doc || !doc.documentElement) return;
      if (docs.indexOf(doc) !== -1) return;
      docs.push(doc);
    }
    try {
      add(document);
    } catch (e0) {}
    try {
      if (window.top && window.top.document) add(window.top.document);
    } catch (e1) {}
    var roots = docs.slice();
    for (var r = 0; r < roots.length; r++) {
      try {
        var frames = roots[r].querySelectorAll("iframe");
        for (var i = 0; i < frames.length; i++) {
          try {
            add(frames[i].contentDocument);
          } catch (e2) {}
        }
      } catch (e3) {}
    }
    return docs;
  }

  function fireElementClick(el) {
    if (!el) return false;
    try {
      if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    } catch (e0) {}
    var view = el.ownerDocument && el.ownerDocument.defaultView ? el.ownerDocument.defaultView : window;
    var eventNames = ["pointerdown", "mousedown", "pointerup", "mouseup"];
    for (var i = 0; i < eventNames.length; i++) {
      try {
        var Ctor = eventNames[i].indexOf("pointer") === 0 && view.PointerEvent ? view.PointerEvent : view.MouseEvent;
        el.dispatchEvent(new Ctor(eventNames[i], {
          bubbles: true,
          cancelable: true,
          view: view,
          button: 0,
          buttons: 1,
          which: 1
        }));
      } catch (e1) {}
    }
    try {
      if (typeof el.click === "function") {
        el.click();
      }
    } catch (e2) {}
    try {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      if (window.top && (window.top.scrollY !== 0 || window.top.scrollX !== 0)) {
        window.top.scrollTo(0, 0);
      }
    } catch (eScroll) {}
    return true;
  }

  function normAutoValidText_(text) {
    return String(text == null ? "" : text).replace(/\s+/g, " ").trim().toLowerCase();
  }

  function buttonLabel_(btn) {
    return String((btn && btn.textContent) || "").replace(/\s+/g, " ").trim();
  }

  function isValidityLabelText_(text) {
    var t = normAutoValidText_(text);
    return (
      t.indexOf("是否有效") !== -1 ||
      t.indexOf("is it valid") !== -1 ||
      t === "valid" ||
      t.indexOf("hộp có hợp lệ") !== -1 ||
      t.indexOf("hop co hop le") !== -1
    );
  }

  function isInvalidBoxText_(text) {
    var t = normAutoValidText_(text);
    return t.indexOf("无效框") !== -1 || t.indexOf("hộp không hợp lệ") !== -1 || t.indexOf("hop khong hop le") !== -1;
  }

  function isValidBoxText_(text) {
    var t = normAutoValidText_(text);
    if (isInvalidBoxText_(t)) return false;
    return t.indexOf("有效框") !== -1 || t.indexOf("hộp có hợp lệ") !== -1 || t.indexOf("hop co hop le") !== -1;
  }

  function findObject3dInfo(doc) {
    if (!doc || !doc.querySelectorAll) return null;
    var labelInfos = doc.querySelectorAll(".info-panel .label-info");
    for (var i = 0; i < labelInfos.length; i++) {
      var labelInfo = labelInfos[i];
      var title = labelInfo.querySelector(".label-info-titlebar .title");
      if (title && normAutoValidText_(title.textContent) !== "3d") continue;
      var validityRows = labelInfo.querySelectorAll(".info-row");
      var hasValidity = false;
      for (var j = 0; j < validityRows.length; j++) {
        var rowLabel = validityRows[j].querySelector(".label");
        if (rowLabel && isValidityLabelText_(rowLabel.textContent)) {
          hasValidity = true;
          break;
        }
      }
      if (!hasValidity) continue;
      var open = labelInfo.querySelector(".label-info-titlebar .open, .icons .open, .open");
      if (!open) continue;
      var panel = labelInfo.closest(".sub-info-panel") || labelInfo.closest(".info-panel");
      var panelTitle = panel && panel.querySelector(".sub-info-header .title");
      var obj = panel && panel.querySelector(".object-info");
      var key = [
        panelTitle ? panelTitle.textContent : "",
        obj ? obj.textContent : "",
        labelInfo.textContent
      ].join("|");
      return { doc: doc, open: open, key: normAutoValidText_(key) || "selected-object-3d" };
    }
    return null;
  }

  function findValidityFormItem_(root) {
    if (!root || !root.querySelectorAll) return null;
    var items = root.querySelectorAll(".easyform-form-item");
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var label = item.querySelector(".easyform-form-item-label, label");
      if (label && isValidityLabelText_(label.textContent)) return item;
    }
    return null;
  }

  function findAutoValidModal(doc) {
    if (!doc || !doc.querySelectorAll) return null;
    var modals = doc.querySelectorAll(".modal.react-draggable, .modal");
    for (var i = modals.length - 1; i >= 0; i--) {
      var modal = modals[i];
      if (!modal.querySelector("form.easy-form, form.easyform-form")) continue;
      var title = modal.querySelector(".titlebar .title");
      var titleText = normAutoValidText_(title ? title.textContent : "");
      if (titleText && titleText.indexOf("3d") === -1) continue;
      if (findValidityFormItem_(modal)) return modal;
    }
    return null;
  }

  function findAutoValidSubmitButton(modal) {
    if (!modal || !modal.querySelectorAll) return null;
    var footerBtn = modal.querySelector(".attributes-form-footer button.easyform-btn.easyform-btn-primary");
    if (footerBtn && /^submit$/i.test(buttonLabel_(footerBtn))) return footerBtn;
    var buttons = modal.querySelectorAll("button.easyform-btn.easyform-btn-primary, button[type='submit']");
    for (var i = buttons.length - 1; i >= 0; i--) {
      if (/^submit$/i.test(buttonLabel_(buttons[i]))) return buttons[i];
    }
    return null;
  }

  function isEditableKeyTarget(t) {
    if (!t || !t.closest) return false;
    var el = t.nodeType === 3 ? t.parentElement : t;
    if (!el) return false;
    var tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function isEditableHotkeyTarget_(target) {
    if (!target || !target.closest) return false;
    var tag = target.tagName ? String(target.tagName).toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return true;
    if (target.isContentEditable) return true;
    return !!target.closest("[contenteditable='true']");
  }

  function resolveVehicleIdFromClickTarget(target) {
    if (!target || !target.closest) return null;
    var cubeSel = logic.CUBE_ROW_SELECTOR || "[id$='-cube']";
    var cube = target.closest(cubeSel);
    if (cube) {
      var inner = cube.querySelector(".b-ShapeLabel__value");
      if (inner) {
        var fromInner = logic.getVehicleIdFromLabelElement(inner);
        if (fromInner) return fromInner;
      }
      if (logic.parseVehicleIdFromCubeElementId) {
        var parsed = logic.parseVehicleIdFromCubeElementId(cube.id);
        if (parsed) return parsed;
      }
    }
    var lbl = target.closest(".b-ShapeLabel__value");
    if (lbl) return logic.getVehicleIdFromLabelElement(lbl);
    return null;
  }

  function resolveVehicleFromCurrentOrTopFrame() {
    var local =
      logic.resolveVehicleResolution && logic.resolveVehicleResolution(document);
    if (local && local.vehicleId && local.source !== "record-id") return local;
    try {
      if (
        typeof window !== "undefined" &&
        window.top &&
        window.top !== window &&
        window.top.document &&
        logic.resolveVehicleResolution
      ) {
        var topRes = logic.resolveVehicleResolution(window.top.document);
        if (topRes && topRes.vehicleId && topRes.source !== "record-id") return topRes;
      }
    } catch (e) {
      /* cross-frame access can fail */
    }
    return local || { vehicleId: null, source: null };
  }

  function getEffectiveVehicleId() {
    var resolved = resolveVehicleFromCurrentOrTopFrame();
    if (resolved && resolved.source === "record-id") return null;
    var fromDom = resolved && resolved.vehicleId ? resolved.vehicleId : null;
    var recent = Date.now() - state.lastClickAt < state.CLICK_PRIORITY_MS;
    if (
      recent &&
      state.lastClickedVehicleId &&
      fromDom &&
      fromDom !== state.lastClickedVehicleId
    ) {
      return state.lastClickedVehicleId;
    }
    if (fromDom) return fromDom;
    if (recent && state.lastClickedVehicleId) return state.lastClickedVehicleId;
    return null;
  }

  function syncRemapInsertSetting_(enabled) {
    var val = enabled !== false;
    try {
      localStorage.setItem("__fc_remap_insert_enabled", String(val));
      if (window.top && window.top.localStorage) {
        window.top.localStorage.setItem("__fc_remap_insert_enabled", String(val));
      }
    } catch (e) {}
    try {
      window.postMessage({ type: "FC_REMAP_INSERT_CHANGED", enabled: val }, "*");
      if (window.top && window.top !== window) {
        window.top.postMessage({ type: "FC_REMAP_INSERT_CHANGED", enabled: val }, "*");
      }
    } catch (e) {}
    if (globalThis.FrameCounterLogic && typeof globalThis.FrameCounterLogic.setRemapInsertEnabled === "function") {
      globalThis.FrameCounterLogic.setRemapInsertEnabled(val);
    }
  }

  function refreshRemapInsertSetting_() {
    fcSafeStorageGet([REMAP_INSERT_ENABLED_KEY], function (r) {
      syncRemapInsertSetting_(r ? r[REMAP_INSERT_ENABLED_KEY] !== false : true);
    });
  }

  var LICENSE_STATE_KEY = K.LICENSE_STATE_KEY || "frameCounterLicenseState";
  var licenseState_ = { valid: false, runtimeConfig: null };

  function applyLicenseState_(nextState) {
    licenseState_ = (nextState && typeof nextState === "object")
      ? nextState
      : { valid: false, runtimeConfig: null };
    var isValid = Boolean(
      licenseState_.valid &&
      (!licenseState_.expiresAt || new Date(licenseState_.expiresAt).getTime() > Date.now())
    );
    try {
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.dataset.fcLicensed = isValid ? "1" : "0";
      }
    } catch (e) {}
  }

  function isLicenseValid() {
    if (!licenseState_ || !licenseState_.valid) return false;
    if (licenseState_.expiresAt && new Date(licenseState_.expiresAt).getTime() <= Date.now()) {
      return false;
    }
    return true;
  }

  function getRuntimeConfig() {
    return (licenseState_ && licenseState_.runtimeConfig) || null;
  }

  function initLicenseSync_() {
    fcSafeStorageGet([LICENSE_STATE_KEY], function (r) {
      applyLicenseState_(r && r[LICENSE_STATE_KEY]);
    });
    var onChanged = fcTryGetChromeStorageOnChanged();
    if (onChanged) {
      try {
        onChanged.addListener(function (changes, area) {
          if (area === "local" && changes[LICENSE_STATE_KEY]) {
            applyLicenseState_(changes[LICENSE_STATE_KEY].newValue);
          }
        });
      } catch (e) {}
    }
    var rt = fcTryGetRuntime();
    if (rt && rt.onMessage && typeof rt.onMessage.addListener === "function") {
      try {
        rt.onMessage.addListener(function (msg) {
          if (msg && msg.type === "FC_LICENSE_CHANGED") {
            applyLicenseState_(msg.licenseState);
          }
        });
      } catch (e) {}
    }
  }
  initLicenseSync_();

  function applyUiLanguageDataset_(lang) {
    try {
      var val = lang === "zh-CN" ? "zh-CN" : "vi";
      if (document.documentElement) {
        document.documentElement.dataset.fcUiLanguage = val;
      }
    } catch (e) {}
  }

  function initUiLanguageSync_() {
    var uiLangKey = (K && K.UI_LANGUAGE_KEY) || "frameCounterUiLanguage";
    fcSafeStorageGet([uiLangKey], function (res) {
      applyUiLanguageDataset_(res && res[uiLangKey]);
    });
    var onChanged = fcTryGetChromeStorageOnChanged();
    if (onChanged && onChanged.addListener) {
      try {
        onChanged.addListener(function (changes) {
          if (changes && changes[uiLangKey]) {
            applyUiLanguageDataset_(changes[uiLangKey].newValue);
          }
        });
      } catch (e) {}
    }
  }
  initUiLanguageSync_();

  var state = {
    K: K,
    INJECT_STATUS_KEY: INJECT_STATUS_KEY,
    AUTO_VALID_ENABLED_KEY: AUTO_VALID_ENABLED_KEY,
    REMAP_INSERT_ENABLED_KEY: REMAP_INSERT_ENABLED_KEY,
    ATTRIBUTE_HOTKEYS_KEY: ATTRIBUTE_HOTKEYS_KEY,
    LICENSE_STATE_KEY: LICENSE_STATE_KEY,
    isLicenseValid: isLicenseValid,
    getRuntimeConfig: getRuntimeConfig,
    logic: logic,
    lastClickedVehicleId: null,
    lastClickAt: 0,
    CLICK_PRIORITY_MS: 1500,
    fcExtensionContextOk: fcExtensionContextOk,
    fcTryGetChromeStorageOnChanged: fcTryGetChromeStorageOnChanged,
    fcTryGetRuntime: fcTryGetRuntime,
    fcSafeStorageGet: fcSafeStorageGet,
    fcSafeStorageSet: fcSafeStorageSet,
    touchInjectStatus: touchInjectStatus,
    getAccessibleDocs: getAccessibleDocs,
    fireElementClick: fireElementClick,
    normAutoValidText_: normAutoValidText_,
    buttonLabel_: buttonLabel_,
    isValidityLabelText_: isValidityLabelText_,
    isInvalidBoxText_: isInvalidBoxText_,
    isValidBoxText_: isValidBoxText_,
    findObject3dInfo: findObject3dInfo,
    findValidityFormItem_: findValidityFormItem_,
    findAutoValidModal: findAutoValidModal,
    findAutoValidSubmitButton: findAutoValidSubmitButton,
    isEditableKeyTarget: isEditableKeyTarget,
    isEditableHotkeyTarget_: isEditableHotkeyTarget_,
    resolveVehicleIdFromClickTarget: resolveVehicleIdFromClickTarget,
    getEffectiveVehicleId: getEffectiveVehicleId,
    syncRemapInsertSetting_: syncRemapInsertSetting_,
    refreshRemapInsertSetting_: refreshRemapInsertSetting_
  };

  globalThis.__FC_CONTENT__ = state;
})();
