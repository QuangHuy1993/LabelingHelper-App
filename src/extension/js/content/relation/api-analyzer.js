/**
 * Relation Checker analyzer: API object_content & attribute compatibility checks, SUV/Sedan length checks.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;
  var logic = R.logic;
  var content = R.content;

  function checkRelationAttributesCompatibility(fromId, toId, sharedFrames) {
    var cache = R.getShapesCache();
    var mapping = R.getVehicleIdMapping();
    var fromUuid = mapping.numToUuid[fromId] || fromId;
    var toUuid = mapping.numToUuid[toId] || toId;

    var fromObj = cache[fromUuid] || cache[fromId];
    var toObj = cache[toUuid] || cache[toId];

    if (!fromObj || !toObj) {
      return { compatible: true, mismatchedFrames: [], mismatchedFieldsMap: {}, reasons: [], cacheReady: false };
    }

    // Cửa xe với thân xe không cần check trùng thuộc tính, chỉ cần kiểm tra xem đã liên kết đúng chưa
    var fromCat = String(fromObj.category || fromObj.categoryName || "").toLowerCase();
    var toCat = String(toObj.category || toObj.categoryName || "").toLowerCase();
    var isDoorRelation = fromCat.indexOf("车门") !== -1 || fromCat.indexOf("门") !== -1 || fromCat.indexOf("door") !== -1 ||
                         toCat.indexOf("车门") !== -1 || toCat.indexOf("门") !== -1 || toCat.indexOf("door") !== -1;
    if (isDoorRelation) {
      return { compatible: true, mismatchedFrames: [], mismatchedFieldsMap: {}, reasons: [], cacheReady: true };
    }

    var mismatchedFrames = [];
    var mismatchedFieldsMap = {};
    var reasons = [];

    function normCipo(val) {
      if (val == null) return "";
      var s = String(val).trim().toUpperCase();
      if (s === "1" || s === "CIPO1") return "1";
      if (s === "2" || s === "CIPO2") return "2";
      if (s === "3" || s === "CIPO3") return "3";
      if (s === "4" || s === "CIPO4") return "4";
      if (s === "5" || s === "CIPO5") return "5";
      return s;
    }

    function normVal(val) {
      if (val == null) return "";
      return String(val).trim().toLowerCase();
    }

    function getNormalizedAttrs(attrs) {
      var res = {};
      if (!attrs || typeof attrs !== "object") return res;
      var keys = Object.keys(attrs);
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        var lKey = key.toLowerCase();
        var val = attrs[key];
        if (val && typeof val === "object") {
          if (val.value !== undefined) val = val.value;
          else if (val.val !== undefined) val = val.val;
        }

        if (lKey.indexOf("valid") !== -1 || lKey.indexOf("hop le") !== -1 || key.indexOf("是否有效") !== -1) {
          res.valid = val;
        } else if (lKey.indexOf("occlud") !== -1 || lKey.indexOf("che phu") !== -1 || key.indexOf("遮挡") !== -1) {
          res.occlusion = val;
        } else if (lKey.indexOf("motion") !== -1 || lKey.indexOf("dong") !== -1 || key.indexOf("动静态") !== -1) {
          res.motion = val;
        } else if (lKey.indexOf("cipo") !== -1) {
          res.cipo = val;
        } else if (lKey.indexOf("city") !== -1 || lKey.indexOf("subname") !== -1 || lKey.indexOf("do thi") !== -1 || key.indexOf("市政") !== -1) {
          res.city = val;
        } else if (lKey.indexOf("cargo") !== -1 || lKey.indexOf("load") !== -1 || lKey.indexOf("hang hoa") !== -1 || key.indexOf("载货") !== -1) {
          res.cargo = val;
        } else if (lKey.indexOf("trail") !== -1 || lKey.indexOf("tow") !== -1 || lKey.indexOf("bi keo") !== -1 || lKey.indexOf("keo") !== -1 || key.indexOf("被拖") !== -1) {
          res.trailed = val;
        } else if (lKey.indexOf("jira") !== -1 || lKey.indexOf("related") !== -1 || lKey.indexOf("target") !== -1 || lKey.indexOf("lien quan") !== -1 || key.indexOf("关键") !== -1) {
          res.jira = val;
        } else {
          res[key] = val;
        }
      }
      return res;
    }

    for (var i = 0; i < sharedFrames.length; i++) {
      var f = sharedFrames[i];
      var rawHeadAttrs = (fromObj.frames && fromObj.frames[f]) || {};
      var rawBodyAttrs = (toObj.frames && toObj.frames[f]) || {};
      var headAttrs = Object.assign({}, rawHeadAttrs, getNormalizedAttrs(rawHeadAttrs));
      var bodyAttrs = Object.assign({}, rawBodyAttrs, getNormalizedAttrs(rawBodyAttrs));

      var frameMismatched = false;
      var frameReasons = [];
      var frameFields = [];

      // 1. Kiểm tra Hộp hợp lệ (valid)
      var headV = normVal(headAttrs.valid);
      var bodyV = normVal(bodyAttrs.valid);
      if (!headV) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " thiếu thuộc tính [hợp lệ (valid)]");
        frameFields.push("valid");
      }
      if (!bodyV) {
        frameMismatched = true;
        frameReasons.push("Thân xe ID " + toId + " thiếu thuộc tính [hợp lệ (valid)]");
        frameFields.push("valid");
      }
      if (headV && bodyV && headV !== bodyV) {
        frameMismatched = true;
        frameReasons.push("Lệch hộp hợp lệ (" + headV + " != " + bodyV + ")");
        frameFields.push("valid");
      }

      // 2. Kiểm tra Tỉ lệ che phủ (occlusion)
      var headOcc = normVal(headAttrs.occlusion);
      var bodyOcc = normVal(bodyAttrs.occlusion);
      if (!headOcc) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " thiếu thuộc tính [tỉ lệ che phủ (occlusion)]");
        frameFields.push("occlusion");
      }
      if (!bodyOcc) {
        frameMismatched = true;
        frameReasons.push("Thân xe ID " + toId + " thiếu thuộc tính [tỉ lệ che phủ (occlusion)]");
        frameFields.push("occlusion");
      }
      if (headOcc && bodyOcc && headOcc !== bodyOcc) {
        frameMismatched = true;
        frameReasons.push("Lệch tỉ lệ che phủ (" + headOcc + " != " + bodyOcc + ")");
        frameFields.push("occlusion");
      }

      // 3. Kiểm tra Động/Tĩnh (motion)
      var headMotion = normVal(headAttrs.motion || headAttrs.motion_state);
      var bodyMotion = normVal(bodyAttrs.motion || bodyAttrs.motion_state);
      if (!headMotion) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " thiếu thuộc tính [động/tĩnh (motion)]");
        frameFields.push("motion");
      }
      if (!bodyMotion) {
        frameMismatched = true;
        frameReasons.push("Thân xe ID " + toId + " thiếu thuộc tính [động/tĩnh (motion)]");
        frameFields.push("motion");
      }
      if (headMotion && bodyMotion && headMotion !== bodyMotion) {
        frameMismatched = true;
        frameReasons.push("Lệch động/tĩnh (" + headMotion + " != " + bodyMotion + ")");
        frameFields.push("motion");
      }

      // 4. Kiểm tra CIPO
      var headCipo = normCipo(headAttrs.CIPO || headAttrs.cipo);
      var bodyCipo = normCipo(bodyAttrs.CIPO || bodyAttrs.cipo);
      if (!headCipo) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " thiếu thuộc tính [CIPO]");
        frameFields.push("cipo");
      }
      if (!bodyCipo) {
        frameMismatched = true;
        frameReasons.push("Thân xe ID " + toId + " thiếu thuộc tính [CIPO]");
        frameFields.push("cipo");
      }
      // Quy tắc CIPO: Thân xe là CIPO 1 thì Đầu xe KHÔNG ĐƯỢC là CIPO 1
      if (bodyCipo === "1" && headCipo === "1") {
        frameMismatched = true;
        frameReasons.push("Thân xe là CIPO 1 thì Đầu xe không được là CIPO 1");
        frameFields.push("cipo");
      } else if (bodyCipo && headCipo && bodyCipo !== "1" && headCipo !== "1") {
        // Cả 2 đều khác 1 thì phải đồng nhất CIPO
        if (headCipo !== bodyCipo) {
          frameMismatched = true;
          frameReasons.push("Lệch CIPO (" + headCipo + " != " + bodyCipo + ")");
          frameFields.push("cipo");
        }
      }

      // 5. Kiểm tra Xe đô thị (city):
      // ĐẦU XE KHÔNG ĐƯỢC CÓ thuộc tính đô thị (city). Thân xe mặc định là 'None' hoặc loại xe đô thị hợp lệ.
      var headCity = normVal(headAttrs.city);
      var isHeadCity = headCity && headCity !== "no" && headCity !== "false" && headCity !== "0" && headCity !== "không" && headCity !== "khong" && headCity !== "否" && headCity !== "none";
      if (isHeadCity) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " KHÔNG ĐƯỢC có thuộc tính [xe đô thị (city)] (hiện tại: " + headCity + ")");
        frameFields.push("city");
      }

      // 6. Kiểm tra Bị kéo đi (trailed):
      // BỊ KÉO CHỈ CẦN Ở THÂN XE; Đầu xe không được có (hoặc không được set trailed = yes)
      var headTrailed = normVal(headAttrs.trailed);
      var bodyTrailed = normVal(bodyAttrs.trailed);
      var isHeadTrailed = (headTrailed === "yes" || headTrailed === "true" || headTrailed === "1" || headTrailed === "có" || headTrailed === "是");
      if (isHeadTrailed) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " KHÔNG ĐƯỢC có thuộc tính [bị kéo (trailed)] (hiện tại: " + headTrailed + ")");
        frameFields.push("trailed");
      }
      if (!bodyTrailed) {
        frameMismatched = true;
        frameReasons.push("Thân xe ID " + toId + " thiếu thuộc tính [bị kéo (trailed)]");
        frameFields.push("trailed");
      }
      var toCategory = toObj.category || toObj.categoryName || "";
      var isSpecialTrailer = (toCategory.indexOf("异型拖挂车") !== -1 || toCategory.indexOf("特种拖挂车") !== -1);
      if (isSpecialTrailer) {
        var isBodyTrailed = (bodyTrailed === "yes" || bodyTrailed === "true" || bodyTrailed === "1" || bodyTrailed === "có" || bodyTrailed === "是");
        if (!isBodyTrailed) {
          frameMismatched = true;
          frameReasons.push("Rơ-moóc kết cấu đặc biệt (异型拖挂车) thiếu thuộc tính trailed='yes'");
          frameFields.push("trailed");
        }
      }

      // 7. Kiểm tra Mục tiêu liên quan (jira):
      // ĐẦU XE KHÔNG ĐƯỢC CÓ mục tiêu liên quan (jira); Thân xe phải có
      var headJiraRaw = headAttrs.jira != null ? headAttrs.jira : headAttrs.jira_key_obj;
      var headHasJira = headJiraRaw != null && (normVal(headJiraRaw) === "true" || normVal(headJiraRaw) === "yes" || normVal(headJiraRaw) === "1" || normVal(headJiraRaw) === "có" || normVal(headJiraRaw) === "是");
      if (headHasJira) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " KHÔNG ĐƯỢC có thuộc tính [mục tiêu liên quan (jira)]");
        frameFields.push("jira");
      }
      var bodyHasJiraProp = (bodyAttrs.jira != null || bodyAttrs.jira_key_obj != null);
      if (!bodyHasJiraProp) {
        frameMismatched = true;
        frameReasons.push("Thân xe ID " + toId + " thiếu thuộc tính [mục tiêu liên quan (jira)]");
        frameFields.push("jira");
      }

      // 8. Kiểm tra Hàng hóa (cargo):
      // ĐẦU XE KHÔNG ĐƯỢC CÓ thuộc tính hàng hoá (cargo); Thân xe được miễn trừ
      var headCargo = normVal(headAttrs.cargo || headAttrs.load);
      var isHeadCargo = headCargo && headCargo !== "no" && headCargo !== "false" && headCargo !== "0" && headCargo !== "không" && headCargo !== "khong" && headCargo !== "否" && headCargo !== "none";
      if (isHeadCargo) {
        frameMismatched = true;
        frameReasons.push("Đầu xe ID " + fromId + " KHÔNG ĐƯỢC có thuộc tính [hàng hoá (cargo)] (hiện tại: " + headCargo + ")");
        frameFields.push("cargo");
      }

      if (frameMismatched) {
        mismatchedFrames.push(f);
        reasons.push("Frame " + f + ": " + frameReasons.join(", "));
        mismatchedFieldsMap[f] = frameFields;
      }
    }

    return {
      compatible: mismatchedFrames.length === 0,
      mismatchedFrames: mismatchedFrames,
      mismatchedFieldsMap: mismatchedFieldsMap,
      reasons: reasons,
      cacheReady: true
    };
  }

  function isDoorRelationPair_(item) {
    if (!item || !item.from || !item.to) return false;
    return (logic.isDoorCategory && (logic.isDoorCategory(item.from.categoryName) || logic.isDoorCategory(item.to.categoryName)));
  }

  function hasAttributeMismatch(item, framesMap) {
    if (isDoorRelationPair_(item)) return false;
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

    var commonFrames = fromFrames.filter(function(x) { return toFrames.indexOf(x) !== -1; });
    var attrComp = checkRelationAttributesCompatibility(item.from.id, item.to.id, commonFrames);
    return !attrComp.compatible;
  }

  function hasRelationMismatch(item, framesMap) {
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

    var fromLength = R.getVehicleLengthHelper(item.from.id, item.from, cache);
    var toLength = R.getVehicleLengthHelper(item.to.id, item.to, cache);
    var comp = logic.checkRelationCompatibility(item.from.categoryName, item.to.categoryName, fromLength, toLength);
    if (isDoorRelationPair_(item)) {
      return !comp.compatible || !!item.relationTypeWarning;
    }
    var fromOnly = fromFrames.filter(function(x) { return toFrames.indexOf(x) === -1; });
    var toOnly = toFrames.filter(function(x) { return fromFrames.indexOf(x) === -1; });
    var rPairKey = (item.from.id < item.to.id) ? (item.from.id + "|" + item.to.id) : (item.to.id + "|" + item.from.id);
    var relActiveFramesMap = window.__fc_scanned_rel_frames_map || {};
    var relActiveFrames = item.relationFrames || relActiveFramesMap[rPairKey] || [];
    var expectedRelFrames = unionSortedFrames(fromFrames, toFrames);
    var missingRelFrames = (expectedRelFrames.length > 0) ? expectedRelFrames.filter(function(x) { return relActiveFrames.indexOf(x) === -1; }) : [];

    return !comp.compatible || fromOnly.length > 0 || toOnly.length > 0 || missingRelFrames.length > 0;
  }

  function isCardMismatched(item, framesMap, tab) {
    if (tab === "relations") {
      return hasRelationMismatch(item, framesMap);
    }
    if (tab === "attributes") {
      // In Tab 1, incomplete links or attribute mismatches count as errors
      return hasRelationMismatch(item, framesMap) || hasAttributeMismatch(item, framesMap);
    }
    return hasAttributeMismatch(item, framesMap) || hasRelationMismatch(item, framesMap);
  }

  function isRelationMismatched(item, framesMap) {
    return hasAttributeMismatch(item, framesMap) || hasRelationMismatch(item, framesMap);
  }

  function getIssueTypesForMismatch(item, framesMap) {
    var types = [];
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

    var fromLength = R.getVehicleLengthHelper(item.from.id, item.from, cache);
    var toLength = R.getVehicleLengthHelper(item.to.id, item.to, cache);
    var comp = logic.checkRelationCompatibility(item.from.categoryName, item.to.categoryName, fromLength, toLength);
    if (!comp.compatible) {
      types.push("类别错误 Lỗi danh mục");
    }

    var fromOnly = fromFrames.filter(function(x) { return toFrames.indexOf(x) === -1; });
    var toOnly = toFrames.filter(function(x) { return fromFrames.indexOf(x) === -1; });
    if (fromOnly.length > 0 || toOnly.length > 0) {
      types.push("未关联 Chưa liên kết");
    }

    var commonFrames = fromFrames.filter(function(x) { return toFrames.indexOf(x) !== -1; });
    var attrComp = checkRelationAttributesCompatibility(item.from.id, item.to.id, commonFrames);
    if (!attrComp.compatible && attrComp.reasons.length > 0) {
      var reasonsStr = attrComp.reasons.join(" ").toLowerCase();
      if (reasonsStr.indexOf("hộp hợp lệ") !== -1 || reasonsStr.indexOf("valid") !== -1) {
        types.push("是否有效错误 Có lỗi hợp lệ?");
      }
      if (reasonsStr.indexOf("che phủ") !== -1 || reasonsStr.indexOf("occlusion") !== -1) {
        types.push("遮挡属性错误 Lỗi thuộc tính che khuất");
      }
      if (reasonsStr.indexOf("động/tĩnh") !== -1 || reasonsStr.indexOf("motion") !== -1) {
        types.push("动静态错误 Lỗi động tĩnh");
      }
      if (reasonsStr.indexOf("cipo") !== -1) {
        types.push("CIPO错误 Sai CIPO");
      }
      if (reasonsStr.indexOf("xe đô thị") !== -1 || reasonsStr.indexOf("city") !== -1) {
        types.push("市政车辆属性错误 Lỗi thuộc tính phương tiện đô thị");
      }
      if (reasonsStr.indexOf("bị kéo đi") !== -1 || reasonsStr.indexOf("trailed") !== -1) {
        types.push("是否被拖属性错误");
      }
      if (reasonsStr.indexOf("thiếu thuộc tính") !== -1) {
        types.push("空属性错误 Lỗi thiếu thuộc tính");
      }
    }

    if (types.length === 0) {
      types.push("帧属性错误 Lỗi thuộc tính khung");
    }
    return types;
  }

  // Inject script to extract shapes and keyframe attributes from Redux store or React Fiber
  function getUnlinkedVehicles(relationItems) {
    var linkedIds = {};
    if (Array.isArray(relationItems)) {
      for (var i = 0; i < relationItems.length; i++) {
        var item = relationItems[i];
        if (item && item.from && item.from.id != null) linkedIds[String(item.from.id).trim()] = true;
        if (item && item.to && item.to.id != null) linkedIds[String(item.to.id).trim()] = true;
      }
    }

    var docs = content.getAccessibleDocs ? content.getAccessibleDocs() : [document];
    var allVehicles = [];
    var seenIds = {};

    function addVehicle(vid, categoryName) {
      if (vid == null) return;
      var sId = String(vid).trim();
      if (!sId || seenIds[sId]) return;
      seenIds[sId] = true;
      allVehicles.push({
        id: sId,
        categoryName: (categoryName || "").trim()
      });
    }

    for (var d = 0; d < docs.length; d++) {
      var doc = docs[d];
      if (!doc || !doc.querySelectorAll) continue;

      var categories = doc.querySelectorAll(".b-Sidebar__category");
      for (var c = 0; c < categories.length; c++) {
        var catEl = categories[c];
        var catName = catEl.getAttribute("title") || "";
        if (!catName) {
          var headerEl = catEl.querySelector(".b-Sidebar__category-header, .b-Sidebar__category-name");
          if (headerEl) catName = headerEl.textContent || "";
        }

        var cubes = catEl.querySelectorAll("[id$='-cube']");
        for (var i = 0; i < cubes.length; i++) {
          var cube = cubes[i];
          var inner = cube.querySelector(".b-ShapeLabel__value");
          var vid = null;
          if (inner) vid = logic.getVehicleIdFromLabelElement(inner);
          if (!vid) {
            var alt = cube.querySelector("[data-frame-counter-vehicle-label]");
            if (alt) vid = logic.getVehicleIdFromLabelElement(alt);
          }
          if (!vid) {
            var txt = (inner ? inner.textContent : cube.textContent || "").trim();
            var m = txt.match(/\d+/);
            if (m) vid = m[0];
          }
          if (vid) addVehicle(vid, catName);
        }
      }

      var labels = doc.querySelectorAll(".b-ShapeLabel__value");
      for (var l = 0; l < labels.length; l++) {
        var num = logic.getVehicleIdFromLabelElement(labels[l]);
        if (num) {
          var cat = R.getCategoryOfVehicleId(docs, num) || "";
          addVehicle(num, cat);
        }
      }
    }

    var cache = R.getShapesCache();
    for (var key in cache) {
      var obj = cache[key];
      if (!obj) continue;
      var vid = String(obj.id || key);
      if (vid) {
        var cat = obj.category || R.getCategoryOfVehicleId(docs, vid) || "";
        addVehicle(vid, cat);
      }
    }

    var unlinked = [];
    for (var v = 0; v < allVehicles.length; v++) {
      var veh = allVehicles[v];
      if (!linkedIds[veh.id]) {
        var isHead = logic.isRelationHead(veh.categoryName) || (typeof logic.isLargeTractorHead === "function" && logic.isLargeTractorHead(veh.categoryName));
        var isTrailer = logic.isRelationTrailer(veh.categoryName);
        var isCandidate = (typeof logic.isRelationCandidate === "function") ? logic.isRelationCandidate(veh.categoryName) : (isHead || isTrailer);

        var isSpecialTrailer = (typeof logic.isRelationSpecialTrailer === "function") && logic.isRelationSpecialTrailer(veh.categoryName);
        if (isCandidate && !isSpecialTrailer) {
          unlinked.push({
            id: veh.id,
            categoryName: veh.categoryName || "Chưa rõ loại xe",
            isHead: isHead,
            isTrailer: isTrailer,
            typeLabel: isHead ? "Đầu xe" : (isTrailer ? "Thân xe" : "Xe liên kết")
          });
        }
      }
    }

    return unlinked;
  }

  /**
   * Đọc chiều dài L từ DOM dạng <div class="measure" refresh="44">L: 16.68 x H: 4.21</div>
   */
  function unionSortedFrames(arrA, arrB) {
    var set = {};
    for (var i = 0; i < (arrA || []).length; i++) set[arrA[i]] = true;
    for (var j = 0; j < (arrB || []).length; j++) set[arrB[j]] = true;
    return Object.keys(set).map(Number).sort(function(a, b) { return a - b; });
  }


  R.checkRelationAttributesCompatibility = checkRelationAttributesCompatibility;
  R.hasAttributeMismatch = hasAttributeMismatch;
  R.hasRelationMismatch = hasRelationMismatch;
  R.isCardMismatched = isCardMismatched;
  R.isRelationMismatched = isRelationMismatched;
  R.getIssueTypesForMismatch = getIssueTypesForMismatch;
  R.getUnlinkedVehicles = getUnlinkedVehicles;
  R.unionSortedFrames = unionSortedFrames;
})();
