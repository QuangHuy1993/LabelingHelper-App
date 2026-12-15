/**
 * Attribute preset hotkeys (H/K/N/M/I, CIPO 1-5), sidebar navigation (; / '), and Delete All Frames (PageDown).
 */
(function () {
  "use strict";

  var C = globalThis.__FC_CONTENT__;
  if (!C) return;

  var logic = C.logic;
  var attributePresetHotkeys = {
    valid: "h",
    invalid: "k",
    toggleMotion: "i",
    deleteAllFrames: "pagedown"
  };
  var attributePresetInFlight = false;

  function isOcclusionLabelText_(text) {
    var t = C.normAutoValidText_(text);
    return (
      t.indexOf("遮挡率") !== -1 ||
      t.indexOf("occlusion") !== -1 ||
      t.indexOf("tỉ lệ che phủ") !== -1 ||
      t.indexOf("ti le che phu") !== -1
    );
  }

  function isMotionLabelText_(text) {
    var t = C.normAutoValidText_(text);
    return (
      t.indexOf("动静态属性") !== -1 ||
      t.indexOf("thuộc tính động hoặc tĩnh") !== -1 ||
      t.indexOf("thuoc tinh dong hoac tinh") !== -1 ||
      t.indexOf("motion") !== -1 ||
      t.indexOf("dynamic") !== -1
    );
  }

  function isMovingStateValue_(val) {
    var s = String(val || "").trim().toLowerCase();
    return (
      s === "moving" ||
      s === "dynamic" ||
      s.indexOf("moving") !== -1 ||
      s.indexOf("dynamic") !== -1 ||
      s.indexOf("运动") !== -1 ||
      s.indexOf("行驶") !== -1 ||
      s.indexOf("chuyển động") !== -1 ||
      s.indexOf("chuyen dong") !== -1
    );
  }

  function isCityVehicleLabelText_(text) {
    var t = C.normAutoValidText_(text);
    return (
      t.indexOf("市政车辆分类") !== -1 ||
      t.indexOf("subname") !== -1 ||
      t.indexOf("phân loại xe đô thị") !== -1 ||
      t.indexOf("phan loai xe do thi") !== -1
    );
  }

  function isCargoLabelText_(text) {
    var t = C.normAutoValidText_(text);
    return (
      t.indexOf("载货属性") !== -1 ||
      t.indexOf("with_cargo") !== -1 ||
      t.indexOf("thuộc tính hàng hóa") !== -1 ||
      t.indexOf("thuoc tinh hang hoa") !== -1
    );
  }

  function isTrailedLabelText_(text) {
    var t = C.normAutoValidText_(text);
    return (
      t.indexOf("是否被拖") !== -1 ||
      t.indexOf("trailed") !== -1 ||
      t.indexOf("có bị kéo đi") !== -1 ||
      t.indexOf("co bi keo di") !== -1
    );
  }

  function isJiraObjLabelText_(text) {
    var t = C.normAutoValidText_(text);
    return (
      t.indexOf("关键目标") !== -1 ||
      t.indexOf("jira_key_obj") !== -1 ||
      t.indexOf("mục tiêu liên quan") !== -1 ||
      t.indexOf("muc tieu lien quan") !== -1
    );
  }

  function findFormItemByLabel_(root, predicate) {
    if (!root || !root.querySelectorAll || typeof predicate !== "function") return null;
    var items = root.querySelectorAll(".easyform-form-item");
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var label = item.querySelector(".easyform-form-item-label, label");
      if (label && predicate(label.textContent)) return item;
    }
    return null;
  }

  function findAttributeFormItem_(root, field) {
    if (field === "valid") return C.findValidityFormItem_(root);
    if (field === "occlusion") return findFormItemByLabel_(root, isOcclusionLabelText_);
    if (field === "motion") return findFormItemByLabel_(root, isMotionLabelText_);
    if (field === "cipo") return findFormItemByLabel_(root, function (text) {
      return C.normAutoValidText_(text).indexOf("cipo") !== -1;
    });
    if (field === "city") return findFormItemByLabel_(root, isCityVehicleLabelText_);
    if (field === "cargo") return findFormItemByLabel_(root, isCargoLabelText_);
    if (field === "trailed") return findFormItemByLabel_(root, isTrailedLabelText_);
    if (field === "jira") return findFormItemByLabel_(root, isJiraObjLabelText_);
    return null;
  }

  function clickRadioValueInItem_(item, value) {
    if (!item || value == null) return false;
    var inputs = item.querySelectorAll("input.easyform-radio-input, input[type='radio']");
    var target = null;
    var want = String(value).trim().toLowerCase();

    if (want === "dynamic" || want === "moving") {
      want = "moving";
    } else if (want === "static" || want === "parked") {
      want = "parked";
    }

    var isMovingQuery = want === "moving";
    var isStaticQuery = want === "parked";

    var isOccludedQuery = (
      want === "occluded" ||
      want === "30-70" ||
      want === "30%-70%" ||
      want === "30%~70%" ||
      (want.indexOf("30") !== -1 && want.indexOf("70") !== -1)
    );
    var isNoOcclusionQuery = (
      want === "no occlusion" ||
      want === "unoccluded" ||
      want === "none" ||
      want === "0-30" ||
      want === "0-30%" ||
      want === "under 30" ||
      want === "under 30%" ||
      want === "<30" ||
      want === "<30%" ||
      want === "slightly occluded" ||
      want.indexOf("slightly") !== -1
    );
    var isHeavilyOccludedQuery = (
      want === "heavily occluded" ||
      want === "70-100" ||
      want === "70%-100%" ||
      want === "70%~100%" ||
      (want.indexOf("70") !== -1 && (want.indexOf("100") !== -1 || want.indexOf(">70") !== -1))
    );

    var isTrueQuery = (
      want === "true" ||
      want === "yes" ||
      want === "có" ||
      want === "是" ||
      want === "1"
    );
    var isFalseQuery = (
      want === "false" ||
      want === "no" ||
      want === "không" ||
      want === "否" ||
      want === "0"
    );

    var isOcclusionQuery = isOccludedQuery || isNoOcclusionQuery || isHeavilyOccludedQuery;

    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i];
      var val = String(input.value).trim().toLowerCase();
      var label = input.closest("label") || input.closest(".easyform-radio-wrapper") || input.parentElement;
      var labelText = String(label ? label.textContent : "").trim().toLowerCase();

      if (!isOcclusionQuery && (val === want || val === "cipo" + want || "cipo" + val === want)) {
        target = input;
        break;
      }
      if (!isOcclusionQuery && (labelText === want || (want && labelText.indexOf(want) !== -1))) {
        target = input;
        break;
      }
      if (isNoOcclusionQuery) {
        if (classifyOcclusionState_(val) === "slight" || classifyOcclusionState_(labelText) === "slight") {
          target = input;
          break;
        }
      }
      if (isOccludedQuery) {
        if (classifyOcclusionState_(val) === "medium" || classifyOcclusionState_(labelText) === "medium") {
          target = input;
          break;
        }
      }
      if (isHeavilyOccludedQuery) {
        if (classifyOcclusionState_(val) === "heavy" || classifyOcclusionState_(labelText) === "heavy") {
          target = input;
          break;
        }
      }
      if (isTrueQuery) {
        if (
          val === "true" || val === "yes" || val === "1" ||
          labelText === "true" || labelText === "yes" || labelText === "có" || labelText === "是" ||
          /\byes\b/.test(labelText) || labelText.indexOf("có") !== -1 || labelText.indexOf("是") !== -1
        ) {
          target = input;
          break;
        }
      }
      if (isFalseQuery) {
        if (
          val === "false" || val === "no" || val === "0" ||
          labelText === "false" || labelText === "no" || labelText === "không" || labelText === "否" ||
          /\bno\b/.test(labelText) || labelText.indexOf("không") !== -1 || labelText.indexOf("khong") !== -1 || labelText.indexOf("否") !== -1
        ) {
          target = input;
          break;
        }
      }
      if (isMovingQuery) {
        if (
          val === "moving" || val === "dynamic" ||
          labelText.indexOf("moving") !== -1 || labelText.indexOf("dynamic") !== -1 ||
          labelText.indexOf("运动") !== -1 || labelText.indexOf("行驶") !== -1 ||
          labelText.indexOf("chuyển động") !== -1 || labelText.indexOf("chuyen dong") !== -1
        ) {
          target = input;
          break;
        }
      }
      if (isStaticQuery) {
        if (
          val === "parked" || val === "static" || val === "stationary" ||
          labelText.indexOf("parked") !== -1 || labelText.indexOf("static") !== -1 || labelText.indexOf("stationary") !== -1 ||
          labelText.indexOf("静止") !== -1 || labelText.indexOf("停放") !== -1 ||
          labelText.indexOf("đứng im") !== -1 || labelText.indexOf("dung im") !== -1 ||
          labelText === "đỗ" || labelText === "do"
        ) {
          target = input;
          break;
        }
      }
    }

    if (!target && isOccludedQuery && inputs.length >= 2) {
      target = inputs[1];
    }
    if (!target && isNoOcclusionQuery && inputs.length >= 1) {
      target = inputs[0];
    }
    if (!target && isHeavilyOccludedQuery && inputs.length >= 3) {
      target = inputs[2];
    }

    if (!target) return false;
    if (
      target.checked ||
      target.closest(".easyform-radio-wrapper-checked") ||
      target.closest(".easyform-radio-checked")
    ) {
      return true;
    }
    var targetLabel = target.closest("label.easyform-radio-wrapper") || target.closest("label") || target;
    C.fireElementClick(targetLabel);
    try {
      var view = target.ownerDocument && target.ownerDocument.defaultView ? target.ownerDocument.defaultView : window;
      target.checked = true;
      target.dispatchEvent(new view.Event("input", { bubbles: true }));
      target.dispatchEvent(new view.Event("change", { bubbles: true }));
    } catch (e) {}
    return true;
  }

  function getCheckedRadioValueInItem_(item) {
    if (!item || !item.querySelectorAll) return "";
    var inputs = item.querySelectorAll("input.easyform-radio-input, input[type='radio']");
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i];
      if (
        input.checked ||
        input.closest(".easyform-radio-wrapper-checked") ||
        input.closest(".easyform-radio-checked")
      ) {
        var val = String(input.value || "").trim();
        if (val) return val;
        var label = input.closest("label") || input.closest(".easyform-radio-wrapper") || input.parentElement;
        return String(label ? label.textContent : "").trim();
      }
    }
    return "";
  }

  function ensureApplyAllSwitchOnForItem_(item) {
    if (!item) return false;
    var switches = item.querySelectorAll("button[role='switch'].easyform-switch, button[role='switch']");
    for (var i = 0; i < switches.length; i++) {
      var sw = switches[i];
      var label = sw.closest("label");
      var text = String(label ? label.textContent : sw.textContent).toLowerCase();
      if (text.indexOf("apply to all following frames") === -1 && text.indexOf("应用到") === -1) continue;
      var on =
        sw.getAttribute("aria-checked") === "true" ||
        (sw.classList && sw.classList.contains("easyform-switch-checked"));
      if (!on) {
        C.fireElementClick(sw);
      }
      return true;
    }
    return false;
  }

  function ensureApplyAllSwitchOffForItem_(item) {
    if (!item) return false;
    var switches = item.querySelectorAll("button[role='switch'].easyform-switch, button[role='switch']");
    for (var i = 0; i < switches.length; i++) {
      var sw = switches[i];
      var label = sw.closest("label");
      var text = String(label ? label.textContent : sw.textContent).toLowerCase();
      if (text.indexOf("apply to all following frames") === -1 && text.indexOf("应用到") === -1) continue;
      var on =
        sw.getAttribute("aria-checked") === "true" ||
        (sw.classList && sw.classList.contains("easyform-switch-checked"));
      if (on) {
        C.fireElementClick(sw);
      }
      return true;
    }
    return false;
  }

  function getCurrentOcclusionText_(doc) {
    if (!doc || !doc.querySelectorAll) return "";
    var rows = doc.querySelectorAll(".info-panel .info-row, .info-row");
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var label = row.querySelector(".label");
      if (label && isOcclusionLabelText_(label.textContent)) {
        var value = row.querySelector(".value");
        if (value) return String(value.textContent).trim();
      }
    }
    return "";
  }

  function getActiveOcclusionText_() {
    var docs = C.getAccessibleDocs();
    for (var i = 0; i < docs.length; i++) {
      var text = getCurrentOcclusionText_(docs[i]);
      if (text) return text;
    }
    return "";
  }

  function classifyOcclusionState_(raw) {
    var s = String(raw || "").trim().toLowerCase();
    if (!s) return "";
    if (
      s.indexOf("slightly") !== -1 ||
      s.indexOf("<30") !== -1 ||
      s.indexOf("under 30") !== -1 ||
      s.indexOf("0-30") !== -1 ||
      s.indexOf("0~30") !== -1 ||
      s.indexOf("unoccluded") !== -1 ||
      s.indexOf("no occlusion") !== -1 ||
      s === "none"
    ) {
      return "slight";
    }
    if (
      s.indexOf("heavily") !== -1 ||
      s.indexOf(">70") !== -1 ||
      s.indexOf("70-100") !== -1 ||
      s.indexOf("70~100") !== -1 ||
      s.indexOf("nghiêm trọng") !== -1 ||
      s.indexOf("nghiem trong") !== -1 ||
      s.indexOf("严重") !== -1
    ) {
      return "heavy";
    }
    if (
      (s.indexOf("30") !== -1 && s.indexOf("70") !== -1) ||
      s.indexOf("partially") !== -1 ||
      s.indexOf("moderately") !== -1 ||
      s.indexOf("trung bình") !== -1 ||
      s.indexOf("trung binh") !== -1 ||
      s.indexOf("occluded") !== -1
    ) {
      return "medium";
    }
    return "";
  }

  function getToggledOcclusionValue_(item) {
    var text = getActiveOcclusionText_();
    var activeState = classifyOcclusionState_(text);
    if (activeState) {
      return activeState === "medium" ? "slightly occluded" : "occluded";
    }

    var currentVal = getCheckedRadioValueInItem_(item);
    var checkedState = classifyOcclusionState_(currentVal);
    if (checkedState) {
      return checkedState === "medium" ? "slightly occluded" : "occluded";
    }
    return "occluded";
  }

  function applyAttributeFormAction_(modal, action) {
    if (!modal || !action) return false;
    var item = findAttributeFormItem_(modal, action.field);
    if (!item) return false;
    if (action.onlyIfEmpty && getCheckedRadioValueInItem_(item)) {
      return true;
    }
    var value = action.value;
    if (value === "__toggle_motion__") {
      value = isMovingStateValue_(getCheckedRadioValueInItem_(item)) ? "parked" : "moving";
    } else if (value === "__toggle_occlusion__") {
      value = getToggledOcclusionValue_(item);
    }
    var success = clickRadioValueInItem_(item, value);
    if (action.applyAll) ensureApplyAllSwitchOnForItem_(item);
    else if (action.applyAll === false) ensureApplyAllSwitchOffForItem_(item);
    return success;
  }

  function getAttributePresetActions_(preset) {
    if (preset && preset.indexOf("cipo-all:") === 0) {
      return [{ field: "cipo", value: preset.split(":")[1], applyAll: true }];
    }
    if (preset && preset.indexOf("cipo:") === 0) {
      return [{ field: "cipo", value: preset.split(":")[1], applyAll: false }];
    }
    if (preset === "toggle-motion-all") {
      return [{ field: "motion", value: "__toggle_motion__", applyAll: true }];
    }
    if (preset === "toggle-motion") {
      return [{ field: "motion", value: "__toggle_motion__", applyAll: false }];
    }
    if (preset === "invalid") {
      return [
        { field: "valid", value: "no", applyAll: true },
        { field: "occlusion", value: "heavily occluded", applyAll: true },
        { field: "cipo", value: "4", applyAll: true }
      ];
    }
    if (preset === "invalid-frame") {
      return [
        { field: "valid", value: "no", applyAll: false },
        { field: "occlusion", value: "heavily occluded", applyAll: false },
        { field: "cipo", value: "4", applyAll: false }
      ];
    }
    if (preset === "defaults-all" || preset === "defaults-frame") {
      var applyDefaultsAll = preset === "defaults-all";
      return [
        { field: "city", value: "None", applyAll: applyDefaultsAll },
        { field: "cargo", value: "no", applyAll: applyDefaultsAll },
        { field: "trailed", value: "no", applyAll: applyDefaultsAll },
        { field: "jira", value: "False", applyAll: applyDefaultsAll }
      ];
    }
    var applyAll = preset !== "valid-frame" && preset !== "valid-frame-slight";
    return [
      { field: "valid", value: "yes", applyAll: applyAll },
      { field: "occlusion", value: "__toggle_occlusion__", applyAll: applyAll },
      { field: "city", value: "None", applyAll: applyAll, onlyIfEmpty: true },
      { field: "cargo", value: "no", applyAll: applyAll, onlyIfEmpty: true },
      { field: "trailed", value: "no", applyAll: applyAll, onlyIfEmpty: true },
      { field: "jira", value: "False", applyAll: applyAll, onlyIfEmpty: true }
    ];
  }

  function normalizeAttributeHotkey_(raw, fallback) {
    var s = String(raw == null ? "" : raw).trim().toLowerCase();
    return s || fallback;
  }

  function setAttributeHotkeys_(cfg) {
    var c = cfg && typeof cfg === "object" ? cfg : {};
    attributePresetHotkeys = {
      valid: normalizeAttributeHotkey_(c.valid, "h"),
      invalid: normalizeAttributeHotkey_(c.invalid, "k"),
      toggleMotion: normalizeAttributeHotkey_(c.toggleMotion, "i"),
      deleteAllFrames: normalizeAttributeHotkey_(c.deleteAllFrames, "pagedown")
    };
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.dataset.fcSnapFrontKey = normalizeAttributeHotkey_(c.snapFront, "b");
      document.documentElement.dataset.fcSnapBackKey = normalizeAttributeHotkey_(c.snapBack, "n");
    }
  }

  function refreshAttributeHotkeys_() {
    C.fcSafeStorageGet([C.ATTRIBUTE_HOTKEYS_KEY], function (r) {
      setAttributeHotkeys_(r && r[C.ATTRIBUTE_HOTKEYS_KEY]);
    });
  }

  function keyMatchesAttributeHotkey_(evKey, configured) {
    var k = normalizeAttributeHotkey_(evKey, "");
    var c = normalizeAttributeHotkey_(configured, "");
    return !!k && !!c && k === c;
  }

  function eventMatchesConfiguredHotkey_(ev, configured) {
    var c = normalizeAttributeHotkey_(configured, "");
    if (!c) return false;
    if (keyMatchesAttributeHotkey_(ev && ev.key, c)) return true;
    if (c.length === 1 && c >= "a" && c <= "z") {
      return String((ev && ev.code) || "") === "Key" + c.toUpperCase();
    }
    return false;
  }

  function getDigitOneToFiveFromKeyEvent_(ev) {
    var code = String((ev && ev.code) || "");
    var m = /^Digit([1-5])$/.exec(code);
    if (m) return m[1];
    var key = String((ev && ev.key) || "");
    if (/^[1-5]$/.test(key)) return key;
    var shiftMap = { "!": "1", "@": "2", "#": "3", "$": "4", "%": "5" };
    if (shiftMap[key]) return shiftMap[key];
    return "";
  }

  function isQaPageUrl_() {
    try {
      var urls = [location.href];
      if (window.top && window.top !== window && window.top.location) {
        urls.unshift(window.top.location.href);
      }
      for (var i = 0; i < urls.length; i++) {
        var u = String(urls[i] || "");
        if (/jobType=QA\b/i.test(u) || /qa-task-start/i.test(u)) return true;
      }
    } catch (e) {}
    return false;
  }

  function waitAndApplyAttributePreset_(doc, key, preset, attempt) {
    if (!C.fcExtensionContextOk()) {
      attributePresetInFlight = false;
      return;
    }
    var n = typeof attempt === "number" ? attempt : 0;
    var modal = C.findAutoValidModal(doc);
    if (!modal) {
      if (n < 10) {
        setTimeout(function () {
          waitAndApplyAttributePreset_(doc, key, preset, n + 1);
        }, 30);
        return;
      }
      attributePresetInFlight = false;
      return;
    }
    var actions = getAttributePresetActions_(preset);
    for (var i = 0; i < actions.length; i++) {
      var item = findAttributeFormItem_(modal, actions[i].field);
      if (item) {
        if (actions[i].onlyIfEmpty && getCheckedRadioValueInItem_(item)) {
          actions[i].skip = true;
          continue;
        }
        if (actions[i].value === "__toggle_motion__") {
          actions[i].value = isMovingStateValue_(getCheckedRadioValueInItem_(item)) ? "parked" : "moving";
        } else if (actions[i].value === "__toggle_occlusion__") {
          actions[i].value = getToggledOcclusionValue_(item);
        }
      }
    }

    for (var j = 0; j < actions.length; j++) {
      if (actions[j].skip) continue;
      var itemA = findAttributeFormItem_(modal, actions[j].field);
      if (itemA) {
        clickRadioValueInItem_(itemA, actions[j].value);
      }
    }

    setTimeout(function () {
      var currentModal = C.findAutoValidModal(doc) || modal;
      for (var k = 0; k < actions.length; k++) {
        if (actions[k].skip) continue;
        var itemB = findAttributeFormItem_(currentModal, actions[k].field);
        if (itemB) {
          clickRadioValueInItem_(itemB, actions[k].value);
          if (actions[k].applyAll) {
            ensureApplyAllSwitchOnForItem_(itemB);
          } else if (actions[k].applyAll === false) {
            ensureApplyAllSwitchOffForItem_(itemB);
          }
        }
      }

      setTimeout(function () {
        var submit = C.findAutoValidSubmitButton(currentModal);
        if (submit) {
          C.fireElementClick(submit);
          C.touchInjectStatus({ phase: "attribute-preset-submit", attributePreset: preset, attributePresetKey: key });
        }
        attributePresetInFlight = false;
      }, 40);
    }, 30);
  }

  function runAttributePresetFromHotkey_(preset) {
    if (!C.fcExtensionContextOk()) return;
    if (attributePresetInFlight) return;
    var docs = C.getAccessibleDocs();
    var modalDoc = null;
    for (var m = 0; m < docs.length; m++) {
      if (C.findAutoValidModal(docs[m])) {
        modalDoc = docs[m];
        break;
      }
    }
    if (modalDoc) {
      attributePresetInFlight = true;
      waitAndApplyAttributePreset_(modalDoc, "open-modal", preset, 0);
      return;
    }
    for (var i = 0; i < docs.length; i++) {
      var found = C.findObject3dInfo(docs[i]);
      if (!found) continue;
      attributePresetInFlight = true;
      C.touchInjectStatus({ phase: "attribute-preset-open", attributePreset: preset, attributePresetKey: found.key });
      C.fireElementClick(found.open);
      waitAndApplyAttributePreset_(found.doc, found.key, preset, 0);
      return;
    }
  }

  function onAttributePresetKeydown_(ev) {
    if (!ev) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (C.isEditableHotkeyTarget_(ev.target)) return;

    if (isQaPageUrl_() && !ev.shiftKey) {
      var key = String(ev.key || "");
      if (ev.code === "Digit2" || key === "2") return;
    }

    if (C && typeof C.isLicenseValid === "function" && !C.isLicenseValid()) return;

    var preset = "";
    var hk = attributePresetHotkeys || {};

    if (eventMatchesConfiguredHotkey_(ev, hk.valid || "h")) {
      preset = ev.shiftKey ? "valid" : "valid-frame";
    } else if (eventMatchesConfiguredHotkey_(ev, hk.invalid || "k")) {
      preset = ev.shiftKey ? "invalid" : "invalid-frame";
    } else if (eventMatchesConfiguredHotkey_(ev, hk.toggleMotion || "i")) {
      preset = ev.shiftKey ? "toggle-motion-all" : "toggle-motion";
    } else if (eventMatchesConfiguredHotkey_(ev, hk.defaults || "j")) {
      preset = ev.shiftKey ? "defaults-all" : "defaults-frame";
    } else {
      var digit = getDigitOneToFiveFromKeyEvent_(ev);
      if (digit) {
        preset = (ev.shiftKey ? "cipo-all:CIPO" : "cipo:CIPO") + digit;
      }
    }

    if (!preset) return;
    ev.preventDefault();
    ev.stopPropagation();
    runAttributePresetFromHotkey_(preset);
  }

  function installAttributePresetHotkeys() {
    if (installAttributePresetHotkeys.__fcBound) return;
    installAttributePresetHotkeys.__fcBound = true;
    window.addEventListener("keydown", onAttributePresetKeydown_, true);
    try {
      if (typeof window !== "undefined" && window.top && window.top !== window) {
        window.top.addEventListener("keydown", onAttributePresetKeydown_, true);
      }
    } catch (eTop) {
      /* cross-origin top */
    }
    refreshAttributeHotkeys_();
  }

  function selectVehicleOnPage(vehicleId) {
    var docs = C.getAccessibleDocs();
    for (var i = 0; i < docs.length; i++) {
      var doc = docs[i];
      var cubeEl = doc.getElementById(vehicleId + "-cube") || doc.querySelector("[id='" + vehicleId + "-cube']");
      if (cubeEl) {
        C.fireElementClick(cubeEl);
        return true;
      }
      var cubes = doc.querySelectorAll("[id$='-cube']");
      for (var c = 0; c < cubes.length; c++) {
        var cube = cubes[c];
        var inner = cube.querySelector(".b-ShapeLabel__value");
        if (inner) {
          var num = logic.getVehicleIdFromLabelElement(inner);
          if (num === vehicleId) {
            C.fireElementClick(cube);
            return true;
          }
        }
      }
    }
    return false;
  }

  function navigateSidebarVehicle(direction) {
    var cubes = [];
    var docs = C.getAccessibleDocs();
    for (var i = 0; i < docs.length; i++) {
      var doc = docs[i];
      var docCubes = doc.querySelectorAll("[id$='-cube']");
      for (var c = 0; c < docCubes.length; c++) {
        var cube = docCubes[c];
        if (logic.isInsideVehicleSidebar(cube)) {
          cubes.push(cube);
        }
      }
    }

    if (cubes.length === 0) return;

    var activeIndex = -1;
    for (var j = 0; j < cubes.length; j++) {
      if (logic.isRowSelected(cubes[j])) {
        activeIndex = j;
        break;
      }
    }

    var targetIndex;
    if (activeIndex === -1) {
      targetIndex = direction > 0 ? 0 : cubes.length - 1;
    } else {
      targetIndex = (activeIndex + direction + cubes.length) % cubes.length;
    }

    var targetCube = cubes[targetIndex];
    if (targetCube) {
      C.fireElementClick(targetCube);
    }
  }

  function triggerDeleteAllFrames_() {
    var docs = C.getAccessibleDocs();

    function clickDeleteAllItem() {
      for (var d = 0; d < docs.length; d++) {
        var mDoc = docs[d];
        if (!mDoc || !mDoc.querySelectorAll) continue;

        var menuItems = mDoc.querySelectorAll(".context-menu-item, .b-ShapeMenu li, .b-ShapeMenu a, [class*='context-menu'] *");
        for (var mi = 0; mi < menuItems.length; mi++) {
          var item = menuItems[mi];
          var text = (item.textContent || "").trim().toLowerCase();
          if (text === "delete all frames" || text.indexOf("delete all frames") !== -1 || text.indexOf("delete from all frames") !== -1) {
            C.fireElementClick(item);
            try { if (typeof item.click === "function") item.click(); } catch (eC) {}

            setTimeout(function () {
              for (var md = 0; md < docs.length; md++) {
                var confDoc = docs[md];
                if (!confDoc || !confDoc.querySelectorAll) continue;
                var okBtns = confDoc.querySelectorAll(".ant-modal-confirm-btns .ant-btn-primary, .ant-modal .ant-btn-primary, .modal .btn-primary");
                for (var ob = 0; ob < okBtns.length; ob++) {
                  C.fireElementClick(okBtns[ob]);
                }
              }
            }, 40);

            return true;
          }
        }
      }
      return false;
    }

    if (clickDeleteAllItem()) return;

    var triggerTarget = null;
    var currentId = C.getEffectiveVehicleId() || C.lastClickedVehicleId;
    for (var j = 0; j < docs.length; j++) {
      var docJ = docs[j];
      if (!docJ || !docJ.querySelectorAll) continue;
      if (currentId) {
        var cubeEl = docJ.getElementById(currentId + "-cube") || docJ.querySelector("[id='" + currentId + "-cube']");
        if (cubeEl) { triggerTarget = cubeEl; break; }
      }
      var selectedCubes = docJ.querySelectorAll("[id$='-cube'].b-ShapeLabel--selected, [id$='-cube'].selected, .b-ShapeLabel--selected");
      if (selectedCubes.length > 0) {
        triggerTarget = selectedCubes[0];
        break;
      }
    }

    if (!triggerTarget) {
      for (var i = 0; i < docs.length; i++) {
        var d = docs[i];
        if (!d || !d.querySelector) continue;
        triggerTarget = d.querySelector(".frame-card.current, .frame-card.active, .frame-card-row-inner .frame-card.key, .frame-card-row-inner .frame-card:not(.empty)");
        if (triggerTarget) break;
      }
    }

    if (!triggerTarget) return;

    var ownerDoc = triggerTarget.ownerDocument || document;
    var win = ownerDoc.defaultView || window;

    var clickEl = triggerTarget.querySelector(".b-ShapeLabel__value, .b-ShapeLabel__header") || triggerTarget;
    try {
      clickEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: win, button: 0 }));
      clickEl.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: win, button: 0 }));
      clickEl.click();
    } catch (eLeft) {}

    setTimeout(function () {
      var rect = clickEl.getBoundingClientRect();
      var clientX = rect.left + rect.width / 2;
      var clientY = rect.top + rect.height / 2;

      var evtInit = {
        bubbles: true,
        cancelable: true,
        view: win,
        button: 2,
        buttons: 2,
        which: 3,
        clientX: clientX,
        clientY: clientY,
        screenX: clientX,
        screenY: clientY
      };

      try {
        if (typeof PointerEvent !== "undefined") {
          clickEl.dispatchEvent(new PointerEvent("pointerdown", evtInit));
          clickEl.dispatchEvent(new PointerEvent("pointerup", evtInit));
        }
      } catch (eP) {}

      clickEl.dispatchEvent(new MouseEvent("mousedown", evtInit));
      clickEl.dispatchEvent(new MouseEvent("mouseup", evtInit));
      clickEl.dispatchEvent(new MouseEvent("contextmenu", evtInit));

      var attempts = 0;
      var checkTimer = setInterval(function () {
        attempts++;
        if (clickDeleteAllItem() || attempts > 35) {
          clearInterval(checkTimer);
        }
      }, 25);
    }, 35);
  }

  function onVehicleNavigationKeydown(ev) {
    if (!ev) return;
    if (C && typeof C.isLicenseValid === "function" && !C.isLicenseValid()) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (C.isEditableHotkeyTarget_(ev.target)) return;

    var code = String(ev.code || "");
    var key = String(ev.key || "");

    var delCfg = (attributePresetHotkeys && attributePresetHotkeys.deleteAllFrames) || "pagedown";
    var isDelMatched = keyMatchesAttributeHotkey_(key, delCfg) ||
      (delCfg === "pagedown" && (code === "PageDown" || key === "PageDown")) ||
      (delCfg === "delete" && (code === "Delete" || key === "Delete")) ||
      (delCfg === "backspace" && (code === "Backspace" || key === "Backspace"));

    if (isDelMatched) {
      ev.preventDefault();
      ev.stopPropagation();
      triggerDeleteAllFrames_();
      return;
    }

    if (code === "Semicolon" || key === ";") {
      ev.preventDefault();
      ev.stopPropagation();
      navigateSidebarVehicle(-1);
    } else if (code === "Quote" || key === "'") {
      ev.preventDefault();
      ev.stopPropagation();
      navigateSidebarVehicle(1);
    }
  }

  function installVehicleNavigationHotkeys() {
    if (installVehicleNavigationHotkeys.__fcBound) return;
    installVehicleNavigationHotkeys.__fcBound = true;
    window.addEventListener("keydown", onVehicleNavigationKeydown, true);
    try {
      if (typeof window !== "undefined" && window.top && window.top !== window) {
        window.top.addEventListener("keydown", onVehicleNavigationKeydown, true);
      }
    } catch (eTop) {
      /* cross-origin top */
    }
  }

  C.ensureApplyAllSwitchOnForItem_ = ensureApplyAllSwitchOnForItem_;
  C.applyAttributeFormAction_ = applyAttributeFormAction_;
  C.setAttributeHotkeys_ = setAttributeHotkeys_;
  C.installAttributePresetHotkeys = installAttributePresetHotkeys;
  C.selectVehicleOnPage = selectVehicleOnPage;
  C.triggerDeleteAllFrames_ = triggerDeleteAllFrames_;
  C.installVehicleNavigationHotkeys = installVehicleNavigationHotkeys;
})();
