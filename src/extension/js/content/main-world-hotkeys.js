/**
 * MAIN world keyboard helpers: CapsLock/uppercase z,x,c,v, disable 'M', and Insert -> Backquote (`) remap.
 */
(function () {
  "use strict";

  // Override CapsLock modifier check so website always thinks CapsLock is ON
  (function overrideCapsLockAlwaysOn() {
    function patchProto(proto) {
      if (!proto) return;
      var orig = proto.getModifierState;
      proto.getModifierState = function (keyArg) {
        if (typeof keyArg === "string" && keyArg.toLowerCase() === "capslock") {
          return true;
        }
        if (orig) {
          try { return orig.apply(this, arguments); } catch (e) {}
        }
        return true;
      };
    }

    function applyAll() {
      try {
        if (typeof Event !== "undefined" && Event.prototype) patchProto(Event.prototype);
        if (typeof UIEvent !== "undefined" && UIEvent.prototype) patchProto(UIEvent.prototype);
        if (typeof KeyboardEvent !== "undefined" && KeyboardEvent.prototype) patchProto(KeyboardEvent.prototype);
        if (typeof MouseEvent !== "undefined" && MouseEvent.prototype) patchProto(MouseEvent.prototype);
        if (typeof PointerEvent !== "undefined" && PointerEvent.prototype) patchProto(PointerEvent.prototype);
        if (typeof TouchEvent !== "undefined" && TouchEvent.prototype) patchProto(TouchEvent.prototype);
        if (typeof FocusEvent !== "undefined" && FocusEvent.prototype) patchProto(FocusEvent.prototype);
      } catch (e) {}
    }

    applyAll();

    // Dynamically patch event instances during capture phase
    try {
      var patchEventInstance = function (e) {
        if (e && typeof e.getModifierState === "function") {
          var origGMS = e.getModifierState;
          e.getModifierState = function (keyArg) {
            if (typeof keyArg === "string" && keyArg.toLowerCase() === "capslock") return true;
            if (origGMS) { try { return origGMS.apply(e, arguments); } catch(err){} }
            return true;
          };
        }
      };
      window.addEventListener("keydown", patchEventInstance, true);
      window.addEventListener("keyup", patchEventInstance, true);
      window.addEventListener("mousedown", patchEventInstance, true);
      window.addEventListener("pointerdown", patchEventInstance, true);
    } catch (eEv) {}

    // Tự động chuyển đổi phím chữ thường thành HOA (A-Z) và giữ nguyên target/modifiers chuẩn xác cho z, x, c, v
    try {
      var autoUppercaseHandler = function (e) {
        var target = e.target;
        var isInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
        if (isInput) return;

        if (e.key && e.key.length === 1 && e.key >= "a" && e.key <= "z") {
          var upperKey = e.key.toUpperCase();
          try {
            Object.defineProperty(e, "key", { get: function () { return upperKey; } });
          } catch (errKey) {}
        }
      };

      window.addEventListener("keydown", autoUppercaseHandler, true);
      window.addEventListener("keyup", autoUppercaseHandler, true);
      window.addEventListener("keypress", autoUppercaseHandler, true);
    } catch (eUpper) {}
  })();

  // Disable 'M' and '/' key shortcuts across the web application
  (function disableWebShortcutKeys() {
    function blockKeys(e) {
      var k = e.key ? e.key.toLowerCase() : "";
      var isM = e.code === "KeyM" || k === "m";
      var isSlash = e.code === "Slash" || k === "/";
      if (isM || isSlash) {
        var target = e.target;
        var isInput = target && (
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          (target.getAttribute && target.getAttribute("contenteditable") === "true")
        );
        if (!isInput) {
          e.stopPropagation();
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }
    }

    ["keydown", "keyup", "keypress"].forEach(function (eventType) {
      window.addEventListener(eventType, blockKeys, true);
      document.addEventListener(eventType, blockKeys, true);
    });
  })();

  // Keymap: Tự động map phím Insert thành ` (Backquote / ~) cho toàn bộ tool (có thể bật/tắt qua Settings)
  (function remapInsertToBacktick() {
    var isEnabled = true;
    try {
      var stored = localStorage.getItem("__fc_remap_insert_enabled");
      if (stored === "false") {
        isEnabled = false;
      }
    } catch (eStorage) {}

    window.addEventListener("message", function (ev) {
      if (ev && ev.data && ev.data.type === "FC_REMAP_INSERT_CHANGED") {
        isEnabled = ev.data.enabled !== false;
        console.log("⌨️ [FC] Trạng thái keymap phím Insert -> ` (Backquote):", isEnabled ? "BẬT" : "TẮT");
      }
    }, false);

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

    function remapHandler(e) {
      if (!isEnabled) return;
      if (!isInsertKey(e)) return;

      var target = e.target;
      var isInput = target && (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable ||
        (typeof target.getAttribute === "function" && target.getAttribute("contenteditable") === "true")
      );

      var targetChar = e.shiftKey ? "~" : "`";

      // Nếu đang gõ trong ô văn bản (input, textarea...)
      if (isInput) {
        if (e.type === "keydown" && !e.ctrlKey && !e.altKey && !e.metaKey) {
          if (typeof e.preventDefault === "function") e.preventDefault();
          var inserted = false;
          if (typeof document.execCommand === "function") {
            try {
              inserted = document.execCommand("insertText", false, targetChar);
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
        return;
      }

      // Đối với phím tắt trong giao diện tool (canvas, review dialog, hotkeys...)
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
    }

    ["keydown", "keyup", "keypress"].forEach(function (eventType) {
      window.addEventListener(eventType, remapHandler, true);
      document.addEventListener(eventType, remapHandler, true);
      try {
        if (typeof window !== "undefined" && window.top && window.top !== window) {
          window.top.addEventListener(eventType, remapHandler, true);
          if (window.top.document) {
            window.top.document.addEventListener(eventType, remapHandler, true);
          }
        }
      } catch (eTop) {}
    });

    console.log("⌨️ [FC] Đã kích hoạt tự động keymap: Phím Insert = ` (Backquote)");
  })();
})();
