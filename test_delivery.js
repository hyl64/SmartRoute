// 场景测试只使用 Node 内置模块，运行网页实际使用的 C/Wasm 与 JS 队列。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let seed = 2026;
const math = Object.create(Math);
math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noop = () => {};
const env = vm.createContext({
  atob,
  assert,
  setInterval: noop,
  Math: math,
  console,
  toast: noop,
  closeModal: noop,
  save: noop,
  navigate: noop,
  updateLive: noop,
  peakReport: noop,
  page: 'home',
  document: { querySelector: () => null },
});
for (const name of ['engine', 'campus', 'model', 'map']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'web', name + '.js'), 'utf8'), env);
}
vm.runInContext('(' + run.toString() + ')()', env);
function run() {
  globalThis.S = seedData();
  initTracks();
  assert.equal(new Set(S.edges.map((e) => [e.a, e.b].sort().join())).size, S.edges.length);
  for (const n of S.nodes) assert.ok(route(0, n.id).path.length);
  const r = rider(1),
    pathBefore = r.track.ids.join();
  const joins = (e, a, b) => (e.a === a && e.b === b) || (e.a === b && e.b === a);
  toggleRoad(S.edges.findIndex((e) => joins(e, 35, 19)));
  assert.notEqual(pathBefore, r.track.ids.join());
  for (const e of S.edges) if (e.a === 19 || e.b === 19) e.closed = true;
  reroute();
  assert.equal(r.track, null);
  restoreRoads();
  assert.ok(r.track);
  assert.equal(autoDispatch(S.orders.filter((o) => o.status === 'pending')), 6);
  simulatePeak();
  const ids = S.sim.ids.slice();
  assert.equal(ids.length, 50);
  S.paused = true;
  const x = r.pos;
  stepSim(1);
  assert.equal(x, r.pos);
  S.paused = false;
  for (let tick = 0; tick < 600 && S.sim; tick++) stepSim(1);
  assert.equal(S.lastRun.count, 50);
  assert.ok(ids.every((id) => findOrder(id).status === 'done'));
  console.log('PASS: graph, rerouting, isolation + recovery, assignment, pause, 50/50 delivered');
}
