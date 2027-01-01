const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const run = (frames, pools = 0) => BF.compute(BF.merge(BF.DEFAULTS, { bays: { street: 0 }, setbacks: { front: 5, rear: 5, left: 5, right: 5 }, site: { frontage: 30, depth: 40 }, floors: { basement: 1, commercial: 0, residential: 8 },
  heights: { residential: 3, basement: 3.5 }, extras: { pools }, wall: { frames } }));
const line = (r, code) => cost(r).elements.find((e) => e.code === code).cost;
const plain = run([]);
near(line(plain, 'B2010fr'), 0, 'nothing unless entered'); ok(plain.frames === null, 'nothing drawn');
const a = run([{ floors: '2-6', face: 'street', spacing: 4, width: 0.8, bands: 3, band: 0.5, off: 1.5 }]);
near(a.quantities.wallFrameArea, 84, 'its solid face'); near(line(a, 'B2010fr'), 84 * 1500, '$1,500 a m²');
ok(a.frames.quads.length === 5 + 3, 'five piers and three bands drawn');
const wall = a.surfaces.find((s) => s.floor === 'L2' && s.face === 'street' && s.tag === 'wall').geom;
near(wall.y0 - a.frames.quads[0][0][1], 1.5, '1.5 m out from the wall'); near(a.frames.quads[0][2][2] - a.frames.quads[0][0][2], 15, 'a pier is the five storeys high'); near(a.frames.quads[7][2][2], a.frames.quads[0][2][2], 'the last band is at the top');
near(run([{ floors: '2-6', face: 'street', spacing: 4, width: 0.8 }]).quantities.wallFrameArea, 60, 'piers alone'); near(run([{ floors: '2-6', face: 'street', bands: 3, band: 0.5 }]).quantities.wallFrameArea, 30, 'bands alone');
for (const k of ['gea', 'exposedWallArea', 'residentialWindowArea', 'roofArea', 'concretePlacedAbove']) ok(a.quantities[k] === plain.quantities[k], `${k} does not move`);
ok(a.assumptions.some((t) => /piers and bands/.test(t)), 'said');
{ const bad = run([{ floors: '2-6' }, { spacing: 4 }]); ok(bad.quantities.wallFrameArea === 0 && bad.inputIssues.length === 2, 'a row with no piers and no bands is dropped and said'); }
near(line(run([], 0.5), 'F104p'), line(run([], 1), 'F104p') / 2, 'half a pool');
console.log(`frames: ${passed} checks passed`);
