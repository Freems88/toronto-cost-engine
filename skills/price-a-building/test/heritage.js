const assert = require('assert');
const BF = require('../src/geometry');
const H = require('../src/engine/heritage');
const EL = require('../src/elements');
const ASM = require('../data/assemblies');
const TPL = require('../data/packages/toronto-draft');
const RS = require('../data/rates/toronto-2026-draft');
const C = require('../src/costing');

let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) < tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const comp = (c, key) => c.elements.flatMap((e) => e.components).find((x) => x.key === key);
const line = (c, code) => c.elements.find((e) => e.code === code);
const run = (extra = {}) => { const r = BF.compute(BF.merge({ site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, sides: { left: 'exposed', right: 'exposed' },
  bylaw: { type: 'none' }, bays: { street: 0 }, floors: { basement: 0, commercial: 0, residential: 3 }, heights: { residential: 3, commercial: 4.5 }, wall: { cladding: 'brick' }, glazing: { system: 'punched' } }, extra)); return { r, q: r.quantities, c: cost(r) }; };

const off = run();
for (const code of ['F10hs', 'F10hr']) { ok(line(off.c, code), `${code} is listed`); near(line(off.c, code).cost, 0, `${code} at $0`); }
ok(!off.r.assumptions.some((a) => /heritage/i.test(a)), 'no assumption when off'); near(off.r.heritage.working.length, 0, 'no working when off');

const wall = { length: 10, height: 6 };
const a = run({ heritage: wall });
near(a.q.heritageWallArea, 60, 'area'); near(a.q.heritageOpeningArea, 15, 'openings'); near(a.q.heritageSolidArea, 45, 'solid');
near(a.q.heritageFrameKg, 2414.78, 'frame'); near(a.q.heritageBallast, 7.6453, 'ballast', 0.001); near(a.q.heritageCaissonLength, 0, 'no caissons');
near(line(a.c, 'F10hs').cost, 185657.6, 'support', 1); near(line(a.c, 'F10hr').cost, 96000, 'restoration', 1);
ok(a.r.assumptions.some((x) => /Kept heritage wall.*⚑/.test(x)), 'said in the assumptions');
const rest = (c) => c.elements.filter((e) => !/^(F10h|Z)/.test(e.code)).reduce((s, e) => s + e.cost, 0);
near(rest(a.c), rest(off.c), 'the rest is as it was');
near(a.c.elements.reduce((s, e) => s + e.cost, 0), a.c.packages.reduce((s, x) => s + x.cost, 0), 'elements and packages reconcile', 0.5);

near(run({ heritage: { length: 10, height: 12 } }).q.heritageFrameKg, 4 * 2414.78, 'height squared', 0.05);

const M = (dig, extra) => H.measure({ p: { heritage: { ...BF.DEFAULTS.heritage, ...wall, support: 'caissons', ...extra } }, dig }).quantities;
near(M(0).heritageCaissons, 3, 'count'); near(M(0).heritageCaissonLength, 18, 'least depth'); near(M(11).heritageCaissonLength, 42, 'past the dig'); near(M(11).heritageBallast, 0, 'no ballast');
near(M(11, { length: 12 }).heritageCaissons, 3, 'an exact fit is not rounded up');
{ const x = run({ floors: { basement: 2 }, heritage: { ...wall, support: 'caissons' } }), d = x.q.excavationDepth;
  ok(d > 3, 'a real dig'); near(x.q.heritageCaissonLength, 3 * (d + 3), 'the engine’s own dig'); near(comp(x.c, 'F10hs.caissons').cost, 3 * (d + 3) * 1400, 'priced', 1); }

{ const x = run({ heritage: { pieces: [{ length: 8, to: 6 }, { length: 4, from: 0, to: 3 }, { length: 5, from: 3, to: 6 }] } }).q;
  near(x.heritageWallLength, 12, 'length on the ground'); near(x.heritageWallArea, 75, 'pieces’ area'); near(x.heritageFrameKg, 3078.85, 'pieces’ frame'); }

{ const x = run({ heritage: { ...wall, length: 0, pieces: [{ length: 8, to: 6 }, { length: 10, to: 9, whole: true }] } }).q;
  near(x.heritageWallArea, 138, 'both restored'); near(x.heritageTiedArea, 48, 'ties on the held piece only'); near(x.heritageFrameKg, 1931.83, 'no frame where the building stays'); near(x.heritageBallast, 6.1162, 'nor ballast', 0.001); }

