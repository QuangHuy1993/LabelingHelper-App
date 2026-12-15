/**
 * Relation Checker UI: progress overlay, popup modal, scanning flow, and result rendering.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;
  var logic = R.logic;
  var content = R.content;

  function showProgressOverlay(text) {
    if (R.progressOverlayEl) R.progressOverlayEl.remove();
    var overlay = document.createElement("div");
    overlay.id = "fc-progress-overlay";
    Object.assign(overlay.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100%",
      height: "100%",
      backgroundColor: "rgba(15, 23, 42, 0.4)",
      backdropFilter: "blur(4px)",
      webkitBackdropFilter: "blur(4px)",
      zIndex: "1000000",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      color: "#ffffff",
      fontFamily: "system-ui, sans-serif"
    });
    overlay.innerHTML = R.templates.buildProgressOverlayHtml(text);
    document.body.appendChild(overlay);
    R.progressOverlayEl = overlay;
  }

  function hideProgressOverlay() {
    if (R.progressOverlayEl) {
      R.progressOverlayEl.remove();
      R.progressOverlayEl = null;
    }
  }

  function closeRelationCheckerPopup() {
    R.isScanningInProgress = false;
    if (R.relationCheckerModalEl) {
      try { R.relationCheckerModalEl.style.pointerEvents = "auto"; } catch(e) {}
      try { R.relationCheckerModalEl.remove(); } catch(e) {}
      R.relationCheckerModalEl = null;
    }
    var docs = content.getAccessibleDocs ? content.getAccessibleDocs() : [document];
    try {
      if (window.top && window.top.document && docs.indexOf(window.top.document) === -1) {
        docs.push(window.top.document);
      }
    } catch(e) {}
    for (var d = 0; d < docs.length; d++) {
      try {
        var els = docs[d].querySelectorAll("#fc-relation-checker-modal");
        for (var m = 0; m < els.length; m++) els[m].remove();
      } catch(e) {}
    }
  }

  function toggleRelationCheckerPopup() {
    if (R.relationCheckerModalEl) {
      closeRelationCheckerPopup();
    } else {
      openRelationCheckerPopup(false);
    }
  }

  function openRelationCheckerPopup(forceScan) {
    if (forceScan === undefined) forceScan = false;
    R.selectedRelationKeys = {};
    closeRelationCheckerPopup();

    // Tạo popup container và styles trước
    var popupEl = document.createElement("div");
    popupEl.id = "fc-relation-checker-modal";
    Object.assign(popupEl.style, {
      position: "fixed", top: "0", left: "0", width: "100vw", height: "100vh",
      backgroundColor: "rgba(15, 23, 42, 0.3)", backdropFilter: "blur(12px)",
      webkitBackdropFilter: "blur(12px)", zIndex: "2147483647",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      color: "#334155", padding: "20px", boxSizing: "border-box"
    });

    popupEl.innerHTML = R.templates.buildLoadingModalHtml();
    var targetDoc = document;
    try {
      var isFullscreen = Boolean(document.fullscreenElement || (window.top && window.top.document && window.top.document.fullscreenElement));
      if (!isFullscreen && window.top && window.top.document && window.top.document.body) {
        targetDoc = window.top.document;
      }
    } catch(e) {}
    
    var appendTarget = (document.fullscreenElement || (window.top && window.top.document && window.top.document.fullscreenElement) || targetDoc.body);
    try {
      appendTarget.appendChild(popupEl);
    } catch(eApp) {
      targetDoc.body.appendChild(popupEl);
    }
    R.relationCheckerModalEl = popupEl;

    var closeBtn = popupEl.querySelector("#fc-close-popup-btn");
    var closeBtnX = popupEl.querySelector("#fc-close-popup-btn-x");
    if (closeBtn) closeBtn.onclick = closeRelationCheckerPopup;
    if (closeBtnX) closeBtnX.onclick = closeRelationCheckerPopup;

    // Luôn ưu tiên chạy phân tích dữ liệu API mới nhất (thay vì load kết quả cũ đã lưu từ các lần trước)

    // =========================================================================
    // API-BASED SCANNER (THAY THẾ TOÀN BỘ QUÉT BẰNG DOM - TỐC ĐỘ <0.1S)
    // =========================================================================
    R.isScanningInProgress = true;
    R.lastScannedRelationItems = null;
    R.lastScannedFramesMap = null;

    var loadingMainEl = popupEl.querySelector("#fc-loading-main");
    var loadingSubEl  = popupEl.querySelector("#fc-loading-sub");
    if (loadingMainEl) loadingMainEl.textContent = "⚡ Đang tải và phân tích dữ liệu qua API...";
    if (loadingSubEl) loadingSubEl.textContent = "Đang kết nối object_content review.json...";
    applyRelationUiLanguage(popupEl);

    function findReviewJsonUrl() {
      // 1. ƯU TIÊN SỐ 1: URL file review mới nhất vừa được server tạo ra sau khi bấm Lưu (save_annotation)
      if (window.__FC_LATEST_REVIEW_URL__) return window.__FC_LATEST_REVIEW_URL__;
      try {
        if (window.top && window.top.__FC_LATEST_REVIEW_URL__) return window.top.__FC_LATEST_REVIEW_URL__;
      } catch (eT) {}
      try {
        var savedUrl = localStorage.getItem("__fc_last_known_review_url");
        if (savedUrl) return savedUrl;
        if (window.top && window.top.localStorage) {
          var topSaved = window.top.localStorage.getItem("__fc_last_known_review_url");
          if (topSaved) return topSaved;
        }
      } catch (eS) {}

      // 2. Lấy trực tiếp từ thẻ input annotation review.json của bài hiện tại trên DOM
      try {
        var docs = content.getAccessibleDocs ? content.getAccessibleDocs() : [document];
        for (var d = 0; d < docs.length; d++) {
          var doc = docs[d];
          if (!doc) continue;

          var annotationInput = doc.querySelector("input[name$='[annotation]']");
          if (annotationInput && annotationInput.value && annotationInput.value.indexOf(".review.json") !== -1) {
            return annotationInput.value.trim();
          }

          var html = doc.documentElement ? doc.documentElement.innerHTML : "";
          var m = html.match(/https?:[^"'\s]+object_content[^"'\s]+\.review\.json[^"'\s]*/i) ||
                  html.match(/\/appen\/pointcloud\/contributor_proxy\/v1\/lidar\/object_content[^"'\s]+\.review\.json[^"'\s]*/i);
          if (m) {
            var found = m[0].replace(/&amp;/g, "&");
            if (found.indexOf("http") !== 0) {
              found = window.location.origin + found;
            }
            return found;
          }
        }
      } catch (eDoc) {}

      // 2. Quét performance resource của bài hiện tại
      var contexts = [window];
      try { if (window.top && window.top !== window) contexts.push(window.top); } catch (eTopCtx) {}
      try { if (window.parent && window.parent !== window && contexts.indexOf(window.parent) === -1) contexts.push(window.parent); } catch (eParCtx) {}

      for (var cIdx = 0; cIdx < contexts.length; cIdx++) {
        try {
          var ctx = contexts[cIdx];
          if (ctx.performance && typeof ctx.performance.getEntriesByType === "function") {
            var perfEntries = ctx.performance.getEntriesByType("resource");
            for (var pi = perfEntries.length - 1; pi >= 0; pi--) {
              var entryUrl = perfEntries[pi].name;
              if (entryUrl && entryUrl.indexOf("object_content") !== -1 && entryUrl.indexOf(".review.json") !== -1) {
                return entryUrl;
              }
            }
          }
        } catch (eP) {}
      }

      // 3. Kiểm tra memory vừa bắt được
      if (window.__FC_LATEST_REVIEW_URL__) return window.__FC_LATEST_REVIEW_URL__;
      try {
        if (window.top && window.top.__FC_LATEST_REVIEW_URL__) return window.top.__FC_LATEST_REVIEW_URL__;
      } catch (eT) {}

      return null;
    }

    function executeApiAnalysis(jsonData) {
      if (!jsonData || !Array.isArray(jsonData.frames)) {
        throw new Error("Dữ liệu API không chứa mảng frames hợp lệ!");
      }

      var allFrames = jsonData.frames;
      var objMap = {};
      var frameObjLookup = {};
      var relationPairs = {};
      var relFramesActiveMap = {};

      for (var f = 0; f < allFrames.length; f++) {
        var frame = allFrames[f];
        var fNum = (frame.frameId != null) ? (Number(frame.frameId) + 1) : (f + 1);
        frameObjLookup[fNum] = {};

        var items = frame.items || [];
        for (var it = 0; it < items.length; it++) {
          var item = items[it];
          var rawId = String(item.id || "");
          var numId = (item.number != null) ? String(item.number) : rawId;
          var keyId = numId || rawId;

          if (!objMap[keyId]) {
            objMap[keyId] = {
              id: keyId,
              rawId: rawId,
              number: numId,
              category: item.category || "",
              frames: [],
              labelsMap: {},
              dimensions: item.dimension || { x: 0, y: 0, z: 0 }
            };
          }

          objMap[keyId].frames.push(fNum);
          if (item.dimension && (!objMap[keyId].dimensions || objMap[keyId].dimensions.x === 0)) {
            objMap[keyId].dimensions = item.dimension;
          }

          var parsedLabels = {};
          try {
            parsedLabels = typeof item.labels === "string" ? JSON.parse(item.labels) : (item.labels || {});
          } catch (eL) {
            parsedLabels = {};
          }
          objMap[keyId].labelsMap[fNum] = parsedLabels;
          frameObjLookup[fNum][keyId] = item;
          if (rawId && rawId !== keyId) {
            frameObjLookup[fNum][rawId] = item;
          }
        }

        var relations = frame.relations || [];
        for (var r = 0; r < relations.length; r++) {
          var rel = relations[r];
          var fromRaw = String(rel.from || "");
          var toRaw = String(rel.to || "");
          var relType = rel.relation || "挂车";

          var fromObj = objMap[fromRaw] || Object.values(objMap).find(function(o) { return o.rawId === fromRaw; });
          var toObj = objMap[toRaw] || Object.values(objMap).find(function(o) { return o.rawId === toRaw; });

          var fromId = fromObj ? fromObj.id : fromRaw;
          var toId = toObj ? toObj.id : toRaw;

          var pairKey = fromId + " <---> " + toId;
          if (!relationPairs[pairKey]) {
            relationPairs[pairKey] = {
              fromId: fromId,
              toId: toId,
              fromObj: fromObj,
              toObj: toObj,
              relType: relType,
              relationFrames: []
            };
          }
          relationPairs[pairKey].relationFrames.push(fNum);

          var rPairKey = (fromId < toId) ? (fromId + "|" + toId) : (toId + "|" + fromId);
          if (!relFramesActiveMap[rPairKey]) relFramesActiveMap[rPairKey] = [];
          if (relFramesActiveMap[rPairKey].indexOf(fNum) === -1) {
            relFramesActiveMap[rPairKey].push(fNum);
          }
        }
      }

      // Lưu toàn bộ objMap vào shapes cache để các hàm render modal/sync dùng ngay
      var apiShapesCache = {};
      Object.keys(objMap).forEach(function(k) {
        apiShapesCache[k] = {
          id: objMap[k].id,
          numericId: objMap[k].number,
          category: objMap[k].category,
          frames: objMap[k].labelsMap,
          dimensions: objMap[k].dimensions || { x: 0, y: 0, z: 0 }
        };
      });
      window.__fc_shapes_cache = apiShapesCache;
      try { localStorage.setItem("__fc_shapes_cache", JSON.stringify(apiShapesCache)); } catch(e) {}

      // Không ghi đè category từ DOM sidebar để tránh xung đột dữ liệu chuẩn của API

      window.__fc_scanned_rel_frames_map = relFramesActiveMap;
      try {
        localStorage.setItem("__fc_scanned_rel_frames_map", JSON.stringify(relFramesActiveMap));
      } catch (eS) {}

      var framesMap = {};
      Object.keys(objMap).forEach(function(k) {
        framesMap[k] = objMap[k].frames.sort(function(a, b) { return a - b; });
      });

      var relationItems = [];
      var pairKeys = Object.keys(relationPairs);

      for (var pk = 0; pk < pairKeys.length; pk++) {
        var pInfo = relationPairs[pairKeys[pk]];
        var fObj = pInfo.fromObj || { id: pInfo.fromId, category: "Không rõ", frames: [], labelsMap: {} };
        var tObj = pInfo.toObj || { id: pInfo.toId, category: "Không rõ", frames: [], labelsMap: {} };

        var isFromDoor = (fObj.category && (fObj.category.indexOf("门") !== -1 || fObj.category.toLowerCase().indexOf("door") !== -1));
        var isToDoor = (tObj.category && (tObj.category.indexOf("门") !== -1 || tObj.category.toLowerCase().indexOf("door") !== -1));
        var isDoorRelation = isFromDoor || isToDoor;

        var relationTypeWarning = null;
        if (isDoorRelation && pInfo.relType === "挂车") {
          relationTypeWarning = "❌ SAI LOẠI LIÊN KẾT: Cửa xe nhưng đang chọn 挂车 (phải là 车-门关联)!";
        } else if (!isDoorRelation && pInfo.relType === "车-门关联") {
          relationTypeWarning = "❌ SAI LOẠI LIÊN KẾT: Xe/Thùng nhưng đang chọn 车-门关联 (phải là 挂车)!";
        }

        relationItems.push({
          from: {
            id: fObj.id,
            categoryName: fObj.category || "Không rõ",
            rawText: fObj.id + " " + fObj.category,
            dimensions: fObj.dimensions || null
          },
          to: {
            id: tObj.id,
            categoryName: tObj.category || "Không rõ",
            rawText: tObj.id + " " + tObj.category,
            dimensions: tObj.dimensions || null
          },
          relationType: pInfo.relType,
          relationTypeWarning: relationTypeWarning,
          activeRelationFrames: pInfo.relationFrames.sort(function(a, b) { return a - b; }),
          element: null
        });
      }

      var suvSedanResults = [];
      var allObjs = Object.values(objMap);

      for (var oi = 0; oi < allObjs.length; oi++) {
        var v = allObjs[oi];
        var cat = (v.category || "").toLowerCase();
        var isSedan = (cat.indexOf("轿车") !== -1 || cat.indexOf("sedan") !== -1 || cat.indexOf("小汽车") !== -1);
        var isSuv = (cat.indexOf("suv") !== -1 || cat.indexOf("越野") !== -1);

        if (!isSedan && !isSuv) continue;

        var lengthX = v.dimensions && v.dimensions.x ? Number(v.dimensions.x.toFixed(2)) : null;
        var status = "valid";
        var message = "";

        if (lengthX === null || lengthX === 0) {
          status = "unknown";
          message = "Không đọc được chiều dài L từ API.";
        } else if (isSuv) {
          if (lengthX < 4.0) {
            status = "error";
            message = "⚠️ SUV có L = " + lengthX + "m < 4.0m (Không đạt tiêu chuẩn chiều dài SUV)!";
          } else {
            status = "valid";
            message = "✅ SUV L = " + lengthX + "m đạt chuẩn (≥ 4.0m).";
          }
        } else if (isSedan) {
          if (lengthX > 4.0) {
            status = "error";
            message = "⚠️ CẢNH BÁO: Sedan có L = " + lengthX + "m > 4.0m (Vượt tiêu chuẩn Sedan 4.0m)!";
          } else {
            status = "valid";
            message = "✅ Sedan L = " + lengthX + "m đạt chuẩn (≤ 4.0m).";
          }
        }

        suvSedanResults.push({
          id: v.id,
          categoryName: v.category,
          typeLabel: isSedan ? "Sedan" : "SUV",
          isSedan: isSedan,
          isSuv: isSuv,
          length: lengthX,
          frame: v.frames[0] || 1,
          status: status,
          message: message
        });
      }

      try {
        localStorage.setItem("__fc_scanned_relations", JSON.stringify(relationItems));
        localStorage.setItem("__fc_scanned_frames_map", JSON.stringify(framesMap));
        localStorage.setItem("__fc_scanned_suv_sedan", JSON.stringify(suvSedanResults));
      } catch (eStore) {}

      renderFullResults(relationItems, framesMap, suvSedanResults);
    }

    // Nếu bấm Quét lại (forceScan === true), xóa cache URL cũ nếu cần hoặc kiểm tra xem có bản ghi save_annotation mới không
    var reviewUrl = findReviewJsonUrl();

    // 1. Kiểm tra cache trong window, window.top hoặc localStorage
    var cachedData = window.__FC_LATEST_OBJECT_CONTENT__;
    if (forceScan) {
      cachedData = null;
      window.__FC_LATEST_OBJECT_CONTENT__ = null;
    }

    if (!forceScan && !cachedData) {
      try {
        if (window.top && window.top.__FC_LATEST_OBJECT_CONTENT__) {
          cachedData = window.top.__FC_LATEST_OBJECT_CONTENT__;
        }
      } catch (eTC) {}

      if (!cachedData) {
        try {
          var rawLS = localStorage.getItem("__fc_last_object_content");
          if (rawLS) {
            cachedData = JSON.parse(rawLS);
          }
        } catch (eLS) {}
      }
    }

    // Nếu không forceScan và đã có cachedData đúng bài, dùng ngay
    if (!forceScan && cachedData && Array.isArray(cachedData.frames)) {
      try {
        executeApiAnalysis(cachedData);
        return;
      } catch (eCached) {
        console.warn("[Frame Counter] Lỗi phân tích cache, thử fetch lại:", eCached);
      }
    }

    if (reviewUrl) {
      fetch(reviewUrl)
        .then(function(res) { return res.json(); })
        .then(function(jsonData) {
          window.__FC_LATEST_OBJECT_CONTENT__ = jsonData;
          executeApiAnalysis(jsonData);
        })
        .catch(function(err) {
          console.error("[Frame Counter] ❌ Gọi API thất bại:", err);
          if (cachedData && Array.isArray(cachedData.frames)) {
            executeApiAnalysis(cachedData);
          } else {
            if (loadingMainEl) loadingMainEl.textContent = "❌ Lỗi khi tải dữ liệu API review.json";
            applyRelationUiLanguage(popupEl);
            if (loadingSubEl) loadingSubEl.textContent = String(err.message || err);
          }
        });
    } else if (cachedData && Array.isArray(cachedData.frames)) {
      executeApiAnalysis(cachedData);
    } else {
      console.warn("[Frame Counter] ⚠️ Chưa tìm thấy URL review.json trong Network/Memory!");
      if (loadingMainEl) loadingMainEl.textContent = "⚠️ Chưa tìm thấy dữ liệu API review.json";
      if (loadingSubEl) loadingSubEl.textContent = "Vui lòng thao tác tải frame trên web hoặc đợi 2-3 giây rồi bấm PageUp lại.";
      applyRelationUiLanguage(popupEl);
    }
    return;

  }

  /**
   * Quét tất cả xe có trên Sidebar/DOM/Shapes cache để tìm các xe CHƯA ĐƯỢC TẠO LIÊN KẾT (Relation)
   */
  function renderFullResults(relationItems, framesMap, suvSedanResults) {
    R.isScanningInProgress = false;
    if (!R.relationCheckerModalEl) {
      openRelationCheckerPopup(false);
    }
    R.setModalPhase1PassThrough(false);
    var container = R.relationCheckerModalEl ? R.relationCheckerModalEl.querySelector(".fc-modal-container") : null;
    if (!container) {
      console.error("[Frame Counter] ❌ Không tìm thấy .fc-modal-container để renderFullResults");
      return;
    }
    var activeTab = window.__fc_active_tab || "attributes";
    var unlinkedVehicles = R.getUnlinkedVehicles(relationItems);
    // ─────────────────────────────────────────────────────────────
    // LƯU KẾT QUẢ SO SÁNH CHI TIẾT VÀO LOCALSTORAGE
    // ─────────────────────────────────────────────────────────────
    try {
      var cache = R.getShapesCache();
      var mapping = R.getVehicleIdMapping();
      var mismatchResults = [];
      for (var k = 0; k < relationItems.length; k++) {
        var item = relationItems[k];
        
        var fromFrames = [];
        var fromObj = cache[item.from.id] || cache[mapping.numToUuid[item.from.id]];
        if (fromObj && fromObj.frames && Object.keys(fromObj.frames).length > 0) {
          fromFrames = Object.keys(fromObj.frames).map(Number).sort(function(a,b) { return a - b; });
        } else {
          fromFrames = framesMap[item.from.id] || [];
        }

        var toFrames = [];
        var toObj = cache[item.to.id] || cache[mapping.numToUuid[item.to.id]];
        if (toObj && toObj.frames && Object.keys(toObj.frames).length > 0) {
          toFrames = Object.keys(toObj.frames).map(Number).sort(function(a,b) { return a - b; });
        } else {
          toFrames = framesMap[item.to.id] || [];
        }

        var isDoorPair = logic.isDoorCategory && (logic.isDoorCategory(item.from.categoryName) || logic.isDoorCategory(item.to.categoryName));
        var fromLength = R.getVehicleLengthHelper(item.from.id, item.from, cache);
        var toLength = R.getVehicleLengthHelper(item.to.id, item.to, cache);
        var comp = logic.checkRelationCompatibility(item.from.categoryName, item.to.categoryName, fromLength, toLength);
        var fromOnly = isDoorPair ? [] : fromFrames.filter(function(x) { return toFrames.indexOf(x) === -1; });
        var toOnly = isDoorPair ? [] : toFrames.filter(function(x) { return fromFrames.indexOf(x) === -1; });
        var allMismatches = fromOnly.concat(toOnly).sort(function(a, b) { return a - b; });

        var isMismatched = false;
        var mismatchDetails = [];

        if (!comp.compatible) {
          isMismatched = true;
          mismatchDetails.push({
            type: "category_mismatch",
            reason: comp.reason
          });
        }

        if (item.relationTypeWarning) {
          isMismatched = true;
          mismatchDetails.push({
            type: "relation_type_mismatch",
            reason: item.relationTypeWarning
          });
        }

        if (!isDoorPair && allMismatches.length > 0) {
          isMismatched = true;
          mismatchDetails.push({
            type: "frame_count_mismatch",
            mismatchedFrames: allMismatches,
            reason: logic.buildRelationMismatchMessage(item.from.id, item.to.id, allMismatches)
          });
        }

        // Check if relation itself is missing frames compared to active vehicle frames (Union of Head & Trailer active frames)
        var rPairKey = (item.from.id < item.to.id) ? (item.from.id + "|" + item.to.id) : (item.to.id + "|" + item.from.id);
        var relActiveFramesMap = window.__fc_scanned_rel_frames_map || {};
        var hasRelFramesData = (rPairKey in relActiveFramesMap) || (item.relationFrames && item.relationFrames.length > 0);
        var relActiveFrames = item.relationFrames || relActiveFramesMap[rPairKey] || [];
        if (!isDoorPair && hasRelFramesData && (relActiveFrames.length > 0 || fromFrames.length > 0 || toFrames.length > 0)) {
          var expectedRelationFrames = R.unionSortedFrames(fromFrames, toFrames);
          var missingRelFrames = expectedRelationFrames.filter(function(x) { return relActiveFrames.indexOf(x) === -1; });
          if (missingRelFrames.length > 0) {
            isMismatched = true;
            var relActiveStr = relActiveFrames.length > 0 ? ("bảng Relations chỉ xuất hiện ở frame " + logic.formatFrameRanges(relActiveFrames)) : "không thấy xuất hiện liên kết ở frame nào";
            mismatchDetails.push({
              type: "relation_missing_frames",
              missingFrames: missingRelFrames,
              reason: "Thiếu liên kết ở các frame: " + logic.formatFrameRanges(missingRelFrames) + " (Xe hoạt động từ frame " + logic.formatFrameRanges(expectedRelationFrames) + " nhưng " + relActiveStr + ")"
            });
          }
        }

        var commonFrames = fromFrames.filter(function(x) { return toFrames.indexOf(x) !== -1; });
        var attrComp = isDoorPair ? { compatible: true, cacheReady: true, mismatchedFrames: [], reasons: [] } : R.checkRelationAttributesCompatibility(item.from.id, item.to.id, commonFrames);
        var attrsUnread = isDoorPair ? false : (R.isAttrsEmpty(fromObj && fromObj.frames) || R.isAttrsEmpty(toObj && toObj.frames));

        if (attrComp.cacheReady && !attrsUnread && !attrComp.compatible) {
          isMismatched = true;
          mismatchDetails.push({
            type: "attribute_mismatch",
            mismatchedFrames: attrComp.mismatchedFrames,
            reasons: attrComp.reasons
          });
        }

        mismatchResults.push({
          relationName: item.relationName || "Liên kết",
          from: {
            id: item.from.id,
            categoryName: item.from.categoryName,
            frames: fromFrames
          },
          to: {
            id: item.to.id,
            categoryName: item.to.categoryName,
            frames: toFrames
          },
          status: attrsUnread ? "unread" : (isMismatched ? "mismatched" : "matched"),
          isMismatched: isMismatched,
          mismatchDetails: mismatchDetails
        });
      }

      // Thêm các xe chưa liên kết vào kết quả mismatch
      for (var u = 0; u < unlinkedVehicles.length; u++) {
        var uVeh = unlinkedVehicles[u];
        var uCatVi = R.translateCategory(uVeh.categoryName);
        mismatchResults.push({
          relationName: "Thiếu liên kết",
          from: {
            id: uVeh.id,
            categoryName: uVeh.categoryName,
            frames: []
          },
          to: {
            id: "?",
            categoryName: "Chưa liên kết",
            frames: []
          },
          status: "unlinked",
          isMismatched: true,
          mismatchDetails: [{
            type: "missing_relation",
            reason: "Xe ID " + uVeh.id + " (" + uCatVi + ") chưa được tạo liên kết Relations!"
          }]
        });
      }

      localStorage.setItem("__fc_mismatch_results", JSON.stringify(mismatchResults));
    } catch(e) {
      console.error("[Frame Counter ISOLATED] Failed to save mismatch results to localStorage:", e);
    }

    R.lastScannedRelationItems = relationItems;
    R.lastScannedFramesMap = framesMap;

    var cardHtml = "";

    if (activeTab === "qa_report") {
      try {
        cardHtml = typeof R.buildQaReportTabContent === "function"
          ? R.buildQaReportTabContent(relationItems, framesMap)
          : '<div style="padding:24px;color:#b91c1c;">Thiếu module ui-qa-report.js — vui lòng Reload extension.</div>';
      } catch (eQa) {
        cardHtml = '<div style="padding:24px;color:#b91c1c;">Lỗi tạo báo cáo QA: ' + String(eQa && eQa.message || eQa) + '</div>';
      }
    } else if (activeTab === "suv_sedan") {
      var suvSedanData = suvSedanResults || null;
      if (!suvSedanData) {
        try {
          var raw = localStorage.getItem("__fc_scanned_suv_sedan");
          if (raw) suvSedanData = JSON.parse(raw);
        } catch(e) {}
      }

      if (!suvSedanData || suvSedanData.length === 0) {
        cardHtml += '<div style="text-align: center; padding: 40px 20px; color: #64748b; font-size: 15px; grid-column: 1 / -1;">' +
                    'ℹ️ Chưa có dữ liệu kiểm tra SUV & Sedan.<br/>' +
                    '<span style="font-size: 13px; color: #94a3b8; margin-top: 4px; display: inline-block;">Bấm nút <strong>🔄 Quét lại</strong> để quét kích thước L của các xe SUV & Sedan trong dự án.</span>' +
                    '</div>';
      } else {
        var sedanList = suvSedanData.filter(function(x) { return x.isSedan; });
        var suvList   = suvSedanData.filter(function(x) { return x.isSuv || (!x.isSedan && !x.isSuv); });

        function sortGroup(arr) {
          return arr.sort(function(a, b) {
            // Điểm ưu tiên: Lỗi/Cảnh báo (0) -> Chưa rõ (1) -> Hợp lệ (2)
            var scoreA = (a.status === "error") ? 0 : ((a.status === "unknown") ? 1 : 2);
            var scoreB = (b.status === "error") ? 0 : ((b.status === "unknown") ? 1 : 2);
            if (scoreA !== scoreB) return scoreA - scoreB;
            return (parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0);
          });
        }

        sedanList = sortGroup(sedanList);
        suvList   = sortGroup(suvList);

        function buildSuvSedanCard(sItem) {
          var isError = (sItem.status === "error");
          var isUnknown = (sItem.status === "unknown");
          
          var borderStyleS = isError ? "border-left: 4px solid #ef4444;" : (isUnknown ? "border-left: 4px solid #f97316;" : "border-left: 4px solid #10b981;");
          var bgStyleS = isError ? "background: rgba(254, 242, 242, 0.75);" : (isUnknown ? "background: rgba(255, 247, 237, 0.75);" : "background: rgba(240, 253, 244, 0.75);");
          var badgeStyleS = isError ? "background: #fee2e2; border: 1px solid #fecaca; color: #b91c1c;" : (isUnknown ? "background: #fff7ed; border: 1px solid #fed7aa; color: #c2410c;" : "background: #dcfce7; border: 1px solid #bbf7d0; color: #15803d;");
          var badgeTextS = isError ? (sItem.isSedan ? "⚠️ Sedan L > 4m" : "⚠️ SUV L < 4m") : (isUnknown ? "🔍 Chưa rõ L" : "✅ Hợp lệ");

          var errorBannerHtml = "";
          if (isError && sItem.message) {
            errorBannerHtml = '<div style="margin-top: 8px; font-size: 11.5px; color: #b91c1c; background: rgba(239, 68, 68, 0.08); padding: 6px 10px; border-radius: 6px; border: 1px solid rgba(239, 68, 68, 0.15); font-weight: 600;">' +
                              '  ' + sItem.message +
                              '</div>';
          } else if (isUnknown && sItem.message) {
            errorBannerHtml = '<div style="margin-top: 8px; font-size: 11.5px; color: #c2410c; background: rgba(249, 115, 22, 0.08); padding: 6px 10px; border-radius: 6px; border: 1px solid rgba(249, 115, 22, 0.15); font-weight: 500;">' +
                              '  ' + sItem.message +
                              '</div>';
          }

          return '<div style="margin-bottom: 0px; padding: 16px; border-radius: 12px; border: 1px solid rgba(15, 23, 42, 0.06); ' + borderStyleS + ' ' + bgStyleS + '" class="fc-relation-card">' +
                 '  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">' +
                 '    <span style="font-weight: 700; color: #334155; font-size: 13px; background: rgba(15,23,42,0.04); padding: 2px 8px; border-radius: 4px;">Danh mục: ' + R.translateCategory(sItem.categoryName) + '</span>' +
                 '    <span style="' + badgeStyleS + ' padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">' + badgeTextS + '</span>' +
                 '  </div>' +
                 '  <div style="display: flex; flex-direction: column; gap: 4px;">' +
                 '    <div style="flex: 1; min-width: 0; padding: 12px; background: #ffffff; border-radius: 8px; border: 1px solid rgba(15, 23, 42, 0.08);">' +
                 '      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px;">' +
                 '        <span style="font-size: 10px; color: #0369a1; text-transform: uppercase; font-weight: 700; background: #e0f2fe; padding: 1px 6px; border-radius: 3px;">' + sItem.typeLabel + '</span>' +
                 '        <span style="font-size: 11px; color: #475569; font-weight: 800;">ID: ' + sItem.id + '</span>' +
                 '      </div>' +
                 '      <div style="font-weight: 700; color: #1e293b; font-size: 14px; margin-top: 2px;">' + R.translateCategory(sItem.categoryName) + '</div>' +
                 '      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Frame kiểm tra: <strong>' + sItem.frame + '</strong> | Chiều dài L: <strong>' + (sItem.length !== null ? sItem.length + 'm' : 'Không có') + '</strong></div>' +
                 errorBannerHtml +
                 '    </div>' +
                 '  </div>' +
                 '</div>';
        }

        // Section 1: SEDAN
        if (sedanList.length > 0) {
          var sedanErrCount = sedanList.filter(function(x) { return x.status === "error"; }).length;
          var sedanHeaderBadge = sedanErrCount > 0 ? ('<span style="background: #fee2e2; color: #b91c1c; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 700;">⚠️ ' + sedanErrCount + ' xe vượt tiêu chuẩn (>4.0m)</span>') : '<span style="color: #0284c7; font-size: 11px; font-weight: 700;">✅ Tất cả L ≤ 4.0m</span>';
          
          cardHtml += '<div style="grid-column: 1 / -1; margin: 10px 0 4px 0; padding: 12px 18px; background: rgba(14, 165, 233, 0.06); border-left: 5px solid #0ea5e9; border-radius: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                      '  <div style="display: flex; align-items: center; gap: 8px;">' +
                      '    <span style="font-size: 16px;">🚘</span>' +
                      '    <span style="font-weight: 800; font-size: 14px; color: #0369a1;">DANH MỤC SEDAN (' + sedanList.length + ' xe)</span>' +
                      '  </div>' +
                      '  ' + sedanHeaderBadge +
                      '</div>';

          for (var sd = 0; sd < sedanList.length; sd++) {
            cardHtml += buildSuvSedanCard(sedanList[sd]);
          }
        }

        // Section 2: SUV
        if (suvList.length > 0) {
          var suvErrCount = suvList.filter(function(x) { return x.status === "error"; }).length;
          var suvHeaderBadge = suvErrCount > 0 ? ('<span style="background: #fee2e2; color: #b91c1c; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 700;">⚠️ ' + suvErrCount + ' xe chưa đủ tiêu chuẩn (<4.0m)</span>') : '<span style="color: #7e22ce; font-size: 11px; font-weight: 700;">✅ Tất cả L ≥ 4.0m</span>';

          cardHtml += '<div style="grid-column: 1 / -1; margin: 24px 0 4px 0; padding: 12px 18px; background: rgba(168, 85, 247, 0.06); border-left: 5px solid #a855f7; border-radius: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                      '  <div style="display: flex; align-items: center; gap: 8px;">' +
                      '    <span style="font-size: 16px;">🚙</span>' +
                      '    <span style="font-weight: 800; font-size: 14px; color: #7e22ce;">DANH MỤC SUV GẦM CAO (' + suvList.length + ' xe)</span>' +
                      '  </div>' +
                      '  ' + suvHeaderBadge +
                      '</div>';

          for (var sv = 0; sv < suvList.length; sv++) {
            cardHtml += buildSuvSedanCard(suvList[sv]);
          }
        }
      }
    } else {
      // ─────────────────────────────────────────────────────────────
      // HIỂN THỊ CÁC XE CHƯA TẠO LIÊN KẾT (RELATIONS THIẾU) (CHỈ HIỂN THỊ Ở TAB TRANG BÊN "KIỂM TRA LIÊN KẾT XE")
      // ─────────────────────────────────────────────────────────────
      if (activeTab === "relations" && unlinkedVehicles.length > 0) {
        cardHtml += '<div style="grid-column: 1 / -1; margin-bottom: 8px; padding: 14px 18px; background: rgba(239, 68, 68, 0.08); border: 1.5px solid #fca5a5; border-radius: 12px; color: #991b1b; display: flex; align-items: center; justify-content: space-between;">' +
                    '  <div>' +
                    '    <div style="font-weight: 800; font-size: 14px; margin-bottom: 2px;">🚨 PHÁT HIỆN ' + unlinkedVehicles.length + ' XE CHƯA TẠO LIÊN KẾT (RELATIONS)!</div>' +
                    '    <div style="font-size: 12px; color: #b91c1c;">Các xe dưới đây tồn tại trên danh sách nhưng bị thiếu Mối quan hệ (Relation) giữa Đầu xe và Thân xe.</div>' +
                    '  </div>' +
                    '</div>';

        for (var u = 0; u < unlinkedVehicles.length; u++) {
          var uVeh = unlinkedVehicles[u];
          var uCatViCard = R.translateCategory(uVeh.categoryName);
          cardHtml += '<div style="margin-bottom: 0px; padding: 16px; border-radius: 12px; border: 1px solid #fecaca; border-left: 4px solid #ef4444; background: rgba(254, 242, 242, 0.85);" class="fc-relation-card fc-relation-card-unlinked">' +
                      '  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">' +
                      '    <span style="font-weight: 700; color: #991b1b; font-size: 13px; background: #fee2e2; padding: 2px 8px; border-radius: 4px;">⚠️ LỖI: CHƯA TẠO LIÊN KẾT (RELATIONS)</span>' +
                      '    <span style="background: #fee2e2; border: 1px solid #fecaca; color: #b91c1c; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; animation: fc-pulse 2s infinite;">❌ Thiếu liên kết</span>' +
                      '  </div>' +
                      '  <div style="display: flex; align-items: center; gap: 12px;">' +
                      '    <div style="flex: 1; min-width: 0; padding: 12px; background: #ffffff; border-radius: 8px; border: 1.5px solid #ef4444;">' +
                      '      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px;">' +
                      '        <span style="font-size: 10px; color: #b91c1c; text-transform: uppercase; font-weight: 700; background: #fee2e2; padding: 1px 6px; border-radius: 3px;">' + uVeh.typeLabel + '</span>' +
                      '        <span style="font-size: 11px; color: #b91c1c; font-weight: 800;">Xe ID ' + uVeh.id + '</span>' +
                      '      </div>' +
                      '      <div style="font-weight: 700; color: #1e293b; font-size: 14px;" title="' + uVeh.categoryName + '">' + uCatViCard + '</div>' +
                      '    </div>' +
                      '  </div>' +
                      '</div>';
        }
      }

      if (relationItems.length === 0 && (activeTab !== "relations" || unlinkedVehicles.length === 0)) {
        cardHtml += '<div style="text-align: center; padding: 40px 20px; color: #64748b; font-size: 15px; grid-column: 1 / -1;">' +
                    'ℹ️ Không tìm thấy liên kết nào (Relations list trống hoặc đang thu gọn).<br/>' +
                    '<span style="font-size: 13px; color: #94a3b8; margin-top: 4px; display: inline-block;">Hãy chắc chắn bảng Relations trong tool đang mở và có dữ liệu liên kết.</span>' +
                    '</div>';
      } else {
        // Sắp xếp các cặp relation: đưa cặp bị lỗi (mismatched) lên đầu danh sách ở cả Tab 1 và Tab 2
        var sortedRelationItems = (relationItems || []).slice().sort(function(itemA, itemB) {
          var isMisA = R.isCardMismatched(itemA, framesMap, activeTab) ? 0 : 1;
          var isMisB = R.isCardMismatched(itemB, framesMap, activeTab) ? 0 : 1;
          if (isMisA !== isMisB) return isMisA - isMisB;
          return (parseInt(itemA.from.id, 10) || 0) - (parseInt(itemB.from.id, 10) || 0);
        });

        for (var k = 0; k < sortedRelationItems.length; k++) {
          try {
            var item = sortedRelationItems[k];
            
            var fromFrames = [];
            var cache = R.getShapesCache();
            var mapping = R.getVehicleIdMapping();
            var fromUuid = mapping.numToUuid[item.from.id] || item.from.id;
            var fromObj = cache[fromUuid] || cache[item.from.id];
            if (fromObj && fromObj.frames && Object.keys(fromObj.frames).length > 0) {
              fromFrames = Object.keys(fromObj.frames).map(Number).sort(function(a,b) { return a - b; });
            } else {
              fromFrames = framesMap[item.from.id] || [];
            }

            var toFrames = [];
            var toUuid = mapping.numToUuid[item.to.id] || item.to.id;
            var toObj = cache[toUuid] || cache[item.to.id];
            if (toObj && toObj.frames && Object.keys(toObj.frames).length > 0) {
              toFrames = Object.keys(toObj.frames).map(Number).sort(function(a,b) { return a - b; });
            } else {
              toFrames = framesMap[item.to.id] || [];
            }

            var isDoorPairCard = logic.isDoorCategory && (logic.isDoorCategory(item.from.categoryName) || logic.isDoorCategory(item.to.categoryName));
            var fromLength = R.getVehicleLengthHelper(item.from.id, item.from, cache);
            var toLength = R.getVehicleLengthHelper(item.to.id, item.to, cache);
            var comp = logic.checkRelationCompatibility(item.from.categoryName, item.to.categoryName, fromLength, toLength);
            var fromOnly = isDoorPairCard ? [] : fromFrames.filter(function(x) { return toFrames.indexOf(x) === -1; });
            var toOnly = isDoorPairCard ? [] : toFrames.filter(function(x) { return fromFrames.indexOf(x) === -1; });
            var allMismatches = fromOnly.concat(toOnly).sort(function(a, b) { return a - b; });

            var isMismatched = false;
            var warningMessage = "";
            var cacheReady = true;

            var rPairKeyCard = (item.from.id < item.to.id) ? (item.from.id + "|" + item.to.id) : (item.to.id + "|" + item.from.id);
            var relActiveFramesMapCard = window.__fc_scanned_rel_frames_map || {};
            var relActiveFramesCard = item.relationFrames || relActiveFramesMapCard[rPairKeyCard] || [];
            var expectedRelFramesCard = R.unionSortedFrames(fromFrames, toFrames);
            var missingRelFramesCard = (!isDoorPairCard && expectedRelFramesCard.length > 0) ? expectedRelFramesCard.filter(function(x) { return relActiveFramesCard.indexOf(x) === -1; }) : [];

            var fromCatVi = R.translateCategory(item.from.categoryName);
            var toCatVi = R.translateCategory(item.to.categoryName);
            var fromLabel = fromCatVi ? ("Đầu xe ID " + item.from.id + " (" + fromCatVi + ")") : ("Đầu xe ID " + item.from.id);
            var toLabel = toCatVi ? ("Thân xe ID " + item.to.id + " (" + toCatVi + ")") : ("Thân xe ID " + item.to.id);

            if (item.relationTypeWarning) {
              isMismatched = true;
              warningMessage += "• " + item.relationTypeWarning + "<br/>";
            }

            // Standardize Tab 1 vs Tab 2 checks cleanly
            if (activeTab === "relations") {
              // TAB 2: KIỂM TRA LIÊN KẾT XE (Frame coverage, Relation timeline, Category compatibility ONLY)
              if (!comp.compatible) {
                isMismatched = true;
                warningMessage += "• " + comp.reason + "<br/>";
              }
              if (toOnly.length > 0) {
                isMismatched = true;
                warningMessage += "• 🚨 Khung hình không khớp: " + toLabel + " (" + logic.formatFrameRanges(toFrames) + ") nhưng " + fromLabel + " chỉ có ở frame " + logic.formatFrameRanges(fromFrames) + " (Đầu xe bị thiếu ở frame: " + logic.formatFrameRanges(toOnly) + ")<br/>";
              }
              if (fromOnly.length > 0) {
                isMismatched = true;
                warningMessage += "• 🚨 Khung hình không khớp: " + fromLabel + " (" + logic.formatFrameRanges(fromFrames) + ") nhưng " + toLabel + " chỉ có ở frame " + logic.formatFrameRanges(toFrames) + " (Thân xe bị thiếu ở frame: " + logic.formatFrameRanges(fromOnly) + ")<br/>";
              }
              if (missingRelFramesCard.length > 0) {
                isMismatched = true;
                warningMessage += "• 🚨 Bảng Relations thiếu liên kết giữa " + fromLabel + " và " + toLabel + " ở frame: " + logic.formatFrameRanges(missingRelFramesCard) + " (Xe hoạt động từ frame " + logic.formatFrameRanges(expectedRelFramesCard) + " nhưng liên kết chỉ có ở frame " + logic.formatFrameRanges(relActiveFramesCard) + ")<br/>";
              }
            } else if (activeTab === "attributes") {
              // TAB 1: CHECK THUỘC TÍNH KHỚP
              // First: Check if link is incomplete / missing vehicle frames / missing relation timeline
              if (toOnly.length > 0) {
                isMismatched = true;
                warningMessage += "• 🚨 Liên kết chưa đủ: " + toLabel + " (" + logic.formatFrameRanges(toFrames) + ") nhưng " + fromLabel + " chỉ có ở frame " + logic.formatFrameRanges(fromFrames) + " (Đầu xe bị thiếu ở frame: " + logic.formatFrameRanges(toOnly) + ")<br/>";
              }
              if (fromOnly.length > 0) {
                isMismatched = true;
                warningMessage += "• 🚨 Liên kết chưa đủ: " + fromLabel + " (" + logic.formatFrameRanges(fromFrames) + ") nhưng " + toLabel + " chỉ có ở frame " + logic.formatFrameRanges(toFrames) + " (Thân xe bị thiếu ở frame: " + logic.formatFrameRanges(fromOnly) + ")<br/>";
              }
              if (missingRelFramesCard.length > 0) {
                isMismatched = true;
                warningMessage += "• 🚨 Bảng Relations thiếu liên kết giữa " + fromLabel + " và " + toLabel + " ở frame: " + logic.formatFrameRanges(missingRelFramesCard) + " (Xe hoạt động từ frame " + logic.formatFrameRanges(expectedRelFramesCard) + " nhưng liên kết chỉ có ở frame " + logic.formatFrameRanges(relActiveFramesCard) + ")<br/>";
              }

              // Second: Check attribute mismatches on common frames (skip for door pairs)
              var commonFrames = fromFrames.filter(function(x) { return toFrames.indexOf(x) !== -1; });
              var attrComp = isDoorPairCard ? { compatible: true, cacheReady: true } : R.checkRelationAttributesCompatibility(item.from.id, item.to.id, commonFrames);

              var fromObj2 = cache[item.from.id] || cache[mapping.numToUuid[item.from.id]];
              var toObj2   = cache[item.to.id]   || cache[mapping.numToUuid[item.to.id]];
              var attrsUnread = isDoorPairCard ? false : (R.isAttrsEmpty(fromObj2 && fromObj2.frames) || R.isAttrsEmpty(toObj2 && toObj2.frames));

              if (attrComp.cacheReady === false) {
                cacheReady = false;
              } else if (attrsUnread) {
                cacheReady = false;
              } else if (!attrComp.compatible) {
                isMismatched = true;
                var groupedReasons = [];
                var lastReason = null;
                var groupStart = null;
                var groupEnd = null;
                for (var ri = 0; ri < attrComp.reasons.length; ri++) {
                  var reason = attrComp.reasons[ri];
                  var colonIdx = reason.indexOf(": ");
                  var frameNum2 = reason.substring(0, colonIdx);
                  var reasonBody = colonIdx >= 0 ? reason.substring(colonIdx + 2) : reason;
                  if (reasonBody === lastReason) {
                    groupEnd = frameNum2;
                  } else {
                    if (lastReason !== null) {
                      groupedReasons.push("• " + groupStart + (groupEnd !== groupStart ? " – " + groupEnd : "") + ": " + lastReason);
                    }
                    lastReason = reasonBody;
                    groupStart = frameNum2;
                    groupEnd = frameNum2;
                  }
                }
                if (lastReason !== null) {
                  groupedReasons.push("• " + groupStart + (groupEnd !== groupStart ? " – " + groupEnd : "") + ": " + lastReason);
                }
                warningMessage += groupedReasons.join("<br/>") + "<br/>";
              }
            }

            if (warningMessage.endsWith("<br/>")) {
              warningMessage = warningMessage.slice(0, -5);
            }

            var statusBadge;
            if (activeTab === "attributes" && !cacheReady && !isMismatched) {
              statusBadge = '<span style="background: #fff7ed; border: 1px solid #fed7aa; color: #9a3412; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">🔍 Chưa đọc được</span>';
            } else if (!isMismatched) {
              statusBadge = '<span style="background: #dcfce7; border: 1px solid #bbf7d0; color: #15803d; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">✅ Khớp</span>';
            } else {
              statusBadge = '<span style="background: #fee2e2; border: 1px solid #fecaca; color: #b91c1c; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; animation: fc-pulse 2s infinite;">⚠️ Lệch</span>';
            }

            var borderStyle = (activeTab === "attributes" && !cacheReady && !isMismatched)
              ? "border-left: 4px solid #f97316;"
              : (!isMismatched ? "border-left: 4px solid #10b981;" : "border-left: 4px solid #ef4444;");

            var cardBackground = (activeTab === "attributes" && !cacheReady && !isMismatched)
              ? "background: rgba(255, 247, 237, 0.55);"
              : (!isMismatched ? "background: rgba(248, 250, 252, 0.65);" : "background: rgba(254, 242, 242, 0.45);");

            var relKey = item.from.id + "_" + item.to.id;
            var checkboxHtml = '';
            var mismatchedClass = '';
            var mismatchedCursor = '';
            if (isMismatched) {
              var isChecked = !!R.selectedRelationKeys[relKey];
              checkboxHtml = '<input type="checkbox" class="fc-relation-checkbox" data-rel-key="' + relKey + '" ' + (isChecked ? 'checked' : '') + ' />';
              mismatchedClass = ' fc-relation-card-mismatched';
              mismatchedCursor = ' cursor: pointer;';
            }

            var swapped = R.isRelationSwapped(relKey);

            var leftSourceBadge = swapped ? '<span style="font-size: 9px; color: #047857; text-transform: uppercase; font-weight: 700; background: #d1fae5; padding: 1px 4px; border-radius: 3px; margin-left: 6px; flex-shrink: 0;">Nguồn chuẩn</span>' : '';
            var rightSourceBadge = !swapped ? '<span style="font-size: 9px; color: #047857; text-transform: uppercase; font-weight: 700; background: #d1fae5; padding: 1px 4px; border-radius: 3px; margin-left: 6px; flex-shrink: 0;">Nguồn chuẩn</span>' : '';

            var leftBoxStyle = swapped ? 'border: 1.5px solid #10b981; box-shadow: 0 0 8px rgba(16,185,129,0.15);' : 'border: 1px solid rgba(15,23,42,0.06);';
            var rightBoxStyle = !swapped ? 'border: 1.5px solid #10b981; box-shadow: 0 0 8px rgba(16,185,129,0.15);' : 'border: 1px solid rgba(15,23,42,0.06);';

            var arrowSymbol = swapped ? '➔' : '←';
            var arrowHtml = '<button class="fc-arrow-btn" data-rel-key="' + relKey + '" title="Click để đổi chiều nguồn chuẩn (Đầu xe ➔ Thân xe hoặc Thân xe ➔ Đầu xe)" style="z-index: 10;">' + arrowSymbol + '</button>';

            cardHtml += '<div style="margin-bottom: 0px; padding: 16px; border-radius: 12px; border: 1px solid rgba(15, 23, 42, 0.06); ' + borderStyle + ' ' + cardBackground + mismatchedCursor + '" class="fc-relation-card' + mismatchedClass + '" data-rel-key="' + relKey + '">' +
                        '  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">' +
                        '    <span style="font-weight: 700; color: #334155; font-size: 13px; background: rgba(15,23,42,0.04); padding: 2px 8px; border-radius: 4px;">Mối quan hệ: ' + (item.relationName || "Liên kết") + '</span>' +
                        '    <div style="display: flex; align-items: center; gap: 8px;">' +
                        '      ' + checkboxHtml +
                        '      ' + statusBadge +
                        '    </div>' +
                        '  </div>' +
                        '  <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;" class="fc-relation-flex">' +
                        '    <div style="flex: 1; min-width: 0; padding: 12px; background: #ffffff; border-radius: 8px; transition: all 0.2s; ' + leftBoxStyle + '" class="fc-vehicle-btn">' +
                        '      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px;">' +
                        '        <span style="font-size: 10px; color: #0369a1; text-transform: uppercase; font-weight: 700; background: #e0f2fe; padding: 1px 4px; border-radius: 3px;">Đầu xe</span>' +
                        '        <span style="font-size: 10px; color: #475569; font-weight: 700;">ID: ' + item.from.id + '</span>' +
                        '      </div>' +
                        '      <div style="font-weight: 600; color: #1e293b; font-size: 13px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; display: flex; align-items: center;" title="' + item.from.categoryName + '">' + R.translateCategory(item.from.categoryName) + leftSourceBadge + '</div>' +
                        '      <div style="font-size: 11px; color: #64748b; margin-top: 4px;">Frames: ' + (fromFrames.length > 0 ? logic.formatFrameRanges(fromFrames) : 'Không có') + ' (' + fromFrames.length + ')</div>' +
                        '    </div>' +
                        '    ' + arrowHtml +
                        '    <div style="flex: 1; min-width: 0; padding: 12px; background: #ffffff; border-radius: 8px; transition: all 0.2s; ' + rightBoxStyle + '" class="fc-vehicle-btn">' +
                        '      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px;">' +
                        '        <span style="font-size: 10px; color: #b91c1c; text-transform: uppercase; font-weight: 700; background: #fce7f3; padding: 1px 4px; border-radius: 3px;">Thân xe</span>' +
                        '        <span style="font-size: 10px; color: #475569; font-weight: 700;">ID: ' + item.to.id + '</span>' +
                        '      </div>' +
                        '      <div style="font-weight: 600; color: #1e293b; font-size: 13px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; display: flex; align-items: center;" title="' + item.to.categoryName + '">' + R.translateCategory(item.to.categoryName) + rightSourceBadge + '</div>' +
                        '      <div style="font-size: 11px; color: #64748b; margin-top: 4px;">Frames: ' + (toFrames.length > 0 ? logic.formatFrameRanges(toFrames) : 'Không có') + ' (' + toFrames.length + ')</div>' +
                        '    </div>' +
                        '  </div>';

            if (attrsUnread && activeTab === "attributes") {
              cardHtml += '  <div style="margin-top: 8px; font-size: 11px; color: #9a3412; background: rgba(249,115,22,0.07); padding: 8px 12px; border-radius: 6px; border: 1px solid rgba(249,115,22,0.15);">' +
                          '    🔍 Chưa đọc được thuộc tính từ modal — hãy mở xe trong 3D view rồi bấm Quét lại.' +
                          '  </div>';
            } else if (isMismatched && warningMessage) {
              cardHtml += '  <div style="margin-top: 10px; font-size: 12px; color: #b91c1c; background: rgba(239,68,68,0.05); padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(239,68,68,0.1); line-height: 1.6; max-height: 160px; overflow-y: auto;">' +
                          '    <div style="font-weight: 700; margin-bottom: 4px; color: #991b1b;">⚠️ Chi tiết sai lệch:</div>' +
                          '    ' + warningMessage +
                          '  </div>';
            }

            cardHtml += '</div>';
          } catch (eCard) {
            console.error("[Frame Counter ISOLATED] Failed to render relation card k=" + k, eCard);
          }
        }
      }
    }

    var tabHtml = R.templates.buildTabBarHtml(activeTab);

    var syncAllBtnStyle = (activeTab !== "attributes") ? "display: none;" : "";
    var rejectAllBtnStyle = (activeTab !== "attributes") ? "display: none;" : "";
    var tipStyle = (activeTab !== "attributes") ? "display: none;" : "";

    var countBadgeText = "";
    var countBadgeColor = "#10b981";

    if (activeTab === "qa_report") {
      var allObjsCount = Object.keys(R.getShapesCache() || {}).length;
      countBadgeText = allObjsCount + " đối tượng • Báo cáo QA Toàn Bài";
      countBadgeColor = "#0284c7";
    } else if (activeTab === "suv_sedan") {
      var suvSedanDataHeader = suvSedanResults || null;
      if (!suvSedanDataHeader) {
        try {
          var rawH = localStorage.getItem("__fc_scanned_suv_sedan");
          if (rawH) suvSedanDataHeader = JSON.parse(rawH);
        } catch(e) {}
      }
      suvSedanDataHeader = suvSedanDataHeader || [];
      var sErrCount = 0;
      for (var s = 0; s < suvSedanDataHeader.length; s++) {
        if (suvSedanDataHeader[s].status === "error") sErrCount++;
      }
      if (sErrCount > 0) {
        countBadgeColor = "#ef4444";
        countBadgeText = sErrCount + " lỗi kích thước L / " + suvSedanDataHeader.length + " xe SUV & Sedan";
      } else {
        countBadgeText = suvSedanDataHeader.length + " xe SUV & Sedan — Tất cả kích thước hợp lệ ✅";
      }
    } else if (activeTab === "relations") {
      var totalRelErrors = unlinkedVehicles.length;
      for (var mc = 0; mc < relationItems.length; mc++) {
        if (R.isCardMismatched(relationItems[mc], framesMap, "relations")) totalRelErrors++;
      }
      if (totalRelErrors > 0) {
        countBadgeColor = "#ef4444";
        countBadgeText = totalRelErrors + " lỗi liên kết (" + unlinkedVehicles.length + " xe chưa tạo liên kết)";
      } else {
        countBadgeText = relationItems.length + " liên kết — Tất cả hợp lệ ✅";
      }
    } else {
      var attrMismatchCount = 0;
      for (var mc = 0; mc < relationItems.length; mc++) {
        if (R.isCardMismatched(relationItems[mc], framesMap, "attributes")) attrMismatchCount++;
      }
      if (attrMismatchCount > 0) {
        countBadgeColor = "#ef4444";
        countBadgeText = attrMismatchCount + " lỗi thuộc tính / " + relationItems.length + " liên kết";
      } else {
        countBadgeText = relationItems.length + " liên kết — Tất cả khớp thuộc tính ✅";
      }
    }

      var gridColumns = (activeTab === "suv_sedan") 
        ? "grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));" 
        : "grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));";

      var fullHtml = `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 18px 24px; border-bottom: 1px solid rgba(15, 23, 42, 0.06); background: rgba(15, 23, 42, 0.01);">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 20px;">🛡️</span>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: -0.01em;">Tool By Huy Béo</h3>
            <span style="font-size: 11px; color: #64748b; font-weight: 500;">Tự động kiểm tra tương thích Đầu xe và Thân xe &nbsp;•&nbsp; <span style="color: ${countBadgeColor}; font-weight: 700;">${countBadgeText}</span></span>
          </div>
        </div>
        <button id="fc-close-popup-btn-x" style="background: none; border: none; color: #64748b; font-size: 20px; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; border-radius: 6px; transition: all 0.2s;" onmouseover="this.style.color='#0f172a'; this.style.background='rgba(15,23,42,0.04)'" onmouseout="this.style.color='#64748b'; this.style.background='none'">✕</button>
      </div>
      ${tabHtml} 
      <div style="flex: 1; overflow-y: auto; padding: 0 20px 20px 20px;" id="fc-checker-content-area">
        <div style="display: grid; ${gridColumns} gap: 14px;">
          ${cardHtml}
        </div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; border-top: 1px solid rgba(15, 23, 42, 0.06); background: rgba(15, 23, 42, 0.01); gap: 12px;" class="fc-action-row">
        <span style="font-size: 11px; color: #64748b; font-weight: 500; ${tipStyle}">Mẹo: Có thể dùng Auto sửa hoặc Đánh lỗi tất cả để làm hàng loạt.</span>
        <div style="display: flex; gap: 10px; align-items: center;">
          <button id="fc-select-all-mismatch-btn" class="fc-action-btn" style="background: #2563eb; border: none; color: #ffffff; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; ${syncAllBtnStyle}">☑️ Chọn tất cả</button>
          <button id="fc-sync-all-btn" class="fc-action-btn" style="background: #10b981; border: none; color: #ffffff; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; ${syncAllBtnStyle}">⚙️ Auto sửa</button>
          <button id="fc-reject-all-btn" class="fc-action-btn" style="background: #fee2e2; border: 1px solid #fecaca; color: #dc2626; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; ${rejectAllBtnStyle}">🚨 Đánh lỗi tất cả</button>
          <button id="fc-refresh-checker-btn" class="fc-action-btn" style="background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;">🔄 Quét lại</button>
          <button id="fc-close-popup-btn" class="fc-action-btn" style="background: #0ea5e9; border: none; color: #ffffff; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 700;">Đóng (Esc)</button>
        </div>
      </div>`;

    container.innerHTML = fullHtml;
    applyRelationUiLanguage(container);

    var closeBtn = container.querySelector("#fc-close-popup-btn");
    var closeBtnX = container.querySelector("#fc-close-popup-btn-x");
    var refreshBtn = container.querySelector("#fc-refresh-checker-btn");
    var syncAllBtn = container.querySelector("#fc-sync-all-btn");
    var rejectAllBtn = container.querySelector("#fc-reject-all-btn");

    var tabAttrBtn = container.querySelector("#fc-tab-attributes");
    var tabRelBtn = container.querySelector("#fc-tab-relations");
    var tabSuvBtn = container.querySelector("#fc-tab-suv-sedan");
    var tabQaBtn = container.querySelector("#fc-tab-qa-report");

    if (closeBtn) closeBtn.onclick = closeRelationCheckerPopup;
    if (closeBtnX) closeBtnX.onclick = closeRelationCheckerPopup;
    if (refreshBtn) refreshBtn.onclick = function() {
      openRelationCheckerPopup(true);
    };
    if (syncAllBtn) syncAllBtn.onclick = R.handleSyncAllAttributes;
    if (rejectAllBtn) rejectAllBtn.onclick = R.handleRejectAll;

    // Attach checkbox changes
    var checkboxes = container.querySelectorAll(".fc-relation-checkbox");
    for (var cbIdx = 0; cbIdx < checkboxes.length; cbIdx++) {
      (function(cb) {
        cb.onchange = function() {
          var key = cb.getAttribute("data-rel-key");
          R.selectedRelationKeys[key] = cb.checked;
        };
      })(checkboxes[cbIdx]);
    }

    // Attach card clicks for mismatched cards to toggle checkbox
    var mismatchedCards = container.querySelectorAll(".fc-relation-card-mismatched");
    for (var cardIdx = 0; cardIdx < mismatchedCards.length; cardIdx++) {
      (function(card) {
        card.onclick = function(e) {
          if (e.target.classList.contains("fc-relation-checkbox") || e.target.closest(".fc-arrow-btn")) {
            return;
          }
          var key = card.getAttribute("data-rel-key");
          var cb = card.querySelector(".fc-relation-checkbox");
          if (cb) {
            cb.checked = !cb.checked;
            R.selectedRelationKeys[key] = cb.checked;
          }
        };
      })(mismatchedCards[cardIdx]);
    }

    // Attach arrow button clicks to toggle sync direction
    var arrowBtns = container.querySelectorAll(".fc-arrow-btn");
    for (var btnIdx = 0; btnIdx < arrowBtns.length; btnIdx++) {
      (function(btn) {
        btn.onclick = function(e) {
          e.stopPropagation();
          var key = btn.getAttribute("data-rel-key");
          R.toggleRelationSwap(key);
          openRelationCheckerPopup();
        };
      })(arrowBtns[btnIdx]);
    }

    // Attach Chọn tất cả button click
    var selectAllMismatchBtn = container.querySelector("#fc-select-all-mismatch-btn");
    if (selectAllMismatchBtn) {
      selectAllMismatchBtn.onclick = function() {
        for (var i = 0; i < relationItems.length; i++) {
          var item = relationItems[i];
          if (R.isRelationMismatched(item, framesMap)) {
            var relKey = item.from.id + "_" + item.to.id;
            R.selectedRelationKeys[relKey] = true;
          }
        }
        var cbs = container.querySelectorAll(".fc-relation-checkbox");
        for (var c = 0; c < cbs.length; c++) {
          var key = cbs[c].getAttribute("data-rel-key");
          if (R.selectedRelationKeys[key]) {
            cbs[c].checked = true;
          }
        }
      };
    }

    if (tabAttrBtn) {
      tabAttrBtn.onclick = function() {
        if (window.__fc_active_tab !== "attributes") {
          window.__fc_active_tab = "attributes";
          renderFullResults(relationItems, framesMap, suvSedanResults);
        }
      };
    }
    if (tabRelBtn) {
      tabRelBtn.onclick = function() {
        if (window.__fc_active_tab !== "relations") {
          window.__fc_active_tab = "relations";
          renderFullResults(relationItems, framesMap, suvSedanResults);
        }
      };
    }
    if (tabSuvBtn) {
      tabSuvBtn.onclick = function() {
        if (window.__fc_active_tab !== "suv_sedan") {
          window.__fc_active_tab = "suv_sedan";
          renderFullResults(relationItems, framesMap, suvSedanResults);
        }
      };
    }
    if (tabQaBtn) {
      tabQaBtn.onclick = function() {
        if (window.__fc_active_tab !== "qa_report") {
          window.__fc_active_tab = "qa_report";
          renderFullResults(relationItems, framesMap, suvSedanResults);
        }
      };
    }

    window.fcReportError = function(vehicleId, errorMsg) {
      R.reportErrorForVehicle(vehicleId, errorMsg);
    };

    window.fcEditAttributes = function(vehicleId) {
      R.openAttributesForVehicle(vehicleId);
    };
  }


  var REL_ZH_EXACT = {
    "Tool By Huy Béo": "标注质检助手",
    "Tự động kiểm tra tương thích Đầu xe và Thân xe": "自动检查车头与车身兼容性",
    "Check Thuộc Tính Khớp": "属性一致性检查",
    "Kiểm Tra Liên Kết Xe": "车辆关联检查",
    "Kiểm Tra SUV & Sedan": "SUV 与轿车尺寸检查",
    "📊 Thống Kê & Kiểm Duyệt QA": "📊 全局统计与 QA 质检",
    "Mẹo: Có thể dùng Auto sửa hoặc Đánh lỗi tất cả để làm hàng loạt.": "提示：可使用“自动修复”或“全部标错”进行批量处理。",
    "☑️ Chọn tất cả": "☑️ 全选",
    "⚙️ Auto sửa": "⚙️ 自动修复",
    "🚨 Đánh lỗi tất cả": "🚨 全部标错",
    "🔄 Quét lại": "🔄 重新扫描",
    "Đóng (Esc)": "关闭 (Esc)",
    "Đầu xe": "车头",
    "Thân xe": "车身",
    "Không có": "无",
    "⚠️ Chi tiết sai lệch:": "⚠️ 异常详情：",
    "🔍 Chưa đọc được thuộc tính từ modal — hãy mở xe trong 3D view rồi bấm Quét lại.": "🔍 暂未读取到属性 — 请在 3D 视图中打开目标属性面板后点击重新扫描。",
    "⚡ Đang tải và phân tích dữ liệu qua API...": "⚡ 正在通过 API 加载并分析数据...",
    "Đang kết nối object_content review.json...": "正在连接 object_content review.json...",
    "❌ Lỗi khi tải dữ liệu API review.json": "❌ 加载 API review.json 数据失败",
    "⚠️ Chưa tìm thấy dữ liệu API review.json": "⚠️ 暂未检测到 API review.json 数据",
    "Vui lòng thao tác tải frame trên web hoặc đợi 2-3 giây rồi bấm PageUp lại.": "请在页面加载帧数据或等待 2-3 秒后再次按 PageUp。",
    "Tổng đối tượng trong bài": "本任务目标总数",
    "Độ sẵn sàng nộp bài (QA Score)": "提交就绪度 (QA 评分)",
    "🎉 Tuyệt đối an toàn! Bài làm không có cảnh báo nào.": "🎉 完全安全！当前任务未发现任何异常警告。",
    "Phân Loại Số Lượng Đối Tượng": "各类别目标数量统计",
    "✅ Toàn bộ Thân xe / Rơ-moóc đã có liên kết": "✅ 所有车身 / 挂车均已建立关联",
    "✅ Cọc tiêu & Cọc chắn đều ở trạng thái Tĩnh": "✅ 所有锥桶与防撞桶均为静止状态",
    "✅ Hợp lệ & Tỉ lệ che phủ đồng nhất chuẩn": "✅ 有效性框与遮挡率完全一致",
    "✅ Quy chuẩn CIPO của hộp Không hợp lệ đạt chuẩn": "✅ 无效框的 CIPO 规范全部合格",
    "✅ 100% đối tượng hợp lệ đều điền đủ 7 thuộc tính": "✅ 100% 有效框均已填满 7 项属性",
    "✅ Tất cả L ≤ 4.0m": "✅ 全部 L ≤ 4.0m",
    "✅ Tất cả L ≥ 4.0m": "✅ 全部 L ≥ 4.0m",
    "✅ Hợp lệ": "✅ 合格",
    "⚠️ Sedan L > 4m": "⚠️ 轿车 L > 4m",
    "⚠️ SUV L < 4m": "⚠️ SUV L < 4m",
    "🔍 Chưa rõ L": "🔍 未知 L",
    "Chưa liên kết": "未关联",
    "Thiếu liên kết": "缺少关联",
    "Click để đổi chiều nguồn chuẩn (Đầu xe ➔ Thân xe hoặc Thân xe ➔ Đầu xe)": "点击切换主从基准方向（车头 ➔ 车身 或 车身 ➔ 车头）"
  };

  var REL_ZH_PATTERNS = [
    [/(\d+)\s+đối tượng\s*•\s*Báo cáo QA Toàn Bài/g, "$1 个目标 • 全局 QA 报告"],
    [/(\d+)\s+lỗi kích thước L\s*\/\s*(\d+)\s+xe SUV & Sedan/g, "$1 个尺寸 L 异常 / $2 辆 SUV 与轿车"],
    [/(\d+)\s+xe SUV & Sedan — Tất cả kích thước hợp lệ ✅/g, "$1 辆 SUV 与轿车 — 尺寸全部合格 ✅"],
    [/(\d+)\s+lỗi liên kết \((\d+)\s+xe chưa tạo liên kết\)/g, "$1 个关联异常（$2 辆未建立关联）"],
    [/(\d+)\s+liên kết — Tất cả hợp lệ ✅/g, "$1 组关联 — 全部合格 ✅"],
    [/(\d+)\s+lỗi thuộc tính\s*\/\s*(\d+)\s+liên kết/g, "$1 个属性异常 / $2 组关联"],
    [/(\d+)\s+liên kết — Tất cả khớp thuộc tính ✅/g, "$1 组关联 — 属性全部一致 ✅"],
    [/Mối quan hệ:\s*/g, "关联类型："],
    [/Có\s+(\d+)\s+mối quan hệ liên kết đã tạo/g, "已创建 $1 组关联关系"],
    [/⚠️ Phát hiện\s+(\d+)\s+điểm cần kiểm tra trước khi Nộp!/g, "⚠️ 发现 $1 项问题，请在提交前核查！"],
    [/⚠️ Có\s+(\d+)\s+Thân xe \/ Rơ-moóc chưa tạo liên kết/g, "⚠️ 有 $1 个车身 / 挂车尚未建立关联"],
    [/⚠️ Có\s+(\d+)\s+cặp liên kết bị lệch thông số hoặc thiếu frame/g, "⚠️ 有 $1 组关联存在属性不一致或漏帧"],
    [/✅ Toàn bộ\s+(\d+)\s+cặp liên kết đều khớp 100%/g, "✅ 全部 $1 组关联 100% 一致"],
    [/🚨 Có\s+(\d+)\s+Cọc tiêu \/ Cọc chắn bị set Chuyển động \(Moving\)/g, "🚨 有 $1 个锥桶 / 防撞桶被设为运动 (Moving)"],
    [/🚨 Có\s+(\d+)\s+đối tượng mâu thuẫn Hợp lệ & Tỉ lệ che phủ/g, "🚨 有 $1 个目标存在有效性与遮挡率冲突"],
    [/🚨 Có\s+(\d+)\s+đối tượng Không hợp lệ nhưng lại gán CIPO 1, 2, 3, 5/g, "🚨 有 $1 个无效框却被标记了 CIPO 1, 2, 3, 5"],
    [/🚨 Có\s+(\d+)\s+đối tượng Hợp lệ bị THIẾU thuộc tính \(Bắt buộc đủ 7 thuộc tính\)/g, "🚨 有 $1 个有效框缺少属性（需填满 7 项属性）"],
    [/⚠️\s+(\d+)\s+xe vượt tiêu chuẩn \(>4\.0m\)/g, "⚠️ $1 辆超出标准 (>4.0m)"],
    [/⚠️\s+(\d+)\s+xe chưa đủ tiêu chuẩn \(<4\.0m\)/g, "⚠️ $1 辆未达标准 (<4.0m)"],
    [/Hợp lệ nhưng che phủ 70%~100%/g, "有效框但遮挡率 70%~100%"],
    [/Hộp hợp lệ nhưng che phủ 70%~100%/g, "有效框但遮挡率 70%~100%"],
    [/Hộp không hợp lệ nhưng che phủ/g, "无效框但遮挡率为"],
    [/Thiếu liên kết ở các frame:/g, "以下帧缺少关联："],
    [/chưa được tạo liên kết Relations!/g, "尚未建立 Relations 关联！"],
    [/Chưa liên kết/g, "未关联"]
  ];

  function translateRelString(str) {
    var s = String(str == null ? "" : str);
    var trimmed = s.trim();
    if (!trimmed) return s;
    if (REL_ZH_EXACT[trimmed]) return s.replace(trimmed, REL_ZH_EXACT[trimmed]);
    var out = s;
    for (var i = 0; i < REL_ZH_PATTERNS.length; i++) {
      out = out.replace(REL_ZH_PATTERNS[i][0], REL_ZH_PATTERNS[i][1]);
    }
    return out;
  }

  function applyRelationUiLanguage(root) {
    try {
      var isZh = document.documentElement && document.documentElement.dataset && document.documentElement.dataset.fcUiLanguage === "zh-CN";
      if (!isZh || !root) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = walker.nextNode())) {
        if (node.parentElement && (node.parentElement.tagName === "SCRIPT" || node.parentElement.tagName === "STYLE")) continue;
        var next = translateRelString(node.nodeValue);
        if (next !== node.nodeValue) node.nodeValue = next;
      }
      if (root.querySelectorAll) {
        var titled = root.querySelectorAll("[title]");
        for (var i = 0; i < titled.length; i++) {
          var t = titled[i].getAttribute("title");
          var nt = translateRelString(t);
          if (nt !== t) titled[i].setAttribute("title", nt);
        }
      }
    } catch (e) {}
  }

  R.showProgressOverlay = showProgressOverlay;
  R.hideProgressOverlay = hideProgressOverlay;
  R.closeRelationCheckerPopup = closeRelationCheckerPopup;
  R.toggleRelationCheckerPopup = toggleRelationCheckerPopup;
  R.openRelationCheckerPopup = openRelationCheckerPopup;
  R.renderFullResults = renderFullResults;
})();
