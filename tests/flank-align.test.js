"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const flank = require("../src/extension/js/core/flank-align.js");

function localToWorld(yaw, lx, ly, lz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [c * lx + s * lz, ly, -s * lx + c * lz];
}

function push(arr, x, y, z) {
  arr.push(x, y, z);
}

/**
 * Car body in its own frame, then placed in the world at `carYaw`.
 * Right wall x = +wall, left wall x = -wall, length along z.
 */
function buildCloud(opts) {
  const carYaw = opts.carYaw || 0;
  const wall = opts.wall;
  const halfLen = opts.halfLen;
  const pts = [];
  const yBody = opts.yBody;
  for (let z = -halfLen; z <= halfLen; z += opts.zStep) {
    for (let k = 0; k < opts.rows; k++) {
      const y = yBody + (k - (opts.rows - 1) / 2) * 0.04;
      const jx = (Math.random() - 0.5) * (opts.jitter || 0);
      const jz = (Math.random() - 0.5) * (opts.jitter || 0);
      let w = localToWorld(carYaw, wall + jx, y, z + jz);
      push(pts, w[0], w[1], w[2]);
      w = localToWorld(carYaw, -wall + jx, y, z + jz);
      push(pts, w[0], w[1], w[2]);
    }
  }
  return pts;
}

function cube(yaw) {
  return {
    position: { x: 0, y: 0, z: 0 },
    dimension: { x: 2, y: 1.6, z: 4.8 },
    rotation: { x: 0, y: yaw || 0, z: 0 }
  };
}

function faceX(res) {
  // Right face x in the box frame before the shift is dx/2; after the shift
  // the world position of the right face along world +X (yaw applied).
  const ry = res.rotation.y;
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const hx = res.dimension.x / 2;
  return {
    right: [res.position.x + c * hx, res.position.z - s * hx],
    left: [res.position.x - c * hx, res.position.z + s * hx]
  };
}

function distPointToFaceLine(px, pz, faceOrigin, yaw) {
  // Face is a line through faceOrigin along the box forward axis.
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const vx = px - faceOrigin[0];
  const vz = pz - faceOrigin[1];
  // Perpendicular distance in the xz plane.
  return Math.abs(vx * fz - vz * fx);
}

test("straightens a 10° side wall and sits flush in one press", () => {
  const wall = 0.86;
  const carYaw = 10 * Math.PI / 180;
  const pts = buildCloud({
    carYaw: carYaw,
    wall: wall,
    halfLen: 2.05,
    zStep: 0.08,
    rows: 3,
    yBody: -0.22,
    jitter: 0.012
  });
  // Bumper corners bulge outward and must not steal the face.
  for (let i = 0; i < 8; i++) {
    const w = localToWorld(carYaw, wall + 0.18, -0.22, 2.15);
    push(pts, w[0], w[1], w[2]);
  }
  // Short mirror inside the lower band, 30cm outside the door.
  for (let z = 0.15; z <= 0.38; z += 0.04) {
    const w = localToWorld(carYaw, wall + 0.28, -0.18, z);
    push(pts, w[0], w[1], w[2]);
  }
  // Roof rail, outside the lower band.
  for (let z = -1.5; z <= 1.5; z += 0.1) {
    const w = localToWorld(carYaw, wall + 0.22, 0.7, z);
    push(pts, w[0], w[1], w[2]);
  }

  const res = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  assert.ok(res);
  assert.ok(Math.abs(res.rotation.y - carYaw) < 0.6 * Math.PI / 180, "yaw " + res.rotation.y);

  const faces = faceX(res);
  let worst = 0;
  for (let z = -1.2; z <= 1.2; z += 0.3) {
    const w = localToWorld(carYaw, wall, -0.22, z);
    const d = distPointToFaceLine(w[0], w[2], faces.right, res.rotation.y);
    if (d > worst) worst = d;
  }
  assert.ok(worst < 0.03, "gap " + worst);

  const again = flank.computeTopFlankAlignTransform({
    position: res.position,
    dimension: res.dimension,
    rotation: res.rotation
  }, pts, 1, { widthStrategy: "smart" });
  assert.ok(again);
  assert.equal(again.unchanged, true);
  assert.ok(Math.abs(again.rotation.y - res.rotation.y) < 1e-6);
});

test("recovers an 18° miss without dropping the swept wall", () => {
  const carYaw = 18 * Math.PI / 180;
  const wall = 0.9;
  const pts = buildCloud({
    carYaw: carYaw,
    wall: wall,
    halfLen: 2.1,
    zStep: 0.07,
    rows: 2,
    yBody: -0.2,
    jitter: 0.01
  });
  const res = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  assert.ok(res);
  assert.ok(Math.abs(res.rotation.y - carYaw) < 0.8 * Math.PI / 180, "yaw " + (res.rotation.y * 180 / Math.PI));
});

test("left key hugs the left wall, not the right one", () => {
  const carYaw = -7 * Math.PI / 180;
  const wall = 0.84;
  const pts = buildCloud({
    carYaw: carYaw,
    wall: wall,
    halfLen: 2,
    zStep: 0.09,
    rows: 2,
    yBody: -0.25,
    jitter: 0.01
  });
  const res = flank.computeTopFlankAlignTransform(cube(0), pts, -1, { widthStrategy: "smart" });
  assert.ok(res);
  assert.equal(res.side, -1);
  assert.ok(Math.abs(res.rotation.y - carYaw) < 0.7 * Math.PI / 180);
  const faces = faceX(res);
  const sample = localToWorld(carYaw, -wall, -0.25, 0);
  const gap = distPointToFaceLine(sample[0], sample[2], faces.left, res.rotation.y);
  assert.ok(gap < 0.03, "left gap " + gap);
});

