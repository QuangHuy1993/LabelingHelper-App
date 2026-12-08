/**
 * Content script entrypoint: exposes FrameCounterContent and wires observers/listeners.
 */
(function () {
  "use strict";

  var C = globalThis.__FC_CONTENT__;
  if (!C) return;

  var observeStarted = false;

  function installClickCaptureOnDoc_(doc) {
    if (!doc || doc.__fcClickCaptureBound) return;
    try {
      doc.__fcClickCaptureBound = true;
    } catch (e0) {}
    doc.addEventListener(
      "click",
      function (ev) {
        var id = C.resolveVehicleIdFromClickTarget(ev.target);
        if (id) {
          C.lastClickedVehicleId = id;
          C.lastClickAt = Date.now();
          if (C.scheduleAutoValidCheck) C.scheduleAutoValidCheck(260);
        }
      },
      true
    );
    doc.addEventListener(
      "contextmenu",
      function (ev) {
        var id = C.resolveVehicleIdFromClickTarget(ev.target);
        if (id) {
          C.lastClickedVehicleId = id;
          C.lastClickAt = Date.now();
        }
      },
      true
    );
  }

  function installClickCapture() {
    var docs = C.getAccessibleDocs();
    for (var i = 0; i < docs.length; i++) {
      installClickCaptureOnDoc_(docs[i]);
    }
  }

  globalThis.FrameCounterContent = {
    getEffectiveVehicleId: C.getEffectiveVehicleId,
    selectVehicleOnPage: C.selectVehicleOnPage,
    getAccessibleDocs: C.getAccessibleDocs,
    fireElementClick: C.fireElementClick,
    findObject3dInfo: C.findObject3dInfo,
    isEditableKeyTarget: C.isEditableKeyTarget,
    touchInjectStatus: C.touchInjectStatus,
    findAutoValidModal: C.findAutoValidModal,
    applyAttributeFormAction_: C.applyAttributeFormAction_,
    triggerDeleteAllFrames_: C.triggerDeleteAllFrames_
  };

  function observe(root) {
    C.touchInjectStatus({ phase: "observe", root: root.tagName || "?" });
    if (C.refreshAutoValidSetting_) C.refreshAutoValidSetting_();
    C.refreshRemapInsertSetting_();
    installClickCapture();
    if (C.installAttributePresetHotkeys) C.installAttributePresetHotkeys();
    if (C.installVehicleNavigationHotkeys) C.installVehicleNavigationHotkeys();
    if (globalThis.FrameCounterRelationChecker && globalThis.FrameCounterRelationChecker.install) {
      globalThis.FrameCounterRelationChecker.install();
    }

    var rt = C.fcTryGetRuntime();
    if (rt && rt.onMessage && !observe.__fcPingBound) {
      observe.__fcPingBound = true;
      rt.onMessage.addListener(function (msg, sender, sendResponse) {
        try {
          if (!C.fcExtensionContextOk()) return;
          if (!msg || msg.type !== "FC_PING") return;
          C.touchInjectStatus({ phase: "ping" });
          sendResponse && sendResponse({ ok: true });
        } catch (e) {
          try {
            sendResponse && sendResponse({ ok: false });
          } catch (e2) {
            /* ignore */
          }
        }
      });
    }

    var observer = new MutationObserver(function (mutations) {
      if (!C.autoValidEnabled || !C.scheduleAutoValidCheck) return;
      var relevant = false;
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.addedNodes && m.addedNodes.length > 0) {
          relevant = true;
          break;
        }
        var t = m.target;
        if (t && t.classList && (t.classList.contains("easyform-modal") || t.classList.contains("ant-modal") || t.classList.contains("easyform-form"))) {
          relevant = true;
          break;
        }
      }
      if (relevant) C.scheduleAutoValidCheck(240);
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"]
    });

    var storageOnChanged = C.fcTryGetChromeStorageOnChanged();
    if (storageOnChanged) {
      try {
        storageOnChanged.addListener(function (changes, areaName) {
          try {
            if (!C.fcExtensionContextOk()) return;
            if (areaName !== "local") return;
            if (changes[C.AUTO_VALID_ENABLED_KEY] && C.setAutoValidEnabled_) {
              C.setAutoValidEnabled_(changes[C.AUTO_VALID_ENABLED_KEY].newValue === true);
              if (C.autoValidEnabled && C.scheduleAutoValidCheck) C.scheduleAutoValidCheck(120);
            }
            if (changes[C.REMAP_INSERT_ENABLED_KEY]) {
              C.syncRemapInsertSetting_(changes[C.REMAP_INSERT_ENABLED_KEY].newValue !== false);
            }
            if (changes[C.ATTRIBUTE_HOTKEYS_KEY] && C.setAttributeHotkeys_) {
              C.setAttributeHotkeys_(changes[C.ATTRIBUTE_HOTKEYS_KEY].newValue);
            }
          } catch (e) {
            /* ignore */
          }
        });
      } catch (eObs) {
        /* ignore */
      }
    }

    setInterval(function () {
      try {
        if (C.fcExtensionContextOk()) C.touchInjectStatus({ phase: "heartbeat" });
      } catch (e) {
        /* ignore */
      }
    }, 30000);
  }

  function tryStartObserve() {
    if (observeStarted) return;
    var root = document.body || document.documentElement;
    if (!root) {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", tryStartObserve);
        return;
      }
      requestAnimationFrame(tryStartObserve);
      return;
    }
    observeStarted = true;
    observe(root);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tryStartObserve);
  } else {
    tryStartObserve();
  }
})();
