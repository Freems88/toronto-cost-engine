const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing'), Site = require('../src/site');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const BASE = { site: { frontage: 30, depth: 40 }, floors: { basement: 2, commercial: 0, residential: 8 }, heights: { residential: 3, basement: 3.5 } };
const run = (x) => BF.compute(BF.merge(BASE, x));
const row = (c, code) => c.elements.find((e) => e.code === code).cost;

const plain = run({}), base = cost(plain);
const LINES = [['underpinning', 'A2010u', 10, 16000], ['greenRoof', 'B3010gr', 120, 30000], ['roofScreens', 'B3010sc', 40, 20000], ['openFloorBeams', 'B1010ob', 200, 100000], ['platformLifts', 'D10p', 2, 90000], ['escalators', 'D10x', 2, 500000],
  ['elevatorStops', 'D10e', 3, 120000], ['solarPanels', 'D50pv', 100, 50000], ['commercialKitchens', 'E1093', 1, 200000], ['pools', 'F104p', 1, 400000],
  ['outbuildings', 'F104s', 25, 30000], ['retainingWalls', 'G20rw', 30, 15000], ['earthBerms', 'G20eb', 100, 4500], ['waterTreatment', 'D20wt', 0.5, 87500], ['firewalls', 'C1010fw', 50, 13000], ['basementGlass', 'B2020bw', 10, 8000], ['windowWells', 'G20ww', 4, 10000], ['skylights', 'B3020', 2, 9000], ['slidingEntrances', 'B2030s', 2, 50000], ['revolvingDoors', 'B2030r', 1, 140000], ['storageLockers', 'C1030l', 10, 7000], ['balconyDividers', 'B2015d', 5, 6000], ['blinds', 'E2010w', 20, 18000], ['dormers', 'B3010dm', 1, 30000], ['playgrounds', 'G20pg', 100, 60000], ['sportCourts', 'G20pc', 300, 45000], ['ramps', 'G20rp', 50, 20000], ['canopies', 'B3010c', 6, 17100], ['massDamper', 'B1010td', 10, 120000],
  ['movedHouse', 'F10hm', 100, 540000], ['keptHouse', 'F10hk', 200, 500000]];
ok(LINES.length + 2 === Object.keys(BF.DEFAULTS.extras).length, 'every extra has a line here');
for (const [, code] of LINES) near(row(base, code), 0, `${code}: nothing unless entered`);
const all = run({ extras: Object.fromEntries(LINES.map(([k, , n]) => [k, n])) }), c = cost(all);
for (const [k, code, , $] of LINES) near(row(c, code), $, `${k}: ${code}`);
for (const code of ['B2030s', 'B2030r', 'B3020', 'B3010dm', 'C1030l', 'B2015d']) ok(/\d m/.test(EL.ELEMENTS.find((e) => e.code === code).name), `${code} says its size`);
const trades = (x) => x.elements.filter((e) => !/^Z/.test(e.code)).reduce((a, e) => a + e.cost, 0);
near(trades(c) - trades(base), 3256100, 'the extras and nothing else', 1);
for (const k of ['gea', 'elevatorStops', 'concreteVolume', 'roofArea', 'siteOpenArea']) ok(all.quantities[k] === plain.quantities[k], `${k} does not move`);
ok(all.assumptions.some((a) => /Extras as entered/.test(a)) && !plain.assumptions.some((a) => /Extras as entered/.test(a)), 'listed with the assumptions when there are any');
const neg = run({ extras: { greenRoof: -5 } }); ok(neg.quantities.greenRoofArea === 0 && neg.inputIssues.length === 1, 'a negative area is corrected and said');

{
  const w = run({ extras: { sloshTank: 600 } }), e = cost(w).elements.find((x) => x.code === 'B1010sd'), qty = (id) => e.components.find((x) => x.key === `B1010sd.${id}`).qty;
  near(qty('supply'), 225, 'its concrete'); near(qty('form'), 858.6, 'its forms, with the 6% every form carries for curbs and small pieces'); near(qty('lining'), 510, 'its lining'); near(qty('screens'), 600, 'its screens, by what it holds');
  near(qty('rebar'), 24750, 'its steel, 110 kg a m³ at 8 storeys'); near(w.quantities.concretePlacedAbove - plain.quantities.concretePlacedAbove, 225, 'placed above grade');
  near(row(base, 'B1010sd'), 0, 'nothing unless entered'); ok(w.quantities.gea === plain.quantities.gea, 'no floor area moves');
}

