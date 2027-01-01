const assert = require('assert');
const BF = require('../src/geometry.js');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const close = (a, b, m, tol = 0.01) => { assert.ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`); passed++; };
const base = { bylaw: { type: 'none' }, site: { frontage: 50, depth: 60 }, setbacks: { left: 5, right: 5, rear: 2, front: 38 }, sides: { left: 'exposed', right: 'exposed' }, bays: { street: 0 },
  floors: { basement: 2, commercial: 0, residential: 4 }, heights: { basement: 3, p1: 3, groundAboveGrade: 0, mechTransferExtra: 0 }, foundation: { type: 'pads' } };
const run = (rows, more = {}) => BF.compute(BF.merge(BF.merge(base, { belowGrade: { extent: 'site', shoringOffset: 15, ...(rows ? { rows } : {}) } }), more));
const P1 = { left: 5, right: 5, rear: 2, front: 38 };
{
  const q = run(null).quantities;
  close(q.basementDeckArea, 460, 'the even offset: 600 − 140 under the building'); close(q.groundSlabArea, 600 + 800 - 23 * 8.5, 'its slab, and the ground floor more than 1.5 m past it: 800 − (20 + 3) × (7 + 1.5)');
}
{
  const r = run([P1]), q = r.quantities;
  close(q.geaBasement, 1600, '2 × 800'); close(q.basementDeckArea, 0, 'all of it under the building');
  close(q.shoringArea, 120 * 6.3, '120 m round × (6 + 0.3)'); close(q.bulkExcavation, 800 * 6.3, 'the dig'); close(q.belowGradeWallArea, 120 * 6, 'the walls');
  const s = BF.compute(BF.merge(base, { site: { frontage: 60, depth: 40 }, setbacks: { left: 10, right: 10, rear: 10, front: 10 }, belowGrade: { extent: 'site', shoringOffset: 10 } })).quantities;
  for (const k of ['foundationConcrete', 'foundationFormwork', 'bulkExcavation', 'trenchExcavation', 'shoringArea', 'basementColumnCount', 'groundSlabArea', 'suspendedSlabArea', 'backfillVolume']) close(q[k], s[k], `as a garage of that size: ${k}`);
}
{
  const r = run([{ ...P1, level: 1 }, { level: 2, left: 25, right: 5, rear: 2, front: 48 }]), q = r.quantities, fl = Object.fromEntries(r.floors.map((f) => [f.label, f]));
  close(fl.B1.area, 800, 'B1'); close(fl.B2.area, 200, 'B2');
  close(q.groundSlabArea, 800, 'on the ground: 200 + (800 − 200)');
  const s1 = r.surfaces.filter((s) => s.floor === 'B1' && s.tag === 'floorSlab').reduce((a, s) => a + s.area, 0); close(s1, 200, 'suspended over B2');
  close(q.bulkExcavation, 3240, 'the stepped dig'); close(q.shoringArea, 576, 'shoring, level by level'); close(q.belowGradeWallArea, 540, 'walls');
  ok(r.foundations.working.some((w) => /strip footing 60\.00 \+ 90\.00 m/.test(w)), 'no footing twice where the walls line up');
  close(q.backfillVolume, Math.max(0, q.trenchExcavation - q.foundationConcrete), 'backfill');
  ok(q.basementColumnCount < run([P1]).quantities.basementColumnCount, 'fewer columns on the smaller level');
  close(r.belowGrade.garageArea, 800, 'the garage\'s outline is B1\'s'); ok(!r.warnings.length, 'the inputs fit');
  const park = BF.compute(BF.merge(r.params, { useMix: { basement: [{ use: 'parking', share: 1 }] }, rules: { part9Storeys: 0 } }));
  const b1 = park.floors.find((f) => f.label === 'B1').uses.filter((u) => u.use === 'parking').reduce((a, u) => a + u.area, 0);
  close(park.quantities.suspendedParkingArea, b1 * 0.25, 'a quarter of B1 is suspended (200 of 800)');
}
{
  const L = [[25, 48], [40, 48], [40, 52], [45, 52], [45, 58], [25, 58]], rows = [{ ...P1, level: 1 }, { level: 2, outline: L }];
  const q = run(rows).quantities; close(q.geaBasement, 980, '800 + 180');
  const sh = (d) => run(rows, { foundation: { type: 'pads', shaleDepth: d } });
  close(sh(2).quantities.shaleFaceArea, 216, 'the face in sound shale'); ok(!sh(2).foundations.working.some((w) => /m deeper, to sound shale/.test(w)), 'B1\'s pads are on it');
  ok(sh(4).foundations.working.some((w) => /up to 1\.70 m deeper, to sound shale/.test(w)), 'B1\'s pads go down to it');
  { const b = sh(4).foundations.boxes.filter((x) => x.kind === 'stub'); ok(b.length > 0, 'columns up from them'); close(b[0].z1 - b[0].z0, 1.7, '5 − 3.3'); }
  close(run(rows, { foundation: { type: 'raft' } }).quantities.raftArea, 800, 'a stepped raft');
}
{
  ok(run([{ ...P1, level: 1 }, { level: 2, left: 2, right: 5, rear: 2, front: 38 }]).warnings.some((w) => /past the level above/.test(w)), 'wider below is warned');
  ok(run([{ outline: [[-2, 5], [40, 5], [40, 30], [-2, 30]] }]).warnings.some((w) => /past the site/.test(w)), 'past the lot is warned');
  assert.throws(() => run([{ left: 30, right: 30 }]), /leave no floor/); passed++;
  ok(run([{ left: 'x' }]).warnings.length > 0, 'a distance that is no number is reported');
}
{
  const A = { level: 1, left: 5, right: 35, rear: 2, front: 38 }, B = { level: 1, left: 30, right: 10, rear: 40, front: 10 }, one = { floors: { basement: 1 } };
  const r = run([A, B], one), q = r.quantities;
  close(q.geaBasement, 300, '200 + 100'); close(q.belowGradeWallArea, 100 * 3, '60 + 40 m round'); close(q.shoringArea, 100 * 3.3, 'shored round both'); close(q.bulkExcavation - q.pastGarageArea * 0.3, 300 * 3.3, 'dug under both');
  close(r.belowGrade.garagePerimeter, 100, 'no wall along the cut that joins them'); close(q.basementDeckArea, 100, 'B has no building on it');
  ok(r.foundations.boxes.filter((b) => b.kind === 'strip' && b.ring).length === 8, 'a strip footing on each of the eight sides'); ok(!r.warnings.some((x) => /garage/.test(x)), 'the pieces fit');
  const w = run([A, B], { ...one, belowGrade: { wallLength: 130 } }).quantities; close(w.belowGradeWallArea, 390, '130 × 3'); close(w.shoringArea, 429, '130 × 3.3');
  ok(run([A, { ...A, left: 15, right: 25 }], one).warnings.some((x) => /touch or overlap/.test(x)), 'pieces that touch are to be one outline');
}
{
  const row = [{ left: 5, right: 25, rear: 2, front: 38 }], one = { floors: { basement: 1 }, foundation: { type: 'pads', stepSlope: 99 } }, r = run(row, one), q = r.quantities, F = r.params.foundation;
  close(q.pastGarageArea, 18.5 * 20, 'x 26.5 to 45'); close(q.groundSlabArea, 400 + 370, 'on the ground'); close(q.pastGarageFootings, 18.5 * 2 + 20, 'its outside');
  ok(q.pastGaragePads === 12, '12 pads');
  close(r.surfaces.filter((s) => s.floor === 'L1' && ['floorSlab', 'slabOnGrade'].includes(s.tag)).reduce((a, s) => a + s.area, 0), 800, 'the ground floor is as large as it was');
  close(q.bulkExcavation, 400 * 3.3 + 370 * 0.3, 'the garage, and the sub-base past it');
  ok(r.foundations.working.some((w) => /57\.00 m of frost wall × 1\.20 × 0\.25 = 17\.10 m³ .* = 20\.52 m³; 12 pads/.test(w)), 'shown');
  const pads = r.foundations.boxes.filter((b) => b.kind === 'pad'); ok(pads.filter((b) => Math.abs(b.z1 + F.frostDepth) < 1e-9).length === 12, 'at frost depth');
  close(q.foundationLoad, 3600 * 12, 'the load');
  const padOf = (b) => b.kind === 'pad' && Math.abs((b.x0 + b.x1) / 2 - 31.667) < 0.01 && Math.abs((b.y0 + b.y1) / 2 - 44.667) < 0.01, innerOf = (x) => { const b = x.foundations.boxes.filter(padOf)[0]; return b.x1 - b.x0; };
  const wide = innerOf(r); close(wide, Math.sqrt(6.667 ** 2 * 48 / 150), 'its pad', 0.35);
  const at = (f, more = {}) => innerOf(run(row, { ...one, ...more, foundation: { ...one.foundation, ...f } }));
  close(at({ frostBearing: 0 }), wide * Math.sqrt(150 / 300), '0: as the rest'); close(at({ bearingPressure: 100 }), wide * Math.sqrt(150 / 100), 'weaker soil wins');
  close(at({}, { rules: { tallFromStoreys: 1 } }), wide, 'the same under a tall building');
  ok(r.assumptions.some((a) => /on 150 kPa at most/.test(a)) && !run([P1], one).assumptions.some((a) => /kPa at most/.test(a)), 'listed only where there are such pads');
  ok(r.flags.some((f) => /370\.00 m² of it is priced on the ground/.test(f)) && r.assumptions.some((a) => /past the garage/.test(a)), 'flagged as a draft');
  const raft = run(row, { ...one, foundation: { type: 'raft' } }).quantities; close(raft.raftArea, 400, 'the raft is the garage\'s'); ok(raft.pastGaragePads === 12, 'pads past it');
  ok(run([P1], one).quantities.pastGarageArea === 0, 'none where the garage is under all of it'); ok(run([{ left: 5, right: 6, rear: 2, front: 38 }], one).quantities.pastGarageArea === 0, 'nor for a strip of 1 m');
  close(run(row, { ...one, foundation: { type: 'pads', spanFromGarage: 0 } }).quantities.pastGarageArea, 400, 'the span is an input');
}
{
  const one = { floors: { basement: 1 }, foundation: { type: 'pads' } }, row = [{ left: 5, right: 25, rear: 2, front: 38 }], r = run(row, one), q = r.quantities;
  const flat = run(row, { ...one, foundation: { type: 'pads', stepSlope: 99 } }).quantities;
  const L = 18.5 / 19, d = [3.3 - 0.7 * 1.5, 3.3 - 0.7 * (1.5 + L)];
  close(q.pastGarageStepped, 4 * L, 'two steps on each of two sides');
  const walls = r.foundations.boxes.filter((b) => b.kind === 'frost'); close(Math.min(...walls.map((b) => b.z0)), -d[0], 'the deepest step, drawn');
  ok(walls.length === 2 * 3 + 1, 'two steps and the rest on each side, and the end wall');
  ok(r.foundations.working.some((w) => w.includes(`frost wall × ${((2 * L * (d[0] + d[1]) + (57 - 4 * L) * 1.2) / 57).toFixed(2)} deep on average`)), 'its average depth, shown');
  ok(q.pastGaragePads === 12 && r.foundations.boxes.filter((b) => b.kind === 'pad' && Math.abs(b.z1 + 1.2) < 1e-9).length === 12, 'the pads are far enough away');
  ok(q.foundationConcrete > flat.foundationConcrete && q.trenchExcavation > flat.trenchExcavation, 'more wall and a deeper trench');
  close(q.foundationConcrete - flat.foundationConcrete, 2 * L * (d[0] + d[1] - 2.4) * 0.25, 'the added wall, 0.25 thick');
  const deep = run(row, { ...one, floors: { basement: 3 } }); ok(deep.foundations.boxes.some((b) => b.kind === 'pad' && b.x0 > 27 && b.z1 < -3), 'pads step too beside a deep garage');
  ok(run(row, { ...one, foundation: { type: 'caissons', shaleDepth: 8 } }).quantities.pastGarageStepped === 0, 'caissons don\'t step');
}
{
  const row = [{ left: 5, right: 25, rear: 2, front: 38 }], at = (f) => run(row, { floors: { basement: 1 }, foundation: { type: 'pads', shaleDepth: 2, ...f } });
  const pad = (r) => r.foundations.boxes.filter((b) => b.kind === 'pad' && Math.abs((b.x0 + b.x1) / 2 - 31.667) < 0.01 && Math.abs((b.y0 + b.y1) / 2 - 44.667) < 0.01)[0];
  const r = at({}), b = pad(r), soil = pad(at({ shaleDepth: null }));
  close(b.z1, -1.2, 'at frost depth'); close(b.x1 - b.x0, soil.x1 - soil.x0, 'as large as with no shale'); ok(r.quantities.bearingPressure === 3500, 'the garage\'s own are on shale');
  ok(r.foundations.working.some((w) => /Pads there bear on the soil at 150\.00 kPa(?!;)/.test(w)), 'shown');
  const heavy = at({ floorLoad: 48, deckFloorLoad: 36 }); close(pad(heavy).z1, -3, 'a pad too large for its bay goes to sound shale'); ok(heavy.foundations.working.some((w) => /go down to sound shale/.test(w)), 'and says so');
}
console.log(`garage-as-drawn: ${passed} checks passed`);
