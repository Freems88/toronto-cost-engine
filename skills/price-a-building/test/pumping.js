const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const near = (a, b, m, tol = 1e-6) => { assert.ok(Math.abs(a - b) < tol, `${m}: got ${a}, expected ${b}`); passed++; };
const build = (n, extra = {}) => BF.compute(BF.merge({ site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, bylaw: { type: 'none' }, stepbacks: [], bays: { street: 0 },
  floors: { basement: 0, commercial: 0, residential: n }, heights: { residential: 3, commercial: 3 }, structure: { aboveGrade: 'concrete' } }, extra));
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const lines = (r) => cost(r).elements.flatMap((e) => e.components);
const placed = (r) => lines(r).filter((c) => c.item === 'concrete-place').reduce((a, c) => a + (c.qty || 0), 0);

near(build(10).quantities.pumpedShareAbove, 0.299, '10 storeys');
near(build(40).quantities.pumpedShareAbove, 0.569, '40 storeys');
near(build(60).quantities.pumpedShareAbove, (44 * 0.605 + 16) / 60, '60 storeys, all of it from the 45th');
near(build(4, { stepbacks: [{ fromStorey: 3, front: 10 }] }).quantities.pumpedShareAbove, 0.2414, 'by floor area');

const deep = { floors: { basement: 2, commercial: 1, residential: 9 }, heights: { residential: 3, commercial: 4, basement: 3, parapet: 1.2 } };
for (const [name, r] of [['plain', build(6)], ['two basements', build(9, deep)], ['party walls', build(9, { ...deep, sides: { left: 'party', right: 'party' }, structure: { aboveGrade: 'concrete', partyWalls: 'concrete' } })],
  ['tall, thicker walls', build(40)], ['stepped', build(9, { ...deep, stepbacks: [{ fromStorey: 5, front: 5 }] })]]) {
  const q = r.quantities;
  near(q.concretePlacedBelow + q.concretePlacedAbove, placed(r), `${name}: volume placed`, 1e-4);
  near(q.pumpedConcrete, 0.2 * q.concretePlacedBelow + q.pumpedShareAbove * q.concretePlacedAbove, `${name}: volume pumped`);
  near(lines(r).find((c) => c.key === 'B1010pm.pumping').cost, q.pumpedConcrete * RS.items['B1010pm.pumping'].rate, `${name}: its cost`, 0.01);
}
for (const r of [build(10, { tall: { pumping: false } }), build(4, { structure: { aboveGrade: 'woodFrame' } })]) near(cost(r).elements.find((e) => e.code === 'B1010pm').cost, 0, 'no pumping');
console.log(`Pumping OK: ${passed} checks`);
