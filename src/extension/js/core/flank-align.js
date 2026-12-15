/**
 * TOP-view flank align: yaw the box onto the straight side wall, then shift
 * that face flush with the lower body (same height band as the FRONT snap).
 * One keypress applies the full correction. A second press on an already
 * straight, flush box returns unchanged (no creep).
 */
(function () {
  "use strict";

  function computeTopFlankAlignTransform(cube, pointsArray, preferredSide, options) {
    if (!cube || !cube.position || !cube.dimension || !pointsArray || pointsArray.length < 9) {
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
    if (!(dx > 0) || !(dy > 0) || !(dz > 0)) return null;

    var rx = Number(cr.x) || 0;
    var ry = Number(cr.y) || 0;
    var rz = Number(cr.z) || 0;
    var side = preferredSide === -1 ? -1 : 1;
    var isRaw = Boolean(options && options.widthStrategy === "raw");

    function buildAxes(angY) {
      var cxr = Math.cos(rx), sxr = Math.sin(rx);
      var cyr = Math.cos(angY), syr = Math.sin(angY);
      var czr = Math.cos(rz), szr = Math.sin(rz);
      return {
        rxx: cyr * czr,
        rxy: cxr * szr + sxr * syr * czr,
        rxz: sxr * szr - cxr * syr * czr,
        uyx: -cyr * szr,
        uyy: cxr * czr - sxr * syr * szr,
        uyz: sxr * czr + cxr * syr * szr,
        fzx: syr,
        fzy: -sxr * cyr,
        fzz: cxr * cyr
      };
    }

    function toLocal(ax, wx, wy, wz) {
      return {
        x: wx * ax.rxx + wy * ax.rxy + wz * ax.rxz,
        y: wx * ax.uyx + wy * ax.uyy + wz * ax.uyz,
        z: wx * ax.fzx + wy * ax.fzy + wz * ax.fzz
      };
    }

    var ax0 = buildAxes(ry);
    // Half a metre outside the face is enough to catch a wall the box has
    // drifted off, without grabbing the neighbouring lane.
    var expandX = 0.5;
    var halfW = (dx / 2) + expandX;
    var maxLocalZ = (dz / 2) * 0.97;
    // Keep roof and underbody out of the hot loop. Raw mode still sees the
    // full height so "Đời đầu" can hug the outermost return.
    var yCollectLo = isRaw ? 0.02 : 0.06;
    var yCollectHi = isRaw ? 0.98 : 0.9;
    var minLocalY = -(dy / 2) + dy * yCollectLo;
    var maxLocalY = -(dy / 2) + dy * yCollectHi;
    var maxRadius = Math.hypot(halfW, Math.abs(minLocalY), maxLocalY, maxLocalZ) + 0.12;

    var pxA = [];
    var pyA = [];
    var pzA = [];
    var lxA = [];
    var lzA = [];
    var yA = [];
    var len = pointsArray.length - (pointsArray.length % 3);
    for (var i = 0; i < len; i += 3) {
      var wx = pointsArray[i] - cx;
      if (wx > maxRadius || wx < -maxRadius) continue;
      var wy = pointsArray[i + 1] - cy;
      if (wy > maxRadius || wy < -maxRadius) continue;
      var wz = pointsArray[i + 2] - cz;
      if (wz > maxRadius || wz < -maxRadius) continue;
      var loc = toLocal(ax0, wx, wy, wz);
      if (loc.x > halfW || loc.x < -halfW) continue;
      if (loc.y < minLocalY || loc.y > maxLocalY) continue;
      if (loc.z > maxLocalZ || loc.z < -maxLocalZ) continue;
      pxA.push(wx);
      pyA.push(wy);
      pzA.push(wz);
      lxA.push(loc.x);
      lzA.push(loc.z);
      yA.push((loc.y + dy / 2) / dy);
    }

    var nPts = lxA.length;
    if (nPts < 6) return null;

    // Inward reach for a wall that is rotated up to ~25° inside a long box:
    // the far end sweeps about dz * tan(25°) / 2. Taking the whole box width
    // is safe because each Z-bin keeps only the OUTERMOST return, so the
    // opposite wall never becomes the silhouette.
    function fitYaw(yLo, yHi) {
      var zMin = Infinity;
      var zMax = -Infinity;
      var nFit = 0;
      for (var a = 0; a < nPts; a++) {
        var yn = yA[a];
        if (yn < yLo || yn > yHi) continue;
        var z = lzA[a];
        if (z < zMin) zMin = z;
        if (z > zMax) zMax = z;
        nFit++;
      }
      var zSpan = zMax - zMin;
      if (nFit < 8 || !(zSpan >= Math.max(0.65, dz * 0.2))) {
        return { angle: 0, status: "empty" };
      }

      // Drop the rounded bumper/tail ends so they cannot tilt the wall.
      var fitLo = zMin + zSpan * 0.12;
      var fitHi = zMax - zSpan * 0.12;
      var fitSpan = fitHi - fitLo;
      if (!(fitSpan >= 0.4)) return { angle: 0, status: "empty" };

      var numBins = 16;
      var xStep = 0.04;
      var xOrigin = -halfW;
      var xBuckets = Math.ceil((halfW - xOrigin) / xStep);
      if (xBuckets < 4) xBuckets = 4;
      if (xBuckets > 220) xBuckets = 220;
      var hist = new Uint16Array(numBins * xBuckets);
      var binN = new Uint16Array(numBins);
      var binZ = new Float64Array(numBins);

      for (var p = 0; p < nPts; p++) {
        if (yA[p] < yLo || yA[p] > yHi) continue;
        var lz = lzA[p];
        if (lz < fitLo || lz > fitHi) continue;
        var bi = ((lz - fitLo) / fitSpan) * numBins;
        if (bi < 0) bi = 0;
        var idx = bi >= numBins ? numBins - 1 : (bi | 0);
        var xi = ((lxA[p] - xOrigin) / xStep) | 0;
        if (xi < 0 || xi >= xBuckets) continue;
        hist[idx * xBuckets + xi]++;
        binN[idx]++;
        binZ[idx] += lz;
      }

      var sx = [];
      var sz = [];
      var winX = 2; // 0.08m, same thickness as the FRONT cluster
      for (var bi2 = 0; bi2 < numBins; bi2++) {
        if (binN[bi2] < 2) continue;
        // Dense outer sheet, not the single furthest return. Spray outside the
        // door loses; the wall, which repeats along the bin, wins.
        var need = binN[bi2] >= 8 ? 3 : 2;
        var pickXi = -1;
        if (side === 1) {
          for (var xr = xBuckets - 1; xr >= 0; xr--) {
            var cR = 0;
            var limR = xr - winX + 1;
            if (limR < 0) limR = 0;
            for (var wr = xr; wr >= limR; wr--) cR += hist[bi2 * xBuckets + wr];
            if (cR >= need) { pickXi = xr; break; }
          }
        } else {
          for (var xl = 0; xl < xBuckets; xl++) {
            var cL = 0;
            var limL = xl + winX;
            if (limL > xBuckets) limL = xBuckets;
            for (var wl = xl; wl < limL; wl++) cL += hist[bi2 * xBuckets + wl];
            if (cL >= need) { pickXi = xl; break; }
          }
        }
        if (pickXi < 0) continue;
        var pick = xOrigin + (pickXi + 0.5) * xStep;
        sx.push(pick);
        sz.push(binZ[bi2] / binN[bi2]);
      }
      if (sx.length < 4) return { angle: 0, status: "empty" };

      var order = [];
      for (var oi = 0; oi < sx.length; oi++) order.push(oi);
      order.sort(function (a, b2) { return sz[a] - sz[b2]; });
      var ox = [];
      var oz = [];
      for (var oi2 = 0; oi2 < order.length; oi2++) {
        ox.push(sx[order[oi2]]);
        oz.push(sz[order[oi2]]);
      }

      // The longest straight flank wins. A curved nose has no shared slope,
      // so it cannot cancel the door angle or veto the rotation.
      var minSpan = Math.max(0.9, fitSpan * 0.28);
      var pairGap = Math.max(0.7, fitSpan * 0.22);
      var bestCount = 0;
      var bestSpan = 0;
      var bestFlat = Infinity;
      var bestSlope = 0;
      var bestB = 0;
      for (var s1 = 0; s1 < ox.length; s1++) {
        for (var s2 = s1 + 1; s2 < ox.length; s2++) {
          var dzPair = oz[s2] - oz[s1];
          if (dzPair < pairGap) continue;
          var slope = (ox[s2] - ox[s1]) / dzPair;
          if (slope > 0.55 || slope < -0.55) continue;
          var bs = new Array(ox.length);
          for (var k = 0; k < ox.length; k++) bs[k] = ox[k] - slope * oz[k];
          bs.sort(function (a, b2) { return a - b2; });
          var medB = bs[(bs.length / 2) | 0];
          var count = 0;
          var zLoI = Infinity;
          var zHiI = -Infinity;
          var fitX = [];
          var fitZ = [];
          for (var k2 = 0; k2 < ox.length; k2++) {
            if (Math.abs(ox[k2] - (slope * oz[k2] + medB)) <= 0.05) {
              count++;
              fitX.push(ox[k2]);
              fitZ.push(oz[k2]);
              if (oz[k2] < zLoI) zLoI = oz[k2];
              if (oz[k2] > zHiI) zHiI = oz[k2];
            }
          }
          var span = zHiI - zLoI;
          if (span < minSpan || count < 4) continue;
          var ang = Math.atan(slope);
          var cA = Math.cos(ang);
          var sA = Math.sin(ang);
          var flatVals = new Array(fitX.length);
          for (var fv = 0; fv < fitX.length; fv++) flatVals[fv] = fitX[fv] * cA - fitZ[fv] * sA;
          flatVals.sort(function (a, b2) { return a - b2; });
          var lastF = flatVals.length - 1;
          var flat = flatVals[(lastF * 0.8) | 0] - flatVals[(lastF * 0.2) | 0];
          // A short diagonal of a few returns is always "perfectly flat" and used
          // to spin the box. Only a long flank may define the yaw; length wins.
          if (flat > 0.07) continue;
          var longer = span > bestSpan + 0.15;
          var sameLen = Math.abs(span - bestSpan) <= 0.15;
          if (longer || (sameLen && (count > bestCount || (count === bestCount && flat < bestFlat)))) {
            bestCount = count;
            bestSpan = span;
            bestFlat = flat;
            bestSlope = slope;
            bestB = medB;
          }
        }
      }
      if (bestCount < 4) return { angle: 0, status: "empty" };

      var inZ = [];
      var inX = [];
      for (var k3 = 0; k3 < ox.length; k3++) {
        if (Math.abs(ox[k3] - (bestSlope * oz[k3] + bestB)) <= 0.05) {
          inZ.push(oz[k3]);
          inX.push(ox[k3]);
        }
      }

      var meanZ = 0;
      var meanX = 0;
      for (var k4 = 0; k4 < inX.length; k4++) {
        meanZ += inZ[k4];
        meanX += inX[k4];
      }
      meanZ /= inX.length;
      meanX /= inX.length;
      var num = 0;
      var den = 0;
      for (var k5 = 0; k5 < inX.length; k5++) {
        var dzc = inZ[k5] - meanZ;
        num += dzc * (inX[k5] - meanX);
        den += dzc * dzc;
      }
      var finalSlope = den > 1e-6 ? num / den : bestSlope;
      // One more pass drops the nose bins that only barely touched the line,
      // so the angle settles on the door instead of a compromise.
      var tightX = [];
      var tightZ = [];
      for (var k6 = 0; k6 < inX.length; k6++) {
        var resid = (inX[k6] - meanX) - finalSlope * (inZ[k6] - meanZ);
        if (resid < 0) resid = -resid;
        if (resid <= 0.028) {
          tightX.push(inX[k6]);
          tightZ.push(inZ[k6]);
        }
      }
      if (tightX.length >= 6) {
        meanZ = 0;
        meanX = 0;
        for (var k7 = 0; k7 < tightX.length; k7++) {
          meanZ += tightZ[k7];
          meanX += tightX[k7];
        }
        meanZ /= tightX.length;
        meanX /= tightX.length;
        num = 0;
        den = 0;
        for (var k8 = 0; k8 < tightX.length; k8++) {
          var dzT = tightZ[k8] - meanZ;
          num += dzT * (tightX[k8] - meanX);
          den += dzT * dzT;
        }
        if (den > 1e-6) finalSlope = num / den;
        inX = tightX;
        inZ = tightZ;
      }
      var rawAngle = Math.atan(finalSlope);
      if (rawAngle > 0.4) rawAngle = 0.4;
      else if (rawAngle < -0.4) rawAngle = -0.4;

      var inLo = inZ[0];
      var inHi = inZ[0];
      for (var k9 = 1; k9 < inZ.length; k9++) {
        if (inZ[k9] < inLo) inLo = inZ[k9];
        if (inZ[k9] > inHi) inHi = inZ[k9];
      }
      var inSpan = inHi - inLo;
      // Sparse frames: a handful of points can look like a steep wall.
      // Slide the face, but do not rotate unless the flank is long and populated.
      if (nFit < 48 || inX.length < 7 || inSpan < Math.max(1.6, fitSpan * 0.5)) {
        return { angle: 0, status: "straight" };
      }
      var absA = rawAngle < 0 ? -rawAngle : rawAngle;
      if (absA > 0.16 && (nFit < 90 || inX.length < 8 || inSpan < 2)) {
        return { angle: 0, status: "straight" };
      }
      if (absA > 0.28 && nFit < 150) {
        return { angle: 0, status: "straight" };
      }

      if (side === 1 && meanX < -0.02) return { angle: 0, status: "straight" };
      if (side === -1 && meanX > 0.02) return { angle: 0, status: "straight" };
      if (rawAngle < 0.0061 && rawAngle > -0.0061) {
        return { angle: 0, status: "straight" };
      }

      function spreadInliers(cosA, sinA) {
        var vals = new Array(inX.length);
        for (var t = 0; t < inX.length; t++) {
          vals[t] = cosA === 1 ? inX[t] : (inX[t] * cosA - inZ[t] * sinA);
        }
        vals.sort(function (a, b2) { return a - b2; });
        var last = vals.length - 1;
        return vals[(last * 0.8) | 0] - vals[(last * 0.2) | 0];
      }

      var spreadBefore = spreadInliers(1, 0);
      var spreadAfter = spreadInliers(Math.cos(rawAngle), Math.sin(rawAngle));
      var drop = spreadBefore - spreadAfter;
      var improved = spreadAfter < spreadBefore && (spreadAfter < spreadBefore * 0.72 || drop >= 0.025);
      if (spreadBefore < 0.055) improved = drop >= 0.02 && spreadAfter <= spreadBefore * 0.65;
      if (!improved) return { angle: 0, status: "straight" };
      return { angle: rawAngle, status: "ok" };
    }

    var fit = fitYaw(0.1, 0.82);
    if (fit.status === "empty") fit = fitYaw(0.06, 0.9);
    var deltaYaw = fit.angle;
    var newRy = ry + deltaYaw;
    var ax1 = deltaYaw === 0 ? ax0 : buildAxes(newRy);

    function measureEdge(yLo, yHi, trimEnds) {
      var xs = [];
      var zs = [];
      for (var q = 0; q < nPts; q++) {
        var loc1 = toLocal(ax1, pxA[q], pyA[q], pzA[q]);
        if (loc1.z > maxLocalZ || loc1.z < -maxLocalZ) continue;
        if (loc1.x > halfW || loc1.x < -halfW) continue;
        var yn = (loc1.y + dy / 2) / dy;
        if (yn < yLo || yn > yHi) continue;
        xs.push(loc1.x);
        zs.push(loc1.z);
      }
      var used = xs.length;
      if (used < 4) return null;

      var zMin = zs[0];
      var zMax = zs[0];
      for (var zi = 1; zi < used; zi++) {
        if (zs[zi] < zMin) zMin = zs[zi];
        if (zs[zi] > zMax) zMax = zs[zi];
      }
      var zSpan = zMax - zMin;
      var zLo = zMin;
      var zHi = zMax;
      if (trimEnds && zSpan > 0.8) {
        zLo = zMin + zSpan * 0.08;
        zHi = zMax - zSpan * 0.08;
      }

      var binW = 0.02;
      var histOrigin = -halfW;
      var histN = Math.ceil((halfW - histOrigin) / binW);
      if (histN < 4) histN = 4;
      if (histN > 500) histN = 500;
      var hCount = new Array(histN);
      var hZ0 = new Array(histN);
      var hZ1 = new Array(histN);
      var hExt = new Array(histN);
      var extInit = side === 1 ? -1e9 : 1e9;
      for (var h = 0; h < histN; h++) {
        hCount[h] = 0;
        hZ0[h] = Infinity;
        hZ1[h] = -Infinity;
        hExt[h] = extInit;
      }

      var top1 = extInit;
      var top2 = extInit;
      var top3 = extInit;
      var kept = 0;
      for (var e = 0; e < used; e++) {
        var ez = zs[e];
        if (ez < zLo || ez > zHi) continue;
        var ex = xs[e];
        var hi = ((ex - histOrigin) / binW) | 0;
        if (hi < 0 || hi >= histN) continue;
        hCount[hi]++;
        if (ez < hZ0[hi]) hZ0[hi] = ez;
        if (ez > hZ1[hi]) hZ1[hi] = ez;
        if (side === 1) {
          if (ex > hExt[hi]) hExt[hi] = ex;
          if (ex >= top1) { top3 = top2; top2 = top1; top1 = ex; }
          else if (ex >= top2) { top3 = top2; top2 = ex; }
          else if (ex > top3) top3 = ex;
        } else {
          if (ex < hExt[hi]) hExt[hi] = ex;
          if (ex <= top1) { top3 = top2; top2 = top1; top1 = ex; }
          else if (ex <= top2) { top3 = top2; top2 = ex; }
          else if (ex < top3) top3 = ex;
        }
        kept++;
      }
      if (kept < 4) return null;

      function findEdge(minSpan, minCount) {
        var win = 4; // 0.08m at 0.02m buckets, same cluster width as FRONT
        if (side === 1) {
          for (var iR = histN - 1; iR >= 0; iR--) {
            if (!hCount[iR]) continue;
            var c = 0;
            var z0 = Infinity;
            var z1 = -Infinity;
            var ext = -1e9;
            var limit = iR - win + 1;
            if (limit < 0) limit = 0;
            for (var kR = iR; kR >= limit; kR--) {
              c += hCount[kR];
              if (hZ0[kR] < z0) z0 = hZ0[kR];
              if (hZ1[kR] > z1) z1 = hZ1[kR];
              if (hExt[kR] > ext) ext = hExt[kR];
            }
            if (c >= minCount && (z1 - z0) >= minSpan) return ext;
          }
        } else {
          for (var iL = 0; iL < histN; iL++) {
            if (!hCount[iL]) continue;
            var cL = 0;
            var z0L = Infinity;
            var z1L = -Infinity;
            var extL = 1e9;
            var limitL = iL + win;
            if (limitL > histN) limitL = histN;
            for (var kL = iL; kL < limitL; kL++) {
              cL += hCount[kL];
              if (hZ0[kL] < z0L) z0L = hZ0[kL];
              if (hZ1[kL] > z1L) z1L = hZ1[kL];
              if (hExt[kL] < extL) extL = hExt[kL];
            }
            if (cL >= minCount && (z1L - z0L) >= minSpan) return extL;
          }
        }
        return null;
      }

      var edgeX = null;
      if (!isRaw) {
        var minSpan = Math.max(0.34, Math.min(1.05, dz * 0.14));
        edgeX = findEdge(minSpan, 4);
        if (edgeX == null) edgeX = findEdge(0.16, 3);
      }
      if (edgeX == null) {
        edgeX = top1;
        var finite2 = top2 < 1e8 && top2 > -1e8;
        var finite3 = top3 < 1e8 && top3 > -1e8;
        if (!isRaw && kept >= 8 && finite2 && Math.abs(top1 - top2) > 0.16) {
          edgeX = (finite3 && Math.abs(top2 - top3) > 0.16) ? top3 : top2;
        }
      }
      return { edgeX: edgeX, used: kept };
    }

    var measured = measureEdge(isRaw ? 0.02 : 0.12, isRaw ? 0.98 : 0.52, !isRaw);
    if ((!measured || measured.used < 10) && !isRaw) {
      var wider = measureEdge(0.08, 0.7, true);
      if (wider && (!measured || wider.used > measured.used)) measured = wider;
    }
    if (!measured || measured.edgeX == null || !isFinite(measured.edgeX)) return null;

    var padding = 0.004;
    var offsetX = side === 1
      ? (measured.edgeX + (padding / 2) - (dx / 2))
      : (measured.edgeX - (padding / 2) + (dx / 2));
    var unchanged = Math.abs(deltaYaw) < 1e-6 && Math.abs(offsetX) < 0.004;

    return {
      position: {
        x: cx + ax1.rxx * offsetX,
        y: cy + ax1.rxy * offsetX,
        z: cz + ax1.rxz * offsetX
      },
      rotation: { x: rx, y: newRy, z: rz },
      dimension: { x: dx, y: dy, z: dz },
      side: side,
      pointCount: measured.used,
      unchanged: unchanged
    };
  }

  var api = { computeTopFlankAlignTransform: computeTopFlankAlignTransform };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") globalThis.__FC_FLANK_ALIGN__ = api;
})();
