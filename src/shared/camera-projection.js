(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CameraProjection = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CAMERA_ORDER = [
    "cam.mid_center_top_tele.0",
    "cam.mid_center_top_wide.0",
    "cam.rear_center_top_norm.0",
    "cam.front_left_bottom_wide.0",
    "cam.rear_left_bottom_wide.0",
    "cam.front_right_bottom_wide.0",
    "cam.rear_right_bottom_wide.0"
  ];

  const CAMERA_LABELS = {
    "cam.mid_center_top_tele.0": "Trước (Tele)",
    "cam.mid_center_top_wide.0": "Trước (Rộng)",
    "cam.rear_center_top_norm.0": "Sau (Chính)",
    "cam.front_left_bottom_wide.0": "Trái · Trước",
    "cam.rear_left_bottom_wide.0": "Trái · Sau",
    "cam.front_right_bottom_wide.0": "Phải · Trước",
    "cam.rear_right_bottom_wide.0": "Phải · Sau"
  };

  const DEFAULT_WIDTHS = [3840, 3840, 1920, 1920, 1920, 1920, 1920];
  const DEFAULT_HEIGHTS = [2160, 2160, 1536, 1536, 1536, 1536, 1536];

  function corners3D(item) {
    if (!item || !item.position || !item.dimension) return [];
    const p = item.position;
    const d = item.dimension;
    const a = (item.rotation && Number.isFinite(item.rotation.y)) ? item.rotation.y : 0;
    const co = Math.cos(a);
    const si = Math.sin(a);
    const out = [];
    for (const ix of [-0.5, 0.5]) {
      for (const iy of [-0.5, 0.5]) {
        for (const iz of [-0.5, 0.5]) {
          const dx = ix * d.x;
          const dz = iz * d.z;
          const sx = p.x + co * dx + si * dz;
          const sz = p.z - si * dx + co * dz;
          out.push([sz, sx, p.y + iy * d.y]);
        }
      }
    }
    return out;
  }

  function projectPoint(point, calib) {
    if (!point || !calib || !Array.isArray(calib.camera_to_vehicle) || !Array.isArray(calib.intrinsics)) {
      return null;
    }
    const m = calib.camera_to_vehicle;
    const dx = point[0] - m[3];
    const dy = point[1] - m[7];
    const dz = point[2] - m[11];
    const X = m[0] * dx + m[4] * dy + m[8] * dz;
    const Y = m[1] * dx + m[5] * dy + m[9] * dz;
    const Z = m[2] * dx + m[6] * dy + m[10] * dz;
    if (Z <= 0.05) return null;

    const xn = X / Z;
    const yn = Y / Z;
    const dist = calib.distortions || [];
    let u;
    let v;

    if (calib.model === "kannala-brandt") {
      const r = Math.hypot(xn, yn);
      const theta = Math.atan(r);
      const t2 = theta * theta;
      const td = theta * (
        1 +
        (dist[0] || 0) * t2 +
        (dist[1] || 0) * t2 * t2 +
        (dist[2] || 0) * t2 * t2 * t2 +
        (dist[3] || 0) * t2 * t2 * t2 * t2
      );
      const scale = r > 1e-9 ? td / r : 1;
      u = calib.intrinsics[0] * xn * scale + calib.intrinsics[2];
      v = calib.intrinsics[1] * yn * scale + calib.intrinsics[3];
    } else {
      const r2 = xn * xn + yn * yn;
      const r4 = r2 * r2;
      const r6 = r4 * r2;
      const k1 = dist[0] || 0;
      const k2 = dist[1] || 0;
      const p1 = dist[2] || 0;
      const p2 = dist[3] || 0;
      const k3 = dist[4] || 0;
      const radial = 1 + k1 * r2 + k2 * r4 + k3 * r6;
      u = calib.intrinsics[0] * (xn * radial + 2 * p1 * xn * yn + p2 * (r2 + 2 * xn * xn)) + calib.intrinsics[2];
      v = calib.intrinsics[1] * (yn * radial + p1 * (r2 + 2 * yn * yn) + 2 * p2 * xn * yn) + calib.intrinsics[3];
    }

    return Number.isFinite(u) && Number.isFinite(v) ? [u, v] : null;
  }

  function projectCubeToCamera(item, calib, camIndex, imgWidth, imgHeight) {
    if (!item || !calib) return null;
    const pts = corners3D(item).map((pt) => projectPoint(pt, calib)).filter(Boolean);
    if (pts.length < 2) return null;

    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);

    const w = Number(imgWidth) || DEFAULT_WIDTHS[camIndex] || 1920;
    const h = Number(imgHeight) || DEFAULT_HEIGHTS[camIndex] || 1536;

    if (right < 0 || left > w || bottom < 0 || top > h) return null;
    if (right - left > w * 4 || bottom - top > h * 4) return null;

    const inFrame = pts.some(([x, y]) => x >= 0 && x <= w && y >= 0 && y <= h);
    if (!inFrame && !(left < w && right > 0 && top < h && bottom > 0)) return null;

    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const center = projectPoint([item.position.z, item.position.x, item.position.y], calib);
    const clipped = [Math.max(0, left), Math.max(0, top), Math.min(w, right), Math.min(h, bottom)];
    return { left, top, right, bottom, cx, cy, w, h, pts, center, clipped };
  }

  function scoreCameraCandidate(entry) {
    const b = entry && entry.box;
    if (!b || !entry.url) return -Infinity;

    const visW = Math.max(0, Math.min(b.w, b.right) - Math.max(0, b.left));
    const visH = Math.max(0, Math.min(b.h, b.bottom) - Math.max(0, b.top));
    const fullW = Math.max(1, b.right - b.left);
    const fullH = Math.max(1, b.bottom - b.top);

    const area = (visW * visH) / (b.w * b.h);
    const span = Math.max(visW / b.w, visH / b.h);
    const visibleFraction = (visW * visH) / (fullW * fullH);

    const cx = (Math.max(0, b.left) + Math.min(b.w, b.right)) / 2 / b.w;
    const cy = (Math.max(0, b.top) + Math.min(b.h, b.bottom)) / 2 / b.h;
    const centerDist = Math.hypot(cx - 0.5, cy - 0.5);
    const centrality = Math.max(0, 1 - centerDist * 1.4);

    const sizeScore = Math.min(1, Math.sqrt(Math.max(0, area)) * 2.4 + span * 0.45);
    const nativeBonus = b.native ? 0.15 : 0;
    const quality = sizeScore * 0.45 + visibleFraction * 0.35 + centrality * 0.2 + nativeBonus;

    return { quality, area, span, visibleFraction };
  }

  function rankCameraCandidates(entries, prevScores) {
    const scored = (entries || []).map((x) => {
      const s = scoreCameraCandidate(x);
      if (s === -Infinity) {
        return Object.assign({}, x, { quality: -Infinity, area: 0, span: 0, visibleFraction: 0 });
      }
      const prev = prevScores && Number.isFinite(prevScores[x.i]) ? prevScores[x.i] * 0.08 : 0;
      return Object.assign({}, x, s, { totalScore: s.quality + prev });
    });

    const withUrl = scored.filter((x) => x.url && x.box);
    const substantial = withUrl.filter(
      (x) => x.area >= 0.045 && x.span >= 0.14 && x.visibleFraction >= 0.18
    );
    const pool = substantial.length >= 2 ? substantial : withUrl;
    return pool.slice().sort((a, b) => (b.totalScore - a.totalScore) || (a.i - b.i));
  }

  function computeFocusCrop(box, nw, nh, strength) {
    if (!box || !(nw > 0) || !(nh > 0)) return null;
    const str = Math.max(0.5, Math.min(3, Number(strength) || 1));
    const sx = nw / box.w;
    const sy = nh / box.h;
    const l = Math.max(0, Math.min(nw, box.left * sx));
    const r = Math.max(0, Math.min(nw, box.right * sx));
    const t = Math.max(0, Math.min(nh, box.top * sy));
    const bt = Math.max(0, Math.min(nh, box.bottom * sy));
    if (r <= l || bt <= t) return null;

    const bw = r - l;
    const bh = bt - t;
    const aspect = 16 / 9;
    const margin = 1.28 / str;
    let cw = Math.max(bw * margin, bh * margin * aspect);
    let ch = cw / aspect;
    if (cw > nw || ch > nh) {
      const shrink = Math.min(nw / cw, nh / ch);
      cw *= shrink;
      ch *= shrink;
    }
    const cx = (l + r) / 2;
    const cy = (t + bt) / 2;
    const x = Math.max(0, Math.min(nw - cw, cx - cw / 2));
    const y = Math.max(0, Math.min(nh - ch, cy - ch / 2));
    return { x, y, cw, ch, l, r, t, bt, strength: str };
  }

  function createLruCache(maxEntries, onEvict) {
    const limit = Math.max(1, Number(maxEntries) || 28);
    const map = new Map();
    return {
      get(key) {
        if (!map.has(key)) return undefined;
        const val = map.get(key);
        map.delete(key);
        map.set(key, val);
        return val;
      },
      set(key, val) {
        if (map.has(key)) {
          const old = map.get(key);
          map.delete(key);
          if (old !== val && typeof onEvict === "function") {
            try { onEvict(old, key); } catch {}
          }
        }
        map.set(key, val);
        while (map.size > limit) {
          const oldestKey = map.keys().next().value;
          const oldestVal = map.get(oldestKey);
          map.delete(oldestKey);
          if (typeof onEvict === "function") {
            try { onEvict(oldestVal, oldestKey); } catch {}
          }
        }
      },
      has(key) {
        return map.has(key);
      },
      delete(key) {
        if (!map.has(key)) return false;
        const old = map.get(key);
        map.delete(key);
        if (typeof onEvict === "function") {
          try { onEvict(old, key); } catch {}
        }
        return true;
      },
      clear() {
        if (typeof onEvict === "function") {
          for (const [k, v] of map.entries()) {
            try { onEvict(v, k); } catch {}
          }
        }
        map.clear();
      },
      size() {
        return map.size;
      }
    };
  }

  return {
    CAMERA_ORDER,
    CAMERA_LABELS,
    DEFAULT_WIDTHS,
    DEFAULT_HEIGHTS,
    corners3D,
    projectPoint,
    projectCubeToCamera,
    scoreCameraCandidate,
    rankCameraCandidates,
    computeFocusCrop,
    createLruCache
  };
});
