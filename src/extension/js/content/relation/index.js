/**
 * Relation Checker entrypoint: PageUp hotkey listener, shapes postMessage listener, and public API.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;
  var logic = R.logic;
  var content = R.content;

  // Listen to shapes cache extracted from main world via postMessage
  window.addEventListener("message", function(event) {
    if (event.data && event.data.source === "fc-main" && event.data.type === "FC_SHAPES_EXTRACTED") {
      // console.log("[Frame Counter ISOLATED] Received FC_SHAPES_EXTRACTED via postMessage with keys:", Object.keys(event.data.detail || {}));
      if (event.data.detail) {
        window.__fc_shapes_cache = event.data.detail;
        try {
          localStorage.setItem("__fc_shapes_cache", JSON.stringify(event.data.detail));
          // console.log("[Frame Counter ISOLATED] Successfully saved shape cache to localStorage under key __fc_shapes_cache.");
        } catch (e) {
          console.error("[Frame Counter ISOLATED] Failed to save shapes to localStorage:", e);
        }

        // Force rendering update if the popup is currently visible and a scan is NOT in progress
        if (!R.isScanningInProgress && R.relationCheckerModalEl && R.lastScannedRelationItems && R.lastScannedRelationItems.length > 0 && R.lastScannedFramesMap) {
          // console.log("[Frame Counter ISOLATED] Re-rendering results with newly received shapes cache.");
          R.renderFullResults(R.lastScannedRelationItems, R.lastScannedFramesMap);
        }
      }
    }
  });

  function refreshRelationCheckerHotkey_() {
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        var key = (globalThis.FC_KEYS && globalThis.FC_KEYS.ATTRIBUTE_HOTKEYS_KEY) || "frameCounterAttributeHotkeys";
        chrome.storage.local.get([key], function (r) {
          if (chrome.runtime && chrome.runtime.lastError) return;
          var cfg = r && r[key];
          if (cfg && cfg.relationChecker != null) {
            var val = String(cfg.relationChecker).trim().toLowerCase();
            if (val) R.relationCheckerHotkey = val;
          }
        });
      }
    } catch (e) {}
  }

  function listenRelationCheckerHotkeyChanges_() {
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
        var key = (globalThis.FC_KEYS && globalThis.FC_KEYS.ATTRIBUTE_HOTKEYS_KEY) || "frameCounterAttributeHotkeys";
        chrome.storage.onChanged.addListener(function (changes, area) {
          if (area === "local" && changes[key]) {
            var newCfg = changes[key].newValue;
            if (newCfg && newCfg.relationChecker != null) {
              var val = String(newCfg.relationChecker).trim().toLowerCase();
              if (val) R.relationCheckerHotkey = val;
            }
          }
        });
      }
    } catch (e) {}
  }

  function installPageUpRelationChecker() {
    if (installPageUpRelationChecker.__fcBound) return;
    installPageUpRelationChecker.__fcBound = true;

    refreshRelationCheckerHotkey_();
    listenRelationCheckerHotkeyChanges_();

    var deleteAllHotkey = "pagedown";

    function refreshDeleteAllHotkey_() {
      try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
          var key = (globalThis.FC_KEYS && globalThis.FC_KEYS.ATTRIBUTE_HOTKEYS_KEY) || "frameCounterAttributeHotkeys";
          chrome.storage.local.get([key], function (r) {
            if (chrome.runtime && chrome.runtime.lastError) return;
            var cfg = r && r[key];
            if (cfg && cfg.deleteAllFrames != null) {
              var val = String(cfg.deleteAllFrames).trim().toLowerCase();
              if (val) deleteAllHotkey = val;
            }
          });
        }
      } catch (e) {}
    }

    refreshDeleteAllHotkey_();

    function onKeydown(ev) {
      if (content && typeof content.isLicenseValid === "function" && !content.isLicenseValid()) {
        return;
      }
      if (logic && typeof logic.remapInsertKeyEvent === "function") {
        logic.remapInsertKeyEvent(ev);
      }
      var pressedKey = ev.key ? String(ev.key).trim().toLowerCase() : "";
      var pressedCode = ev.code ? String(ev.code).trim().toLowerCase() : "";

      // Debug: in ra phím vừa nhận được nếu là phím page
      if (pressedKey.indexOf("page") !== -1 || pressedCode.indexOf("page") !== -1) {
        console.log("🎹 [FC KEYDOWN] Key:", pressedKey, "| Code:", pressedCode, "| Win:", window.location.pathname);
      }

      // 1. Phím tắt mở Relation Checker (PageUp)
      if (pressedKey === R.relationCheckerHotkey || pressedCode === R.relationCheckerHotkey || (R.relationCheckerHotkey === "pageup" && (pressedKey === "pageup" || pressedCode === "pageup"))) {
        if (content && typeof content.isEditableKeyTarget === "function" && content.isEditableKeyTarget(ev.target)) return;
        
        var isLidarToolFrame = (location.pathname.indexOf("lidar.html") !== -1) ||
                               Boolean(document.querySelector("canvas")) ||
                               Boolean(document.querySelector(".relationship-list")) ||
                               Boolean(document.querySelector(".b-Sidebar"));
        if (!isLidarToolFrame && window.self !== window.top) {
          return;
        }

        console.log("🚀 [FC] Kích hoạt mở Popup PageUp!");
        ev.preventDefault();
        ev.stopPropagation();
        R.toggleRelationCheckerPopup();
        return;
      }
      
      // 2. Phím tắt Xóa xe All frames (PageDown)
      var isDelMatched = (pressedKey === deleteAllHotkey || pressedCode === deleteAllHotkey) ||
        (deleteAllHotkey === "pagedown" && (pressedKey === "pagedown" || pressedCode === "pagedown")) ||
        (deleteAllHotkey === "delete" && (pressedKey === "delete" || pressedCode === "delete"));

      if (isDelMatched) {
        if (content && typeof content.isEditableKeyTarget === "function" && content.isEditableKeyTarget(ev.target)) {
          console.warn("⚠️ [FC] Bỏ qua PageDown vì đang gõ trong input/textarea!");
          return;
        }

        console.log("⚡ [FC] Nhận lệnh PageDown XÓA TẤT CẢ FRAMES! Đang quét timeline...");
        ev.preventDefault();
        ev.stopPropagation();

        // Thực thi tìm xe sidebar (hoặc timeline) và kích hoạt xoá tất cả frames
        (function doDeleteAllFrames() {
          var docs = [document];
          try { if (window.top && window.top.document && docs.indexOf(window.top.document) === -1) docs.push(window.top.document); } catch(e){}
          document.querySelectorAll("iframe").forEach(function(f) {
            try { if (f.contentDocument && docs.indexOf(f.contentDocument) === -1) docs.push(f.contentDocument); } catch(e){}
          });

          // 1. LẤY ID XE ĐANG ACTIVE HOẶC ĐƯỢC CHỌN
          var currentId = (content && typeof content.getEffectiveVehicleId === "function" && content.getEffectiveVehicleId()) || "";
          if (!currentId && window.FC_LAST_CLICKED_VEHICLE_ID) {
            currentId = window.FC_LAST_CLICKED_VEHICLE_ID;
          }

          var targetEl = null;

          // 2. ƯU TIÊN SỐ 1: Tìm thẻ xe bên danh sách Sidebar (vì tool LidarAnnotation lưu ID chuẩn ở đây)
          for (var cdi = 0; cdi < docs.length; cdi++) {
            var cDoc = docs[cdi];
            if (!cDoc || !cDoc.querySelectorAll) continue;

            if (currentId) {
              var cEl = cDoc.getElementById(currentId + "-cube") || cDoc.querySelector("[id='" + currentId + "-cube']");
              if (cEl) { targetEl = cEl; break; }
            }
            var selCubes = cDoc.querySelectorAll("[id$='-cube'].b-ShapeLabel--selected, [id$='-cube'].selected, .b-ShapeLabel--selected");
            if (selCubes.length > 0) { targetEl = selCubes[0]; break; }
          }

          // 3. Fallback: Nếu không tìm thấy thẻ ở Sidebar thì mới tìm active frame-card trên timeline
          if (!targetEl) {
            for (var di = 0; di < docs.length; di++) {
              targetEl = docs[di].querySelector(".frame-card.current, .frame-card.active, .frame-card-row-inner .frame-card.key, .frame-card-row-inner .frame-card:not(.empty)");
              if (targetEl) break;
            }
          }

          if (!targetEl) {
            console.error("❌ [FC] Không tìm thấy đối tượng xe nào đang được chọn để xóa!");
            return;
          }

          console.log("🎯 [FC] Tìm thấy đối tượng mục tiêu:", targetEl);
          var oDoc = targetEl.ownerDocument || document;
          var w = oDoc.defaultView || window;

          // 4. BƯỚC QUAN TRỌNG: CLICK CHUỘT TRÁI VÀO ĐỐI TƯỢNG ĐỂ TOOL NẠP ID VÀO STATE
          var clickEl = targetEl.querySelector(".b-ShapeLabel__value, .b-ShapeLabel__header") || targetEl;
          try {
            clickEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: w, button: 0 }));
            clickEl.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: w, button: 0 }));
            clickEl.click();
          } catch(eLeft) {}

          // 5. SAU KHI ĐÃ SET STATE, BẮN CHUỘT PHẢI ĐỂ MỞ MENU
          setTimeout(function() {
            var r = clickEl.getBoundingClientRect();
            var cx = r.left + r.width / 2;
            var cy = r.top + r.height / 2;

            var eInit = {
              bubbles: true,
              cancelable: true,
              view: w,
              button: 2,
              buttons: 2,
              which: 3,
              clientX: cx,
              clientY: cy,
              screenX: cx,
              screenY: cy
            };

            try {
              if (typeof PointerEvent !== "undefined") {
                clickEl.dispatchEvent(new PointerEvent("pointerdown", eInit));
                clickEl.dispatchEvent(new PointerEvent("pointerup", eInit));
              }
            } catch(eP) {}

            clickEl.dispatchEvent(new MouseEvent("mousedown", eInit));
            clickEl.dispatchEvent(new MouseEvent("mouseup", eInit));
            clickEl.dispatchEvent(new MouseEvent("contextmenu", eInit));
            console.log("👉 [FC] Đã dispatch contextmenu lên đối tượng. Đang chờ menu xuất hiện...");

            var pTimer = setInterval(function() {
              for (var d = 0; d < docs.length; d++) {
                var items = docs[d].querySelectorAll(".context-menu-item, .b-ShapeMenu li, .b-ShapeMenu a, [class*='context-menu'] *");
                for (var it = 0; it < items.length; it++) {
                  var t = (items[it].textContent || "").trim().toLowerCase();
                  if (t === "delete all frames" || t.indexOf("delete all frames") !== -1 || t.indexOf("delete from all frames") !== -1) {
                    var clickTarget = items[it].querySelector("a") || items[it];
                    console.log("💥 [FC] BẤM NÚT:", clickTarget);

                    try {
                      clickTarget.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: w }));
                      clickTarget.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: w }));
                      clickTarget.click();
                    } catch(eC1) {}

                    try {
                      if (content && typeof content.fireElementClick === "function") content.fireElementClick(clickTarget);
                    } catch(eClick) {}

                    if (clickTarget !== items[it]) {
                      try { items[it].click(); } catch(eC2) {}
                    }

                    clearInterval(pTimer);

                    // Tự bấm OK nếu có modal xác nhận
                    setTimeout(function() {
                      for (var md = 0; md < docs.length; md++) {
                        var okBtns = docs[md].querySelectorAll(".ant-modal-confirm-btns .ant-btn-primary, .ant-modal .ant-btn-primary, .modal .btn-primary");
                        for (var ob = 0; ob < okBtns.length; ob++) {
                          console.log("✅ [FC] Tự bấm xác nhận Modal OK");
                          okBtns[ob].click();
                        }
                      }
                    }, 40);
                    return;
                  }
                }
              }
            }, 25);

            setTimeout(function() { clearInterval(pTimer); }, 1500);
          }, 35);
        })();

        return;
      }

      if (ev.key === "Escape") {
        R.closeRelationCheckerPopup();
      }
    }

    window.addEventListener("keydown", onKeydown, true);
    try {
      if (typeof window !== "undefined" && window.top && window.top !== window) {
        window.top.addEventListener("keydown", onKeydown, true);
      }
    } catch(eTop) {}
  }

  globalThis.FrameCounterRelationChecker = {
    install: installPageUpRelationChecker,
    toggle: R.toggleRelationCheckerPopup,
    open: R.openRelationCheckerPopup,
    close: R.closeRelationCheckerPopup
  };

  installPageUpRelationChecker();
})();
