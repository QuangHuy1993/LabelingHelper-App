/**
 * MAIN world hotkey (G / Shift+G): snap linked Tractor Head flush against Trailer front face
 * using window.lidarInstances.updateCube().
 */
(function () {
  "use strict";

  function isEditableTarget(target) {
    if (!target) return false;
    var tag = target.tagName ? String(target.tagName).toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.isContentEditable) return true;
    if (typeof target.getAttribute === "function" && target.getAttribute("contenteditable") === "true") return true;
    return false;
  }

  function findReduxStore() {
    var store = (window.g_app && window.g_app._store) || window.__store__ || window.store || window.reduxStore;
    if (store && typeof store.getState === "function") return store;

    var candidateEls = [
      document.getElementById("root"),
      document.getElementById("app"),
      document.body
    ];
    for (var i = 0; i < candidateEls.length; i++) {
      var el = candidateEls[i];
      if (!el) continue;
      var reactKey = Object.keys(el).find(function (k) {
        return k.indexOf("__reactContainer") === 0 || k.indexOf("__reactFiber") === 0 || k.indexOf("__reactInternalInstance") === 0;
      });
      if (!reactKey) continue;
      var queue = [el[reactKey]];
      var seen = new Set();
      var steps = 0;
      while (queue.length && steps < 250) {
        steps++;
        var f = queue.shift();
        if (!f || seen.has(f)) continue;
        seen.add(f);
        var s = (f.memoizedProps && f.memoizedProps.store) ||
                (f.pendingProps && f.pendingProps.store) ||
                (f.stateNode && f.stateNode.store);
        if (s && typeof s.getState === "function") return s;
        if (f.child) queue.push(f.child);
        if (f.sibling) queue.push(f.sibling);
      }
    }
    return null;
  }

  function isHeadCategory(cat) {
    var c = String(cat || "").toLowerCase();
    return c.indexOf("大车车头") !== -1 || c.indexOf("大车-车头") !== -1 ||
           c.indexOf("đầu kéo lớn") !== -1 || c.indexOf("đầu kéo lớn") !== -1 ||
           c.indexOf("large tractor head") !== -1;
  }

  function isSpecialTrailerCategory(cat) {
    var c = String(cat || "").toLowerCase();
    return c.indexOf("异型拖挂车") !== -1 || c.indexOf("特种拖挂车") !== -1 ||
           c.indexOf("自行车拖挂") !== -1 ||
           c.indexOf("rơ móoc kết cấu đặc biệt") !== -1 || c.indexOf("rơ moóc kết cấu đặc biệt") !== -1 ||
           c.indexOf("rơ-moóc đặc biệt") !== -1 || c.indexOf("rơ móc đặc biệt") !== -1 ||
           c.indexOf("rơ moóc xe đạp") !== -1 || c.indexOf("rơ móoc xe đạp") !== -1 || c.indexOf("rơ móc xe đạp") !== -1 ||
           c.indexOf("special trailer") !== -1 || c.indexOf("bicycle trailer") !== -1;
  }

  function isDoorCategory(cat) {
    var c = String(cat || "").toLowerCase();
    return c.indexOf("车门") !== -1 || c.indexOf("cửa xe") !== -1 || c.indexOf("door") !== -1;
  }

  function eulerXYZToQuaternion(rx, ry, rz) {
    var c1 = Math.cos(rx / 2), s1 = Math.sin(rx / 2);
    var c2 = Math.cos(ry / 2), s2 = Math.sin(ry / 2);
    var c3 = Math.cos(rz / 2), s3 = Math.sin(rz / 2);
    return {
      x: s1 * c2 * c3 + c1 * s2 * s3,
      y: c1 * s2 * c3 - s1 * c2 * s3,
      z: c1 * c2 * s3 + s1 * s2 * c3,
      w: c1 * c2 * c3 - s1 * s2 * s3
    };
  }

  function computeSnappedTransform(movedCube, anchorCube, snapMode) {
    if (!movedCube || !anchorCube) return null;
    var ap = anchorCube.position;
    var ad = anchorCube.dimension;
    var ar = anchorCube.rotation || { x: 0, y: 0, z: 0 };
    var md = movedCube.dimension;
    if (!ap || !ad || !md) return null;
    if (!Number.isFinite(ap.x) || !Number.isFinite(ap.y) || !Number.isFinite(ap.z)) return null;
    if (!Number.isFinite(ad.z) || !Number.isFinite(md.z)) return null;

    var rx = Number.isFinite(ar.x) ? ar.x : 0;
    var ry = Number.isFinite(ar.y) ? ar.y : 0;
    var rz = Number.isFinite(ar.z) ? ar.z : 0;

    var cx = Math.cos(rx), sx = Math.sin(rx);
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var cz = Math.cos(rz), sz = Math.sin(rz);

    // Three.js lidarInstances uses Euler 'XYZ' (R = Rx * Ry * Rz):
    // local +Z is forward (dimension.z = length), local +Y is up (dimension.y = height)
    var fx = sy;
    var fy = -sx * cy;
    var fz = cx * cy;

    var ux = -cy * sz;
    var uy = cx * cz - sx * sy * sz;
    var uz = sx * cz + cx * sy * sz;

    // "behind": movedCube's front face flush behind anchorCube's back face: -(L_anchor + L_moved) / 2
    // "front-flush": headCube front-flush inside trailerCube front face: (L_trailer - L_head) / 2
    var forwardDist = snapMode === "behind"
      ? -(ad.z + md.z) / 2
      : (ad.z - md.z) / 2;
    var heightOffset = (Number.isFinite(md.y) && Number.isFinite(ad.y)) ? (md.y - ad.y) / 2 : 0;

    return {
      position: {
        x: ap.x + fx * forwardDist + ux * heightOffset,
        y: ap.y + fy * forwardDist + uy * heightOffset,
        z: ap.z + fz * forwardDist + uz * heightOffset
      },
      rotation: { x: rx, y: ry, z: rz },
      quaternion: eulerXYZToQuaternion(rx, ry, rz)
    };
  }

  function collectRelatedIds(li, selectedId) {
    var ids = [];
    function add(id) {
      if (!id || id === selectedId) return;
      if (ids.indexOf(id) === -1) ids.push(id);
    }

    if (typeof li.getAllRelatedIdsByShapeId === "function") {
      try {
        var list = li.getAllRelatedIdsByShapeId(selectedId);
        if (Array.isArray(list)) list.forEach(add);
      } catch (e) {}
    }

    function scanRelObj(rel) {
      if (!rel || typeof rel !== "object") return;
      if (Array.isArray(rel)) {
        rel.forEach(scanRelObj);
        return;
      }
      var from = rel.from || rel.fromId || rel.source || rel.sourceId;
      var to = rel.to || rel.toId || rel.target || rel.targetId;
      if (from === selectedId && to) add(to);
      else if (to === selectedId && from) add(from);
      else if (!from && !to) {
        Object.keys(rel).forEach(function (k) {
          if (rel[k] && typeof rel[k] === "object") scanRelObj(rel[k]);
        });
      }
    }

    if (li.relations) scanRelObj(li.relations);
    return ids;
  }

  function findSampleCube(li, id) {
    var entry = li.instancesTree && li.instancesTree[id];
    if (!entry || !entry.cubes) return null;
    var keys = Object.keys(entry.cubes);
    for (var i = 0; i < keys.length; i++) {
      var c = entry.cubes[keys[i]];
      if (c && !c.isEmpty) return c;
    }
    return null;
  }

  function showToast(msg, isError) {
    try {
      var existing = document.getElementById("__fc_snap_toast__");
      if (existing) existing.remove();
      var el = document.createElement("div");
      el.id = "__fc_snap_toast__";
      el.textContent = msg;
      el.style.cssText = [
        "position:fixed",
        "top:16px",
        "left:50%",
        "transform:translateX(-50%)",
        "z-index:2147483647",
        "padding:8px 14px",
        "border-radius:8px",
        "font-family:system-ui,sans-serif",
        "font-size:13px",
        "font-weight:600",
        "color:#f8fafc",
        "background:" + (isError ? "rgba(220,38,38,0.92)" : "rgba(15,23,42,0.92)"),
        "border:1px solid " + (isError ? "rgba(248,113,113,0.6)" : "rgba(125,211,252,0.45)"),
        "box-shadow:0 6px 20px rgba(0,0,0,0.35)",
        "pointer-events:none"
      ].join(";");
      document.body.appendChild(el);
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 2200);
    } catch (e) {}
  }

  function snapSelectedPair(allFrames) {
    var li = window.lidarInstances;
    if (!li || typeof li.updateCube !== "function" || !li.instancesTree) return;

    var store = findReduxStore();
    var lidarState = store && store.getState ? store.getState().lidar : null;
    var selectedId = lidarState && lidarState.selectedCube;
    if (!selectedId) {
      showToast("Chưa chọn box Đầu xe hoặc Thân xe!", true);
      return;
    }

    var partnerIds = collectRelatedIds(li, selectedId);
    if (!partnerIds.length) {
      showToast("Box đang chọn chưa có liên kết Đầu–Thân!", true);
      return;
    }

    var selSample = findSampleCube(li, selectedId);
    if (!selSample) return;

    var movedId = null;
    var anchorId = null;
    var snapMode = "front-flush";
    var selIsHead = isHeadCategory(selSample.category);
    var selIsSpecial = isSpecialTrailerCategory(selSample.category);

    for (var i = 0; i < partnerIds.length; i++) {
      var pid = partnerIds[i];
      var pSample = findSampleCube(li, pid);
      if (!pSample || isDoorCategory(pSample.category)) continue;
      var pIsHead = isHeadCategory(pSample.category);
      var pIsSpecial = isSpecialTrailerCategory(pSample.category);

      if (selIsSpecial && !pIsSpecial) {
        movedId = selectedId;
        anchorId = pid;
        snapMode = "behind";
        break;
      }
      if (!selIsSpecial && pIsSpecial) {
        movedId = pid;
        anchorId = selectedId;
        snapMode = "behind";
        break;
      }
      if (selIsHead && !pIsHead) {
        movedId = selectedId;
        anchorId = pid;
        snapMode = "front-flush";
        break;
      }
      if (!selIsHead && pIsHead) {
        movedId = pid;
        anchorId = selectedId;
        snapMode = "front-flush";
        break;
      }
    }

    if (!movedId || !anchorId) {
      showToast("Không tìm thấy cặp Đầu kéo lớn / Rơ-moóc đặc biệt hợp lệ!", true);
      return;
    }

    var movedCubes = (li.instancesTree[movedId] && li.instancesTree[movedId].cubes) || {};
    var anchorCubes = (li.instancesTree[anchorId] && li.instancesTree[anchorId].cubes) || {};

    var curFrame = typeof li._currentFrame === "number"
      ? li._currentFrame
      : (lidarState && typeof lidarState.currentFrame === "number" ? lidarState.currentFrame : 0);

    var targetFrames = allFrames
      ? Object.keys(movedCubes).map(Number).filter(function (n) { return Number.isFinite(n); }).sort(function (a, b) { return a - b; })
      : [curFrame];

    var updatedCount = 0;
    var movedSample = findSampleCube(li, movedId);
    var anchorSample = findSampleCube(li, anchorId);
    var movedNum = movedSample && movedSample.number;
    var anchorNum = anchorSample && anchorSample.number;

    for (var f = 0; f < targetFrames.length; f++) {
      var fn = targetFrames[f];
      var mc = movedCubes[fn];
      var ac = anchorCubes[fn];
      if (!mc || !ac || mc.isEmpty || ac.isEmpty) continue;
      var t = computeSnappedTransform(mc, ac, snapMode);
      if (!t) continue;
      var nextCube = Object.assign({}, mc, {
        position: t.position,
        rotation: t.rotation,
        quaternion: t.quaternion
      });
      li.updateCube(nextCube);
      updatedCount++;
    }

    if (updatedCount > 0) {
      if (snapMode === "behind") {
        showToast("Đã kéo khít Rơ-moóc #" + (movedNum != null ? movedNum : "") + " ra sau Xe #" + (anchorNum != null ? anchorNum : "") + " (" + updatedCount + " frame)");
      } else {
        showToast("Đã kéo khít Đầu #" + (movedNum != null ? movedNum : "") + " ↔ Thân #" + (anchorNum != null ? anchorNum : "") + " (" + updatedCount + " frame)");
      }
    } else {
      showToast("Không có frame nào đủ cả 2 xe liên kết để kéo khít!", true);
    }
  }

  function computeFitLengthLocal(cube, pointsArray, mode, options) {
    if (!cube || !cube.position || !cube.dimension || !pointsArray || pointsArray.length < 3) {
      return null;
    }
    var cp = cube.position;
    var cd = cube.dimension;
    var cr = cube.rotation || {};
    var cx = Number(cp.x) || 0;
    var cy = Number(cp.y) || 0;
    var cz = Number(cp.z) || 0;
    var dx = Number(cd.x) || 0;
    var dy = Number(cd.y) || 0;
    var dz = Number(cd.z) || 0;
    if (dx <= 0 || dy <= 0 || dz <= 0) return null;

    var rx = Number(cr.x) || 0;
    var ry = Number(cr.y) || 0;
    var rz = Number(cr.z) || 0;
    var cxr = Math.cos(rx), sxr = Math.sin(rx);
    var cyr = Math.cos(ry), syr = Math.sin(ry);
    var czr = Math.cos(rz), szr = Math.sin(rz);

    var rxx = cyr * czr;
    var rxy = cxr * szr + sxr * syr * czr;
    var rxz = sxr * szr - cxr * syr * czr;
    var uyx = -cyr * szr;
    var uyy = cxr * czr - sxr * syr * szr;
    var uyz = sxr * czr + cxr * syr * szr;
    var fzx = syr;
    var fzy = -sxr * cyr;
    var fzz = cxr * cyr;

    var isWidthMode = (mode === "slide-left" || mode === "slide-right");
    var isRawWidthMode = isWidthMode && Boolean(options && options.widthStrategy === "raw");
    var isTopMode = (mode === "slide-top");
    var isBottomMode = (mode === "slide-bottom");
    var isVerticalMode = (isTopMode || isBottomMode);
    var expandZ = (isWidthMode || isVerticalMode) ? 0 : 0.65;
    var expandX = isWidthMode ? 0.55 : 0;
    var minLocalY = isBottomMode ? (-(dy / 2) - 0.55) : (-(dy / 2) + 0.12);
    var maxLocalY = isTopMode ? ((dy / 2) + 0.55) : ((dy / 2) * (isBottomMode ? 0.85 : 0.98));
    var halfW = (dx / 2) * (isRawWidthMode ? 1 : ((isWidthMode || isVerticalMode) ? 0.94 : 0.96)) + expandX;
    var maxLocalZ = (dz / 2) * (isRawWidthMode ? 0.96 : ((isWidthMode || isVerticalMode) ? 0.95 : 1)) + expandZ;
    var maxRadius = Math.hypot(halfW, Math.max(dy / 2, Math.abs(minLocalY), maxLocalY), maxLocalZ) + 0.1;

    var axisList = [];
    var widthPoints = [];
    var verticalYs = [];
    var len = pointsArray.length - (pointsArray.length % 3);
    for (var i = 0; i < len; i += 3) {
      var px = pointsArray[i] - cx;
      if (px > maxRadius || px < -maxRadius) continue;
      var py = pointsArray[i + 1] - cy;
      if (py > maxRadius || py < -maxRadius) continue;
      var pz = pointsArray[i + 2] - cz;
      if (pz > maxRadius || pz < -maxRadius) continue;

      var lx = px * rxx + py * rxy + pz * rxz;
      if (lx > halfW || lx < -halfW) continue;
      var ly = px * uyx + py * uyy + pz * uyz;
      if (ly < minLocalY || ly > maxLocalY) continue;
      var lz = px * fzx + py * fzy + pz * fzz;
      if (lz > maxLocalZ || lz < -maxLocalZ) continue;
      if (isWidthMode && !isRawWidthMode) {
        widthPoints.push({ x: lx, yNorm: (ly + dy / 2) / dy, z: lz });
      } else if (isVerticalMode) {
        verticalYs.push(ly);
      } else {
        axisList.push(isRawWidthMode ? lx : lz);
      }
    }

    function pickClusteredWidthBounds(pts) {
      var m = pts.length;
      if (!m) return null;
      var sorted = pts.slice().sort(function (a, b) { return a.x - b.x; });
      var win = 0.08;
      var isDense = m >= 45;

      if (!isDense) {
        var loSparse = sorted[0].x;
        var hiSparse = sorted[m - 1].x;
        if (m >= 10 && (sorted[1].x - sorted[0].x) > 0.28) loSparse = sorted[1].x;
        if (m >= 10 && (sorted[m - 1].x - sorted[m - 2].x) > 0.28) hiSparse = sorted[m - 2].x;
        return { minVal: loSparse, maxVal: hiSparse };
      }

      var minCluster = 3;
      var lo = sorted[0].x;
      var hi = sorted[m - 1].x;
      var foundLo = false;
      var foundHi = false;

      for (var a = 0; a < m; a++) {
        var endIdx = a + minCluster - 1;
        if (endIdx < m && (sorted[endIdx].x - sorted[a].x) <= win) {
          var minZLo = sorted[a].z;
          var maxZLo = sorted[a].z;
          for (var za = a; za < m && (sorted[za].x - sorted[a].x) <= win; za++) {
            if (sorted[za].z < minZLo) minZLo = sorted[za].z;
            if (sorted[za].z > maxZLo) maxZLo = sorted[za].z;
          }
          if ((maxZLo - minZLo) >= 0.20) {
            lo = sorted[a].x;
            foundLo = true;
            break;
          }
        }
      }
      if (!foundLo) {
        for (var a2 = 0; a2 < m; a2++) {
          var endIdx2 = a2 + minCluster - 1;
          if (endIdx2 < m && (sorted[endIdx2].x - sorted[a2].x) <= win) {
            lo = sorted[a2].x;
            break;
          }
        }
      }

      for (var b = m - 1; b >= 0; b--) {
        var startIdx = b - (minCluster - 1);
        if (startIdx >= 0 && (sorted[b].x - sorted[startIdx].x) <= win) {
          var minZHi = sorted[b].z;
          var maxZHi = sorted[b].z;
          for (var zb = b; zb >= 0 && (sorted[b].x - sorted[zb].x) <= win; zb--) {
            if (sorted[zb].z < minZHi) minZHi = sorted[zb].z;
            if (sorted[zb].z > maxZHi) maxZHi = sorted[zb].z;
          }
          if ((maxZHi - minZHi) >= 0.20) {
            hi = sorted[b].x;
            foundHi = true;
            break;
          }
        }
      }
      if (!foundHi) {
        for (var b2 = m - 1; b2 >= 0; b2--) {
          var startIdx2 = b2 - (minCluster - 1);
          if (startIdx2 >= 0 && (sorted[b2].x - sorted[startIdx2].x) <= win) {
            hi = sorted[b2].x;
            break;
          }
        }
      }
      return { minVal: lo, maxVal: hi };
    }

    function pickRoofTopY(ys) {
      var m = ys.length;
      if (!m) return null;
      ys.sort(function (a, b) { return b - a; });
      if (m < 25) {
        if (m >= 12 && (ys[0] - ys[1]) > 0.25) return ys[1];
        return ys[0];
      }
      var win = 0.08;
      for (var i = 0; i < m - 2; i++) {
        if ((ys[i] - ys[i + 2]) <= win) {
          if (i > 0 && (ys[0] - ys[i]) <= 0.14) return ys[0];
          return ys[i];
        }
      }
      return (ys[0] - ys[1]) > 0.14 ? ys[1] : ys[0];
    }

    function pickWheelBottomY(ys) {
      var m = ys.length;
      if (!m) return null;
      ys.sort(function (a, b) { return a - b; });
      if (m < 25) {
        if (m >= 12 && (ys[1] - ys[0]) > 0.25) return ys[1];
        return ys[0];
      }
      var win = 0.08;
      for (var i = 0; i < m - 2; i++) {
        if ((ys[i + 2] - ys[i]) <= win) {
          if (i > 0 && (ys[i] - ys[0]) <= 0.12) return ys[0];
          return ys[i];
        }
      }
      return (ys[1] - ys[0]) > 0.12 ? ys[1] : ys[0];
    }

    var isSlideMode = (mode === "slide-front" || mode === "slide-back" || isWidthMode || isVerticalMode);
    var n = (isWidthMode && !isRawWidthMode) ? widthPoints.length : (isVerticalMode ? verticalYs.length : axisList.length);
    if (n < (isSlideMode ? 1 : 5)) return null;

    var minVal;
    var maxVal;
    if (isWidthMode && !isRawWidthMode) {
      var lowerPts = [];
      var midPts = [];
      for (var wi = 0; wi < widthPoints.length; wi++) {
        var wp = widthPoints[wi];
        if (wp.yNorm >= 0.12 && wp.yNorm <= 0.52) lowerPts.push(wp);
        if (wp.yNorm >= 0.14 && wp.yNorm <= 0.85) midPts.push(wp);
      }
      var pool = lowerPts.length >= 45
        ? lowerPts
        : (midPts.length >= 3 ? midPts : widthPoints);
      var picked = pickClusteredWidthBounds(pool);
      if (!picked) return null;
      minVal = picked.minVal;
      maxVal = picked.maxVal;
    } else if (isTopMode) {
      maxVal = pickRoofTopY(verticalYs);
      if (maxVal == null) return null;
      minVal = maxVal;
    } else if (isBottomMode) {
      minVal = pickWheelBottomY(verticalYs);
      if (minVal == null) return null;
      maxVal = minVal;
    } else {
      axisList.sort(function (a, b) { return a - b; });
      var trim = (!isSlideMode && n >= 20) ? Math.max(1, Math.floor(n * 0.01)) : 0;
      minVal = axisList[trim];
      maxVal = axisList[n - 1 - trim];
    }
    if (maxVal < minVal) return null;

    var padding = 0.004;
    var newLength = dz;
    var offsetZ = 0;
    var offsetX = 0;
    var offsetY = 0;
    if (mode === "slide-front") {
      offsetZ = maxVal + (padding / 2) - (dz / 2);
    } else if (mode === "slide-back") {
      offsetZ = minVal - (padding / 2) + (dz / 2);
    } else if (mode === "slide-right") {
      offsetX = maxVal + (padding / 2) - (dx / 2);
    } else if (mode === "slide-left") {
      offsetX = minVal - (padding / 2) + (dx / 2);
    } else if (mode === "slide-top") {
      offsetY = maxVal + (padding / 2) - (dy / 2);
    } else if (mode === "slide-bottom") {
      offsetY = minVal - (padding / 2) + (dy / 2);
    } else {
      newLength = Math.max(0.4, (maxVal - minVal) + padding);
      offsetZ = (minVal + maxVal) / 2;
    }

    return {
      position: {
        x: cx + fzx * offsetZ + rxx * offsetX + uyx * offsetY,
        y: cy + fzy * offsetZ + rxy * offsetX + uyy * offsetY,
        z: cz + fzz * offsetZ + rxz * offsetX + uyz * offsetY
      },
      dimension: { x: dx, y: dy, z: newLength },
      pointCount: n
    };
  }

  var lastMouseX = -1;
  var lastMouseY = -1;

  window.addEventListener("mousemove", function (ev) {
    lastMouseX = ev.clientX;
    lastMouseY = ev.clientY;
  }, { passive: true, capture: true });

  function normalizeHotkey(raw, fallback) {
    var s = String(raw == null ? "" : raw).trim().toLowerCase();
    return s || fallback;
  }

  function matchesHotkey(ev, configured) {
    var c = normalizeHotkey(configured, "");
    if (!c) return false;
    var k = normalizeHotkey(ev && ev.key, "");
    if (k && k === c) return true;
    if (c.length === 1 && c >= "a" && c <= "z") {
      return String((ev && ev.code) || "") === "Key" + c.toUpperCase();
    }
    return false;
  }

  function detectHoveredView() {
    if (lastMouseX < 0 || lastMouseY < 0) return "SIDE";
    var all = document.querySelectorAll("div, span, button, label");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.children.length > 0) continue;
      var txt = (el.textContent || "").trim().toUpperCase();
      if (txt !== "FRONT" && txt !== "SIDE" && txt !== "TOP") continue;
      var box = el.parentElement;
      for (var up = 0; up < 3 && box; up++) {
        var r = box.getBoundingClientRect();
        if (r.width >= 90 && r.height >= 90 && r.width < window.innerWidth * 0.85) {
          if (lastMouseX >= r.left && lastMouseX <= r.right && lastMouseY >= r.top && lastMouseY <= r.bottom) {
            return txt;
          }
          break;
        }
        box = box.parentElement;
      }
    }
    return "SIDE";
  }

  var lastMKeyState = { selId: null, frame: null, mode: null };

  function fitSelectedCubeLength(direction, forceBottom) {
    var li = window.lidarInstances;
    if (!li || !li.instancesTree || typeof li.updateCube !== "function") {
      showToast("Không tìm thấy lidarInstances!", true);
      return;
    }

    var pcPos = li.pointCloudData && li.pointCloudData.geometry && li.pointCloudData.geometry.attributes && li.pointCloudData.geometry.attributes.position;
    if (!pcPos || !pcPos.array || pcPos.array.length < 3) {
      showToast("Không đọc được điểm ảnh PointCloud!", true);
      return;
    }

    var store = findReduxStore();
    var lidarState = store && store.getState ? store.getState().lidar : null;
    var selId = lidarState && lidarState.selectedCube;
    if (!selId) {
      showToast("Hãy chọn 1 xe trước khi kéo sát!", true);
      return;
    }

    var curFrame = li._currentFrame;
    var cubesMap = li.instancesTree[selId] && li.instancesTree[selId].cubes;
    var cube = cubesMap && cubesMap[curFrame];
    if (!cube || cube.isEmpty) {
      showToast("Xe đang chọn không có box ở frame hiện tại!", true);
      return;
    }

    var hoveredView = detectHoveredView();
    var viewGroup = hoveredView === "FRONT" ? "FRONT" : "SIDE";
    var isFrontOrLeft = direction === "front";

    var mode;
    var toastLabel;
    if (direction === "vertical") {
      var useBottom = Boolean(forceBottom) || (
        lastMKeyState.selId === selId &&
        lastMKeyState.frame === curFrame &&
        lastMKeyState.mode === "slide-top"
      );
      mode = useBottom ? "slide-bottom" : "slide-top";
      lastMKeyState = { selId: selId, frame: curFrame, mode: mode };
      toastLabel = useBottom ? "[BOTTOM] Đã kéo sát bánh xe #" : "[TOP] Đã kéo sát nóc xe #";
    } else if (viewGroup === "FRONT") {
      mode = isFrontOrLeft ? "slide-left" : "slide-right";
      toastLabel = isFrontOrLeft ? "[FRONT] Đã kéo sát mép Trái #" : "[FRONT] Đã kéo sát mép Phải #";
    } else {
      mode = isFrontOrLeft ? "slide-front" : "slide-back";
      toastLabel = isFrontOrLeft ? "[SIDE] Đã kéo sát Đầu xe #" : "[SIDE] Đã kéo sát Đuôi xe #";
    }

    var nbMode = getNbSnapMode();
    var modeTag = (viewGroup === "FRONT" && direction !== "vertical")
      ? (nbMode === "raw" ? "[Đời đầu] " : "[Lọc nhiễu] ")
      : "";
    var res = computeFitLengthLocal(cube, pcPos.array, mode, { widthStrategy: nbMode });
    if (!res) {
      showToast("Không đủ điểm ảnh trong vùng xe để kéo sát!", true);
      return;
    }

    var nextCube = Object.assign({}, cube, {
      position: res.position
    });
    li.updateCube(nextCube);
    showToast(modeTag + toastLabel + (cube.number != null ? cube.number : selId) + " (" + res.pointCount + " điểm)");
  }

  var NB_MODE_STORAGE_KEY = "fc_nb_snap_mode";
  var nbPopupHideTimer = null;
  var nbPopupRemoveTimer = null;

  function getNbSnapMode() {
    try {
      return window.localStorage && window.localStorage.getItem(NB_MODE_STORAGE_KEY) === "raw" ? "raw" : "smart";
    } catch {
      return "smart";
    }
  }

  function applyNbPopupVisualState(popup, mode) {
    var slider = popup.querySelector("#__fc_nb_mode_slider__");
    var smartBtn = popup.querySelector('[data-mode="smart"]');
    var rawBtn = popup.querySelector('[data-mode="raw"]');
    var isRaw = mode === "raw";

    if (slider) {
      slider.style.transform = isRaw ? "translateX(calc(100% + 4px))" : "translateX(0)";
      slider.style.background = isRaw
        ? "linear-gradient(135deg, rgba(251,191,36,0.24), rgba(245,158,11,0.16))"
        : "linear-gradient(135deg, rgba(56,189,248,0.24), rgba(54,243,173,0.16))";
      slider.style.border = isRaw
        ? "1px solid rgba(251,191,36,0.62)"
        : "1px solid rgba(56,189,248,0.58)";
      slider.style.boxShadow = isRaw
        ? "0 4px 16px rgba(245,158,11,0.18)"
        : "0 4px 16px rgba(56,189,248,0.18)";
    }

    if (smartBtn) {
      smartBtn.style.color = !isRaw ? "#f8fafc" : "#94a3b8";
      smartBtn.style.opacity = !isRaw ? "1" : "0.72";
    }
    if (rawBtn) {
      rawBtn.style.color = isRaw ? "#fef3c7" : "#94a3b8";
      rawBtn.style.opacity = isRaw ? "1" : "0.72";
    }
  }

  function showNbModePopup(nextMode, prevMode) {
    try {
      if (nbPopupHideTimer) { clearTimeout(nbPopupHideTimer); nbPopupHideTimer = null; }
      if (nbPopupRemoveTimer) { clearTimeout(nbPopupRemoveTimer); nbPopupRemoveTimer = null; }

      var popup = document.getElementById("__fc_nb_mode_popup__");
      var isNew = !popup;

      if (isNew) {
        popup = document.createElement("div");
        popup.id = "__fc_nb_mode_popup__";
        popup.style.cssText = [
          "position:fixed",
          "bottom:24px",
          "left:50%",
          "transform:translate(-50%, 14px)",
          "opacity:0",
          "z-index:2147483647",
          "width:388px",
          "max-width:calc(100vw - 32px)",
          "padding:7px",
          "border-radius:14px",
          "background:rgba(15,23,42,0.92)",
          "backdrop-filter:blur(12px)",
          "-webkit-backdrop-filter:blur(12px)",
          "border:1px solid rgba(148,163,184,0.24)",
          "box-shadow:0 14px 34px rgba(0,0,0,0.48)",
          "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
          "pointer-events:none",
          "transition:opacity 220ms ease, transform 250ms cubic-bezier(0.22, 1, 0.36, 1)"
        ].join(";");

        var track = document.createElement("div");
        track.style.cssText = [
          "position:relative",
          "display:grid",
          "grid-template-columns:1fr 1fr",
          "gap:4px",
          "padding:3px",
          "border-radius:11px",
          "background:rgba(2,6,23,0.55)"
        ].join(";");

        var slider = document.createElement("div");
        slider.id = "__fc_nb_mode_slider__";
        slider.style.cssText = [
          "position:absolute",
          "top:3px",
          "bottom:3px",
          "left:3px",
          "width:calc(50% - 5px)",
          "border-radius:9px",
          "box-sizing:border-box",
          "transition:transform 260ms cubic-bezier(0.22, 1, 0.36, 1), background 240ms ease, border-color 240ms ease, box-shadow 240ms ease"
        ].join(";");
        track.appendChild(slider);

        var items = [
          { mode: "smart", title: "Ô tô · Lọc nhiễu", sub: "Bỏ qua gương & điểm lẻ" },
          { mode: "raw", title: "Xe đạp · Đời đầu", sub: "Sát điểm ngoài cùng" }
        ];
        for (var i = 0; i < items.length; i++) {
          var item = items[i];
          var cell = document.createElement("div");
          cell.setAttribute("data-mode", item.mode);
          cell.style.cssText = [
            "position:relative",
            "z-index:1",
            "display:flex",
            "flex-direction:column",
            "align-items:center",
            "justify-content:center",
            "text-align:center",
            "padding:8px 10px",
            "border-radius:9px",
            "transition:color 220ms ease, opacity 220ms ease"
          ].join(";");

          var titleEl = document.createElement("div");
          titleEl.textContent = item.title;
          titleEl.style.cssText = "font-size:12.5px;font-weight:700;line-height:1.25;letter-spacing:0.1px;";

          var subEl = document.createElement("div");
          subEl.textContent = item.sub;
          subEl.style.cssText = "font-size:10.5px;font-weight:500;opacity:0.78;margin-top:2px;line-height:1.2;";

          cell.appendChild(titleEl);
          cell.appendChild(subEl);
          track.appendChild(cell);
        }

        var footer = document.createElement("div");
        footer.style.cssText = [
          "display:flex",
          "align-items:center",
          "justify-content:center",
          "gap:6px",
          "padding:6px 6px 2px",
          "font-size:11px",
          "color:#94a3b8"
        ].join(";");

        var kbdStyle = "display:inline-block;padding:1px 6px;border-radius:5px;background:rgba(148,163,184,0.16);border:1px solid rgba(148,163,184,0.28);color:#e2e8f0;font-size:10px;font-weight:700;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;";
        footer.innerHTML = '<span>Chế độ N / B</span><span>·</span><span style="' + kbdStyle + '">Shift</span><span>+</span><span style="' + kbdStyle + '">`</span><span>để chuyển</span>';

        popup.appendChild(track);
        popup.appendChild(footer);
        document.body.appendChild(popup);

        // Start slider at previous mode so user sees a smooth slide animation to nextMode
        applyNbPopupVisualState(popup, prevMode || nextMode);
        void popup.offsetWidth;
        requestAnimationFrame(function () {
          popup.style.opacity = "1";
          popup.style.transform = "translate(-50%, 0)";
          applyNbPopupVisualState(popup, nextMode);
        });
      } else {
        popup.style.opacity = "1";
        popup.style.transform = "translate(-50%, 0)";
        applyNbPopupVisualState(popup, nextMode);
      }

      nbPopupHideTimer = setTimeout(function () {
        if (!popup || !popup.parentNode) return;
        popup.style.opacity = "0";
        popup.style.transform = "translate(-50%, 10px)";
        nbPopupRemoveTimer = setTimeout(function () {
          if (popup && popup.parentNode) popup.parentNode.removeChild(popup);
        }, 250);
      }, 1900);
    } catch (e) {}
  }

  function toggleNbSnapMode() {
    var prev = getNbSnapMode();
    var next = prev === "raw" ? "smart" : "raw";
    try {
      if (window.localStorage) window.localStorage.setItem(NB_MODE_STORAGE_KEY, next);
    } catch {}
    showNbModePopup(next, prev);
    return next;
  }

  window.addEventListener("keydown", function (ev) {
    if (!ev || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (isEditableTarget(ev.target)) return;

    var ds = document.documentElement ? document.documentElement.dataset : null;
    var isToggleNbMode = Boolean(ev.shiftKey) && (ev.code === "Backquote" || ev.key === "~" || ev.key === "`");
    var snapFrontKey = normalizeHotkey(ds && ds.fcSnapFrontKey, "b");
    var snapBackKey = normalizeHotkey(ds && ds.fcSnapBackKey, "n");
    var isG = ev.code === "KeyG";
    var isM = ev.code === "KeyM" || String(ev.key || "").toLowerCase() === "m";
    var isSnapFront = !isToggleNbMode && !isG && !isM && matchesHotkey(ev, snapFrontKey);
    var isSnapBack = !isToggleNbMode && !isG && !isM && !isSnapFront && matchesHotkey(ev, snapBackKey);
    if (!isToggleNbMode && !isG && !isM && !isSnapFront && !isSnapBack) return;
    if (!window.lidarInstances) return;

    if (!ds || ds.fcLicensed !== "1") {
      showToast("Chưa kích hoạt bản quyền! Mở Side Panel để kích hoạt.", true);
      return;
    }

    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    if (isToggleNbMode) {
      toggleNbSnapMode();
    } else if (isG) {
      snapSelectedPair(!!ev.shiftKey);
    } else if (isM) {
      fitSelectedCubeLength("vertical", !!ev.shiftKey);
    } else if (isSnapFront) {
      fitSelectedCubeLength("front");
    } else {
      fitSelectedCubeLength("back");
    }
  }, true);
})();
