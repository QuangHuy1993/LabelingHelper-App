(function () {
  "use strict";

  // Intercept fetch & XMLHttpRequest to capture object_content (review.json)
  (function installNetworkInterceptor() {
    window.__FC_LATEST_OBJECT_CONTENT__ = null;
    window.__FC_LATEST_REVIEW_URL__ = null;

    function saveObjectContent(url, data) {
      if (!data || !Array.isArray(data.frames)) return;
      window.__FC_LATEST_OBJECT_CONTENT__ = data;
      window.__FC_LATEST_REVIEW_URL__ = url;
      try {
        localStorage.setItem("__fc_last_known_review_url", url);
        if (window.top && window.top.localStorage) {
          window.top.localStorage.setItem("__fc_last_known_review_url", url);
        }
      } catch (eStorage) {}
      
      var payload = {
        source: "fc-main",
        type: "FC_OBJECT_CONTENT_UPDATED",
        url: url,
        detail: data
      };
      try {
        window.postMessage(payload, "*");
        if (window.top !== window) window.top.postMessage(payload, "*");
      } catch (e) {}
    }

    // Cập nhật từng frame khi người dùng bấm Lưu (save_annotation)
    function mergeSaveAnnotation(framePayload) {
      if (!framePayload || typeof framePayload !== "object") return;
      var fId = framePayload.frameId;
      if (fId == null) return;

      // Nếu chưa có object_content gốc, tạo cấu trúc khung rỗng
      if (!window.__FC_LATEST_OBJECT_CONTENT__) {
        window.__FC_LATEST_OBJECT_CONTENT__ = { frames: [] };
      }
      var frames = window.__FC_LATEST_OBJECT_CONTENT__.frames;
      if (!Array.isArray(frames)) {
        frames = [];
        window.__FC_LATEST_OBJECT_CONTENT__.frames = frames;
      }

      // Tìm frame tương ứng theo frameId hoặc index
      var targetFrame = null;
      for (var i = 0; i < frames.length; i++) {
        if (frames[i] && (frames[i].frameId === fId || Number(frames[i].frameId) === Number(fId))) {
          targetFrame = frames[i];
          break;
        }
      }

      if (!targetFrame) {
        // Nếu chưa có, chèn frame mới vào
        targetFrame = { frameId: fId, items: [] };
        frames.push(targetFrame);
      }

      // Cập nhật lại mảng items và relations của frame từ payload đã lưu
      if (Array.isArray(framePayload.items)) {
        targetFrame.items = JSON.parse(JSON.stringify(framePayload.items));
      }
      if (Array.isArray(framePayload.relations)) {
        targetFrame.relations = JSON.parse(JSON.stringify(framePayload.relations));
      }

      // Lưu trữ các frame đã save vào map riêng biệt để đảm bảo không bị review.json cũ ghi đè
      try {
        var savedMapRaw = localStorage.getItem("__fc_saved_frames_map");
        var savedMap = savedMapRaw ? JSON.parse(savedMapRaw) : {};
        savedMap[fId] = {
          items: targetFrame.items,
          relations: targetFrame.relations || []
        };
        localStorage.setItem("__fc_saved_frames_map", JSON.stringify(savedMap));
        if (window.top && window.top.localStorage) {
          window.top.localStorage.setItem("__fc_saved_frames_map", JSON.stringify(savedMap));
        }
      } catch (eSaveMap) {}

      // Lưu trữ đồng bộ vào localStorage
      try {
        localStorage.setItem("__fc_last_object_content", JSON.stringify(window.__FC_LATEST_OBJECT_CONTENT__));
        if (window.top && window.top.localStorage) {
          window.top.localStorage.setItem("__fc_last_object_content", JSON.stringify(window.__FC_LATEST_OBJECT_CONTENT__));
        }
      } catch (eSaveLS) {}

      // Bắn event báo cho relation-checker
      var updateMsg = {
        source: "fc-main",
        type: "FC_OBJECT_CONTENT_UPDATED",
        url: "save_annotation",
        detail: window.__FC_LATEST_OBJECT_CONTENT__
      };
      try {
        window.postMessage(updateMsg, "*");
        if (window.top !== window) window.top.postMessage(updateMsg, "*");
      } catch (ePost) {}
    }

    // 1. Hook fetch
    if (typeof window.fetch === "function") {
      var origFetch = window.fetch;
      window.fetch = function (resource, init) {
        var url = typeof resource === "string" ? resource : (resource && resource.url ? resource.url : "");
        return origFetch.apply(this, arguments).then(function (response) {
          // Bắt URL review.json mới toanh do server tạo ra khi bấm Lưu thành công!
          if (url && url.indexOf("save_annotation") !== -1) {
            try {
              var cloneSave = response.clone();
              cloneSave.json().then(function (resJson) {
                if (resJson && resJson.data && typeof resJson.data === "string" && resJson.data.indexOf(".review.json") !== -1) {
                  var newReviewUrl = resJson.data;
                  window.__FC_LATEST_REVIEW_URL__ = newReviewUrl;
                  try {
                    localStorage.setItem("__fc_last_known_review_url", newReviewUrl);
                    if (window.top && window.top.localStorage) {
                      window.top.localStorage.setItem("__fc_last_known_review_url", newReviewUrl);
                    }
                  } catch (eS) {}

                  // Tải ngay nội dung file review mới này từ server
                  origFetch(newReviewUrl).then(function (r) { return r.json(); }).then(function (freshData) {
                    saveObjectContent(newReviewUrl, freshData);
                  }).catch(function () {});
                }
              }).catch(function () {});
            } catch (eCatchSave) {}
          }

          if (url && url.indexOf("object_content") !== -1 && url.indexOf(".review.json") !== -1) {
            try {
              var clone = response.clone();
              clone.json().then(function (jsonData) {
                saveObjectContent(url, jsonData);
              }).catch(function () {});
            } catch (e) {}
          }
          return response;
        });
      };
    }

    // 2. Hook XMLHttpRequest
    if (typeof window.XMLHttpRequest === "function") {
      var origOpen = XMLHttpRequest.prototype.open;
      var origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (method, url) {
        this.__fc_url = url;
        return origOpen.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function (data) {
        var url = this.__fc_url;
        // Kiểm tra nếu là save_annotation gửi đi qua XHR
        if (url && typeof url === "string" && url.indexOf("save_annotation") !== -1 && data) {
          try {
            var bodyText = typeof data === "string" ? data : "";
            if (bodyText) {
              var parsedBody = JSON.parse(bodyText);
              mergeSaveAnnotation(parsedBody);
            }
          } catch (eXhrSave) {}
        }

        this.addEventListener("load", function () {
          if (url && typeof url === "string" && url.indexOf("object_content") !== -1 && url.indexOf(".review.json") !== -1) {
            try {
              var text = this.responseText;
              if (text) {
                var jsonData = JSON.parse(text);
                saveObjectContent(url, jsonData);
              }
            } catch (e) {}
          }
        });
        return origSend.apply(this, arguments);
      };
    }

    // Lắng nghe request hỏi dữ liệu từ content-script
    window.addEventListener("message", function (e) {
      if (!e.data || e.data.source !== "fc-content" || e.data.type !== "FC_REQ_OBJECT_CONTENT") return;
      if (window.__FC_LATEST_OBJECT_CONTENT__) {
        var reply = {
          source: "fc-main",
          type: "FC_RES_OBJECT_CONTENT",
          url: window.__FC_LATEST_REVIEW_URL__,
          detail: window.__FC_LATEST_OBJECT_CONTENT__
        };
        e.source.postMessage(reply, "*");
      }
    });
  })();

  function readFrameIndexFromCard(card) {
    if (!card || !card.querySelector) return null;
    var numEl = card.querySelector(".frame-num span, .frame-num");
    var txt = numEl && numEl.textContent != null ? String(numEl.textContent) : "";
    if (!txt && card.textContent != null) txt = String(card.textContent);
    var m = txt.match(/\d+/);
    if (!m) return null;
    var n = Number(m[0]);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  }

  function fireMainWorldClick(el) {
    if (!el) return false;
    try {
      if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    } catch (e0) {}
    var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var opts = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy };
    var names = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
    for (var i = 0; i < names.length; i++) {
      try {
        var Ctor = names[i].indexOf("pointer") === 0 && window.PointerEvent ? window.PointerEvent : MouseEvent;
        el.dispatchEvent(new Ctor(names[i], opts));
      } catch (e1) {}
    }
    try {
      if (typeof el.click === "function") el.click();
    } catch (e2) {}
    try {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    } catch (eScroll) {}
    return true;
  }

  function navigateToTimelineFrame(frameIndex) {
    var selectors = [
      ".frame-card-row-inner .frame-card",
      ".frame-card-row .frame-card",
      ".frame-card"
    ];
    var cards = [];
    for (var s = 0; s < selectors.length; s++) {
      var list = document.querySelectorAll(selectors[s]);
      if (list && list.length > 0) {
        cards = Array.prototype.slice.call(list);
        break;
      }
    }
    for (var c = 0; c < cards.length; c++) {
      if (readFrameIndexFromCard(cards[c]) !== frameIndex) continue;
      var card = cards[c];
      fireMainWorldClick(card);
      fireMainWorldClick(card.querySelector(".frame-num span") || card.querySelector(".frame-num"));
      // console.log("[Frame Counter MAIN] navigateToTimelineFrame:", frameIndex, "clicked in main world");
      return true;
    }
    // console.warn("[Frame Counter MAIN] navigateToTimelineFrame:", frameIndex, "card not found");
    return false;
  }

  // Listen to postMessage requests from the isolated world content script
  window.addEventListener("message", function (event) {
    if (event.data && event.data.source === "fc-isolated" && event.data.type === "FC_NAVIGATE_FRAME") {
      var targetFrame = Number(event.data.frameIndex);
      if (!Number.isFinite(targetFrame) || targetFrame <= 0) return;
      navigateToTimelineFrame(Math.floor(targetFrame));
      return;
    }

    if (event.data && event.data.source === "fc-isolated" && event.data.type === "FC_REQUEST_SHAPES_EXTRACTION") {
      console.log("[Frame Counter MAIN] Received FC_REQUEST_SHAPES_EXTRACTION request via postMessage.");
      try {
        var store = (window.g_app && window.g_app._store) || window.__store__ || window.store || window.reduxStore;
        if (!store) {
          console.log("[Frame Counter MAIN] window.g_app._store not found, searching React Fiber tree...");
          var candidateEls = [
            document.getElementById("root"),
            document.getElementById("app"),
            document.querySelector("#app"),
            document.querySelector("#root"),
            document.querySelector("div[class*='app']"),
            document.querySelector("div[class*='main']"),
            document.body
          ];

          for (var eIdx = 0; eIdx < candidateEls.length && !store; eIdx++) {
            var rootEl = candidateEls[eIdx];
            if (!rootEl) continue;
            var keys = Object.keys(rootEl);
            var reactPropKey = keys.find(function (k) {
              return k.indexOf("__reactContainer") !== -1 || k.indexOf("__reactFiber") !== -1 || k.indexOf("__reactProps") !== -1;
            });
            if (reactPropKey) {
              var fiber = rootEl[reactPropKey];
              var maxDepth = 150;
              var current = fiber;
              while (current && maxDepth > 0) {
                if (current.memoizedProps && current.memoizedProps.store) {
                  store = current.memoizedProps.store;
                  break;
                }
                if (current.pendingProps && current.pendingProps.store) {
                  store = current.pendingProps.store;
                  break;
                }
                if (current.stateNode && current.stateNode.store) {
                  store = current.stateNode.store;
                  break;
                }
                if (current.stateNode && current.stateNode.props && current.stateNode.props.store) {
                  store = current.stateNode.props.store;
                  break;
                }
                current = current.return || current.child;
                maxDepth--;
              }
            }
          }
        }

        console.log("[Frame Counter MAIN] Store resolved:", store ? "SUCCESS" : "FAILED");
        if (!store || typeof store.getState !== "function") {
          console.warn("[Frame Counter MAIN] Redux store getState function is not available.");
          return;
        }
        
        var state = store.getState();
        console.log("[Frame Counter MAIN] Successfully called getState().");

        function extractAttributes(attrs) {
          var result = {};
          if (!attrs || typeof attrs !== "object") return result;

          function clean(s) {
            if (!s) return "";
            return s.normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .replace(/đ/g, "d")
                    .replace(/Đ/g, "D")
                    .toLowerCase()
                    .trim();
          }

          var keys = Object.keys(attrs);
          for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            var lKey = key.toLowerCase();
            var normKey = clean(key);
            var val = attrs[key];
            if (val && typeof val === "object") {
              if (val.value !== undefined) val = val.value;
              else if (val.val !== undefined) val = val.val;
            }

            if (lKey.indexOf("valid") !== -1 || normKey.indexOf("hop le") !== -1 || key.indexOf("是否有效") !== -1) {
              result.valid = val;
            }
            else if (lKey.indexOf("occlud") !== -1 || normKey.indexOf("che phu") !== -1 || key.indexOf("遮挡") !== -1) {
              result.occlusion = val;
            }
            else if (lKey.indexOf("motion") !== -1 || normKey.indexOf("dong hoac tinh") !== -1 || normKey.indexOf("dong/tinh") !== -1 || normKey.indexOf("dong tai") !== -1 || key.indexOf("动静态") !== -1) {
              result.motion = val;
            }
            else if (lKey.indexOf("cipo") !== -1) {
              result.cipo = val;
            }
            else if (lKey.indexOf("city") !== -1 || normKey.indexOf("do thi") !== -1 || key.indexOf("市政") !== -1) {
              result.city = val;
            }
            else if (lKey.indexOf("cargo") !== -1 || lKey.indexOf("load") !== -1 || normKey.indexOf("hang hoa") !== -1 || key.indexOf("载货") !== -1) {
              result.cargo = val;
            }
            else if (lKey.indexOf("trail") !== -1 || lKey.indexOf("tow") !== -1 || normKey.indexOf("keo") !== -1 || key.indexOf("被拖") !== -1) {
              result.trailed = val;
            }
            else if (lKey.indexOf("jira") !== -1 || lKey.indexOf("related") !== -1 || lKey.indexOf("target") !== -1 || normKey.indexOf("lien quan") !== -1 || key.indexOf("关键") !== -1) {
              result.jira = val;
            }
          }
          return result;
        }

        var seenObj = new Set();
        var rawShapes = [];
        var limit = 50000;

        function collectShapes(obj, seen, results) {
          if (limit <= 0) return;
          limit--;
          if (!obj || typeof obj !== "object") return;
          if (seen.has(obj)) return;
          seen.add(obj);

          var hasId = obj.id != null || obj.uuid != null || obj.trackId != null;
          var hasFrames = obj.frames != null || obj.keyframes != null || obj.timeline != null || obj.slices != null;
          if (hasId && hasFrames) {
            results.push(obj);
            return;
          }

          if (Array.isArray(obj)) {
            for (var i = 0; i < obj.length; i++) {
              collectShapes(obj[i], seen, results);
            }
          } else {
            var keys = Object.keys(obj);
            for (var i = 0; i < keys.length; i++) {
              collectShapes(obj[keys[i]], seen, results);
            }
          }
        }

        collectShapes(state, seenObj, rawShapes);

        var cache = {};
        for (var i = 0; i < rawShapes.length; i++) {
          var shape = rawShapes[i];
          var sid = String(shape.id || shape.uuid || shape.trackId || "");
          if (!sid) continue;

          var category = String(shape.category || shape.categoryName || shape.label || shape.name || "");
          var extractedFrames = {};

          if (Array.isArray(shape.frames)) {
            for (var f = 0; f < shape.frames.length; f++) {
              var frame = shape.frames[f];
              var fIdx = frame.frameIndex != null ? frame.frameIndex : (frame.frameNum != null ? frame.frameNum : f);
              var attrs = frame.attributes || frame.attrs || frame;
              extractedFrames[fIdx] = extractAttributes(attrs);
            }
          } else if (shape.keyframes && typeof shape.keyframes === "object") {
            var fKeys = Object.keys(shape.keyframes);
            for (var k = 0; k < fKeys.length; k++) {
              var fIdx = fKeys[k];
              var frame = shape.keyframes[fIdx];
              var attrs = frame.attributes || frame.attrs || frame;
              extractedFrames[fIdx] = extractAttributes(attrs);
            }
          }

          var rawLabel = String(shape.label || shape.name || shape.trackId || shape.number || shape.numericId || "");
          var numMatch = rawLabel.match(/\d+/);
          var numericLabel = numMatch ? numMatch[0] : "";

          var shapeData = {
            id: sid,
            label: rawLabel,
            numericId: numericLabel,
            category: category,
            frames: extractedFrames
          };

          cache[sid] = shapeData;
          if (numericLabel) {
            cache[numericLabel] = shapeData;
          }
        }

        var responsePayload = { source: "fc-main", type: "FC_SHAPES_EXTRACTED", detail: cache };
        
        // Post back to same window
        window.postMessage(responsePayload, "*");
        
        // Post back to top window
        if (window.top !== window) {
          window.top.postMessage(responsePayload, "*");
        }
      } catch (e) {
        console.error("[Frame Counter MAIN] Shapes extraction failed:", e);
      }
    }
  });
})();