{
  const rows = [{ count: 5, round: 1.2, height: 6 }, { count: 2, width: 1, depth: 0.5, height: 4 }], w = run({ structure: { openColumns: rows } }), d = (k) => w.quantities[k] - plain.quantities[k];
  near(d('aboveColumnConcrete'), 37.93, 'concrete: 30 m × π/4 × 1.44 = 33.93, and 8 m × 0.5 = 4');
  near(d('aboveColumnFormwork'), 137.1, 'forms: 30 m × π × 1.2 = 113.10, and 8 m × 2 × 1.5 = 24'); near(d('aboveColumnCount'), 7, 'seven more'); near(d('aboveColumnLength'), 38, '30 + 8 m');
  for (const k of ['gea', 'concreteFloorVolume', 'coreWallArea', 'extWallArea']) ok(w.quantities[k] === plain.quantities[k], `${k} does not move`);
  ok(row(cost(w), 'B1010k') > row(base, 'B1010k'), 'priced with the columns above grade'); ok(w.concreteWork.working.filter((x) => /standing outside/.test(x)).length === 2, 'in the working');
  const placed = [{ ...rows[0], at: [[-3, 1], [-3, 3], [-3, 5], [-3, 7], [-3, 9]] }, { ...rows[1], at: [[-6, 1], [-6, 3]] }], v = run({ structure: { openColumns: placed, canopies: [{ x: -7, y: 0, width: 5, depth: 10, top: 6.3 }] } });
  ok(JSON.stringify(v.quantities) === JSON.stringify(w.quantities) && cost(v).total === cost(w).total, 'places and canopies change no quantity and no cost');
  ok(w.posts.length === 0 && v.posts.length === 7 && v.canopies.length === 1, 'drawn only where a place is given');
  ok(v.posts[0].round && v.posts[0].z0 === 0 && v.posts[0].z1 === 6 && v.posts[6].x === -6 && v.posts[6].y === 3 && v.posts[6].depth === 0.5 && v.posts[6].z1 === 4, 'each at its place, its own size and height');
  ok(run({ structure: { openColumns: [{ ...rows[0], at: [[1, 1]] }] } }).inputIssues.length === 1 && run({ structure: { canopies: [{ x: 1 }] } }).inputIssues.length === 1, 'one place for five columns, or a canopy with no size, is reported');
  const badRow = run({ structure: { openColumns: [{ count: 2.5, round: 1, height: 3 }, rows[0]] } }); ok(badRow.inputIssues.length === 1 && Math.abs(badRow.quantities.aboveColumnConcrete - plain.quantities.aboveColumnConcrete - 33.93) < 0.01, 'half a column is left out and said');
}

{
  const w = run({ extras: { openTerraces: 50 }, balconies: { rows: [{ floors: '3', face: 'street', type: 'projecting', count: 1, width: 3, depth: 1.5 }] } }), line = cost(w).elements.find((e) => e.code === 'B1013o'), item = (id) => line.components.find((x) => x.id === id);
  const v = run({ extras: { openTerraces: 50 } }), of = (code, id) => cost(w).elements.find((e) => e.code === code).components.find((x) => x.id === id).rate;
  near(item('supply').qty, 10, 'concrete: 50 × 0.2'); near(item('form').qty, 53, 'forms: 50, with the 6% of extras'); near(item('pavers').qty, 50, 'pavers');
  for (const [id, code, as] of [['form', 'B1013', 'form'], ['supply', 'B1013', 'supply'], ['membrane', 'B3010t', 'membrane'], ['pavers', 'B3010t', 'pavers'], ['soffit', 'B2016b', 'finish']]) near(item(id).rate, of(code, as), `${id} at ${code}'s rate`);
  near(v.quantities.concretePlacedAbove - plain.quantities.concretePlacedAbove, 10, 'placed above grade'); ok(v.quantities.gea === plain.quantities.gea && v.quantities.balconyArea === plain.quantities.balconyArea, 'no floor area and no balcony moves');
  near(row(base, 'B1013o'), 0, 'nothing unless entered');
}

