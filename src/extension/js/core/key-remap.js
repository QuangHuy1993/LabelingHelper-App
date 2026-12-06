/**
 * Pure Insert -> Backquote (`) / Tilde (~) key remapping helpers.
 * Dual-env: attaches globalThis.__FC_CORE_KEYS__ in browser; module.exports in Node.
 */
(function () {
  "use strict";

  var remapInsertEnabledState = true;

  function setRemapInsertEnabled(enabled) {
    remapInsertEnabledState = enabled !== false;
  }

  function isRemapInsertEnabled() {
    return remapInsertEnabledState;
  }

  function isInsertKey(e) {
    if (!e) return false;
    return (
      e.code === "Insert" ||
      e.key === "Insert" ||
      e.key === "Help" ||
      e.keyCode === 45 ||
      e.which === 45 ||
      e.keyCode === 47 ||
      e.which === 47
    );
  }

  function remapInsertKeyEvent(e, forceEnabled) {
    var enabled = typeof forceEnabled === "boolean" ? forceEnabled : remapInsertEnabledState;
    if (!enabled) return false;
    if (!isInsertKey(e)) return false;

    var target = e.target;
    var isInput = target && (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable ||
      (typeof target.getAttribute === "function" && target.getAttribute("contenteditable") === "true")
    );

    var targetChar = e.shiftKey ? "~" : "`";

    if (isInput) {
      if (e.type === "keydown" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        var inserted = false;
        var doc = (target && target.ownerDocument) || (typeof document !== "undefined" ? document : null);
        if (doc && typeof doc.execCommand === "function") {
          try {
            inserted = doc.execCommand("insertText", false, targetChar);
          } catch (errExec) {}
        }
        if (!inserted && target) {
          try {
            if (typeof target.selectionStart === "number" && typeof target.selectionEnd === "number") {
              var start = target.selectionStart;
              var end = target.selectionEnd;
              var val = target.value || "";
              target.value = val.substring(0, start) + targetChar + val.substring(end);
              target.selectionStart = target.selectionEnd = start + targetChar.length;
              if (typeof target.dispatchEvent === "function") {
                target.dispatchEvent(new Event("input", { bubbles: true }));
                target.dispatchEvent(new Event("change", { bubbles: true }));
              }
            }
          } catch (errInput) {}
        }
      }
      return true;
    }

    try {
      Object.defineProperty(e, "key", { get: function () { return targetChar; }, configurable: true });
      Object.defineProperty(e, "code", { get: function () { return "Backquote"; }, configurable: true });
      Object.defineProperty(e, "keyCode", { get: function () { return 192; }, configurable: true });
      Object.defineProperty(e, "which", { get: function () { return 192; }, configurable: true });
      if (e.type === "keypress") {
        var charCodeVal = targetChar.charCodeAt(0);
        Object.defineProperty(e, "charCode", { get: function () { return charCodeVal; }, configurable: true });
      }
    } catch (errProp) {}

    return true;
  }

  var api = {
    isInsertKey: isInsertKey,
    remapInsertKeyEvent: remapInsertKeyEvent,
    setRemapInsertEnabled: setRemapInsertEnabled,
    isRemapInsertEnabled: isRemapInsertEnabled
  };

  if (typeof globalThis !== "undefined") {
    globalThis.__FC_CORE_KEYS__ = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
