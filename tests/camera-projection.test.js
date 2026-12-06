"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../src/shared/camera-projection");

const FRONT_PINHOLE_CALIB = {
  camera: "cam.mid_center_top_tele.0",
  model: "pinhole",
  // Camera looking along vehicle +X (forward):
  // vehicle [x_fwd, y_left, z_up] -> cam [X = -y_left, Y = -z_up, Z = x_fwd]
  camera_to_vehicle: [
    0, 0, 1, 0,
    -1, 0, 0, 0,
    0, -1, 0, 1.5
  ],
  intrinsics: [2000, 2000, 1920, 1080],
  distortions: [0, 0, 0, 0, 0]
};

const FRONT_KANNALA_CALIB = {
  camera: "cam.mid_center_top_wide.0",
  model: "kannala-brandt",
  camera_to_vehicle: FRONT_PINHOLE_CALIB.camera_to_vehicle,
  intrinsics: [1200, 1200, 1920, 1080],
  distortions: [0.01, -0.002, 0, 0]
};

test("corners3D generates 8 finite corners for newly created cube", () => {
  const cube = {
    position: { x: 1, y: 1.5, z: 20 },
    dimension: { x: 2, y: 1.6, z: 4.5 },
    rotation: { x: 0, y: Math.PI / 6, z: 0 }
  };
  const pts = P.corners3D(cube);
  assert.equal(pts.length, 8);
  for (const pt of pts) {
    assert.equal(pt.length, 3);
    assert.ok(pt.every(Number.isFinite));
  }
});

test("projectPoint projects pinhole and kannala-brandt points and rejects behind-camera points", () => {
  const uvPin = P.projectPoint([20, 0, 1.5], FRONT_PINHOLE_CALIB);
  assert.deepEqual(uvPin, [1920, 1080]);

  const uvKb = P.projectPoint([20, 2, 1.5], FRONT_KANNALA_CALIB);
  assert.ok(uvKb && uvKb[0] < 1920 && Math.abs(uvKb[1] - 1080) < 1e-6);

  assert.equal(P.projectPoint([-5, 0, 1.5], FRONT_PINHOLE_CALIB), null);
});

test("projectCubeToCamera returns valid 2D box and rejects out-of-frame cube", () => {
  const inViewCube = {
    position: { x: 0, y: 1.5, z: 20 },
    dimension: { x: 2, y: 1.6, z: 4.5 },
    rotation: { x: 0, y: 0, z: 0 }
  };
  const box = P.projectCubeToCamera(inViewCube, FRONT_PINHOLE_CALIB, 0, 3840, 2160);
  assert.ok(box);
  assert.ok(box.left < box.right && box.top < box.bottom);
  assert.ok(Math.abs(box.cx - 1920) < 1);

  const behindCube = {
    position: { x: 0, y: 1.5, z: -15 },
    dimension: { x: 2, y: 1.6, z: 4.5 },
    rotation: { x: 0, y: 0, z: 0 }
  };
  assert.equal(P.projectCubeToCamera(behindCube, FRONT_PINHOLE_CALIB, 0, 3840, 2160), null);
});

test("rankCameraCandidates picks best 2 cameras by visibility and centrality", () => {
  const entries = [
    {
      i: 0,
      url: "https://example.com/cam0.jpg",
      box: { left: 1400, right: 2440, top: 700, bottom: 1460, w: 3840, h: 2160 }
    },
    {
      i: 1,
      url: "https://example.com/cam1.jpg",
      box: { left: 100, right: 500, top: 200, bottom: 500, w: 3840, h: 2160 }
    },
    {
      i: 3,
      url: "https://example.com/cam3.jpg",
      box: { left: 600, right: 1320, top: 500, bottom: 1000, w: 1920, h: 1536 }
    }
  ];
  const ranked = P.rankCameraCandidates(entries, null);
  assert.equal(ranked.length, 2);
  const top2 = ranked.slice(0, 2).map((x) => x.i);
  assert.ok(top2.includes(0) && top2.includes(3));
});

test("computeFocusCrop maintains 16:9 ratio and clamps zoom strength", () => {
  const box = { left: 1700, right: 2140, top: 900, bottom: 1260, w: 3840, h: 2160 };
  const c1 = P.computeFocusCrop(box, 3840, 2160, 1);
  const c2 = P.computeFocusCrop(box, 3840, 2160, 10); // clamped to 3
  assert.ok(c1 && c2);
  assert.ok(Math.abs(c1.cw / c1.ch - 16 / 9) < 1e-4);
  assert.ok(c2.cw < c1.cw);
  assert.equal(c2.strength, 3);
});

test("createLruCache evicts oldest entry and calls cleanup callback", () => {
  const closed = [];
  const cache = P.createLruCache(2, (val) => closed.push(val.id));
  cache.set("u1", { id: 1 });
  cache.set("u2", { id: 2 });
  // Touch u1 so u2 becomes oldest
  assert.equal(cache.get("u1").id, 1);
  cache.set("u3", { id: 3 });

  assert.equal(cache.size(), 2);
  assert.equal(cache.has("u2"), false);
  assert.deepEqual(closed, [2]);
});
