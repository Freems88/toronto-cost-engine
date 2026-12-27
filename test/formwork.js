const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const near = (a, b, m, tol = 1e-6) => { assert.ok(Math.abs(a - b) < tol, `${m}: got ${a}, expected ${b}`); passed++; };
const build = (n, extra = {}) => BF.compute(BF.merge({ site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, bylaw: { type: 'none' }, stepbacks: [], bays: { street: 0 },
  floors: { basement: 0, commercial: 0, residential: n }, heights: { residential: 3, commercial: 3 }, structure: { aboveGrade: 'concrete' } }, extra));
const lines = (r, rates = {}) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, rates, estimateDate: RS.date }).elements.flatMap((e) => e.components);
const rate = (r, key = 'B1010.form', rates = {}) => lines(r, rates).find((x) => x.key === key);
near(build(5).quantities.repeatedFloorShare, 0.8, '5 like floors'); near(rate(build(5)).baseRate, 0.74 * (226 - 26 * 0.8 / 0.85), '80% repeats');
near(rate(build(10)).baseRate, 148, 'held at the easy end');
const step = build(4, { stepbacks: [{ fromStorey: 3, front: 10 }] });
near(step.quantities.repeatedFloorShare, 0.5, 'a step in the middle'); near(rate(step).baseRate, 0.74 * (226 - 26 * 0.5 / 0.85), '50% repeats');
near(rate(build(1), 'B1020.form').baseRate, 0.74 * 226, 'nothing repeats'); assert.strictEqual(rate(build(1), 'B1020.form').status, 'placeholder'); passed++;
near(rate(build(1, { structure: { aboveGrade: 'woodFrame' } }), 'A10.form').baseRate, 200, 'wood frame: its foundations at the plain rate');
near(RS.items.formwork.rate, 200, 'the rate set as it was');

const slide = (226 - 26 * 0.8 / 0.85) / 200, five = build(5);
for (const [key, r] of [['C1010c.form', 137], ['C1010w.form', 137], ['B1010k.form', 142], ['B1010.edge', 148], ['B1020.form', 148]]) near(rate(five, key).baseRate, r * slide, `${key}: slides`);
near(rate(five, 'A10.form').baseRate, 126, 'footings stay'); near(rate(five, 'B2012.form').baseRate, 148, 'parapets stay');
const deep = build(4, { floors: { basement: 2, commercial: 0, residential: 4 }, heights: { residential: 3, commercial: 3, basement: 3, p1: 3, parapet: 1 } }), dq = deep.quantities, s75 = (226 - 26 * 0.75 / 0.85) / 200;
near(dq.concreteFloorArea, 3000, 'suspended slabs'); near(dq.concreteFloorBelowArea, 1200, 'formed from a basement'); near(dq.coreWallBelowArea * 3, dq.coreWallArea, 'core walls below grade');
near(rate(deep).baseRate, 0.6 * 148 * s75 + 0.4 * 148, 'slabs, above and below'); near(rate(deep, 'C1010c.form').baseRate, 137 * s75 * 2 / 3 + 154 / 3, 'core walls, above and below');
near(rate(deep, 'A20.form').baseRate, 154, 'basement walls stay'); near(rate(deep, 'A20c.form').baseRate, 142, 'basement columns stay');
for (const x of lines(deep).filter((c) => c.trade === 'formwork')) { assert.ok(x.item === 'formwork' && RS.items.formwork.byElement[x.key], x.key); passed++; }
near(rate(deep, 'A20.form', { 'A20.form': 300 }).rate, 300, 'your own rate');
console.log(`Formwork OK: ${passed} checks`);
