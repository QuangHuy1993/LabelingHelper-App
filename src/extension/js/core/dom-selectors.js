/**
 * Pure DOM selector & vehicle/frame resolution helpers.
 * Dual-env: attaches globalThis.__FC_CORE_DOM__ in browser; module.exports in Node.
 */
(function () {
  "use strict";

  /** @type {string[]} */
  var VEHICLE_LABEL_SELECTORS = [
    ".b-ShapeLabel .b-ShapeLabel__value",
    ".b-ShapeLabel__value",
    "[data-frame-counter-vehicle-label]"
  ];

  /**
   * Timeline thật nằm trong .frame-card-row-inner; tránh đếm legend trong .frame-instruction.
   * @type {string[]}
   */
  var FRAME_CARD_SELECTORS = [
    ".frame-card-row-inner .frame-card",
    ".frame-card-row .frame-card",
    ".frame-card",
    "[data-frame-counter-card]"
  ];

  /**
   * Sidebar row: id="<vehicleId>-cube". vehicleId is bất kỳ chuỗi nào tool gán (số, chữ, UUID…), không fix cứng danh sách.
   * Nếu DOM đổi hậu tố, chỉ sửa một chỗ tại đây.
   */
  var CUBE_ID_SUFFIX = "-cube";
  var CUBE_ROW_SELECTOR = "[id$='-cube']";

  /**
   * @param {string | null | undefined} idAttr element.id
   * @returns {string | null}
   */
  function parseVehicleIdFromCubeElementId(idAttr) {
    if (!idAttr || typeof idAttr !== "string") return null;
    var suf = CUBE_ID_SUFFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var re = new RegExp("^(.+)" + suf + "$", "i");
    var m = re.exec(idAttr);
    return m && m[1] ? String(m[1]).trim() || null : null;
  }

  /**
   * @param {Element | null} el
   * @returns {boolean}
   */
  function isRowSelected(el) {
    if (!el || !el.classList) return false;
    if (el.classList.contains("b-ShapeLabel--selected")) return true;
    if (el.classList.contains("b-state-selected")) return true;
    if (el.classList.contains("b-state_selected")) return true;
    if (el.classList.contains("b-StateSelected")) return true;
    if (el.classList.contains("is-selected")) return true;
    if (el.getAttribute("aria-selected") === "true") return true;
    if (el.getAttribute("aria-current") === "true") return true;
    if (el.getAttribute("data-selected") === "true") return true;
    var cn = el.className && String(el.className);
    if (cn && /ShapeLabel|cube/i.test(cn) && /\bselected\b/i.test(cn)) return true;
    return false;
  }

  /**
   * @param {Element | null} el
   * @returns {boolean}
   */
  function isCubeHidden(el) {
    return !!(el && el.classList && el.classList.contains("b-ShapeLabel--hidden"));
  }

  /**
   * Sidebar list vs toolbar / timeline: when both show --selected, document order often puts sidebar first.
   * @param {Element | null} el
   * @returns {boolean}
   */
  function isInsideVehicleSidebar(el) {
    if (!el || !el.closest) return false;
    return !!(
      el.closest(".b-Sidebar") ||
      el.closest(".b-Sidebar__category-body") ||
      el.closest(".b-Sidebar__category")
    );
  }

  /**
   * @param {Element | null} cube
   * @returns {string | null}
   */
  function vehicleIdFromCubeElement(cube) {
    if (!cube) return null;
    var inner = cube.querySelector(".b-ShapeLabel__value");
    if (inner) {
      var fromInner = getVehicleIdFromLabelElement(inner);
      if (fromInner) return fromInner;
    }
    var alt = cube.querySelector("[data-frame-counter-vehicle-label]");
    if (alt) return getVehicleIdFromLabelElement(alt);
    return parseVehicleIdFromCubeElementId(cube.id);
  }

  /**
   * @param {Document} doc
   * @returns {Element[]}
   */
  function collectSelectedCubeRows(doc) {
    if (!doc || !doc.querySelectorAll) return [];
    var n = doc.querySelectorAll(CUBE_ROW_SELECTOR + ".b-ShapeLabel--selected");
    var out = [];
    for (var i = 0; i < n.length; i++) {
      if (!isCubeHidden(n[i])) out.push(n[i]);
    }
    return out;
  }

  /**
   * @param {Element[]} cubes
   * @returns {Element | null}
   */
  function pickCubePreferOutsideSidebar(cubes) {
    if (!cubes || !cubes.length) return null;
    return cubes[0];
  }

  /**
   * @typedef {{ vehicleId: string | null, source: string | null, pickedCubeId: string | null, selectedCubeCount: number, selectedCubeIds: string, sidebarSelectedCount: number, mainSelectedCount: number }} VehicleResolutionMeta
   */

  /**
   * ID from *-cube rows only (selected class / state), with sidebar vs main disambiguation.
   * @param {Document} doc
   * @returns {VehicleResolutionMeta}
   */
  function resolveVehicleFromCubes(doc) {
    /** @type {VehicleResolutionMeta} */
    var meta = {
      vehicleId: null,
      source: null,
      pickedCubeId: null,
      selectedCubeCount: 0,
      selectedCubeIds: "",
      sidebarSelectedCount: 0,
      mainSelectedCount: 0
    };
    if (!doc || !doc.querySelectorAll) return meta;

    var selectedCubes = collectSelectedCubeRows(doc);
    meta.selectedCubeCount = selectedCubes.length;
    var idParts = [];
    for (var sc = 0; sc < selectedCubes.length; sc++) {
      var scube = selectedCubes[sc];
      idParts.push(scube.id || "");
      if (isInsideVehicleSidebar(scube)) meta.sidebarSelectedCount++;
      else meta.mainSelectedCount++;
    }
    meta.selectedCubeIds = idParts.join(",");

    var pick = pickCubePreferOutsideSidebar(selectedCubes);
    if (pick) {
      meta.pickedCubeId = pick.id || null;
      meta.source = isInsideVehicleSidebar(pick)
        ? "selected-cube-sidebar"
        : "selected-cube-main";
      meta.vehicleId = vehicleIdFromCubeElement(pick);
      return meta;
    }

    var cubes = doc.querySelectorAll(CUBE_ROW_SELECTOR);
    var sidebarFallback = null;
    for (var i = 0; i < cubes.length; i++) {
      var cube = cubes[i];
      if (isCubeHidden(cube)) continue;
      if (!isRowSelected(cube)) continue;
      if (!isInsideVehicleSidebar(cube)) {
        meta.pickedCubeId = cube.id || null;
        meta.source = "row-selected-main";
        meta.vehicleId = vehicleIdFromCubeElement(cube);
        return meta;
      }
      if (!sidebarFallback) sidebarFallback = cube;
    }
    if (sidebarFallback) {
      meta.pickedCubeId = sidebarFallback.id || null;
      meta.source = "row-selected-sidebar";
      meta.vehicleId = vehicleIdFromCubeElement(sidebarFallback);
      return meta;
    }

    return meta;
  }

  /**
   * Selected row like id="3-cube" class="b-ShapeLabel ...".
   * @param {Document} doc
   * @returns {string | null}
   */
  function getVehicleIdFromSelectedCube(doc) {
    return resolveVehicleFromCubes(doc).vehicleId;
  }

  function pickLabelPreferOutside(rows) {
    if (!rows || !rows.length) return null;
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i].inSb) return rows[i].el;
    }
    return rows[0].el;
  }

  /**
   * Prefer the row that is actually selected (e.g. ID 3), not the first label (ID 1).
   * When several rows match, prefer label outside sidebar (toolbar / main).
   * @param {Document} doc
   * @returns {Element | null}
   */
  function findSelectedVehicleLabelElement(doc) {
    if (!doc) return null;

    var candidates = doc.querySelectorAll(
      ".b-ShapeLabel__value, [data-frame-counter-vehicle-label]"
    );
    var fromRow = [];
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      var row = el.closest(".b-ShapeLabel");
      if (!row || isCubeHidden(row) || !isRowSelected(row)) continue;
      fromRow.push({ el: el, inSb: isInsideVehicleSidebar(el) });
    }
    var picked = pickLabelPreferOutside(fromRow);
    if (picked) return picked;

    var fromAncest = [];
    for (var k = 0; k < candidates.length; k++) {
      var a = candidates[k];
      var p = a.parentElement;
      var depth = 0;
      while (p && depth < 12) {
        if (isRowSelected(p) && !isCubeHidden(p)) {
          fromAncest.push({ el: a, inSb: isInsideVehicleSidebar(a) });
          break;
        }
        p = p.parentElement;
        depth++;
      }
    }
    return pickLabelPreferOutside(fromAncest);
  }

  /**
   * @param {Document | DocumentFragment} root
   * @param {string[]} selectors
   * @returns {Element | null}
   */
  function findFirstElement(root, selectors) {
    if (!root || !selectors || !selectors.length) return null;
    for (var i = 0; i < selectors.length; i++) {
      var el = root.querySelector(selectors[i]);
      if (el) return el;
    }
    return null;
  }

  /**
   * @param {Element} el
   * @returns {string | null}
   */
  function getVehicleIdFromLabelElement(el) {
    if (!el) return null;
    var clone = el.cloneNode(true);
    var pointSpans = clone.querySelectorAll("span.b-ShapeLabel__point-count");
    for (var j = pointSpans.length - 1; j >= 0; j--) {
      pointSpans[j].remove();
    }
    var fallbackSpan = clone.querySelector("span");
    if (fallbackSpan) fallbackSpan.remove();
    var text = clone.textContent;
    if (text == null) return null;
    text = String(text).trim();
    return text.length ? text : null;
  }

  /**
   * RECORD ID is the most stable identifier on this tool.
   * Example: "RECORD ID：5" (note the full-width colon).
   * @param {Document} doc
   * @returns {string | null}
   */
  function getRecordIdFromHeader(doc) {
    try {
      if (!doc || !doc.querySelectorAll) return null;
      var hs = doc.querySelectorAll("h1, h2, h3, h4, h5, .ant-typography, [data-record-id]");
      for (var i = 0; i < hs.length; i++) {
        var t = hs[i] && hs[i].textContent != null ? String(hs[i].textContent) : "";
        if (!t) continue;
        if (!/RECORD\s*ID/i.test(t)) continue;
        // Accept ":" or "：" or other separators; pick first number sequence.
        var m = /RECORD\s*ID\s*[:：]\s*([0-9]+)/i.exec(t) || /RECORD\s*ID[^0-9]*([0-9]+)/i.exec(t);
        if (m && m[1]) return String(m[1]).trim() || null;
      }
      if (doc.body && doc.body.textContent) {
        var bodyText = String(doc.body.textContent);
        var bm =
          /RECORD\s*ID\s*[:：]\s*([0-9]+)/i.exec(bodyText) ||
          /RECORD\s*ID[^0-9]*([0-9]+)/i.exec(bodyText);
        if (bm && bm[1]) return String(bm[1]).trim() || null;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Full resolution path for debugging and tests.
   * @param {Document} doc
   * @returns {VehicleResolutionMeta & { vehicleId: string | null }}
   */
  function resolveVehicleResolution(doc) {
    // Prefer RECORD ID (header) if present.
    var recordId = getRecordIdFromHeader(doc);
    if (recordId) {
      return {
        vehicleId: recordId,
        source: "record-id",
        pickedCubeId: null,
        selectedCubeCount: 0,
        selectedCubeIds: "",
        mainSelectedCount: 0,
        sidebarSelectedCount: 0
      };
    }

    var cubeMeta = resolveVehicleFromCubes(doc);
    if (cubeMeta.vehicleId) return cubeMeta;

    var selectedEl = findSelectedVehicleLabelElement(doc);
    if (selectedEl) {
      var row = selectedEl.closest(CUBE_ROW_SELECTOR);
      return Object.assign({}, cubeMeta, {
        vehicleId: getVehicleIdFromLabelElement(selectedEl),
        source: "selected-label",
        pickedCubeId: row && row.id ? row.id : cubeMeta.pickedCubeId
      });
    }

    return Object.assign({}, cubeMeta, { source: "none" });
  }

  /**
   * @param {Document} doc
   * @returns {string | null}
   */
  function getCurrentVehicleId(doc) {
    return resolveVehicleResolution(doc).vehicleId;
  }

  /**
   * @param {Document} doc
   * @returns {Element[]}
   */
  function getFrameCards(doc) {
    if (!doc) return [];
    for (var i = 0; i < FRAME_CARD_SELECTORS.length; i++) {
      var sel = FRAME_CARD_SELECTORS[i];
      var list = doc.querySelectorAll(sel);
      if (list && list.length > 0) {
        return Array.prototype.slice.call(list);
      }
    }
    return [];
  }

  /**
   * Xiaomi LiDAR: key / predict = đã có object (làm); empty = chưa.
   * @param {Element | null} el
   * @returns {boolean}
   */
  function isDoneFrameCard(el) {
    if (!el || !el.classList) return false;
    if (el.classList.contains("empty")) return false;
    if (el.classList.contains("key") || el.classList.contains("predict")) return true;
    return false;
  }

  /**
   * @param {Element | null} card
   * @returns {number | null}
   */
  function getFrameIndexFromCard(card) {
    if (!card || !card.querySelector) return null;
    var txt = "";
    var numEl = card.querySelector(".frame-num span, .frame-num");
    if (numEl && numEl.textContent != null) txt = String(numEl.textContent);
    if (!txt && card.textContent != null) txt = String(card.textContent);
    if (!txt) return null;
    var m = txt.match(/\d+/);
    if (!m) return null;
    var n = Number(m[0]);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.floor(n);
  }

  function getTimelinePlayheadFrameIndex(cards) {
    if (!cards || !cards.length) return null;
    var markerClasses = [
      "active",
      "is-active",
      "selected",
      "current",
      "frame-card--active",
      "frame-card-active",
      "focus"
    ];
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      if (!el || !el.querySelector) continue;
      var hit = false;
      try {
        if (el.getAttribute && el.getAttribute("aria-current") === "true") hit = true;
      } catch (eA) {}
      if (!hit && el.classList) {
        for (var m = 0; m < markerClasses.length; m++) {
          if (el.classList.contains(markerClasses[m])) {
            hit = true;
            break;
          }
        }
      }
      if (!hit) continue;
      var idx = getFrameIndexFromCard(el);
      if (idx != null) return idx;
    }
    return null;
  }

  var api = {
    CUBE_ID_SUFFIX: CUBE_ID_SUFFIX,
    CUBE_ROW_SELECTOR: CUBE_ROW_SELECTOR,
    isInsideVehicleSidebar: isInsideVehicleSidebar,
    isCubeHidden: isCubeHidden,
    isRowSelected: isRowSelected,
    parseVehicleIdFromCubeElementId: parseVehicleIdFromCubeElementId,
    VEHICLE_LABEL_SELECTORS: VEHICLE_LABEL_SELECTORS,
    FRAME_CARD_SELECTORS: FRAME_CARD_SELECTORS,
    findFirstElement: findFirstElement,
    getVehicleIdFromLabelElement: getVehicleIdFromLabelElement,
    getCurrentVehicleId: getCurrentVehicleId,
    resolveVehicleResolution: resolveVehicleResolution,
    findSelectedVehicleLabelElement: findSelectedVehicleLabelElement,
    getVehicleIdFromSelectedCube: getVehicleIdFromSelectedCube,
    getFrameCards: getFrameCards,
    isDoneFrameCard: isDoneFrameCard,
    getFrameIndexFromCard: getFrameIndexFromCard,
    getTimelinePlayheadFrameIndex: getTimelinePlayheadFrameIndex,
    getRecordIdFromHeader: getRecordIdFromHeader
  };

  if (typeof globalThis !== "undefined") {
    globalThis.__FC_CORE_DOM__ = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
