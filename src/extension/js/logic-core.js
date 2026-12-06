/**
 * Aggregator for pure core helpers (shared by content scripts, popup, and Node tests).
 * Dual-env: attaches globalThis.FrameCounterLogic in browser; module.exports in Node.
 */
(function () {
  "use strict";

  var isNode = typeof module !== "undefined" && module.exports && typeof require === "function";
  var dom = isNode ? require("./core/dom-selectors.js") : (globalThis.__FC_CORE_DOM__ || {});
  var rel = isNode ? require("./core/relation-rules.js") : (globalThis.__FC_CORE_REL__ || {});
  var keys = isNode ? require("./core/key-remap.js") : (globalThis.__FC_CORE_KEYS__ || {});

  var api = Object.assign({}, dom, rel, keys);

  if (typeof globalThis !== "undefined") {
    globalThis.FrameCounterLogic = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
