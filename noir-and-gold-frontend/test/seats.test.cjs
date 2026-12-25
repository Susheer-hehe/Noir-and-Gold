const assert = require("node:assert/strict");
const test = require("node:test");
const THREE = require("../vendor/three.min.js");
const { buildSync } = require("esbuild");

test("clicking chairs in the tour and on the floor plan flies to the selected side", () => {
  const output = buildSync({
    entryPoints: ["src/scene.js"],
    platform: "node",
    bundle: true,
    write: false,
    format: "cjs",
  });
  const mod = { exports: {} };
  new Function("module", "exports", output.outputFiles[0].text)(
    mod,
    mod.exports,
  );
  const draw = new Proxy(
    function () {
      return draw;
    },
    { get: () => draw },
  );
  let frame,
    scene,
    camera,
    selection,
    clock = 0;
  const listeners = {};
  const canvas = {
    style: {},
    remove() {},
    getContext: () => draw,
    appendChild() {},
    addEventListener(name, callback) {
      listeners[name] = callback;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 1440, height: 900 };
    },
  };
  class Renderer {
    shadowMap = {};
    domElement = canvas;
    setSize() {}
    setPixelRatio() {}
    dispose() {}
    render(s, c) {
      scene = s;
      camera = c;
    }
  }
  Object.assign(global, {
    window: global,
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    THREE: { ...THREE, WebGLRenderer: Renderer },
    document: { createElement: () => canvas, addEventListener() {} },
    requestAnimationFrame(f) {
      frame = f;
      return 1;
    },
    cancelAnimationFrame() {},
    addEventListener() {},
  });
  const engine = mod.exports.mountScene(
    canvas,
    () => {},
    (s) => (selection = s),
  );
  function finish() {
    for (let i = 0; i < 60; i++) frame((clock += 100));
    camera.updateMatrixWorld();
  }
  function click(point) {
    const v = point.clone().project(camera);
    assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1);
    selection = null;
    listeners.click({ clientX: (v.x + 1) * 720, clientY: (1 - v.y) * 450 });
    assert.ok(selection);
  }
  engine.update("tour", 1, [], null);
  finish();
  scene.updateMatrixWorld(true);
  const chairs = new Set();
  scene.traverse((o) => {
    if (Number.isFinite(o.userData.angle)) chairs.add(o.parent);
  });
  const seats = [...chairs].map((g) => ({
    point: g.position.clone().setY(0.62),
    ...g.children[0].userData,
  }));
  assert.equal(seats.length, 60);
  const front = seats.find(
    (s) => s.top.userData.tableData.id === 4 && s.angle === 0,
  );
  click(front.point);
  assert.equal(selection.number, 4);
  assert.equal(selection.angle, 0);
  engine.update("reserve", 1, [], selection);
  frame((clock += 100));
  const rows = Array.from(new Set(seats.map((s) => s.top))).map((t) => ({
    number: t.userData.tableData.id,
    zone: t.userData.tableData.zone,
    status: "available",
  }));
  engine.update("reserve", 1, rows, selection);
  finish();
  assert.ok(camera.position.distanceTo(front.point) < 2);
  assert.equal(rows.length, 13);
  for (const seat of seats) {
    engine.update("reserve", 1, rows, null);
    finish();
    click(seat.point);
    assert.equal(selection.number, seat.top.userData.tableData.id);
    assert.equal(selection.angle, seat.angle);
    engine.update("reserve", 1, rows, selection);
    finish();
    assert.ok(camera.position.distanceTo(seat.point) < 2);
  }
  console.log("Tested", seats.length, "chairs");
  engine.dispose();
});
