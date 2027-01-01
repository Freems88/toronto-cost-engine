const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const el = (c, code) => c.elements.find((e) => e.code === code);
const run = (n, foundation = {}, over = {}) => BF.compute(BF.merge({ site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, sides: { left: 'exposed', right: 'exposed' },
  floors: { basement: n, commercial: 0, residential: 10 }, bays: { street: 0, rear: 0, left: 0, right: 0 }, balconies: { street: 0, rear: 0, left: 0, right: 0 }, bylaw: { type: 'none' },
  heights: { p1: 3, basement: 3, residential: 3 }, useMix: { basement: [{ use: 'parking' }] }, ...over }, { foundation: { type: 'pads', ...foundation } }));

const one = run(1).quantities;
for (const k of ['deepShoring', 'deepDig', 'deepWallConcrete', 'drawdownVolume']) ok(one[k] === 0, `one level: no ${k}`);

const r4 = run(4), q = r4.quantities, c = cost(r4);
near(q.deepShoring, 1404.5, '100 m × 14.045'); near(q.deepDig, 8427, '600 m² × 14.045');
near(q.deepWallConcrete, 12.5, 'the wall ends at 12 m: 100 × 0.01 × 5² ÷ 2'); near(q.drawdownVolume, 4380, '600 × (12.3 − 5)');
near(el(c, 'A2010sd').cost, 168540, '× $120'); near(el(c, 'A2010bd').cost, 16854, '× $2'); near(el(c, 'A2010w').cost, 78840, '× $18');
near(el(c, 'A20').components.find((x) => x.id === 'place').qty, 372.5, 'wall concrete: 1,200 m² × 0.3 + 12.5');
ok(r4.assumptions.some((a) => /^Below 7 m, each metre/.test(a)) && r4.assumptions.some((a) => /^Water taken at 5 m/.test(a)), 'both listed as assumptions');

near(q.liftedDig, 2880, 'below the ramp'); near(q.pitStairs, 18.6, 'stairs'); near(q.pitLabour, 7200, '600 × (2 + 4 + 6)');
near(el(c, 'A2010h').cost, 43200, '× $15'); near(el(c, 'A2010ts').cost, 37200, '× $2,000'); near(el(c, 'A2010l').cost, 43200, '× $6');
ok(one.liftedDig === 0 && one.pitLabour === 0, 'one level: a ramp does'); near(one.pitStairs, 0.6, 'and hardly any stair');
ok(run(4, {}, { site: { frontage: 50, depth: 60 } }).quantities.liftedDig === 0, 'a large hole: the ramp reaches 16.5 m');

near(q.rigPlatformVolume, 420, 'platform'); near(one.rigPlatformVolume, 42, 'one level'); near(el(c, 'A2010rg').cost, 29400, '× $70');
near(run(4, {}, { site: { frontage: 50, depth: 60 } }).quantities.rigPlatformVolume, 1444.8, 'a large site: a strip, corners once');
near(run(4, { rigPlatformWidth: 5, rigPlatformDepth: 0.5 }).quantities.rigPlatformVolume, 200, '400 × 0.5'); ok(run(0).quantities.rigPlatformVolume === 0, 'no garage: none');
near(run(4, { rigPlatformDepth: 0 }).quantities.bulkExcavation, q.bulkExcavation, 'not in the dig'); ok(r4.assumptions.some((a) => /drill rigs work from a platform/.test(a)), 'listed');

near(run(4, { groundwaterDepth: 9 }).quantities.drawdownVolume, 1980, '600 × (12.3 − 9)');
near(run(4, { type: 'raft' }).quantities.drawdownVolume, 4920, '600 × (12.3 + 0.9 − 5)');
ok(run(4, { type: null, bearingPressure: 3000, tallBearingPressure: 3000 }).quantities.foundationType === 'pads', 'water taken at 5 m: still pads');

const s = run(4, { shaleDepth: 8 }).quantities; near(s.deepShoring, 200, 'to sound shale only'); near(s.deepDig, 8427, 'the whole dig');
near(s.shalePileLength, 66.667, 'piles 2 m on into it, 3 m apart: 100 ÷ 3 × 2'); ok(q.shalePileLength === 0, 'none in soil');

const slope = run(4, { excavation: 'unshored' }, { site: { frontage: 60, depth: 70 }, setbacks: { front: 20, rear: 20, left: 20, right: 20 } }).quantities;
near(slope.deepDig, 12153.33, 'sloped'); ok(slope.deepShoring === 0 && slope.rigPlatformVolume === 0, 'no shoring, none added');

const two = run(2, { deepFrom: 2 }, { belowGrade: { extent: 'site', rows: [{ level: 1, left: 0, right: 0, front: 0, rear: 0 }, { level: 2, left: 0, right: 10, front: 0, rear: 0 }] } }).quantities;
near(two.deepDig, 600 * 0.845 + 300 * 8.4, 'dig, level by level'); near(two.deepShoring, 100 * 0.845 + 80 * 8.4, 'shoring, level by level');
near(two.rigPlatformVolume, 420, 'levels of different outlines: the top one, 600 m² × 0.7'); near(two.drawdownVolume, 300 * 1.3, 'only the lower level is under water');

const T = [1, 2, 3, 4, 5, 6].map((n) => cost(run(n)).elements.filter((e) => /^(A2010(sd|bd|w)?[bdst]?$|A20)/.test(e.code)).reduce((a, e) => a + e.cost, 0));
for (let n = 3; n < 6; n++) ok(T[n] - T[n - 1] > T[n - 1] - T[n - 2], `level ${n + 1} adds more than level ${n}`);
console.log(`garage-depth: ${passed} checks passed`);
