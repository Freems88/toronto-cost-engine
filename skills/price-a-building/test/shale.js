const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const row = (c, code) => c.elements.find((e) => e.code === code).cost;
const base = { site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, sides: { left: 'exposed', right: 'exposed' },
  floors: { basement: 1, commercial: 0, residential: 10 }, bays: { street: 0, rear: 0, left: 0, right: 0 },
  balconies: { street: 0, rear: 0, left: 0, right: 0 }, bylaw: { type: 'none' }, heights: { p1: 3, basement: 3, residential: 3 }, useMix: { basement: [{ use: 'parking' }] } };
const run = (foundation, over = {}) => BF.compute(BF.merge({ ...base, ...over }, { foundation }));

const plain = run({}), P = plain.quantities, cP = cost(plain);
for (const k of ['shaleExcavation', 'shaleFaceArea', 'shaleShotcreteArea', 'shaleProtectionArea', 'caissonConcrete', 'anchorLength', 'upliftPressure']) ok(P[k] === 0, `${k}: none`);
const deep = run({ shaleDepth: 40 });
for (const k of Object.keys(P)) assert.deepStrictEqual(deep.quantities[k], P[k], `shale at 40 m: ${k} the same`); passed++;
near(cost(deep).total, cP.total, 'shale at 40 m: the same cost');

const S = run({ shaleDepth: 2 }), q = S.quantities, c = cost(S);
near(q.shaleBulkExcavation, 780, 'bulk: 600 × (3.3 − 2)'); near(q.bulkExcavation, P.bulkExcavation, 'the dig itself is the same');
near(q.shoringArea, 330, 'the shored face: 100 × 3.3'); near(q.shaleFaceArea, 30, 'its sound shale: 100 × (3.3 − 3)');
ok(q.bearingPressure === 3500 && q.foundationType === 'pads', 'footings on sound shale'); near(q.padWidth, 2, 'the least pad');
near(q.shalePitExcavation, 166.224, 'every pit is in shale'); near(q.trenchExcavation, 166.224, 'and they are all the pits');
near(row(c, 'A2010rb'), 31200, 'bulk'); near(row(c, 'A2010rt'), 13297.92, 'pits'); near(row(c, 'A2010rd'), 14193.36, 'haul');
near(row(c, 'A2010rs'), 5250, 'the face'); near(row(c, 'A2010rc'), 3000, 'shotcrete'); near(row(c, 'A2010rp'), 2400, 'protection for the waterproofing'); near(row(c, 'A2010s'), 240000, 'the shoring above it');
near(q.shalePileLength, 10, 'piles into shale'); near(row(c, 'A2010sp'), 7000, 'and their cost');
near(c.elements.reduce((a, e) => a + e.cost, 0), c.packages.reduce((a, p) => a + p.cost, 0), 'elements and packages agree');
const tight = run({ shaleDepth: 2, shaleShotcrete: 0, shaleProtection: 0 }).quantities;
near(tight.shaleFaceArea, 30, 'a sound face is still held'); ok(tight.shaleShotcreteArea === 0 && tight.shaleProtectionArea === 0, 'and either layer can be left out');
const w = run({ shaleDepth: 3 }).quantities;
near(w.shaleBulkExcavation, 180, '600 × 0.3'); ok(w.shaleFaceArea === 0 && w.bearingPressure === 300, 'weathered: shored, soil bearing');
const raft = run({ type: 'raft', shaleDepth: 2 }).quantities; near(raft.shaleBulkExcavation, 1320, 'raft on shale'); ok(raft.foundationType === 'raft' && raft.shalePitExcavation === 0, 'a chosen raft stays');

const slope = run({ shaleDepth: 2.3, excavation: 'unshored' }, { site: { frontage: 30, depth: 40 }, setbacks: { front: 5, rear: 5, left: 5, right: 5 } }).quantities;
near(slope.shaleBulkExcavation, 715.1733, 'the bottom metre of a sloped dig'); ok(slope.shaleFaceArea === 0, 'no shored face');

const K = run({ type: 'caissons', shaleDepth: 8 }), k = K.quantities;
ok(k.foundationType === 'caissons' && k.caissonCount === 20, 'twenty caissons'); near(k.caissonLength, 120, '20 × 6 m'); near(k.caissonConcrete, 83.1385, 'their concrete');
near(k.foundationConcrete, 149.472, 'the grade beam and caps'); near(row(cost(K), 'A10k'), 124707.7, '83.1385 × 1,500', 1);
near(K.foundations.boxes.filter((b) => b.kind === 'caisson').reduce((a, b) => a + (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0), 0), 83.1385, 'the 3D boxes hold the same concrete');
const none = run({ type: 'caissons' }); ok(none.quantities.foundationType === 'pads' && none.flags.some((f) => /Caissons chosen/.test(f)), 'no depth to shale: footings, and said');

const heavy = run({ type: 'raft', groundwaterDepth: 2, shaleDepth: 8 }).quantities; near(heavy.upliftPressure, 21.582, 'pressure'); ok(heavy.anchorCount === 0, 'the building holds itself down');
const light = run({ type: 'raft', groundwaterDepth: 0, shaleDepth: 8 }, { floors: { basement: 1, commercial: 0, residential: 1 } }), L = light.quantities;
near(L.upliftForce, 3433.32, 'the pull left over'); ok(L.anchorCount === 4, 'four anchors'); near(L.anchorLength, 43.2, '4 × 10.8 m'); near(row(cost(light), 'A10u'), 19440, '43.2 × 450');
near(run({ type: 'raft', groundwaterDepth: 0 }, { floors: { basement: 1, commercial: 0, residential: 1 } }).quantities.anchorLength, 60, 'depth to shale not given: 15 m each');
ok(run({ type: 'caissons', groundwaterDepth: 2, shaleDepth: 8 }).flags.some((f) => /has to be drained for good/.test(f)), 'water above the dig and no raft: said');

ok(run({ shaleDepth: -2 }).inputIssues.length > 0, 'a negative depth');
console.log(`shale: ${passed} checks passed`);
