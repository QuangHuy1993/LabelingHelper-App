/**
 * Relation Checker constants, category translation, swap state, and shapes cache helpers.
 * Initializes globalThis.__FC_RELATION__.
 */
(function () {
  "use strict";

  var logic = globalThis.FrameCounterLogic;
  var content = globalThis.FrameCounterContent;
  if (!logic || !content) return;

  var R = globalThis.__FC_RELATION__ = {
    logic: logic,
    content: content,
    relationCheckerModalEl: null,
    lastScannedRelationItems: [],
    lastScannedFramesMap: {},
    isScanningInProgress: false,
    selectedRelationKeys: {},
    progressOverlayEl: null,
    selectionUnblocks: [],
    relationCheckerHotkey: "pageup"
  };

  function translateCategory(cnName) {
    if (!cnName) return "Không rõ";
    var s = String(cnName).trim();
    var exactMap = {
      "大车车头": "Đầu xe tải lớn (大车车头)",
      "大车-车头": "Đầu xe tải lớn (大车-车头)",
      "轿车-小汽车": "Xe con Sedan (轿车-小汽车)",
      "小汽车": "Xe con (小汽车)",
      "轿车": "Xe con Sedan (轿车)",
      "面包车": "Xe van (面包车)",
      "货车-挂车": "Rơ-moóc thùng (货车-挂车)",
      "卡车-挂车": "Rơ-moóc xe tải (卡车-挂车)",
      "油罐车-挂车": "Rơ-moóc bồn dầu (油罐车-挂车)",
      "挂车": "Rơ-moóc / Thùng xe (挂车)",
      "货车": "Xe tải chở hàng (货车)",
      "卡车": "Xe tải (卡车)",
      "皮卡": "Xe bán tải (皮卡)",
      "公交车": "Xe buýt (公交车)",
      "大巴车": "Xe khách lớn (大巴车)",
      "客车": "Xe khách (客车)",
      "工程车": "Xe công trình (工程车)",
      "特种车辆": "Xe chuyên dụng (特种车辆)",
      "救护车": "Xe cứu thương (救护车)",
      "消防车": "Xe cứu hỏa (消防车)",
      "警车": "Xe cảnh sát (警车)",
      "清扫车": "Xe quét đường (清扫车)",
      "洒水车": "Xe tưới nước (洒水车)",
      "水泥搅拌车": "Xe bồn trộn bê tông (水泥搅拌车)",
      "油罐车": "Xe bồn dầu (油罐车)",
      "异型拖挂车": "Rơ-moóc đặc biệt (异型拖挂车)",
      "特种拖挂车": "Rơ-moóc đặc biệt (特种拖挂车)",
      "其他车辆": "Loại xe khác (其他车辆)",
      "SUV": "Xe SUV",
      "越野车": "Xe SUV (越野车)",
      "商务车": "Xe thương mại / MPV (商务车)",
      "两轮车": "Xe 2 bánh (两轮车)",
      "三轮车": "Xe 3 bánh (三轮车)",
      "自行车": "Xe đạp (自行车)",
      "摩托车": "Xe máy (摩托车)",
      "电动车": "Xe điện / Xe máy điện (电动车)",
      "平衡车": "Xe điện thăng bằng (平衡车)",
      "滑板车": "Xe trượt scooter (滑板车)",
      "儿童车": "Xe trẻ em (儿童车)",
      "轮椅": "Xe lăn (轮椅)",
      "自行车拖挂": "Rơ-moóc xe đạp (自行车拖挂)",
      "摩托车拖挂": "Rơ-moóc xe máy (摩托车拖挂)",
      "行人": "Người đi bộ (行人)",
      "骑行人": "Người lái xe 2 bánh (骑行人)",
      "骑自行车的人": "Người đi xe đạp (骑自行车的人)",
      "骑摩托车的人": "Người đi xe máy (骑摩托车的人)",
      "儿童": "Trẻ em (儿童)",
      "推婴儿车的人": "Người đẩy xe nôi (推婴儿车的人)",
      "拉着箱子的人": "Người kéo vali (拉着箱子的人)",
      "作业人员": "Công nhân / Người làm việc (作业人员)",
      "交警": "Cảnh sát giao thông (交警)",
      "锥桶": "Cọc tiêu hình nón (锥桶)",
      "交通锥": "Cọc tiêu giao thông (交通锥)",
      "防撞桶": "Thùng chống va chạm (防撞桶)",
      "水马": "Rào chắn nước (水马)",
      "路障": "Rào chắn đường (路障)",
      "施工标志牌": "Biển báo thi công (施工标志牌)",
      "警示牌": "Biển cảnh báo (警示牌)",
      "指示牌": "Biển chỉ dẫn (指示牌)",
      "三角警示牌": "Biển cảnh báo tam giác (三角警示牌)",
      "减速带": "Gờ giảm tốc (减速带)",
      "车牌": "Biển số xe (车牌)",
      "车门": "Cửa xe (车门)",
      "轮胎": "Bánh xe / Lốp xe (轮胎)",
      "车灯": "Đèn xe (车灯)",
      "后视镜": "Gương chiếu hậu (后视镜)",
      "宠物": "Thú cưng (宠物)",
      "狗": "Chó (狗)",
      "猫": "Mèo (猫)",
      "动物": "Động vật (动物)",
      "未知": "Không xác định (未知)",
      "其他": "Khác (其他)"
    };
    if (exactMap[s]) return exactMap[s];

    // Fallback: Nếu tên chứa cụm từ tiếng Trung hoặc kết hợp tiếng Trung - tiếng Việt
    var subMatches = [
      { key: "大车车头", trans: "Đầu xe tải lớn (大车车头)" },
      { key: "大车-车头", trans: "Đầu xe tải lớn (大车-车头)" },
      { key: "轿车-小汽车", trans: "Xe con Sedan (轿车-小汽车)" },
      { key: "异型拖挂车", trans: "Rơ-moóc đặc biệt (异型拖挂车)" },
      { key: "特种拖挂车", trans: "Rơ-moóc đặc biệt (特种拖挂车)" },
      { key: "油罐车-挂车", trans: "Rơ-moóc bồn dầu (油罐车-挂车)" },
      { key: "货车-挂车", trans: "Rơ-moóc thùng (货车-挂车)" },
      { key: "卡车-挂车", trans: "Rơ-moóc xe tải (卡车-挂车)" },
      { key: "其他车辆", trans: "Loại xe khác (其他车辆)" },
      { key: "小汽车", trans: "Xe con (小汽车)" },
      { key: "轿车", trans: "Xe con Sedan (轿车)" },
      { key: "越野车", trans: "Xe SUV (越野车)" },
      { key: "SUV", trans: "Xe SUV" },
      { key: "面包车", trans: "Xe van (面包车)" },
      { key: "挂车", trans: "Rơ-moóc / Thùng xe (挂车)" },
      { key: "货车", trans: "Xe tải chở hàng (货车)" },
      { key: "卡车", trans: "Xe tải (卡车)" },
      { key: "皮卡", trans: "Xe bán tải (皮卡)" },
      { key: "公交车", trans: "Xe buýt (公交车)" },
      { key: "大巴", trans: "Xe khách (大巴)" },
      { key: "客车", trans: "Xe khách (客车)" },
      { key: "工程车", trans: "Xe công trình (工程车)" },
      { key: "油罐车", trans: "Xe bồn dầu (油罐车)" },
      { key: "锥桶", trans: "Cọc tiêu hình nón (锥桶)" },
      { key: "防撞桶", trans: "Thùng chống va chạm (防撞桶)" },
      { key: "水马", trans: "Rào chắn nước (水马)" },
      { key: "自行车", trans: "Xe đạp (自行车)" },
      { key: "摩托车", trans: "Xe máy (摩托车)" },
      { key: "电动车", trans: "Xe điện (电动车)" },
      { key: "三轮车", trans: "Xe ba bánh (三轮车)" },
      { key: "骑行人", trans: "Người lái xe 2 bánh (骑行人)" },
      { key: "行人", trans: "Người đi bộ (行人)" },
      { key: "车门", trans: "Cửa xe (车门)" }
    ];
    for (var i = 0; i < subMatches.length; i++) {
      if (s.indexOf(subMatches[i].key) !== -1) {
        return subMatches[i].trans;
      }
    }
    return s;
  }

  function normBool(val) {
    var s = String(val == null ? "" : val).trim().toLowerCase();
    if (
      s === "true" ||
      s === "yes" ||
      s === "có" ||
      s === "是" ||
      s === "1" ||
      s === "是yes" ||
      s === "有效框yes" ||
      (/\byes\b/.test(s) && s.indexOf("no") === -1 && s.indexOf("否") === -1 && s.indexOf("无效") === -1) ||
      (s.indexOf("是") !== -1 && s.indexOf("否") === -1 && s.indexOf("是否") === -1)
    ) {
      return "true";
    }
    return "false";
  }

  function getVehicleIdMapping() {
    var docs = content.getAccessibleDocs ? content.getAccessibleDocs() : [document];
    var uuidToNum = {};
    var numToUuid = {};

    for (var d = 0; d < docs.length; d++) {
      var doc = docs[d];
      if (!doc || !doc.querySelectorAll) continue;
      var cubes = doc.querySelectorAll("[id$='-cube']");
      for (var i = 0; i < cubes.length; i++) {
        var cube = cubes[i];
        var uuid = cube.id.replace(/-cube$/, "");
        var inner = cube.querySelector(".b-ShapeLabel__value");
        var num = null;
        if (inner) {
          num = logic.getVehicleIdFromLabelElement(inner);
        }
        if (!num) {
          var alt = cube.querySelector("[data-frame-counter-vehicle-label]");
          if (alt) num = logic.getVehicleIdFromLabelElement(alt);
        }
        if (uuid && num) {
          uuidToNum[uuid] = num;
          numToUuid[num] = uuid;
        }
      }
    }
    return { uuidToNum: uuidToNum, numToUuid: numToUuid };
  }

  function getSwappedRelations() {
    try {
      var saved = localStorage.getItem("fc_swapped_relations");
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  }

  function setSwappedRelations(map) {
    try {
      localStorage.setItem("fc_swapped_relations", JSON.stringify(map));
    } catch (e) {}
  }

  function isRelationSwapped(relKey) {
    return !!getSwappedRelations()[relKey];
  }

  function toggleRelationSwap(relKey) {
    var map = getSwappedRelations();
    map[relKey] = !map[relKey];
    setSwappedRelations(map);
  }

  function getShapesCache() {
    if (window.__fc_shapes_cache && Object.keys(window.__fc_shapes_cache).length > 0) {
      return window.__fc_shapes_cache;
    }
    try {
      var localData = localStorage.getItem("__fc_shapes_cache");
      if (localData) {
        window.__fc_shapes_cache = JSON.parse(localData);
        // console.log("[Frame Counter ISOLATED] Loaded shapes cache from localStorage:", Object.keys(window.__fc_shapes_cache).length, "shapes");
        return window.__fc_shapes_cache;
      }
    } catch (e) {
      console.error("[Frame Counter ISOLATED] Failed to read shapes from localStorage:", e);
    }
    return {};
  }

  // Kiểm tra xem attrs của 1 xe có thực sự rỗng không (modal không mở được)
  function isAttrsEmpty(vehicleFramesObj) {
    if (!vehicleFramesObj) return true;
    var frameKeys = Object.keys(vehicleFramesObj);
    if (frameKeys.length === 0) return true;
    for (var i = 0; i < frameKeys.length; i++) {
      var a = vehicleFramesObj[frameKeys[i]];
      if (a && Object.keys(a).length > 0) return false;
    }
    return true;
  }

  // Clear shapes cache from memory and localStorage
  function clearShapesCache() {
    window.__fc_shapes_cache = {};
    try {
      localStorage.removeItem("__fc_shapes_cache");
    } catch (e) {
      console.error("[Frame Counter ISOLATED] Failed to clear shapes from localStorage:", e);
    }
  }


  R.translateCategory = translateCategory;
  R.normBool = normBool;
  R.getVehicleIdMapping = getVehicleIdMapping;
  R.getSwappedRelations = getSwappedRelations;
  R.setSwappedRelations = setSwappedRelations;
  R.isRelationSwapped = isRelationSwapped;
  R.toggleRelationSwap = toggleRelationSwap;
  R.getShapesCache = getShapesCache;
  R.isAttrsEmpty = isAttrsEmpty;
  R.clearShapesCache = clearShapesCache;
})();