{ const n = run(), k = run({ heritage: { roofs: [{ floor: 'L3', area: 200, parapet: 40, slope: 1.25 }] } });
  near(n.q.roofArea, 600, 'new roof'); near(k.q.roofArea, 400, 'less where the old one stays'); near(k.q.concreteRoofArea, 400, 'and no slab'); near(k.q.parapetLength, 60, 'parapet');
  near(k.q.keptRoofArea, 250, 'along the slope'); near(line(k.c, 'F10hp').cost, 100000, 'repaired', 1); near(k.q.gea, n.q.gea, 'floor area as it was'); near(k.q.formFactor, n.q.formFactor, 'still a roof to lose heat through', 1e-9);
  for (const key of ['roofArea', 'parapetLength']) near(BF.explain(k.r, key).reduce((a, s) => a + BF.measure(key, s), 0), k.q[key], `show working: ${key}`);
  near(k.c.elements.reduce((s, e) => s + e.cost, 0), k.c.packages.reduce((s, x) => s + x.cost, 0), 'reconciles', 0.5); ok(k.r.assumptions.some((x) => /Old roof kept.*⚑/.test(x)), 'said');
  near(line(n.c, 'F10hp').cost, 0, 'off by default, listed');
  const big = run({ heritage: { roofs: [{ floor: 'L3', area: 900 }] } }); near(big.q.keptRoofPlan, 600, 'never more than is there'); ok(big.r.warnings.some((w) => /Old roof kept/.test(w)), 'and said');
  near(run({ heritage: { roofs: [{ floor: 'L3', area: 200 }] } }).q.keptRoofArea, 240, 'the slope where none is given: 1.2');
  ok(run({ heritage: { roofs: 'x' } }).r.inputIssues.length === 1, 'not a list: said'); }

{ const x = run({ heritage: { ...wall, windows: 'modern', masonry: 'stone', condition: 'heavy' } }).c;
  near(comp(x, 'F10hr.modern').cost, 18000, 'modern', 1); near(comp(x, 'F10hr.replica').cost, 0, 'no replica'); near(comp(x, 'F10hr.stoneheavy').cost, 94500, 'stone', 1); near(comp(x, 'F10hr.brick').cost, 0, 'no brick'); }
{ const x = run({ heritage: { ...wall, method: 'rebuilt' } });
  near(x.q.heritageFrameKg + x.q.heritageBallast + x.q.heritageCaissonLength, 0, 'no support'); near(line(x.c, 'F10hs').cost, 150000, 'the setup only', 1);
  near(line(x.c, 'F10hr').cost, 81000 + 30000 + 30000, 'rebuilt, ties, windows', 1); }

{ const x = run({ heritage: { ...wall, method: 'whole' } });
  near(x.q.heritageFrameKg + x.q.heritageBallast + x.q.heritageCaissonLength, 0, 'its floors hold it'); near(line(x.c, 'F10hs').cost, 150000, 'the setup', 1);
  near(line(x.c, 'F10hr').cost, 66000, 'brick and windows, no ties', 1); ok(x.r.assumptions.some((s) => /stays whole/.test(s)), 'said'); }

{ const g = { glazing: { system: 'punched', street: 0.3, rear: 0.3, side: 0.3 }, beyondLotLine: { left: 20, right: 20, rear: 20 } }, n = run(g), k = run({ ...g, wall: { cladding: 'brick', faces: [{ face: 'rear', cladding: 'kept' }] } });
  for (const [key, out] of [['B2010.cladbrick', 126], ['B2020.punched', 54], ['B2010.angles', 42]]) near(comp(n.c, key).qty - comp(k.c, key).qty, out, `${key} out`);
  for (const key of ['B2010.studs', 'B2010.gwb', 'B2010.paint', 'B2010.batt']) near(comp(k.c, key).qty, comp(n.c, key).qty, `${key} stays`);
  near(k.q.upperGlazedArea, n.q.upperGlazedArea, 'the building’s own glass area is as it was'); }

{ const r = BF.compute({ heritage: { length: -5, height: 6, openings: 1.4, pieces: 'x' } });
  near(r.quantities.heritageWallArea, 0, 'no wall'); assert.deepStrictEqual(r.inputIssues.filter((x) => /^heritage/.test(x.path)).map((x) => x.path).sort(), ['heritage.length', 'heritage.openings', 'heritage.pieces']); passed++; }

console.log(`heritage: ${passed} checks passed`);
