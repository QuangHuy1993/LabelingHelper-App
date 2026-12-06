(function () {
  "use strict";

  var P = globalThis.__FC_POPUP__;
  if (!P) return;

  var el = P.el;
  var INJECT_KEY =
    P.K && P.K.INJECT_STATUS_KEY ? P.K.INJECT_STATUS_KEY : "frameCounterInjectStatus";

  function getContentScriptMatchPatterns() {
    try {
      var m = chrome.runtime.getManifest();
      var cs = m.content_scripts && m.content_scripts[0];
      return (cs && cs.matches) || [];
    } catch (e) {
      return [];
    }
  }

  function urlMatchesMatchPattern(tabUrl, pattern) {
    if (!tabUrl || !pattern) return false;
    if (pattern === "<all_urls>") return true;
    if (pattern.endsWith("/*")) {
      var base = pattern.slice(0, -2);
      return tabUrl === base || tabUrl.indexOf(base + "/") === 0;
    }
    return tabUrl === pattern;
  }

  function tabUrlMatchesManifest(tabUrl) {
    var pats = getContentScriptMatchPatterns();
    for (var i = 0; i < pats.length; i++) {
      if (urlMatchesMatchPattern(tabUrl, pats[i])) return true;
    }
    return false;
  }

  function formatPatternsHint() {
    var pats = getContentScriptMatchPatterns();
    if (!pats.length) return "(chưa khai báo matches)";
    return pats.join(" · ");
  }

  function formatAgeSec(ms) {
    if (ms == null || ms < 0) return "?";
    var s = Math.floor(ms / 1000);
    if (s < 5) return "vừa xong";
    if (s < 60) return s + "s";
    var m = Math.floor(s / 60);
    if (m < 60) return m + " phút";
    return Math.floor(m / 60) + " giờ";
  }

  function shortHref(href) {
    if (!href) return "—";
    var s = String(href);
    return s.length > 72 ? s.slice(0, 69) + "…" : s;
  }

  function setManifestLineClasses(node, kind) {
    if (!node) return;
    node.classList.remove("is-ok", "is-warn", "is-bad");
    if (kind) node.classList.add(kind);
  }

  function applyManifestBody(tabUrl, matched, inj) {
    var patternsHint = formatPatternsHint();

    if (
      !tabUrl ||
      tabUrl.indexOf("chrome://") === 0 ||
      tabUrl.indexOf("chrome-extension://") === 0 ||
      tabUrl.indexOf("edge://") === 0 ||
      tabUrl.indexOf("about:") === 0
    ) {
      P.setAppReady(false);
      el.manifestTabLine.textContent =
        "Tab đang chọn không phải trang web gán nhãn (URL đặc biệt). Mở tab công cụ autolabeling.";
      setManifestLineClasses(el.manifestTabLine, "is-bad");
      el.manifestInjectLine.textContent =
        "Manifest chờ URL dạng: " + patternsHint + ". Nếu đúng host mà vẫn lỗi → có thể bị chặn CSP hoặc policy.";
      setManifestLineClasses(el.manifestInjectLine, "is-warn");
      return;
    }

    if (matched) {
      el.manifestTabLine.textContent =
        "Manifest: ĐÃ KHỚP — tab hiện tại nằm trong «matches» (content script được phép chạy).";
      setManifestLineClasses(el.manifestTabLine, "is-ok");
    } else {
      P.setAppReady(false);
      el.manifestTabLine.textContent =
        "Manifest: CHƯA KHỚP — URL tab đang focus không nằm trong «matches». Chuyển về tab autolabeling.";
      setManifestLineClasses(el.manifestTabLine, "is-bad");
    }

    var shortUrl = tabUrl.length > 72 ? tabUrl.slice(0, 69) + "…" : tabUrl;
    el.manifestTabLine.textContent += " Tab: " + shortUrl;

    var now = Date.now();
    var age = inj && inj.updatedAt ? now - inj.updatedAt : null;
    var fresh = age != null && age < 45000;
    var signalFromTool =
      inj && inj.href && tabUrlMatchesManifest(String(inj.href));

    if (!inj || !inj.updatedAt) {
      P.setAppReady(false);
      el.manifestInjectLine.textContent =
        "Content script: chưa có tín hiệu trong storage (reload extension + F5 trang công cụ). Kỳ vọng URL: " +
        patternsHint;
      setManifestLineClasses(el.manifestInjectLine, matched ? "is-warn" : "is-bad");
      return;
    }

    if (inj.phase === "error" && inj.message) {
      P.setAppReady(false);
      el.manifestInjectLine.textContent = "Lỗi content script: " + inj.message;
      setManifestLineClasses(el.manifestInjectLine, "is-bad");
      return;
    }

    if (!matched && signalFromTool && fresh) {
      P.setAppReady(false);
      el.manifestInjectLine.textContent =
        "Content script: ĐANG CHẠY trên tab công cụ nhãn (" +
        shortHref(inj.href) +
        ") — cập nhật " +
        formatAgeSec(age) +
        " trước. Chuyển về tab autolabeling để sử dụng.";
      setManifestLineClasses(el.manifestInjectLine, "is-warn");
      return;
    }

    if (fresh) {
      var phaseNote = inj.phase ? "Giai đoạn: " + inj.phase + ". " : "";
      el.manifestInjectLine.textContent =
        "Content script: ĐÃ CHẠY trên trang (" +
        formatAgeSec(age) +
        " trước). " +
        phaseNote;
      setManifestLineClasses(el.manifestInjectLine, matched ? "is-ok" : "is-warn");
      if (!matched && !signalFromTool) {
        el.manifestInjectLine.textContent +=
          " Tín hiệu có thể từ URL khác manifest — mở đúng tab công cụ.";
      }
      P.setAppReady(!!matched);
    } else {
      P.setAppReady(false);
      el.manifestInjectLine.textContent =
        "Content script: lâu không cập nhật (" +
        formatAgeSec(age) +
        " trước). Có thể tab đã đóng / đổi URL / extension reload. URL lần thấy: " +
        (inj.href ? shortHref(inj.href) : "—");
      setManifestLineClasses(el.manifestInjectLine, "is-warn");
    }
  }

  function refreshManifestUi(injectStatus, opts) {
    opts = opts || {};
    var pingFirst = opts.pingFirst === true;
    if (!el.manifestTabLine || !el.manifestInjectLine) return;

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (chrome.runtime && chrome.runtime.lastError) {
        P.setAppReady(false);
        el.manifestTabLine.textContent =
          "Không đọc được tab: " + chrome.runtime.lastError.message;
        setManifestLineClasses(el.manifestTabLine, "is-warn");
        el.manifestInjectLine.textContent =
          "Có thể thiếu quyền hoặc trình duyệt chặn. Kiểm tra extension có quyền «tabs».";
        setManifestLineClasses(el.manifestInjectLine, "is-warn");
        return;
      }

      var tab = tabs && tabs[0];
      var tabUrl = tab && tab.url ? tab.url : "";
      var matched = tabUrlMatchesManifest(tabUrl);

      function finish(inj) {
        applyManifestBody(tabUrl, matched, inj && typeof inj === "object" ? inj : null);
      }

      if (pingFirst && matched && tab && tab.id) {
        try {
          chrome.tabs.sendMessage(tab.id, { type: "FC_PING" }, function () {
            setTimeout(function () {
              try {
                chrome.storage.local.get([INJECT_KEY], function (r) {
                  if (chrome.runtime && chrome.runtime.lastError) {
                    finish(injectStatus);
                    return;
                  }
                  finish(r && r[INJECT_KEY]);
                });
              } catch (e) {
                finish(injectStatus);
              }
            }, 120);
          });
        } catch (e) {
          finish(injectStatus);
        }
      } else {
        finish(injectStatus);
      }
    });
  }

  P.refreshManifestUi = refreshManifestUi;
})();
