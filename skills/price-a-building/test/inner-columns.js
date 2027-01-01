const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const BASE = { site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, sides: { left: 'exposed', right: 'exposed' }, bylaw: { type: 'none' }, bays: { street: 0, rear: 0, left: 0, right: 0 },
  balconies: { street: 0, rear: 0, left: 0, right: 0 }, floors: { basement: 1, commercial: 1, residential: 2 }, useMix: { basement: [{ use: 'parking' }], L1: [{ use: 'parking' }] }, tall: { structure: false } };
const run = (x = {}) => BF.compute(BF.merge(BASE, x)), inner = (r) => r.concreteWork.columns.filter((c) => c.kind === 'inner'), at = (r, l) => r.floors.find((f) => f.label === l);

const r = run(), g = at(r, 'L1'), h = g.height - 0.2;
ok(inner(r).length === 1 && inner(r)[0].floor === 'L1' && inner(r)[0].count === 6, 'six inside columns, on the parking floor alone');
near(inner(r)[0].volume, 6 * h * 0.45 * 0.45, 'six, the storey less the slab, 0.45 m square'); near(inner(r)[0].form, 6 * h * 4 * 0.45, 'formed on four sides');
const none = run({ structure: { innerColumnShare: 0 } });
near(r.quantities.aboveColumnConcrete - none.quantities.aboveColumnConcrete, 6 * h * 0.45 * 0.45, 'the only concrete added'); ok(none.quantities.innerColumnCount === 0 && r.quantities.innerColumnCount === 6, 'counted apart');
near(cost(r).elements.find((e) => e.code === 'B1010k').qty, r.concreteWork.columns.reduce((a, c) => a + c.volume, 0), 'and priced with the columns above grade');
ok(inner(run({ structure: { innerColumnShare: 0.5 } }))[0].count === 3, 'half of them, when the drawings show half: round(6 × 0.932 × 0.5) = 3');
ok(inner(run({ useMix: { L1: [{ use: 'residential', area: 300 }, { use: 'parking' }] } }))[0].count === 3, 'the homes\' half stands on their walls');
ok(inner(run({ site: { frontage: 7 } })).length === 0, 'a narrow floor spans wall to wall');
ok(inner(run({ structure: { aboveGrade: 'woodFrame', timberFromStorey: 2 }, useMix: { L2: [{ use: 'office' }] } })).map((c) => c.floor).join() === 'L1', 'wood from the 2nd: inside columns on the 1st only');
const T = BF.compute(BF.merge(BASE, { floors: { residential: 40 }, tall: { structure: true } })), col = (k) => T.concreteWork.columns.find((c) => c.floor === 'L1' && c.kind === k);
ok(col('inner').size > col(undefined).size, 'under 41 storeys the inside column is the bigger');
ok(T.assumptions.some((a) => /^Inside columns on floors above grade with no homes ⚑: 6 in concrete/.test(a)), 'listed as a draft');

near(r.quantities.garageCeilingArea, 600, 'under the homes, not under more parking');
near(cost(r).elements.find((e) => e.code === 'B2016g').cost, 600 * 60, 'at the draft $60 a m²');
near(run({ useMix: { L1: [{ use: 'retail', area: 300 }, { use: 'parking' }] } }).quantities.garageCeilingArea, 600, 'half over each level');
near(run({ parking: { ceilingInsulation: 0 } }).quantities.garageCeilingArea, 0, 'a heated garage: none');
near(run({ useMix: { basement: [{ use: 'storage' }], L1: [{ use: 'retail' }] } }).quantities.garageCeilingArea, 0, 'no parking: none');
console.log(`inner-columns: ${passed} passed`);
