/**
 * Pure relation compatibility & frame range formatting helpers.
 * Dual-env: attaches globalThis.__FC_CORE_REL__ in browser; module.exports in Node.
 */
(function () {
  "use strict";

  function parseRelationObject(text) {
    if (text == null) return null;
    var cleaned = String(text).replace(/\s*\([23]d\)$/i, "").trim();
    var lastSpaceIdx = cleaned.lastIndexOf(" ");
    if (lastSpaceIdx === -1) {
      return { categoryName: "", id: cleaned };
    }
    var categoryName = cleaned.substring(0, lastSpaceIdx).trim();
    var id = cleaned.substring(lastSpaceIdx + 1).trim();
    return { categoryName: categoryName, id: id };
  }

  function isRelationHead(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("đầu kéo lớn") !== -1 || c.indexOf("đầu kéo lớn") !== -1 || c.indexOf("dau keo lon") !== -1 || c.indexOf("大车车头") !== -1 || c.indexOf("大车-车头") !== -1 || c.indexOf("large tractor head") !== -1;
  }

  function isRelationTrailer(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("挂车") !== -1 || c.indexOf("rơ moóc") !== -1 || c.indexOf("rơ moóc") !== -1 || c.indexOf("ro mooc") !== -1 || c.indexOf("rơ móc") !== -1 || c.indexOf("trailer") !== -1 ||
           c.indexOf("集装箱") !== -1 || c.indexOf("container") !== -1 || c.indexOf("thùng container") !== -1 || c.indexOf("thung container") !== -1 ||
           c.indexOf("卡车-挂车") !== -1 || c.indexOf("货车-挂车") !== -1 || c.indexOf("油罐车-挂车") !== -1 ||
           c.indexOf("挂车车头") !== -1 || c.indexOf("đầu xe rơ moóc") !== -1 || c.indexOf("đầu xe rơ moóc") !== -1 || c.indexOf("dau xe ro mooc") !== -1 ||
           c.indexOf("挂车车尾") !== -1 || c.indexOf("đuôi xe rơ moóc") !== -1 || c.indexOf("đuôi xe rơ moóc") !== -1 || c.indexOf("duoi xe ro mooc") !== -1 ||
           c.indexOf("卡车") !== -1 || c.indexOf("xe tải") !== -1 || c.indexOf("xe tai") !== -1 || c.indexOf("truck") !== -1 ||
           c.indexOf("货车") !== -1 || c.indexOf("xe chở hàng") !== -1 || c.indexOf("xe cho hang") !== -1 || c.indexOf("cargo") !== -1 ||
           c.indexOf("油罐车") !== -1 || c.indexOf("xe bồn") !== -1 || c.indexOf("xe bon") !== -1 || c.indexOf("tanker") !== -1 ||
           c.indexOf("摩托车拖挂") !== -1 || c.indexOf("自行车拖挂") !== -1;
  }

  function isRelationSpecialTrailer(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("异型拖挂车") !== -1 || c.indexOf("特种拖挂车") !== -1 ||
           c.indexOf("rơ móoc kết cấu đặc biệt") !== -1 || c.indexOf("rơ moóc kết cấu đặc biệt") !== -1 ||
           c.indexOf("rơ-moóc đặc biệt") !== -1 || c.indexOf("rơ móc đặc biệt") !== -1 ||
           c.indexOf("rơ moóc đặc biệt") !== -1 || c.indexOf("ro mooc dac biet") !== -1 ||
           c.indexOf("special trailer") !== -1;
  }

  function isLargeTractorHead(category) {
    return isRelationHead(category);
  }

  function isOtherVehicle(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("loại xe khác") !== -1 || c.indexOf("loai xe khac") !== -1 || c.indexOf("xe khác") !== -1 || c.indexOf("xe khac") !== -1 || c.indexOf("其他车辆") !== -1 || c.indexOf("其他") !== -1;
  }

  function isRelationCandidate(category) {
    if (!category) return false;
    return isRelationHead(category) || isRelationTrailer(category);
  }

  function isSedanCategory(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("轿车") !== -1 || c.indexOf("小汽车") !== -1 || c.indexOf("sedan") !== -1 || c.indexOf("ô tô/sedan") !== -1 || c.indexOf("o to/sedan") !== -1;
  }

  function isSuvCategory(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("suv") !== -1 || c.indexOf("xe gầm cao") !== -1 || c.indexOf("xe gam cao") !== -1;
  }

  function isCargoTruckCategory(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("货车") !== -1 || c.indexOf("xe chở hàng") !== -1 || c.indexOf("xe cho hang") !== -1 || c.indexOf("cargo") !== -1;
  }

  function isContainerTrailerCategory(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("货车-挂车") !== -1 || c.indexOf("卡车-挂车") !== -1 || c.indexOf("油罐车-挂车") !== -1 ||
           c.indexOf("thùng container") !== -1 || c.indexOf("thung container") !== -1 || c.indexOf("container") !== -1 || c.indexOf("集装箱") !== -1 ||
           c.indexOf("rơ moóc") !== -1 || c.indexOf("rơ moóc") !== -1 || c.indexOf("ro mooc") !== -1 || c.indexOf("rơ móc") !== -1 || c.indexOf("挂车") !== -1;
  }

  function isDoorCategory(category) {
    if (!category) return false;
    var c = String(category).toLowerCase();
    return c.indexOf("车门") !== -1 || c.indexOf("门") !== -1 || c.indexOf("cửa xe") !== -1 || c.indexOf("cua xe") !== -1 || c.indexOf("door") !== -1;
  }

  function checkRelationCompatibility(fromCategory, toCategory, fromLength, toLength) {
    var fromCat = String(fromCategory || "").trim();
    var toCat = String(toCategory || "").trim();

    // Special door, other vehicle & special trailer helper (Rơ-moóc đặc biệt tự động tương thích với tất cả các loại xe)
    var isSpecialCategory = function(cat) {
      var c = cat.toLowerCase();
      return c.indexOf("车门") !== -1 || c.indexOf("cửa xe") !== -1 || c.indexOf("cua xe") !== -1 || c.indexOf("door") !== -1 ||
             c.indexOf("其他车辆") !== -1 || c.indexOf("loại xe khác") !== -1 || c.indexOf("loai xe khac") !== -1 || c.indexOf("xe khác") !== -1 || c.indexOf("xe khac") !== -1 ||
             c.indexOf("异型拖挂车") !== -1 || c.indexOf("特种拖挂车") !== -1 || c.indexOf("rơ-moóc đặc biệt") !== -1 || c.indexOf("ro-mooc dac biet") !== -1 || c.indexOf("rơ móc đặc biệt") !== -1 || c.indexOf("ro moc dac biet") !== -1;
    };

    if (isSpecialCategory(fromCat) || isSpecialCategory(toCat)) {
      return { compatible: true, code: "OK", reason: "Khớp: Tự động tương thích với Cửa xe, Rơ-moóc đặc biệt hoặc Loại xe khác." };
    }

    var fromIsHead = isRelationHead(fromCat);
    var toIsHead = isRelationHead(toCat);
    var fromIsTrailer = isRelationTrailer(fromCat);
    var toIsTrailer = isRelationTrailer(toCat);

    // Xác định ai là Đầu xe (Head), ai là Thân xe (Trailer/Body)
    var headCat = fromIsHead ? fromCat : (toIsHead ? toCat : fromCat);
    var trailerCat = fromIsHead ? toCat : (toIsHead ? fromCat : toCat);
    var headLen = fromIsHead ? fromLength : (toIsHead ? toLength : fromLength);

    // 1. Kiểm tra Đầu xe chở hàng (货车) nhưng dài >= 6m -> Phải là Xe rơ-moóc / Đầu kéo, không phải xe chở hàng
    if (isCargoTruckCategory(headCat) && headLen != null && headLen >= 6.0) {
      return {
        compatible: false,
        code: "MISMATCH_CATEGORY_HEAD_TOO_LONG",
        reason: "Lỗi danh mục: Đầu xe chở hàng (货车) có chiều dài L = " + headLen + "m (≥ 6m). Chiều dài này là Rơ-moóc / Đầu kéo, không phải xe chở hàng!"
      };
    }

    // 2. Kiểm tra Xe rơ-moóc với thùng container (货车-挂车) mà đầu xe < 5m -> Báo lỗi danh mục
    var isContainerPair = (fromIsHead || toIsHead) && isContainerTrailerCategory(trailerCat);
    if (isContainerPair && headLen != null && headLen < 5.0) {
      return {
        compatible: false,
        code: "MISMATCH_CATEGORY_HEAD_TOO_SHORT",
        reason: "Lỗi danh mục: Xe rơ-moóc với thùng container nhưng đầu xe có chiều dài L = " + headLen + "m (< 5m)!"
      };
    }

    if (fromIsHead && (toIsTrailer || !toIsHead)) {
      return { compatible: true, code: "OK", reason: "Khớp: Xe đầu kéo lớn liên kết với Thân xe." };
    }
    if (toIsHead && (fromIsTrailer || !fromIsHead)) {
      return { compatible: true, code: "OK", reason: "Khớp: Thân xe liên kết với Xe đầu kéo lớn." };
    }

    if (!fromIsHead && toIsTrailer) {
      return { compatible: false, code: "MISMATCH_HEAD", reason: "Lỗi: Đầu xe không phải là 'Xe đầu kéo lớn' (大车车头)." };
    }
    if (fromIsHead && !toIsTrailer) {
      return { compatible: false, code: "MISMATCH_BODY", reason: "Lỗi: Thân xe không phải là 'Rơ-moóc / Thân xe' (挂车)." };
    }

    return { compatible: false, code: "MISMATCH_BOTH", reason: "Lỗi: Mối quan hệ liên kết không hợp lệ." };
  }

  function formatFrameRanges(frames) {
    if (!frames || !frames.length) return "";
    var sorted = frames.slice().sort(function(a, b) { return a - b; });
    var ranges = [];
    var start = sorted[0];
    var prev = start;

    for (var i = 1; i < sorted.length; i++) {
      var curr = sorted[i];
      if (curr === prev + 1) {
        prev = curr;
      } else {
        if (start === prev) {
          ranges.push(String(start));
        } else {
          ranges.push(start + "-" + prev);
        }
        start = curr;
        prev = curr;
      }
    }
    if (start === prev) {
      ranges.push(String(start));
    } else {
      ranges.push(start + "-" + prev);
    }
    return ranges.join(", ");
  }

  function buildRelationMismatchMessage(fromId, toId, allMismatches) {
    if (!allMismatches || !allMismatches.length) return "";
    var mismatchFramesStr = allMismatches.join(" ");
    return "• " + fromId + " - " + toId + ": " + mismatchFramesStr + "<br/>" +
           "  (Đầu xe - Thân xe: Không khớp thuộc tính với nhau ở các frames " + mismatchFramesStr + ")<br/>";
  }

  function buildRelationMismatchComment(fromId, toId, allMismatches) {
    if (!allMismatches || !allMismatches.length) return "";
    var mismatchFramesStr = allMismatches.join(" ");
    return fromId + " - " + toId + ": " + mismatchFramesStr + " (Đầu xe - Thân xe không khớp thuộc tính với nhau ở các frames " + mismatchFramesStr + ").";
  }

  /**
   * Computes new 3D position & rotation for a Head cube so its front face sits flush
   * with the front face of the Trailer cube (Three.js lidarInstances: +Z forward, +Y up, Euler XYZ).
   * @param {object} headCube
   * @param {object} trailerCube
   * @returns {{ position: { x: number, y: number, z: number }, rotation: { x: number, y: number, z: number } } | null}
   */
  function computeSnappedHeadTransform(headCube, trailerCube, snapMode) {
    if (!headCube || !trailerCube) return null;
    var tp = trailerCube.position;
    var td = trailerCube.dimension;
    var tr = trailerCube.rotation || { x: 0, y: 0, z: 0 };
    var hd = headCube.dimension;
    if (!tp || !td || !hd) return null;
    if (
      !Number.isFinite(tp.x) || !Number.isFinite(tp.y) || !Number.isFinite(tp.z) ||
      !Number.isFinite(td.z) || !Number.isFinite(hd.z)
    ) {
      return null;
    }

    var rx = Number.isFinite(tr.x) ? tr.x : 0;
    var ry = Number.isFinite(tr.y) ? tr.y : 0;
    var rz = Number.isFinite(tr.z) ? tr.z : 0;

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

    var forwardDist = snapMode === "behind"
      ? -(td.z + hd.z) / 2
      : (td.z - hd.z) / 2;
    var heightOffset = (Number.isFinite(hd.y) && Number.isFinite(td.y))
      ? (hd.y - td.y) / 2
      : 0;

    return {
      position: {
        x: tp.x + fx * forwardDist + ux * heightOffset,
        y: tp.y + fy * forwardDist + uy * heightOffset,
        z: tp.z + fz * forwardDist + uz * heightOffset
      },
      rotation: { x: rx, y: ry, z: rz }
    };
  }

  /**
   * Computes a horizontally fitted (length L along local Z) box transform from 3D point cloud data.
   * Keeps width (dimension.x), height (dimension.y), ground elevation, and rotation unchanged.
   * @param {object} cube - { position, dimension, rotation }
   * @param {Float32Array|Array<number>} pointsArray - Flat [x0,y0,z0, ...] point cloud array
   * @param {"fit-both"|"slide-front"} [mode="fit-both"]
   * @param {{ widthStrategy?: "smart"|"raw" }} [options]
   * @returns {{ position: object, dimension: object, pointCount: number } | null}
   */
  function computeFitLengthTransform(cube, pointsArray, mode, options) {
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

    // Euler XYZ rotation matrix columns: right (R), up (U), forward (F)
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
      // Slide modes use exact outermost points (no trim) so zero points are cut off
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
      dimension: {
        x: dx,
        y: dy,
        z: newLength
      },
      pointCount: n
    };
  }

  var api = {
    parseRelationObject: parseRelationObject,
    isRelationHead: isRelationHead,
    isRelationTrailer: isRelationTrailer,
    isRelationSpecialTrailer: isRelationSpecialTrailer,
    isLargeTractorHead: isLargeTractorHead,
    isOtherVehicle: isOtherVehicle,
    isRelationCandidate: isRelationCandidate,
    isSedanCategory: isSedanCategory,
    isSuvCategory: isSuvCategory,
    isCargoTruckCategory: isCargoTruckCategory,
    isContainerTrailerCategory: isContainerTrailerCategory,
    isDoorCategory: isDoorCategory,
    checkRelationCompatibility: checkRelationCompatibility,
    formatFrameRanges: formatFrameRanges,
    buildRelationMismatchMessage: buildRelationMismatchMessage,
    buildRelationMismatchComment: buildRelationMismatchComment,
    computeSnappedHeadTransform: computeSnappedHeadTransform,
    computeFitLengthTransform: computeFitLengthTransform
  };

  if (typeof globalThis !== "undefined") {
    globalThis.__FC_CORE_REL__ = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
