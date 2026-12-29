const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const run = (x) => BF.compute(BF.merge({ bays: { street: 0 }, site: { frontage: 30, depth: 40 }, floors: { basement: 1, commercial: 0, residential: 8 }, heights: { residential: 3, basement: 3.5 }, structure: { aboveGrade: 'concrete' } }, x));
const el = (c, code) => c.elements.find((e) => e.code === code), qty = (c, code, id) => el(c, code).components.find((x) => x.id === id).qty;
const plain = run({}), base = cost(plain), CODES = ['B2020cr', 'B3010cv', 'B1010cs', 'B1010cc', 'B1010bm'];
for (const code of CODES) near(el(base, code).cost, 0, `${code}: nothing unless entered`);
ok(plain.crown === null, 'nothing drawn'); const top = plain.floors[plain.floors.length - 1], roof = top.z0 + top.height;

const w = run({ crown: { screens: [
  { name: 'Screen A', above: 'L8', length: 20, height: 10, skin: 'glass', backup: 'steel' },
  { above: 'L5', path: [[2, 3], [12, 3], [12, 8]], height: 4, skin: 'louvre', steel: 25 },
  { above: 'L8', length: 5, height: 6, backup: 'concrete' },
  { above: 'L8', panels: [[[0, 0, 0], [4, 0, 0], [4, 5, 3], [0, 5, 3]]], backup: 'none' }] } }), Q = w.quantities, c = cost(w);
near(Q.crownGlassArea, 200 + 30 + 4 * Math.sqrt(34), 'curtain wall'); near(Q.crownLouvreArea, 60, 'louvres'); near(Q.crownSteel, 9500, 'steel');
near(Q.crownWallArea, 30, 'concrete walls'); near(Q.crownWallConcrete, 9, 'their concrete'); near(qty(c, 'B1010cc', 'form'), 60 * 1.06, 'forms both sides, with the extras every form carries');
near(el(c, 'B1010cs').cost, 95000, '9,500 kg at $10'); near(el(c, 'B3010cv').cost, 30000, '60 m² at $500'); near(el(c, 'B2020cr').cost, Q.crownGlassArea * 1075, 'at the curtain wall rate', 0.1);
near(Q.concretePlacedAbove - plain.quantities.concretePlacedAbove, 9, 'placed above grade');
for (const k of ['gea', 'exposedWallArea', 'roofArea', 'elevatorStops', 'residentialWindowArea']) ok(Q[k] === plain.quantities[k], `${k} does not move`);
const z5 = w.floors.find((f) => f.label === 'L5'), quads = w.crown.quads; ok(quads.length === 3, 'two pieces of the path and the panel; a bare length has no place to be drawn');
near(quads[0].pts[0][2], z5.z0 + z5.height, 'on the 5th storey'); near(Math.max(...quads[2].pts.map((v) => v[2])), roof + 3, 'the panel to 3 m over the roof');
ok(w.assumptions.filter((a) => /past the top of L[58]/.test(a)).length === 4, 'each said');
near(run({ crown: { screens: [{ area: 100, length: 5, height: 5, backup: 'concrete', backupArea: 40, thickness: 0.5 }] } }).quantities.crownWallConcrete, 20, 'its own area of wall, 40 × 0.5');
near(run({ crown: { screens: [{ area: 100, length: 5, height: 5 }] } }).quantities.crownGlassArea, 100, 'an area entered wins');
{ const bad = run({ crown: { screens: [{ length: 5 }, { area: 10 }, { length: -5, height: 2 }] } }); ok(bad.quantities.crownGlassArea === 10 && bad.inputIssues.length === 2, 'a row with nothing to measure is dropped and said'); }

{ const l = run({ crown: { lean: { L8: { left: 2 } } } }), X = (r) => Math.min(...r.surfaces.filter((s) => s.floor === 'L8' && s.tag === 'wall' && s.geom).map((s) => s.geom.x0));
  near(X(l) - X(plain), 2, 'its left side drawn 2 m in'); near(cost(l).grandTotal, base.grandTotal, 'at no cost', 0.01); ok(l.quantities.wallArea === plain.quantities.wallArea, 'and no wall moves'); }

{ const b = run({ structure: { beams: [{ floor: 'L2', form: 100, concrete: 55 }, { floor: 'L3', form: 50 }, { floor: 'L4', count: 2, length: 8, width: 0.6, depth: 0.5 }, { floor: 'B1', form: 10, concrete: 2 }] } }), q = b.quantities, k = cost(b);
  near(q.beamForms, 176, 'forms'); near(q.beamConcrete, 76.8, 'concrete'); near(q.concretePlacedBelow - plain.quantities.concretePlacedBelow, 2, 'below grade'); near(q.concretePlacedAbove - plain.quantities.concretePlacedAbove, 74.8, 'above');
  near(qty(k, 'B1010bm', 'form'), 176 * 1.06, 'priced'); near(qty(k, 'B1010bm', 'supply'), 76.8, 'priced'); near(qty(k, 'B1010bm', 'rebar'), 76.8 * 110, 'its steel at 8 storeys, 110 kg a m³'); ok(q.gea === plain.quantities.gea, 'no floor area moves');
  ok(run({ structure: { beams: [{ floor: 'L2' }] } }).inputIssues.length === 1, 'a row with no size is dropped and said'); }
console.log(`crown: ${passed} checks passed`);
