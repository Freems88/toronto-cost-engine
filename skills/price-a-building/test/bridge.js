const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; }, near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const run = (rows) => BF.compute(BF.merge(BF.DEFAULTS, { glazing: { system: 'windowWall' }, structure: { aboveGrade: 'concrete' }, bridge: { rows } }));
const CODES = EL.ELEMENTS.filter((e) => e.name.startsWith('Bridge: ')).map((e) => e.code), sumOf = (c) => c.elements.filter((e) => CODES.includes(e.code)).reduce((a, e) => a + e.cost, 0);
const el = (c, code) => c.elements.find((e) => e.code === code), item = (c, code, id) => el(c, code).components.find((x) => x.id === id);

const none = run([]), base = cost(none); near(sumOf(base), 0, 'nothing unless entered'); ok(CODES.length === 18, '18 parts');
const ROW = { length: 20, width: 3, height: 3, glass: 0.7, spandrel: 0.1, band: 1, parapet: 0.5, columns: 4, columnClear: 5, columnFace: 4, cladding: 'stone', bandCladding: 'precast', doors: 4, joints: 2 };
const r = run([ROW]), q = r.quantities, c = cost(r);
near(item(c, 'B2020br', 'windowwall').qty, 84, 'glass'); near(item(c, 'B2010bs', 'panelww').qty, 12, 'spandrel'); near(item(c, 'B2010br', 'studs').qty, 24, 'studs behind the solid wall only');
near(item(c, 'B2010bk', 'cladstone').qty, 124, 'stone'); near(item(c, 'B2010bk', 'cladprecast').qty, 40, 'precast'); near(item(c, 'B2010bk', 'angles').qty, 40, 'angles'); near(item(c, 'B2012br', 'framing').qty, 20, 'parapet framing');
near(el(c, 'B2016br').qty, 60, 'soffit'); near(el(c, 'B3010br').qty, 60, 'roofing'); near(el(c, 'C3020br').qty, 52, 'carpet'); near(el(c, 'D30br').cost, 52 * 200, 'heating and air at the corridor rate');
near(item(c, 'B1010br', 'supply').qty, 24.8, 'floor concrete'); near(item(c, 'B1020br', 'supply').qty, 18, 'roof concrete'); near(item(c, 'B1010bp', 'supply').qty, 9, 'columns');
near(item(c, 'B1010br', 'form').qty, 132 * 1.06, 'floor forms'); near(item(c, 'B1020br', 'form').qty, 108 * 1.06, 'roof forms'); near(item(c, 'B1010bp', 'form').qty, 72 * 1.06, 'column forms');
near(q.concretePlacedAbove - none.quantities.concretePlacedAbove, 51.8, 'all of it placed above grade');
near(el(c, 'C1020br').cost, 4 * (1800 + 120) + 2 * 900, 'four rated leaves, a hold-open a pair'); near(el(c, 'B2010bj').cost, 15000, 'two joints');
for (const [id, key] of [['forming', 'B1010br.form'], ['readymix', 'B1010br.supply'], ['masonry', 'B2010bk.cladstone'], ['precast', 'B2010bk.cladprecast'], ['windows', 'B2020br.windowwall'], ['cladding', 'B2016br.finish'], ['roofing', 'B3010br.membrane'], ['hvac', 'D30br.item'], ['electrical', 'D50br.item'], ['fire', 'D40br.item'], ['doors', 'C1020br.item'], ['carpet', 'C3020br.item']]) {
  const trade = el(c, key.split('.')[0]).components.find((x) => x.key === key).trade; ok(TPL.packages.find((p) => p.id === id).trades.includes(trade), `${key} in ${id}`); }
ok(c.elements.filter((e) => CODES.includes(e.code)).every((e) => e.cost > 0), 'every part has a cost'); for (const [a, b] of [['B2010bk.cladstone', 'B2010.cladstone'], ['B2016br.finish', 'B2016.finish'], ['B3010br.ins', 'B3010.ins']]) ok(RS.items[a].rate === RS.items[b].rate, `${a} at the building's rate`);
near(sumOf(cost(run([{ ...ROW, share: 0.5 }]))) / sumOf(c), 0.5, 'half the bridge is half the cost', 0.002);
{ const at = { at: [10, 5], to: [30, 5], columnsAt: [6, 14] }, area = (d, part) => d.quads.filter((x) => x.part === part).reduce((a, { pts: [p0, p1, p2] }) => a + Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) * Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]), 0);
  const d = run([{ ...ROW, ...at }]).bridges; for (const [part, a] of [['glass', 84], ['spandrel', 12], ['wall', 24], ['band', 40], ['parapet', 20], ['soffit', 60], ['roof', 60], ['column', 80]]) near(area(d, part), a, `drawn ${part}`);
  const half = run([{ ...ROW, ...at, share: 0.5 }]).bridges; near(area(half, 'glass'), 42, 'half its glass'); near(Math.max(...half.quads.flatMap((x) => x.pts.map((t) => t[0]))), 20, 'to mid-span'); near(area(half, 'column'), 40, 'the pair on its own half');
  ok(r.bridges.quads.length === 0, 'not drawn without a place'); }
for (const k of ['gea', 'exposedWallArea', 'roofArea', 'soffitArea', 'upperGlazedArea', 'columnCount']) ok(q[k] === none.quantities[k], `${k} does not move`);
ok(r.assumptions.some((t) => /enclosed bridge outside/.test(t)), 'said');
{ const bad = run([{ length: 20, width: 3 }]); ok(bad.quantities.bridgeArea === 0 && bad.inputIssues.length === 1, 'a row with no cladding is dropped and said'); }
console.log(`bridge: ${n} checks passed`);
