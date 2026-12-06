(function () {
  "use strict";

  var P = globalThis.__FC_POPUP__;
  if (!P) return;

  var K = P.K || {};
  var el = P.el || {};
  var currentLang = "vi";
  var applying = false;
  var observer = null;
  var observerTimer = null;
  var textOriginals = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  var attrOriginals = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  var zh = {
    "Labeling Helper": "标注助手",
    "Phím tắt & kiểm tra quan hệ": "快捷键与关系检查",
    "Ngôn ngữ giao diện": "界面语言",
    "Tiếng Việt": "越南语",
    "简体中文": "简体中文",
    "Tự động đánh hợp lệ": "自动标为有效",
    "Tự đổi “Hộp không hợp lệ” thành “Hộp có hợp lệ” và bật áp dụng cho các frame sau.": "自动将“无效框”改为“有效框”，并启用应用到后续帧。",
    "Chuyển phím Insert thành ` (Backquote)": "将 Insert 键映射为 ` (反引号)",
    "Tự động map phím Insert thành ` (Shift+Insert thành ~) và chặn phím M, / của web.": "自动将 Insert 键映射为 ` (Shift+Insert 映射为 ~)，并屏蔽网页 M 和 / 键。",
    "Phím tắt thao tác": "操作快捷键",
    "Hợp lệ (Shift = all)": "有效 (Shift = 全部)",
    "Không hợp lệ (Shift = all)": "无效 (Shift = 全部)",
    "Đổi động/tĩnh (Shift = all)": "切换动/静 (Shift = 全部)",
    "Check quan hệ thân xe": "检查车身关系",
    "Xóa xe — all frames": "删除车辆 — 全部帧",
    "Tiết kiệm CPU — ẩn khối Manifest, giảm tần suất kiểm tra": "节省 CPU — 隐藏 Manifest 检查并降低轮询频率",
    "Đang bật tiết kiệm: khối kiểm tra Manifest đã ẩn; phím tắt và kiểm tra quan hệ trên trang vẫn hoạt động bình thường.": "省电模式已开启：Manifest 检查已隐藏；页面快捷键与关系检查仍正常运行。",
    "Trạng thái kết nối tab": "标签页连接状态"
  };

  function translateText(text) {
    if (currentLang !== "zh-CN") return text;
    var s = String(text == null ? "" : text);
    var trimmed = s.trim();
    if (!trimmed) return s;
    if (zh[trimmed]) return s.replace(trimmed, zh[trimmed]);
    return s;
  }

  function applyNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var next = translateText(node.nodeValue);
      if (next !== node.nodeValue) {
        if (textOriginals && !textOriginals.has(node)) textOriginals.set(node, node.nodeValue);
        node.nodeValue = next;
      }
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") return;
    if (node.hasAttribute && node.hasAttribute("placeholder")) {
      var ph = node.getAttribute("placeholder");
      var tph = translateText(ph);
      if (tph !== ph) {
        rememberAttrOriginal(node, "placeholder", ph);
        node.setAttribute("placeholder", tph);
      }
    }
    if (node.hasAttribute && node.hasAttribute("title")) {
      var title = node.getAttribute("title");
      var tt = translateText(title);
      if (tt !== title) {
        rememberAttrOriginal(node, "title", title);
        node.setAttribute("title", tt);
      }
    }
    if (node.hasAttribute && node.hasAttribute("aria-label")) {
      var aria = node.getAttribute("aria-label");
      var ta = translateText(aria);
      if (ta !== aria) {
        rememberAttrOriginal(node, "aria-label", aria);
        node.setAttribute("aria-label", ta);
      }
    }
    var children = node.childNodes || [];
    for (var i = 0; i < children.length; i++) applyNode(children[i]);
  }

  function rememberAttrOriginal(node, attr, value) {
    if (!attrOriginals || !node) return;
    var map = attrOriginals.get(node);
    if (!map) {
      map = {};
      attrOriginals.set(node, map);
    }
    if (!Object.prototype.hasOwnProperty.call(map, attr)) map[attr] = value;
  }

  function restoreNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      if (textOriginals && textOriginals.has(node)) {
        node.nodeValue = textOriginals.get(node);
      }
      return;
    }
    if (node.nodeType !== 1) return;
    if (attrOriginals && attrOriginals.has(node)) {
      var attrs = attrOriginals.get(node) || {};
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
      }
    }
    var children = node.childNodes || [];
    for (var i = 0; i < children.length; i++) restoreNode(children[i]);
  }

  function applyI18n(root) {
    if (currentLang === "vi") return;
    if (applying) return;
    applying = true;
    try {
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = currentLang;
      }
      applyNode(root || document.body);
      syncLanguageControls();
    } finally {
      applying = false;
    }
  }

  function getLanguageControls() {
    var controls = [];
    if (typeof document !== "undefined" && document.querySelectorAll) {
      var found = document.querySelectorAll("[data-ui-language-select]");
      for (var i = 0; i < found.length; i++) controls.push(found[i]);
    }
    if (el.cfgUiLanguage && controls.indexOf(el.cfgUiLanguage) === -1) controls.push(el.cfgUiLanguage);
    return controls;
  }

  function syncLanguageControls() {
    var controls = getLanguageControls();
    for (var i = 0; i < controls.length; i++) {
      controls[i].value = currentLang;
    }
  }

  function scheduleApply() {
    if (currentLang === "vi") return;
    if (observerTimer) clearTimeout(observerTimer);
    observerTimer = setTimeout(function () {
      observerTimer = null;
      applyI18n(document.body);
    }, 30);
  }

  function installObserver() {
    if (observer || typeof MutationObserver === "undefined" || !document.body) return;
    observer = new MutationObserver(function () {
      if (!applying) scheduleApply();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function uninstallObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (observerTimer) {
      clearTimeout(observerTimer);
      observerTimer = null;
    }
  }

  function setLanguage(lang, persist) {
    currentLang = lang === "zh-CN" ? "zh-CN" : "vi";
    syncLanguageControls();
    if (
      persist &&
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local
    ) {
      var payload = {};
      payload[K.UI_LANGUAGE_KEY || "frameCounterUiLanguage"] = currentLang;
      chrome.storage.local.set(payload);
    }
    if (currentLang === "zh-CN") {
      installObserver();
      applyI18n(document.body);
    } else {
      uninstallObserver();
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = "vi";
      }
      applying = true;
      try {
        restoreNode(document.body);
        syncLanguageControls();
      } finally {
        applying = false;
      }
    }
  }

  P.t = translateText;
  P.applyI18n = applyI18n;
  P.setUiLanguage = setLanguage;

  var languageControls = getLanguageControls();
  for (var i = 0; i < languageControls.length; i++) {
    languageControls[i].addEventListener("change", function () {
      setLanguage(this.value, true);
    });
  }

  try {
    chrome.storage.local.get([K.UI_LANGUAGE_KEY || "frameCounterUiLanguage"], function (r) {
      var lang = r && r[K.UI_LANGUAGE_KEY || "frameCounterUiLanguage"];
      setLanguage(lang || "vi", false);
    });
  } catch (e) {
    setLanguage("vi", false);
  }
})();
