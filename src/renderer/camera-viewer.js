(function () {
  "use strict";

  const P = window.CameraProjection;
  if (!P) return;

  const $ = (s) => document.querySelector(s);
  const gridEl = $("#grid");
  const statusEl = $("#statusText");
  const perfEl = $("#perfPill");
  const emptyEl = $("#emptyBanner");
  const attrPane = $("#attrPane");
  const attrTitle = $("#attrTitle");
  const attrContent = $("#attrContent");

  const allCamsEl = $("#allCams");
  const overlayEl = $("#overlayToggle");
  const focusEl = $("#focusToggle");
  const attrEl = $("#attrToggle");
  const hd4kEl = $("#hd4kToggle");

  let currentUiLang = "vi";

  const CAM_LABELS_ZH = {
    "Trước (Xa)": "前视 (长焦)",
    "Trước (Rộng)": "前视 (广角)",
    "Sau (Chính)": "后视 (主)",
    "Trái · Trước": "左前",
    "Trái · Sau": "左后",
    "Phải · Trước": "右前",
    "Phải · Sau": "右后"
  };

  const ATTR_NAMES_ZH = {
    valid: "有效框",
    occlusion: "遮挡率",
    motion_state: "动 / 静",
    CIPO: "CIPO",
    subname: "市政车辆分类",
    with_cargo: "是否载货",
    trailed: "是否被拖",
    jira_key_obj: "关键目标"
  };

  const OCCLUSION_LABELS_ZH = {
    "slightly occluded": "遮挡 <30%",
    "slight occlusion": "遮挡 <30%",
    "not occluded": "遮挡 <30%",
    "no occlusion": "遮挡 <30%",
    unoccluded: "遮挡 <30%",
    occluded: "遮挡 30%–70%",
    "partially occluded": "遮挡 30%–70%",
    "moderately occluded": "遮挡 30%–70%",
    "medium occlusion": "遮挡 30%–70%",
    "heavily occluded": "严重遮挡 >70%",
    "severely occluded": "严重遮挡 >70%",
    "fully occluded": "严重遮挡 >70%",
    "30%-70%": "遮挡 30%–70%",
    "0%-30%": "遮挡 <30%"
  };

  function isZh() {
    return currentUiLang === "zh-CN";
  }

  function localizeCamLabel(label) {
    return isZh() ? (CAM_LABELS_ZH[label] || label) : label;
  }

  function applyCameraViewerLanguage(lang) {
    currentUiLang = lang === "zh-CN" ? "zh-CN" : "vi";
    document.documentElement.lang = currentUiLang;
    const setToggleText = (inputEl, txt) => {
      if (!inputEl || !inputEl.parentElement) return;
      for (const n of inputEl.parentElement.childNodes) {
        if (n.nodeType === 3 && n.nodeValue.trim()) {
          n.nodeValue = " " + txt;
          break;
        }
      }
    };
    setToggleText(allCamsEl, isZh() ? "7路相机" : "7 Camera");
    setToggleText(overlayEl, isZh() ? "3D框" : "Khung 3D");
    setToggleText(focusEl, isZh() ? "局部放大" : "Focus Zoom");
    setToggleText(attrEl, isZh() ? "属性" : "Thuộc tính");
    if (!currentState) {
      statusEl.textContent = isZh() ? "等待连接 Appen..." : "Đang chờ kết nối Appen...";
      emptyEl.textContent = isZh()
        ? "请在主窗口打开标注任务并选择一个目标以实时查看相机画面。"
        : "Mở bài làm việc trên cửa sổ chính và chọn một vật thể để xem camera realtime.";
      attrTitle.textContent = isZh() ? "目标属性" : "Thuộc tính vật thể";
      attrContent.textContent = isZh() ? "尚未选择目标。" : "Chưa chọn vật thể.";
    } else {
      renderState(currentState);
    }
  }

  const ATTR_NAMES = {
    valid: "Hộp hợp lệ",
    occlusion: "Che phủ",
    motion_state: "Động / Tĩnh",
    CIPO: "CIPO",
    subname: "Phân loại xe",
    with_cargo: "Hàng hóa",
    trailed: "Bị kéo",
    jira_key_obj: "Mục tiêu liên quan"
  };

  const OCCLUSION_LABELS = {
    "slightly occluded": "Che phủ <30%",
    "slight occlusion": "Che phủ <30%",
    "not occluded": "Che phủ <30%",
    "no occlusion": "Che phủ <30%",
    unoccluded: "Che phủ <30%",
    occluded: "Che phủ 30%–70%",
    "partially occluded": "Che phủ 30%–70%",
    "moderately occluded": "Che phủ 30%–70%",
    "medium occlusion": "Che phủ 30%–70%",
    "heavily occluded": "Che phủ >70%",
    "severely occluded": "Che phủ >70%",
    "fully occluded": "Che phủ >70%",
    "30%-70%": "Che phủ 30%–70%",
    "0%-30%": "Che phủ <30%",
    ">70%": "Che phủ >70%"
  };

  const ATTR_VALUES = {
    yes: "Có",
    no: "Không",
    true: "Có",
    false: "Không",
    moving: "Chuyển động",
    parked: "Đỗ",
    stationary: "Đứng im",
    "30%-70%": "30%–70%",
    None: "None"
  };

  const DECODE_MAX_WIDTH = 2560;
  const CACHE_LIMIT = 24;
  const bitmapCache = P.createLruCache(CACHE_LIMIT, (bmp) => {
    if (bmp && typeof bmp.close === "function") {
      setTimeout(() => { try { bmp.close(); } catch {} }, 250);
    }
  });
  const inflight = new Map();
  const rankHistory = new Map();

  let currentState = null;
  let activeAbort = null;
  let renderGeneration = 0;

  function removeChinese(text) {
    return String(text || "").replace(/[\u3400-\u9fff]+/g, "").replace(/\s{2,}/g, " ").trim();
  }

  function normalizeCameras(frameImages, calibs, frameIndex) {
    const rawList = Array.isArray(frameImages && frameImages.cameras)
      ? frameImages.cameras
      : (Array.isArray(frameImages) ? frameImages : []);

    const byName = new Map();
    for (const c of rawList) {
      if (c && c.camera) byName.set(c.camera, c);
    }

    let frameCalibs = calibs;
    if (Array.isArray(calibs) && Array.isArray(calibs[0])) {
      frameCalibs = calibs[frameIndex] || calibs[0];
    }

    const calibByName = new Map();
    if (Array.isArray(frameCalibs)) {
      for (const cb of frameCalibs) {
        if (cb && cb.camera) calibByName.set(cb.camera, cb);
      }
    }

    return P.CAMERA_ORDER.map((camName, idx) => {
      const camObj = byName.get(camName) || rawList[idx] || null;
      const calibObj = calibByName.get(camName) || (Array.isArray(frameCalibs) ? frameCalibs[idx] : null) || null;
      return {
        i: idx,
        camera: camName,
        label: P.CAMERA_LABELS[camName] || camName,
        url: camObj && camObj.url ? camObj.url : null,
        calib: calibObj
      };
    });
  }

  async function fetchBitmap(url, signal, expectedWidth) {
    if (!url) return null;
    const is4k = Boolean(hd4kEl && hd4kEl.checked);
    const cacheKey = `${is4k ? "4k" : "2k"}:${url}`;
    const cached = bitmapCache.get(cacheKey);
    if (cached) return { bitmap: cached, fromCache: true };

    if (inflight.has(cacheKey)) {
      try {
        const bmp = await inflight.get(cacheKey);
        return { bitmap: bmp, fromCache: false };
      } catch (err) {
        if (signal && signal.aborted) throw err;
      }
    }

    const p = (async () => {
      const res = await fetch(url, { credentials: "include", signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
      const shouldDownscale = !is4k && Number(expectedWidth) > DECODE_MAX_WIDTH;
      const bmp = shouldDownscale
        ? await createImageBitmap(blob, { resizeWidth: DECODE_MAX_WIDTH, resizeQuality: "high" })
        : await createImageBitmap(blob);
      bitmapCache.set(cacheKey, bmp);
      return bmp;
    })();

    inflight.set(cacheKey, p);
    try {
      const bmp = await p;
      return { bitmap: bmp, fromCache: false };
    } finally {
      inflight.delete(cacheKey);
    }
  }

  function preloadAdjacent(adjacentImages, selectedIndices) {
    if (!adjacentImages || !selectedIndices.length) return;
    const keyPrefix = (hd4kEl && hd4kEl.checked) ? "4k:" : "2k:";
    const runPreload = () => {
      for (const adj of [adjacentImages.next, adjacentImages.prev]) {
        if (!adj) continue;
        const cams = normalizeCameras(adj, null);
        for (const idx of selectedIndices) {
          const url = cams[idx] && cams[idx].url;
          if (url && !bitmapCache.has(keyPrefix + url) && !inflight.has(keyPrefix + url)) {
            fetchBitmap(url, null, P.DEFAULT_WIDTHS[idx]).catch(() => {});
          }
        }
      }
    };
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(runPreload, { timeout: 600 });
    } else {
      setTimeout(runPreload, 80);
    }
  }

  function drawOverlay(canvas, box, displayId) {
    const ctx = canvas.getContext("2d");
    canvas.width = box.w;
    canvas.height = box.h;
    ctx.clearRect(0, 0, box.w, box.h);

    const l = Math.max(0, box.left);
    const t = Math.max(0, box.top);
    const r = Math.min(box.w, box.right);
    const bt = Math.min(box.h, box.bottom);
    if (!(r > l && bt > t)) return;

    const insetX = box.native ? 0 : (r - l) * 0.05;
    const insetY = box.native ? 0 : (bt - t) * 0.05;
    const x = l + insetX;
    const y = t + insetY;
    const w = (r - l) - 2 * insetX;
    const h = (bt - t) - 2 * insetY;
    const arm = Math.max(12, Math.min(w * 0.24, h * 0.24, box.w / 55));

    ctx.strokeStyle = "#36f3ad";
    ctx.fillStyle = "#36f3ad";
    ctx.lineWidth = Math.max(2, box.w / 1300);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [px, py, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      ctx.moveTo(px + sx * arm, py);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + sy * arm);
    }
    ctx.stroke();

    if (Math.min(w, h) >= Math.max(28, box.w * 0.018)) {
      const mx = x + w / 2;
      const my = y + h / 2;
      const radius = Math.max(3.5, Math.min(6, box.w / 270));
      ctx.beginPath();
      ctx.arc(mx, my, radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(5,25,30,.65)";
      ctx.fill();
      ctx.strokeStyle = "#36f3ad";
      ctx.lineWidth = Math.max(1.7, box.w / 950);
      ctx.stroke();
    }

    const label = String(displayId || "");
    if (label) {
      const fs = Math.max(11, Math.min(16, box.w / 140));
      ctx.font = `700 ${fs}px Arial`;
      ctx.lineWidth = Math.max(2, fs / 4);
      const tw = ctx.measureText(label).width;
      let tx = Math.min(box.w - tw - 4, Math.max(4, r + 6));
      const ty = Math.max(fs + 4, Math.min(box.h - 4, t - 5));
      if (tx < r + 2) tx = Math.max(4, l - tw - 6);
      ctx.strokeStyle = "#061b22";
      ctx.strokeText(label, tx, ty);
      ctx.fillStyle = "#36f3ad";
      ctx.fillText(label, tx, ty);
    }
  }

  function drawFocusCanvas(focusElBox, bitmap, box, displayId) {
    const canvas = focusElBox.querySelector("canvas");
    const strength = Number(focusElBox.dataset.strength || 1);
    const crop = P.computeFocusCrop(box, bitmap.width, bitmap.height, strength);
    if (!crop) return;

    if (canvas.width !== 720 || canvas.height !== 405) {
      canvas.width = 720;
      canvas.height = 405;
    }
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, 720, 405);
    ctx.drawImage(bitmap, crop.x, crop.y, crop.cw, crop.ch, 0, 0, 720, 405);

    if (overlayEl.checked) {
      const scaleX = 720 / crop.cw;
      const scaleY = 405 / crop.ch;
      const a = Math.max(0, (crop.l - crop.x) * scaleX);
      const z = Math.min(720, (crop.r - crop.x) * scaleX);
      const u = Math.max(0, (crop.t - crop.y) * scaleY);
      const v = Math.min(405, (crop.bt - crop.y) * scaleY);

      if (z > a && v > u) {
        ctx.save();
        ctx.strokeStyle = "#32f1ac";
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.shadowColor = "rgba(0,0,0,.8)";
        ctx.shadowBlur = 3;
        const arm = Math.max(7, Math.min(24, (z - a) * 0.24, (v - u) * 0.24));
        ctx.beginPath();
        for (const [px, py, dx, dy] of [[a, u, 1, 1], [z, u, -1, 1], [a, v, 1, -1], [z, v, -1, -1]]) {
          ctx.moveTo(px + dx * arm, py);
          ctx.lineTo(px, py);
          ctx.lineTo(px, py + dy * arm);
        }
        ctx.stroke();

        if (Math.min(z - a, v - u) >= 32) {
          ctx.beginPath();
          ctx.arc((a + z) / 2, (u + v) / 2, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(5,25,30,.65)";
          ctx.fill();
          ctx.strokeStyle = "#32f1ac";
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        const id = String(displayId || "");
        if (id) {
          ctx.font = "600 14px Arial";
          const tw = ctx.measureText(id).width;
          const pw = tw + 14;
          const ph = 23;
          const tx = (z + pw + 8 <= 720) ? z + 6 : ((a - pw - 8 >= 0) ? a - pw - 6 : Math.min(720 - pw, Math.max(0, a)));
          const ty = (u - ph - 6 >= 0) ? u - ph - 5 : Math.min(405 - ph, Math.max(0, v + 5));
          ctx.shadowBlur = 0;
          ctx.fillStyle = "rgba(4,22,32,.85)";
          ctx.fillRect(tx, ty, pw, ph);
          ctx.fillStyle = "#7dffca";
          ctx.fillText(id, tx + 7, ty + 16);
        }
        ctx.restore();
      }
    }
    focusElBox.querySelector(".focus-strength").textContent = Math.round(strength * 100) + "%";
  }

  function setupZoom(wrap, layer, zoomRead, btns) {
    let scale = 1;
    let tx = 0;
    let ty = 0;
    let dragging = false;
    let sx = 0;
    let sy = 0;

    function apply() {
      layer.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      zoomRead.textContent = Math.round(scale * 100) + "%";
    }
    function setScale(next, cx, cy) {
      const clamped = Math.max(1, Math.min(8, next));
      const rect = wrap.getBoundingClientRect();
      const px = cx != null ? cx - rect.left : rect.width / 2;
      const py = cy != null ? cy - rect.top : rect.height / 2;
      const ratio = clamped / scale;
      tx = px - (px - tx) * ratio;
      ty = py - (py - ty) * ratio;
      scale = clamped;
      if (scale === 1) { tx = 0; ty = 0; }
      apply();
    }

    btns.minus.onclick = () => setScale(scale / 1.3);
    btns.plus.onclick = () => setScale(scale * 1.3);
    btns.reset.onclick = () => { scale = 1; tx = 0; ty = 0; apply(); };
    wrap.addEventListener("wheel", (e) => {
      e.preventDefault();
      setScale(scale * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY);
    }, { passive: false });
    wrap.addEventListener("pointerdown", (e) => {
      if (scale <= 1) return;
      dragging = true;
      sx = e.clientX - tx;
      sy = e.clientY - ty;
      wrap.setPointerCapture(e.pointerId);
    });
    wrap.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      tx = e.clientX - sx;
      ty = e.clientY - sy;
      apply();
    });
    wrap.addEventListener("pointerup", () => { dragging = false; });
  }

  function createCamCard(camIndex) {
    const d = document.createElement("section");
    d.className = "cam";
    d.dataset.cameraIndex = String(camIndex);

    const h = document.createElement("div");
    h.className = "camtitle";
    const nameGroup = document.createElement("div");
    nameGroup.className = "camname";
    const num = document.createElement("span");
    num.className = "camnum";
    const label = document.createElement("strong");
    nameGroup.append(num, label);

    const tools = document.createElement("div");
    tools.className = "camtools";
    const minus = document.createElement("button"); minus.type = "button"; minus.textContent = "−";
    const zoomRead = document.createElement("span"); zoomRead.className = "zoomread"; zoomRead.textContent = "100%";
    const plus = document.createElement("button"); plus.type = "button"; plus.textContent = "+";
    const reset = document.createElement("button"); reset.type = "button"; reset.textContent = "↺";
    const full = document.createElement("button"); full.type = "button"; full.textContent = "⛶";
    tools.append(minus, zoomRead, plus, reset, full);
    h.append(nameGroup, tools);

    const wrap = document.createElement("div");
    wrap.className = "canvaswrap";
    const layer = document.createElement("div");
    layer.className = "zoomlayer";
    const mainCanvas = document.createElement("canvas");
    mainCanvas.className = "main-canvas";
    const overlayCanvas = document.createElement("canvas");
    overlayCanvas.className = "overlay-canvas";
    layer.append(mainCanvas, overlayCanvas);
    wrap.append(layer);

    const focusBox = document.createElement("div");
    focusBox.className = "camera-focus";
    focusBox.dataset.strength = "1";
    const fBar = document.createElement("div");
    fBar.className = "focus-bar";
    const fTitle = document.createElement("div");
    fTitle.className = "camera-focus-title";
    const fTools = document.createElement("div");
    fTools.className = "focus-tools";
    const fLess = document.createElement("button"); fLess.type = "button"; fLess.textContent = "−";
    const fRead = document.createElement("span"); fRead.className = "focus-strength"; fRead.textContent = "100%";
    const fMore = document.createElement("button"); fMore.type = "button"; fMore.textContent = "+";
    const fReset = document.createElement("button"); fReset.type = "button"; fReset.textContent = "↺";
    fTools.append(fLess, fRead, fMore, fReset);
    fBar.append(fTitle, fTools);
    const fCanvasWrap = document.createElement("div");
    fCanvasWrap.className = "focus-canvas-wrap";
    const fCanvas = document.createElement("canvas");
    fCanvas.width = 720;
    fCanvas.height = 405;
    fCanvasWrap.append(fCanvas);
    focusBox.append(fBar, fCanvasWrap);

    const body = document.createElement("div");
    body.className = "cam-body";
    body.append(wrap, focusBox);
    d.append(h, body);
    setupZoom(wrap, layer, zoomRead, { minus, plus, reset });

    const changeFocus = (nextStr) => {
      focusBox.dataset.strength = String(Math.max(0.5, Math.min(3, nextStr)));
      if (focusBox._lastBitmap && focusBox._lastBox) {
        drawFocusCanvas(focusBox, focusBox._lastBitmap, focusBox._lastBox, focusBox._lastDisplayId);
      }
    };
    fLess.onclick = () => changeFocus(Number(focusBox.dataset.strength) / 1.3);
    fMore.onclick = () => changeFocus(Number(focusBox.dataset.strength) * 1.3);
    fReset.onclick = () => changeFocus(1);

    full.onclick = async () => {
      if (document.fullscreenElement === d) {
        await document.exitFullscreen();
        return;
      }
      try { await d.requestFullscreen(); } catch { d.classList.toggle("fullscreen-fallback"); }
    };

    return d;
  }

  function renderAttributes(st) {
    attrPane.hidden = !attrEl.checked;
    if (!attrEl.checked) return;

    const idText = st && (st.displayId || st.selectedId) ? (st.displayId || st.selectedId) : null;
    const cat = isZh()
      ? (String((st && st.category) || "").trim() || "未分类")
      : (removeChinese(st && st.category) || "Chưa phân loại");
    attrTitle.textContent = idText
      ? `${cat} · ID ${idText}`
      : (isZh() ? "目标属性" : "Thuộc tính vật thể");

    attrContent.replaceChildren();
    if (!idText) {
      attrContent.textContent = isZh() ? "尚未在 Appen 中选择目标。" : "Chưa chọn vật thể trên Appen.";
      return;
    }

    let attrs = {};
    try {
      attrs = typeof st.labels === "string"
        ? JSON.parse(st.labels)
        : (st.labels && typeof st.labels === "object" ? st.labels : {});
    } catch {}

    const entries = Object.entries(attrs).filter(([k]) => !k.startsWith("_"));
    if (!entries.length) {
      attrContent.textContent = isZh()
        ? "目标已获取 3D 实时数据，暂无附加属性。"
        : "Vật thể đã có dữ liệu 3D live; chưa có thuộc tính bổ sung.";
      return;
    }

    for (const [k, v] of entries) {
      const row = document.createElement("div");
      row.className = "attr-row";
      const lbl = document.createElement("span");
      lbl.className = "attr-label";
      lbl.textContent = (isZh() ? ATTR_NAMES_ZH[k] : ATTR_NAMES[k]) || removeChinese(k) || k;
      const val = document.createElement("span");
      val.className = "attr-value";
      const str = v == null || v === "" ? "—" : String(v);
      const norm = str.trim().toLowerCase();
      if (isZh()) {
        val.textContent = k === "occlusion"
          ? (OCCLUSION_LABELS_ZH[norm] || str || "—")
          : (norm === "true" ? "是" : norm === "false" ? "否" : (str || "—"));
      } else {
        val.textContent = k === "occlusion"
          ? (OCCLUSION_LABELS[norm] || removeChinese(str) || "—")
          : (norm === "true" ? "Có" : norm === "false" ? "Không" : (removeChinese(ATTR_VALUES[str] || ATTR_VALUES[norm] || str) || "—"));
      }
      row.append(lbl, val);
      attrContent.append(row);
    }
  }

  async function renderState(st) {
    if (!st) return;
    currentState = st;
    renderAttributes(st);

    const total = st.totalFrames || 0;
    const frameNum = (st.frame || 0) + 1;
    const idLabel = st.displayId || st.selectedId;
    const hasCalibs = Array.isArray(st.calibs) && st.calibs.length > 0;
    const hasImages = !!st.frameImages;

    if (!hasCalibs || !hasImages) {
      emptyEl.hidden = false;
      emptyEl.textContent = isZh()
        ? "正在等待 Appen 加载相机画面与标定参数..."
        : "Đang chờ Appen tải dữ liệu camera & calibration của bài...";
      statusEl.textContent = isZh()
        ? `帧 ${frameNum}${total ? "/" + total : ""} · 等待相机`
        : `Frame ${frameNum}${total ? "/" + total : ""} · Chờ camera`;
      return;
    }

    const cams = normalizeCameras(st.frameImages, st.calibs, st.frame || 0);
    const projected = cams.map((c) => {
      const box = st.cube && c.calib
        ? P.projectCubeToCamera(st.cube, c.calib, c.i, P.DEFAULT_WIDTHS[c.i], P.DEFAULT_HEIGHTS[c.i])
        : null;
      return Object.assign({}, c, { box });
    });

    const histKey = `${st.record || ""}|${idLabel || ""}`;
    const prevScores = rankHistory.get(histKey) || null;
    const ranked = P.rankCameraCandidates(projected, prevScores);

    if (ranked.length) {
      const scoreMap = {};
      for (const r of ranked) scoreMap[r.i] = r.quality;
      rankHistory.set(histKey, scoreMap);
      if (rankHistory.size > 60) rankHistory.delete(rankHistory.keys().next().value);
    }

    const selected = allCamsEl.checked
      ? projected.filter((x) => x.url).sort((a, b) => a.i - b.i)
      : (ranked.length ? ranked.slice(0, 2) : projected.filter((x) => x.url).slice(0, 2));

    gridEl.classList.toggle("seven-mode", allCamsEl.checked);
    const gridWrapEl = gridEl.parentElement;
    if (gridWrapEl) gridWrapEl.classList.toggle("scroll-mode", allCamsEl.checked);
    statusEl.textContent = isZh()
      ? `帧 ${frameNum}${total ? "/" + total : ""} · ${idLabel ? "ID " + idLabel : "未选择目标"} · ${selected.length} 路`
      : `Frame ${frameNum}${total ? "/" + total : ""} · ${idLabel ? "ID " + idLabel : "Chưa chọn xe"} · ${selected.length} cam`;

    if (!st.selectedId) {
      emptyEl.hidden = false;
      emptyEl.textContent = isZh()
        ? "请在 Appen 中点击选择一个目标（或新建框）— 相机将自动实时投影。"
        : "Hãy click chọn một vật thể (hoặc tạo xe mới) trên Appen — Camera sẽ tự chiếu realtime.";
    } else if (!st.cube) {
      emptyEl.hidden = false;
      emptyEl.textContent = isZh()
        ? `已选中 ID ${idLabel}，但该目标在第 ${frameNum} 帧暂无框。`
        : `Đã chọn ID ${idLabel}, nhưng vật thể này chưa có box ở Frame ${frameNum}.`;
    } else if (st.sourceKind === "nearby") {
      emptyEl.hidden = false;
      emptyEl.textContent = isZh()
        ? `临时借用第 ${(st.nearFrame || 0) + 1} 帧坐标（第 ${frameNum} 帧暂无直接标注框）。`
        : `Đang mượn tạm tọa độ từ Frame ${(st.nearFrame || 0) + 1} (chưa có box trực tiếp ở Frame ${frameNum}).`;
    } else {
      emptyEl.hidden = true;
    }

    if (activeAbort) activeAbort.abort();
    activeAbort = new AbortController();
    const signal = activeAbort.signal;
    const gen = ++renderGeneration;
    const t0 = performance.now();

    const existingNodes = new Map(
      [...gridEl.querySelectorAll(":scope > .cam")].map((n) => [Number(n.dataset.cameraIndex), n])
    );
    const used = new Set();

    selected.forEach((camInfo, orderIdx) => {
      let card = existingNodes.get(camInfo.i);
      if (!card) {
        card = createCamCard(camInfo.i);
        gridEl.append(card);
      }
      used.add(card);
      card.style.order = String(orderIdx);
      card.querySelector(".camnum").textContent = "Cam " + (camInfo.i + 1);
      card.querySelector(".camname strong").textContent = localizeCamLabel(camInfo.label);

      const layer = card.querySelector(".zoomlayer");
      const cw = P.DEFAULT_WIDTHS[camInfo.i];
      const ch = P.DEFAULT_HEIGHTS[camInfo.i];
      layer.style.setProperty("--camera-ratio", `${cw} / ${ch}`);
      layer.style.setProperty("--cam-ratio-num", String(cw / ch));

      const overlayCanvas = card.querySelector("canvas.overlay-canvas");
      if (overlayEl.checked && camInfo.box) {
        overlayCanvas.hidden = false;
        drawOverlay(overlayCanvas, camInfo.box, idLabel);
      } else {
        overlayCanvas.hidden = true;
      }

      const focusBox = card.querySelector(".camera-focus");
      focusBox.querySelector(".camera-focus-title").textContent = `Cam ${camInfo.i + 1} Focus · ${camInfo.label}`;
      focusBox.hidden = !focusEl.checked || !camInfo.box;
      focusBox._lastBox = camInfo.box;
      focusBox._lastDisplayId = idLabel;

      if (camInfo.url) {
        fetchBitmap(camInfo.url, signal, cw).then(({ bitmap, fromCache }) => {
          if (gen !== renderGeneration || signal.aborted) return;
          const mainCanvas = card.querySelector("canvas.main-canvas");
          if (mainCanvas.width !== bitmap.width || mainCanvas.height !== bitmap.height) {
            mainCanvas.width = bitmap.width;
            mainCanvas.height = bitmap.height;
          }
          const ctx = mainCanvas.getContext("2d");
          ctx.drawImage(bitmap, 0, 0);

          focusBox._lastBitmap = bitmap;
          if (focusEl.checked && camInfo.box) {
            drawFocusCanvas(focusBox, bitmap, camInfo.box, idLabel);
          }

          const dt = Math.round(performance.now() - t0);
          perfEl.textContent = `${fromCache ? "0ms Cache" : dt + "ms"} · RAM: ${bitmapCache.size()}/${CACHE_LIMIT}`;
        }).catch(() => {});
      }
    });

    for (const [idx, node] of existingNodes.entries()) {
      if (!used.has(node)) node.remove();
    }

    if (st.adjacentImages && selected.length) {
      preloadAdjacent(st.adjacentImages, selected.slice(0, 2).map((s) => s.i));
    }
  }

  allCamsEl.onchange = () => currentState && renderState(currentState);
  overlayEl.onchange = () => currentState && renderState(currentState);
  focusEl.onchange = () => currentState && renderState(currentState);
  attrEl.onchange = () => currentState && renderState(currentState);
  if (hd4kEl) {
    hd4kEl.onchange = () => {
      bitmapCache.clear();
      if (currentState) renderState(currentState);
    };
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".fullscreen-fallback").forEach((x) => x.classList.remove("fullscreen-fallback"));
    }
  });

  if (window.cameraViewerBridge) {
    window.cameraViewerBridge.onStateUpdate((st) => renderState(st));
    window.cameraViewerBridge.getSnapshot().then((st) => {
      if (st) renderState(st);
    });
    if (window.cameraViewerBridge.onUiLanguageChanged) {
      window.cameraViewerBridge.onUiLanguageChanged(applyCameraViewerLanguage);
    }
    if (window.cameraViewerBridge.getUiLanguage) {
      window.cameraViewerBridge.getUiLanguage().then(applyCameraViewerLanguage).catch(() => {});
    }
  }
})();
