// Node 18+，使用内置断言，验证与浏览器相同的 WebAssembly 文件。
'use strict';
const assert = require('node:assert/strict');
require('../web/engine.js');
const E = globalThis.Engine;
const nodes = [[0, 0], [3, 4], [6, 8], [1, 0]].map(([x, y], id) => ({x, y, id}));
const edges = [{a: 0, b: 1}, {a: 1, b: 2}, {a: 0, b: 3}];
assert.deepEqual(E.path(nodes, edges, 0, 2), {path:[0,1,2], distance:10, visited:[0,1,2]});
assert.deepEqual(E.path(nodes, edges, 0, 2, 'dijkstra').visited, [0,3,1,2]);
assert.deepEqual(E.optimize(nodes, edges, 0, [2,1,1]), {order:[1,1,2], distance:10});
assert.deepEqual(E.optimize(nodes, edges, 0, []), {order:[], distance:0});
assert.throws(() => E.optimize(nodes, edges, 0, Array(11).fill(1)), RangeError);
edges[1].closed = true;
assert.deepEqual(E.path(nodes, edges, 0, 2), {path:[], distance:Infinity, visited:[0,1,3]});
assert.deepEqual(E.optimize(nodes, edges, 0, [1,2]), {order:[], distance:Infinity});
edges[1].closed = false;
assert.equal(E.path(nodes, edges, 0, 2).distance, 10);
assert.deepEqual(E.rank([{distance:500,load:0,detour:0,urgent:true},{distance:0},{distance:Infinity}]),
  [{index:1,score:100},{index:0,score:67.5},{index:2,score:0}]);
const day = d => Array.from({length:24}, (_, h) => h + 2*d);
assert.deepEqual(E.forecast([day(0),day(1),day(2)]),day(3));
assert.deepEqual(E.forecast([]),Array(24).fill(0));
assert.throws(() => E.forecast([[2,3,4]]),TypeError);
console.log('PASS: browser bridge and embedded WebAssembly');
