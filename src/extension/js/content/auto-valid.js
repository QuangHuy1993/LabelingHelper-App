/**
 * Auto-fix object validity from "invalid" to "valid" in 3D Object attribute modal.
 */
(function () {
  "use strict";

  var C = globalThis.__FC_CONTENT__;
  if (!C) return;

  var autoValidTimer = null;
  var autoValidInFlight = false;
  var autoValidEnabled = false;
  var autoValidLastKey = "";
  var autoValidLastAt = 0;

  function findInvalidValidityInfo(doc) {
    if (!doc || !doc.querySelectorAll) return null;
    var rows = doc.querySelectorAll(".info-panel .info-row");
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var label = row.querySelector(".label");
      var value = row.querySelector(".value");
      if (!label || !value) continue;
      if (!C.isValidityLabelText_(label.textContent)) continue;
      if (!C.isInvalidBoxText_(value.textContent)) continue;
      var labelInfo = row.closest(".label-info");
      if (!labelInfo) continue;
      var title = labelInfo.querySelector(".label-info-titlebar .title");
      if (title && C.normAutoValidText_(title.textContent) !== "3d") continue;
      var open = labelInfo.querySelector(".label-info-titlebar .open, .icons .open, .open");
      if (!open) continue;
      var panel = row.closest(".sub-info-panel") || row.closest(".info-panel");
      var panelTitle = panel && panel.querySelector(".sub-info-header .title");
      var obj = panel && panel.querySelector(".object-info");
      var key = [
        panelTitle ? panelTitle.textContent : "",
        obj ? obj.textContent : "",
        value.textContent
      ].join("|");
      return { doc: doc, row: row, value: value, open: open, key: C.normAutoValidText_(key) };
    }
    return null;
  }

  function clickValidRadioInModal(modal) {
    var item = C.findValidityFormItem_(modal);
    if (!item) return false;
    var yes = item.querySelector("input.easyform-radio-input[value='yes'], input[type='radio'][value='yes']");
    if (!yes) return false;
    if (yes.checked || yes.closest(".easyform-radio-wrapper-checked") || yes.closest(".easyform-radio-checked")) {
      return true;
    }
    var label = yes.closest("label.easyform-radio-wrapper") || yes.closest("label") || yes;
    C.fireElementClick(label);
    try {
      var view = yes.ownerDocument && yes.ownerDocument.defaultView ? yes.ownerDocument.defaultView : window;
      yes.checked = true;
      yes.dispatchEvent(new view.Event("input", { bubbles: true }));
      yes.dispatchEvent(new view.Event("change", { bubbles: true }));
    } catch (e) {}
    return true;
  }

  function ensureValidityApplyAllSwitchOn(modal) {
    var item = C.findValidityFormItem_(modal);
    if (C.ensureApplyAllSwitchOnForItem_) {
      return C.ensureApplyAllSwitchOnForItem_(item);
    }
    return false;
  }

  function setAutoValidEnabled_(enabled) {
    autoValidEnabled = enabled === true;
    C.autoValidEnabled = autoValidEnabled;
    if (!autoValidEnabled && autoValidTimer) {
      clearTimeout(autoValidTimer);
      autoValidTimer = null;
    }
  }

  function refreshAutoValidSetting_() {
    C.fcSafeStorageGet([C.AUTO_VALID_ENABLED_KEY], function (r) {
      setAutoValidEnabled_(r && r[C.AUTO_VALID_ENABLED_KEY] === true);
      if (autoValidEnabled) scheduleAutoValidCheck(180);
    });
  }

  function waitAndSubmitAutoValidModal(doc, key, attempt) {
    if (!autoValidEnabled || !C.fcExtensionContextOk()) {
      autoValidInFlight = false;
      return;
    }
    var n = typeof attempt === "number" ? attempt : 0;
    var modal = C.findAutoValidModal(doc);
    if (!modal) {
      if (n < 10) {
        setTimeout(function () {
          waitAndSubmitAutoValidModal(doc, key, n + 1);
        }, 50);
        return;
      }
      autoValidInFlight = false;
      return;
    }
    ensureValidityApplyAllSwitchOn(modal);
    if (!clickValidRadioInModal(modal)) {
      autoValidInFlight = false;
      return;
    }
    setTimeout(function () {
      if (!autoValidEnabled) {
        autoValidInFlight = false;
        return;
      }
      var submit = C.findAutoValidSubmitButton(modal);
      if (submit) {
        C.fireElementClick(submit);
        autoValidLastKey = key;
        autoValidLastAt = Date.now();
        C.touchInjectStatus({ phase: "auto-valid-submit", autoValidKey: key });
      }
      autoValidInFlight = false;
    }, 60);
  }

  function tryAutoMarkSelectedObjectValid() {
    if (!autoValidEnabled) return;
    if (!C.fcExtensionContextOk()) return;
    if (autoValidInFlight) return;
    var docs = C.getAccessibleDocs();
    for (var i = 0; i < docs.length; i++) {
      var found = findInvalidValidityInfo(docs[i]);
      if (!found) continue;
      var key = found.key || "invalid-object";
      var now = Date.now();
      if (key === autoValidLastKey && now - autoValidLastAt < 5000) return;
      autoValidInFlight = true;
      C.touchInjectStatus({ phase: "auto-valid-open", autoValidKey: key });
      C.fireElementClick(found.open);
      waitAndSubmitAutoValidModal(found.doc, key, 0);
      return;
    }
  }

  function scheduleAutoValidCheck(delayMs) {
    if (!autoValidEnabled) {
      if (autoValidTimer) {
        clearTimeout(autoValidTimer);
        autoValidTimer = null;
      }
      return;
    }
    if (autoValidTimer) clearTimeout(autoValidTimer);
    var ms =
      typeof delayMs === "number" && Number.isFinite(delayMs) && delayMs >= 0
        ? delayMs
        : 180;
    autoValidTimer = setTimeout(function () {
      autoValidTimer = null;
      tryAutoMarkSelectedObjectValid();
    }, ms);
  }

  C.autoValidEnabled = autoValidEnabled;
  C.setAutoValidEnabled_ = setAutoValidEnabled_;
  C.refreshAutoValidSetting_ = refreshAutoValidSetting_;
  C.scheduleAutoValidCheck = scheduleAutoValidCheck;
})();