test("already flush and straight does not walk when pressed again", () => {
  const wall = 1;
  const pts = buildCloud({
    carYaw: 0,
    wall: wall,
    halfLen: 2,
    zStep: 0.1,
    rows: 2,
    yBody: -0.2,
    jitter: 0.008
  });
  const first = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  assert.ok(first);
  assert.ok(Math.abs(first.rotation.y) < 0.4 * Math.PI / 180);
  const second = flank.computeTopFlankAlignTransform({
    position: first.position,
    dimension: first.dimension,
    rotation: first.rotation
  }, pts, 1, { widthStrategy: "smart" });
  assert.equal(second.unchanged, true);
});

test("raw mode can sit on the outer mirror, smart mode stays on the door", () => {
  const pts = buildCloud({
    carYaw: 0,
    wall: 0.8,
    halfLen: 1.8,
    zStep: 0.08,
    rows: 2,
    yBody: -0.2,
    jitter: 0.005
  });
  for (let z = -1.4; z <= 1.4; z += 0.05) {
    push(pts, 1.15, 0.35, z);
  }
  const smart = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  const raw = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "raw" });
  assert.ok(smart && raw);
  const smartFace = faceX(smart).right[0];
  const rawFace = faceX(raw).right[0];
  assert.ok(Math.abs(smartFace - 0.8) < 0.04, "smart face " + smartFace);
  assert.ok(rawFace > 1.05, "raw face " + rawFace);
});

test("a curved nose does not stop the straight flank from rotating", () => {
  const carYaw = 8 * Math.PI / 180;
  const wall = 0.85;
  const pts = buildCloud({
    carYaw: carYaw,
    wall: wall,
    halfLen: 1.15,
    zStep: 0.07,
    rows: 3,
    yBody: -0.22,
    jitter: 0.01
  });
  // Nose occupies the front end and bends inward, like the cloud in the screenshot.
  // Shift the straight section back so the nose sits at +Z.
  for (let z = 1.2; z <= 2.25; z += 0.05) {
    const inward = 0.55 * Math.sin(((z - 1.2) / 1.05) * Math.PI / 2);
    for (let k = 0; k < 4; k++) {
      const y = -0.28 + k * 0.08;
      const w = localToWorld(carYaw, wall - inward, y, z);
      push(pts, w[0], w[1], w[2]);
    }
  }
  const res = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  assert.ok(res);
  assert.ok(Math.abs(res.rotation.y - carYaw) < 1.0 * Math.PI / 180, "yaw deg " + (res.rotation.y * 180 / Math.PI));
  const faces = faceX(res);
  let worst = 0;
  for (let z = -1; z <= 0.8; z += 0.3) {
    const w = localToWorld(carYaw, wall, -0.22, z);
    const d = distPointToFaceLine(w[0], w[2], faces.right, res.rotation.y);
    if (d > worst) worst = d;
  }
  assert.ok(worst < 0.04, "gap " + worst);
});

test("a sparse cloud cannot spin the box", () => {
  const pts = [];
  // Thin side, already parallel to the box. A few returns step inward at the nose.
  for (let z = -1.6; z <= 1.2; z += 0.28) {
    push(pts, 0.82, -0.22, z);
    push(pts, 0.8, -0.05, z);
    push(pts, -0.78, -0.2, z);
  }
  for (let i = 0; i < 6; i++) {
    const z = 1.25 + i * 0.12;
    push(pts, 0.82 - i * 0.08, -0.1, z);
  }
  // Two stray points that would define a steep false flank on their own.
  push(pts, 1.15, -0.15, -1.4);
  push(pts, 0.45, -0.15, 0.9);
  const res = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  assert.ok(res);
  assert.ok(Math.abs(res.rotation.y) < 2 * Math.PI / 180, "yaw deg " + (res.rotation.y * 180 / Math.PI));
});

test("a box that is already parallel only slides onto the wall", () => {
  const wall = 0.72;
  const pts = buildCloud({
    carYaw: 0,
    wall: wall,
    halfLen: 2,
    zStep: 0.08,
    rows: 3,
    yBody: -0.22,
    jitter: 0.01
  });
  const res = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  assert.ok(res);
  assert.equal(res.unchanged, false);
  assert.ok(Math.abs(res.rotation.y) < 0.4 * Math.PI / 180, "yaw " + res.rotation.y);
  const gap = Math.abs(faceX(res).right[0] - wall);
  assert.ok(gap < 0.03, "gap " + gap);
});

test("a 150k cloud still finishes well under a frame", () => {
  const pts = [];
  for (let i = 0; i < 150000; i++) {
    push(pts, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 40);
  }
  const body = buildCloud({
    carYaw: 6 * Math.PI / 180,
    wall: 0.88,
    halfLen: 2,
    zStep: 0.06,
    rows: 2,
    yBody: -0.2,
    jitter: 0.01
  });
  for (let i = 0; i < body.length; i++) pts.push(body[i]);
  const t0 = process.hrtime.bigint();
  const res = flank.computeTopFlankAlignTransform(cube(0), pts, 1, { widthStrategy: "smart" });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(res);
  assert.ok(Math.abs(res.rotation.y - 6 * Math.PI / 180) < 0.8 * Math.PI / 180, "yaw");
  assert.ok(ms < 40, "ms " + ms.toFixed(1));
});
