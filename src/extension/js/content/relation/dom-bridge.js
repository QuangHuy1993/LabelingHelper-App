/**
 * Relation Checker DOM bridge: frame navigation, sidebar attribute reading, selection guards.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;
  var logic = R.logic;
  var content = R.content;

  function ensureObjectTabActive(doc) {
    if (!doc) return;
    var tabs = doc.querySelectorAll(".info-panel .tabbar .tab");
    for (var i = 0; i < tabs.length; i++) {
      var tabText = String(tabs[i].textContent || "").trim();
      if (tabText === "Object") {
        if (!tabs[i].classList.contains("active") && !tabs[i].classList.contains("selected")) {
          content.fireElementClick(tabs[i]);
        }
        break;
      }
    }
    var attrTitles = doc.querySelectorAll(".info-panel .attr-title");
    for (var j = 0; j < attrTitles.length; j++) {
      var attrText = String(attrTitles[j].textContent || "").trim();
      if (attrText.indexOf("Object") !== -1 && attrText.indexOf("Attribute") !== -1) {
        if (!attrTitles[j].classList.contains("selected") && !attrTitles[j].classList.contains("active")) {
          content.fireElementClick(attrTitles[j]);
        }
        break;
      }
    }
  }

  function findRelationsToolDoc() {
    var docs = content.getAccessibleDocs();
    for (var d = 0; d < docs.length; d++) {
      var doc = docs[d];
      if (!doc || !doc.querySelector) continue;
      if (!doc.querySelector(".relationship-list")) continue;
      var cards = logic.getFrameCards(doc);
      if (cards && cards.length > 0) return doc;
    }
    return null;
  }

  function requestMainWorldFrameNavigation(frameIndex) {
    var payload = { source: "fc-isolated", type: "FC_NAVIGATE_FRAME", frameIndex: frameIndex };
    window.postMessage(payload, "*");
    if (window.top !== window) {
      try { window.top.postMessage(payload, "*"); } catch (eTop) {}
    }
    var docs = content.getAccessibleDocs ? content.getAccessibleDocs() : [document];
    for (var d = 0; d < docs.length; d++) {
      var frames = docs[d].querySelectorAll("iframe");
      for (var i = 0; i < frames.length; i++) {
        try {
          frames[i].contentWindow.postMessage(payload, "*");
        } catch (eFrame) {}
      }
    }
  }

  function setModalPhase1PassThrough(enabled) {
    if (!R.relationCheckerModalEl) return;
    R.relationCheckerModalEl.style.pointerEvents = enabled ? "none" : "auto";
    var container = R.relationCheckerModalEl.querySelector(".fc-modal-container");
    if (container) container.style.pointerEvents = enabled ? "auto" : "auto";
  }

  function changePlayheadFrame(frameIndex, callback) {
    requestMainWorldFrameNavigation(frameIndex);

    var docs = content.getAccessibleDocs();
    var clickedAny = false;
    for (var i = 0; i < docs.length; i++) {
      var cards = logic.getFrameCards(docs[i]);
      for (var c = 0; c < cards.length; c++) {
        var idx = logic.getFrameIndexFromCard(cards[c]);
        if (idx === frameIndex) {
          var card = cards[c];
          content.fireElementClick(card);
          try { if (typeof card.click === "function") card.click(); } catch(e) {}
          
          var innerSpan = card.querySelector("span");
          if (innerSpan) {
            content.fireElementClick(innerSpan);
            try { if (typeof innerSpan.click === "function") innerSpan.click(); } catch(e) {}
          }
          
          var frameNumEl = card.querySelector(".frame-num");
          if (frameNumEl) {
            content.fireElementClick(frameNumEl);
            try { if (typeof frameNumEl.click === "function") frameNumEl.click(); } catch(e) {}
          }
          clickedAny = true;
        }
      }
    }

    setTimeout(function() {
      var currentFrameNum = getCurrentPlayheadFrameIndex();
      if (currentFrameNum === frameIndex) {
        if (callback) callback();
        return;
      }

      if (currentFrameNum != null && currentFrameNum !== frameIndex) {
        var diff = frameIndex - currentFrameNum;
        var steps = [];
        var tempDiff = diff;
        
        // Use Shift + Comma/Period to jump 10 frames at once
        while (Math.abs(tempDiff) >= 10) {
          if (tempDiff > 0) {
            steps.push({ keyChar: ">", codeStr: "Period", keyCode: 190, shiftKey: true });
            tempDiff -= 10;
          } else {
            steps.push({ keyChar: "<", codeStr: "Comma", keyCode: 188, shiftKey: true });
            tempDiff += 10;
          }
        }
        
        // Single frame jumps for the remaining frames
        while (tempDiff !== 0) {
          if (tempDiff > 0) {
            steps.push({ keyChar: ".", codeStr: "Period", keyCode: 190, shiftKey: false });
            tempDiff -= 1;
          } else {
            steps.push({ keyChar: ",", codeStr: "Comma", keyCode: 188, shiftKey: false });
            tempDiff += 1;
          }
        }

        var currentStepIdx = 0;
        function sendNextKey() {
          if (currentStepIdx >= steps.length || getCurrentPlayheadFrameIndex() === frameIndex) {
            if (callback) callback();
            return;
          }

          var step = steps[currentStepIdx];
          for (var i = 0; i < docs.length; i++) {
            var win = docs[i].defaultView || window;
            try {
              var eDown = new win.KeyboardEvent("keydown", {
                bubbles: true,
                cancelable: true,
                key: step.keyChar,
                code: step.codeStr,
                keyCode: step.keyCode,
                which: step.keyCode,
                shiftKey: step.shiftKey,
                view: win
              });
              win.dispatchEvent(eDown);
            } catch(err) {}
          }

          currentStepIdx++;
          setTimeout(sendNextKey, 10); // 10ms delay between keyboard events to let React state update stably
        }

        sendNextKey();
      } else {
        if (callback) callback();
      }
    }, 15);
  }

  function getCurrentPlayheadFrameIndex() {
    var toolDoc = findRelationsToolDoc();
    if (toolDoc) {
      var toolCards = logic.getFrameCards(toolDoc);
      var toolPlayhead = logic.getTimelinePlayheadFrameIndex(toolCards);
      if (toolPlayhead != null) return toolPlayhead;
    }
    var docs = content.getAccessibleDocs();
    for (var i = 0; i < docs.length; i++) {
      var cards = logic.getFrameCards(docs[i]);
      var playhead = logic.getTimelinePlayheadFrameIndex(cards);
      if (playhead != null) return playhead;
    }
    return null;
  }

  function blockAllSelectionChanges() {
    var docs = content.getAccessibleDocs ? content.getAccessibleDocs() : [document];
    for (var i = 0; i < docs.length; i++) {
      var doc = docs[i];
      var win = doc.defaultView || window;
      (function(d, w) {
        var handler = function(e) {
          e.stopImmediatePropagation();
        };
        try {
          d.addEventListener("selectionchange", handler, true);
          w.addEventListener("selectionchange", handler, true);
          R.selectionUnblocks.push(function() {
            d.removeEventListener("selectionchange", handler, true);
            w.removeEventListener("selectionchange", handler, true);
          });
        } catch(e) {}
      })(doc, win);
    }
  }

  function unblockAllSelectionChanges() {
    for (var i = 0; i < R.selectionUnblocks.length; i++) {
      try { R.selectionUnblocks[i](); } catch(e) {}
    }
    R.selectionUnblocks = [];
  }

  function pressBacktick(doc) {
    var win = doc.defaultView || window;
    try {
      var eDown = new win.KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "`",
        code: "Backquote",
        keyCode: 192,
        which: 192,
        view: win
      });
      win.dispatchEvent(eDown);
    } catch(err) {}
  }

  function parseRelationItemEl(itemEl, docs) {
    var relationNameEl = itemEl.querySelector(".relation-name");

    // Try multiple selector strategies for from/to elements
    var fromEl = itemEl.querySelector(".from") || itemEl.querySelector(".from-object") || itemEl.querySelector("[class*='from']");
    var toEl = itemEl.querySelector(".to") || itemEl.querySelector(".to-object") || itemEl.querySelector("[class*='to-']");

    if (!fromEl || !toEl) {
      // Fallback: try to parse first two children with text content
      var children = itemEl.querySelectorAll(".relationship-object, .object-label, .b-ShapeLabel__value");
      if (children.length >= 2) {
        fromEl = children[0];
        toEl = children[1];
      }
    }

    if (!fromEl || !toEl) {
      // console.warn("[Frame Counter ISOLATED] parseRelationItemEl: Cannot find from/to elements in:", itemEl.outerHTML ? itemEl.outerHTML.substring(0, 200) : "(no outerHTML)");
      return null;
    }

    var fromText = fromEl.textContent || "";
    var toText = toEl.textContent || "";
    var relationName = relationNameEl ? relationNameEl.textContent : "";

    var fromObj = logic.parseRelationObject(fromText);
    var toObj = logic.parseRelationObject(toText);
    if (!fromObj || !toObj || !fromObj.id || !toObj.id) {
      // console.warn("[Frame Counter ISOLATED] parseRelationItemEl: Failed to parse from/to objects. fromText:", fromText.substring(0,80), "toText:", toText.substring(0,80));
      return null;
    }

    var realFromCat = getCategoryOfVehicleId(docs, fromObj.id);
    var realToCat = getCategoryOfVehicleId(docs, toObj.id);

    if (realFromCat) fromObj.categoryName = realFromCat;
    if (realToCat) toObj.categoryName = realToCat;

    // console.log("[Frame Counter ISOLATED] parseRelationItemEl: from ID=", fromObj.id, "cat=", fromObj.categoryName, "| to ID=", toObj.id, "cat=", toObj.categoryName);

    // Swap: ensure the Large Tractor Head is always "from" (Đầu xe)
    // Priority: isLargeTractorHead > isRelationHead (general)
    var fromIsLargeHead = logic.isRelationHead(fromObj.categoryName);
    var toIsLargeHead = logic.isRelationHead(toObj.categoryName);

    if (toIsLargeHead && !fromIsLargeHead) {
      var tmp = fromObj;
      fromObj = toObj;
      toObj = tmp;
      // console.log("[Frame Counter ISOLATED] parseRelationItemEl: Swapped from/to. New head ID=", fromObj.id);
    }

    return {
      relationName: String(relationName).trim(),
      from: fromObj,
      to: toObj
    };
  }

  function getCategoryOfVehicleId(docs, vehicleId) {
    if (!docs || docs.length === 0) return null;
    var targetIdStr = String(vehicleId).trim();
    for (var i = 0; i < docs.length; i++) {
      var doc = docs[i];
      if (!doc || !doc.querySelectorAll) continue;

      var categories = doc.querySelectorAll(".b-Sidebar__category");
      for (var c = 0; c < categories.length; c++) {
        var catEl = categories[c];
        var catName = catEl.getAttribute("title") || "";
        if (!catName) {
          var headerEl = catEl.querySelector(".b-Sidebar__category-header, .b-Sidebar__category-name, [class*='category-header']");
          if (headerEl) catName = (headerEl.textContent || "").trim();
        }
        if (!catName) {
          var firstLine = (catEl.textContent || "").split("\n")[0].trim();
          if (firstLine) catName = firstLine;
        }

        var cubes = catEl.querySelectorAll("[id$='-cube']");
        for (var j = 0; j < cubes.length; j++) {
          var cube = cubes[j];
          var inner = cube.querySelector(".b-ShapeLabel__value");
          var vid = null;
          if (inner && logic && typeof logic.getVehicleIdFromLabelElement === "function") {
            vid = logic.getVehicleIdFromLabelElement(inner);
          }
          if (!vid) {
            var rawText = (inner ? inner.textContent : cube.textContent || "").trim();
            var m = rawText.match(/\d+/);
            if (m) vid = m[0];
          }
          if (String(vid).trim() === targetIdStr || (cube.id && cube.id.indexOf(targetIdStr + "-cube") !== -1)) {
            return catName;
          }
        }
      }
    }
    return null;
  }

  function getVehicleLengthHelper(vehicleId, itemObj, cacheObj) {
    if (itemObj && itemObj.dimensions && itemObj.dimensions.x) {
      return Number(Number(itemObj.dimensions.x).toFixed(2));
    }
    var cache = cacheObj || R.getShapesCache();
    var mapping = R.getVehicleIdMapping();
    var uuid = (mapping && mapping.numToUuid && mapping.numToUuid[vehicleId]) || vehicleId;
    var shape = cache[uuid] || cache[vehicleId];
    if (shape && shape.dimensions && shape.dimensions.x) {
      return Number(Number(shape.dimensions.x).toFixed(2));
    }
    // Kiểm tra rawReviewData trong window / localStorage nếu có
    try {
      var raw = window.__FC_LATEST_OBJECT_CONTENT__;
      if (!raw) {
        var rawStr = localStorage.getItem("__fc_last_object_content");
        if (rawStr) raw = JSON.parse(rawStr);
      }
      if (raw && Array.isArray(raw.frames)) {
        for (var f = 0; f < raw.frames.length; f++) {
          var items = raw.frames[f].items || [];
          for (var it = 0; it < items.length; it++) {
            var itm = items[it];
            if ((String(itm.number) === String(vehicleId) || String(itm.id) === String(vehicleId)) && itm.dimension && itm.dimension.x) {
              return Number(Number(itm.dimension.x).toFixed(2));
            }
          }
        }
      }
    } catch(e) {}
    return null;
  }

  /**
   * Đọc danh sách các frame có dữ liệu (có class "key", không có class "empty") từ timeline DOM hiện tại
   */
  function getActiveFramesForVehicle(vid, vehicleToFramesMap) {
    var frames = [];
    try {
      var cache = R.getShapesCache();
      var mapping = R.getVehicleIdMapping();
      var targetKey = vid;
      if (mapping && mapping.numToUuid && mapping.numToUuid[vid]) {
        targetKey = mapping.numToUuid[vid];
      }
      var shapeObj = cache[targetKey] || cache[vid];
      if (!shapeObj && cache) {
        for (var k in cache) {
          var s = cache[k];
          if (String(s.id) === String(vid) || String(s.numericId) === String(vid) || String(s.label) === String(vid)) {
            shapeObj = s;
            break;
          }
        }
      }
      if (shapeObj && shapeObj.frames && Object.keys(shapeObj.frames).length > 0) {
        frames = Object.keys(shapeObj.frames).map(Number).sort(function(a, b) { return a - b; });
      }
    } catch(e) {}
    
    if (frames.length === 0 && vehicleToFramesMap && vehicleToFramesMap[vid] && vehicleToFramesMap[vid].length > 0) {
      frames = vehicleToFramesMap[vid];
    }
    
    if (frames.length === 0) {
      try {
        var rawMap = localStorage.getItem("__fc_scanned_frames_map");
        if (rawMap) {
          var parsedMap = JSON.parse(rawMap);
          if (parsedMap && parsedMap[vid] && parsedMap[vid].length > 0) {
            frames = parsedMap[vid];
          }
        }
      } catch(e) {}
    }
    return frames;
  }

  /**
   * Quét nhanh các xe thuộc danh mục Sedan & SUV để kiểm tra chiều dài L
   */

  R.ensureObjectTabActive = ensureObjectTabActive;
  R.findRelationsToolDoc = findRelationsToolDoc;
  R.requestMainWorldFrameNavigation = requestMainWorldFrameNavigation;
  R.setModalPhase1PassThrough = setModalPhase1PassThrough;
  R.changePlayheadFrame = changePlayheadFrame;
  R.getCurrentPlayheadFrameIndex = getCurrentPlayheadFrameIndex;
  R.blockAllSelectionChanges = blockAllSelectionChanges;
  R.unblockAllSelectionChanges = unblockAllSelectionChanges;
  R.pressBacktick = pressBacktick;
  R.parseRelationItemEl = parseRelationItemEl;
  R.getCategoryOfVehicleId = getCategoryOfVehicleId;
  R.getVehicleLengthHelper = getVehicleLengthHelper;
  R.getActiveFramesForVehicle = getActiveFramesForVehicle;
})();