{
  const w = run({ crashWall: { length: 20, height: 10, thickness: 0.76 } }), Q = w.quantities, tb = w.params ? w.params.structure.basementWallThickness : BF.DEFAULTS.structure.basementWallThickness;
  near(Q.crashWallArea, 200, 'its face: 20 × 10'); near(Q.crashWallForms, 70, 'forms above the basement only: 2 × 20 × 1.75');
  near(Q.crashWallConcrete, 20 * 8.25 * (0.76 - tb) + 26.6, 'concrete: over the basement wall below, all of it above (20 × 1.75 × 0.76 = 26.6)');
  near(Q.concretePlacedBelow - plain.quantities.concretePlacedBelow, 165 * (0.76 - tb), 'placed below grade'); near(Q.concretePlacedAbove - plain.quantities.concretePlacedAbove, 26.6, 'placed above');
  ok(Q.basementWallArea === plain.quantities.basementWallArea && Q.gea === plain.quantities.gea, 'no wall or floor moves');
  near(row(base, 'B1010cw'), 0, 'nothing unless entered');
  const line = cost(w).elements.find((e) => e.code === 'B1010cw'), item = (id) => line.components.find((x) => x.id === id);
  near(item('form').qty, 74.2, 'forms priced, with the 6% of forming extras every form takes'); near(item('form').cost, 74.2 * 154, 'at the basement wall\'s rate'); near(item('supply').qty, Q.crashWallConcrete, 'concrete priced');
  { const c = run({ crashWall: { length: 20, height: 10, thickness: 0.76, apart: true } }).quantities; near(c.crashWallForms, 400, 'apart: both faces'); near(c.crashWallConcrete, 152, 'apart: all its concrete'); }
  near(run({ crashWall: { length: 20, height: 10, thickness: 0.1 } }).quantities.crashWallConcrete, 3.5, 'thinner than the basement wall: nothing below, 20 × 1.75 × 0.1 above');
{
  const plate = { site: { frontage: 12, depth: 24 }, setbacks: { front: 2, rear: 10, left: 1, right: 1 }, sides: { left: 'exposed', right: 'exposed' }, bylaw: { type: 'none' }, stepbacks: [],
    floors: { basement: 0, commercial: 0, residential: 3 }, bays: { street: 0 } };
  const wall = (w) => BF.compute(BF.merge(plate, { crashWall: { length: 30, height: 5, thickness: 0.8, top: 3, ...w } })), path = (w) => wall(w).crashWall.path.map((q) => q.map((v) => Math.round(v * 1000) / 1000));
  assert.deepStrictEqual(path({ turn: 4 }), [[7, 2], [11, 2], [11, 14], [1, 14], [1, 10]], 'along the rear, round both corners');
  assert.deepStrictEqual(path({ length: 16 }), [[11, 11], [11, 14], [1, 14], [1, 11]], 'the extra 6 shared evenly');
  assert.deepStrictEqual(path({ length: 6 }), [[9, 14], [3, 14]], 'shorter than the side: at its middle');
  assert.deepStrictEqual(path({ length: 17, side: 'left', turn: 2 }), [[4, 14], [1, 14], [1, 2], [3, 2]], 'the left side: 2 round the front corner, 3 round the rear');
  assert.deepStrictEqual(path({ length: 17, side: 'right', turn: 2 }), [[9, 2], [11, 2], [11, 14], [8, 14]], 'the right side the same');
  const C = wall({ turn: 4 }).crashWall, z = C.quads.flat().map((q) => q[2]);
  near(Math.min(...z), -2, 'its foot 5 below its top'); near(Math.max(...z), 3, 'its top as given'); near(wall({ top: null }).crashWall.z1, 5, 'blank: its height less the basements, none here');
  near(Math.max(...C.quads.flat().map((q) => q[1])), 14.06, '6 cm in front of the wall'); assert.strictEqual(plain.crashWall, null, 'none by default');
  assert.deepStrictEqual(wall({ side: 'left', turn: 1, top: 1 }).quantities, wall({}).quantities, 'where it is drawn moves no quantity');
}
}

const F = (s) => plain.floors.find((f) => f.storey === s);
const st = run({ core: { lowerStairs: [{ from: -1, to: 3 }] } }), d = (k) => st.quantities[k] - plain.quantities[k];
const up = (h) => Math.ceil(h / 0.185 - 1e-9);
const risers = up(F(-1).height) + up(F(0).height) + up(F(1).height) + up(F(2).height);
near(d('stairRisers'), risers, 'its risers');
near(d('stairRailLength'), risers * Math.hypot(0.28, 0.185), 'its rails: 0.3356 m a riser');
const round = 2 * (2.6 + 16 / 2.6), high = [-1, 0, 1, 2, 3].reduce((a, s) => a + F(s).height, 0);
near(d('stairWallArea'), round * high, 'its walls'); near(d('coreWallArea'), round * high, 'counted with the core walls');
near(d('coreWallBelowArea'), round * (F(-1).height + F(0).height), 'the part below grade');
near(d('commonDoors'), 5, 'a door a floor'); near(d('gea'), 0, 'no floor area');
const bad = run({ core: { lowerStairs: [{ from: 3, to: 1 }, { from: 1, to: 2 }] } });
ok(bad.inputIssues.length === 1 && bad.quantities.stairRisers - plain.quantities.stairRisers === up(F(1).height), 'a stair that ends below its start is left out and said');
ok(run({ core: { lowerStairs: [{ from: 20, to: 25 }] } }).quantities.stairRisers === plain.quantities.stairRisers, 'storeys the building does not have add nothing');

const mk = (x, y) => ({ name: x, params: BF.merge(BASE, { floors: { basement: 0 }, extras: { greenRoof: 50 } }), x: y, y: 0 });
const s = Site.compute({ frontage: 80, depth: 40, buildings: [mk('A', 0), mk('B', 40)] });
near(s.column.result.quantities.greenRoofArea, 0, 'none in the Site column');
console.log(`extras: ${passed} checks passed`);
