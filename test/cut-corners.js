const assert = require('assert');
const BF = require('../src/geometry');
const PL = require('../src/plan');

let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const close = (a, b, m, tol = 1e-6) => { assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${m}: got ${a}, expected ${b}`); passed++; };
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0), R2 = Math.SQRT2;
const adds = (t, m) => {
  for (const k of ['gea', 'exposedWallArea', 'glazedArea', 'opaqueWallArea', 'roofArea', 'terraceArea', 'parapetLength', 'soffitArea', 'soffitEdgeLength', 'balconyArea', 'balconyGuardLength', 'basementDeckArea'])
    close(sum(BF.explain(t, k), (s) => BF.measure(k, s)), t.quantities[k], `${m}: explain(${k}) sums`);
  close(sum(t.breakdown, (l) => l.area), t.quantities.gea, `${m}: the breakdown adds back to GEA`);
};

const base = {
  bylaw: { type: 'none' }, site: { frontage: 40, depth: 50 }, setbacks: { front: 10, rear: 10, left: 10, right: 10 },
  sides: { left: 'exposed', right: 'exposed' }, beyondLotLine: { left: 40, right: 40, rear: 40 },
  floors: { basement: 0, commercial: 0, residential: 4 }, heights: { residential: 3, groundFloor: 3 },
  bays: { street: 0 }, balconies: { street: 0, rear: 0, left: 0, right: 0 }, stepbacks: [],
  glazing: { street: 0.4, rear: 0.4, side: 0.4 }, useMix: { ground: [{ use: 'residential' }] },
};
const run = (more) => BF.compute(BF.merge(base, more));
const cut = (c, more = {}) => run({ ...more, shape: { type: 'cutCorners', cut: c, ...(more.shape || {}) } });
const on = (t, floor, tag) => t.surfaces.filter((s) => s.floor === floor && s.tag === tag);

{
  const t = cut(4), q = t.quantities, P = 68 + 16 * R2;
  ok(!t.warnings.length, `no warnings: ${t.warnings}`);
  close(q.gea, 4 * 568, 'GEA 4 × 568'); close(q.footprint, 568, 'footprint 568');
  close(t.floors[0].perimeter, P, 'round a floor 68 + 16√2'); ok(t.floors[0].corners.outside === 8, 'eight corners');
  close(q.exposedWallArea, P * 3 * 4, 'walls: the perimeter × 3 m × 4'); close(q.glazedArea, 0.4 * P * 12, 'glass 40% of it');
  close(q.roofArea, 568, 'roof 568'); close(q.parapetLength, P, 'a parapet all round');
  close(q.siteOpenArea, 1432, 'open site 2,000 − 568');
  const w = t.surfaces.find((s) => s.tag === 'glazing' && s.geom.n && s.geom.n[0] > 0 && s.geom.n[1] < 0);
  ok(w && w.windows.length > 0, 'windows on the front right cut'); close(w.windows[0].n[0], Math.SQRT1_2, 'facing out at 45°');
  close(sum(w.windows, (x) => x.w * x.h), w.area, 'their area is the glass measured');
  const F = t.floors[0], T = sum(['claddingZone', 'exteriorInsulation', 'structure', 'interiorFinish'], (k) => t.params.wall[k]);
  close(F.parts.extWalls, P * T - 8 * T * T * Math.tan(Math.PI / 8), 'exterior walls by outline');
  const m = cut(4, { egress: { regime: 'manual' } });
  close(m.partitions.demisingFloors[1].depth, 10 * 568 / 600, 'unit depth in proportion');
  adds(t, 'all cut');
  close(run({}).floors[0].perimeter - F.perimeter, 32 - 16 * R2, 'shorter than the square plate by 32 − 16√2');
  ok(t.assumptions.some((a) => /^Cut corners/.test(a) && a.includes('⚑')), 'the assumption is listed');
}

{
  const a = cut(0), b = run({});
  assert.deepStrictEqual(a.quantities, b.quantities); passed++;
}

{
  const t = cut(4, { balconies: { ...base.balconies, rows: [{ floors: '2-4', face: 'corner', type: 'projecting', count: 8, width: 2.5, depth: 1.2 }] } }), q = t.quantities;
  ok(!t.warnings.length, `no warnings: ${t.warnings}`);
  ok(q.balconyCount === 24 && q.balconyDoorCount === 24, '24 balconies, a door each');
  close(q.balconyArea, 12 * 4.56, 'area 12 × 4.56 = 54.72'); close(q.balconySoffitArea, 12 * 4.56, 'undersides the same');
  close(q.balconyGuardLength, 12 * (2.6 + 2.4 * R2 + 1.2), 'guard 12 × (2.6 + 2.4√2 + 1.2)');
  close(q.balconyThermalBreakLength, 12 * 5, 'thermal break 12 × 5');
  close(q.balconyEdgeArea, 12 * (2.6 + 2.4 * R2) * t.params.structure.slabThickness, 'slab edge');
  close(q.gea, 4 * 568, 'outside GEA');
  const b = t.surfaces.filter((s) => s.tag === 'balcony');
  close(sum(b, (s) => Math.abs(PL.ringArea(s.geom.polys[0]))), 12 * 4.56, 'drawn area');
  close(sum(t.surfaces.filter((s) => s.tag === 'balconyGuard'), (s) => sum(s.geom.segs, (g) => Math.hypot(g.x1 - g.x0, g.y1 - g.y0))), q.balconyGuardLength, 'drawn guard');
  ok(b.every((s) => s.geom.polys[0].every(([x, y]) => x > 10 - 1e-9 && x < 30 + 1e-9 && y > 10 - 1e-9 && y < 40 + 1e-9)), 'inside the square corners');
  ok(b.every((s) => PL.clipConvex(s.geom.polys[0], t.floors[1].ring).length === 0), 'none over the floor itself');
  adds(t, 'corner balconies');
  const one = cut(4, { balconies: { ...base.balconies, rows: [{ floors: '2', face: 'corner', type: 'projecting', count: 4, width: 2.5, depth: 1.2 }] } });
  close(one.quantities.balconyGuardLength, 4 * (0.1 + 2.4 * R2), 'one a corner'); close(one.quantities.balconyArea, 4 * 1.3 * 1.2, '(2.5 + 0.1) ÷ 2 × 1.2 each');
  const three = cut(4, { balconies: { ...base.balconies, rows: [{ floors: '2-4', face: 'corner', type: 'projecting', count: 12, width: 2.5, depth: 1.2 }] } });
  ok(three.quantities.balconyCount === 24 && three.warnings.filter((w) => /cut corners/.test(w)).length === 1, 'capped at two, one warning');
  ok(run({ balconies: { ...base.balconies, rows: [{ floors: '2', face: 'corner', type: 'projecting', count: 4 }] } }).warnings.some((w) => /no cut corner/.test(w)), 'a square plate has none: said');
}

{
  const t = cut(4, { shape: { fromStorey: 3 }, balconies: { ...base.balconies, rows: [{ floors: '3-4', face: 'corner', type: 'projecting', count: 8, width: 2.5, depth: 1.2 }] } }), q = t.quantities;
  close(q.gea, 2 * 600 + 2 * 568, 'GEA 1,200 + 1,136');
  close(q.terraceArea, 32, 'terrace 4 × 8'); close(sum(on(t, 'L2', 'parapet'), (s) => s.length), 32, 'parapet 8 × 4');
  close(q.terraceGuardLength, 32, 'guard along it'); ok(q.balconyCount === 8, 'balconies on L4 only');
  adds(t, 'square base');
}

{
  const t = cut(4, { stepbacks: [{ fromStorey: 4, cut: 0 }] }), q = t.quantities;
  close(q.gea, 3 * 568 + 600, 'GEA'); close(q.soffitArea, 32, 'soffit 4 × 8'); close(q.soffitEdgeLength, 32, 'soffit edge');
  close(q.terraceArea + q.roofArea, 600, 'only the top roof'); ok(!on(t, 'L3', 'parapet').length, 'L3 carries on up');
  adds(t, 'square top');
}

{
  const t = cut(4, { stepbacks: [{ fromStorey: 4, front: 2, rear: 2, left: 2, right: 2 }] }), q = t.quantities;
  close(q.terraceArea, 184, 'terrace 568 − 384'); close(sum(on(t, 'L3', 'parapet'), (s) => s.length), 68 + 16 * R2, 'parapet all round');
  close(q.terraceGuardLength, 68 + 16 * R2, 'guarded all round');
  adds(t, 'stepped');
  const n = cut(4, { stepbacks: [{ fromStorey: 4, front: 2, rear: 2, left: 2, right: 2 }], terraces: { privateDepth: 1 } });
  const near = 504 - 2 * (6 - R2) ** 2 - 384;
  close(n.quantities.terraceArea, near, 'terrace within 1 m'); close(n.quantities.roofArea, 184 - near + 384, 'the rest is roof'); close(n.quantities.terraceGuardLength, 0, 'no guard');
  adds(n, 'near the homes');
}

{
  const t = cut(4, { setbacks: { front: 10, rear: 10, left: 0, right: 10 }, sides: { left: 'party', right: 'exposed' } });
  close(t.floors[0].area, 900 - 16, 'two corners cut'); close(t.quantities.partyWallArea, 30 * 3 * 4, 'the party wall whole');
  close(cut(4, { shape: { cutAt: 'right' } }).floors[0].area, 584, 'cutAt right: 600 − 16');
  close(cut(4, { shape: { cutAt: 'rearLeft' } }).floors[0].area, 592, 'cutAt rearLeft: 600 − 8');
  const big = cut(14); close(big.floors[0].area, 400, 'held at 10 m'); ok(big.warnings.some((w) => /^Cut corners/.test(w)), 'warned');
}

{
  const own = cut(4, { floors: { basement: 1, residential: 4 } });
  close(own.floors[0].area, 600, 'basement square'); close(own.quantities.basementDeckArea, 32, 'deck 32'); adds(own, 'basement');
  const site = cut(4, { floors: { basement: 1, residential: 4 }, belowGrade: { extent: 'site', shoringOffset: 0 } });
  close(site.quantities.basementDeckArea, 1432, 'deck 2,000 − 568'); close(site.quantities.siteOpenArea, 1432, 'open site the same'); adds(site, 'garage');
  ok(!site.warnings.length && !site.flags.some((f) => /^Garage on the site/.test(f)), 'the building stands on the site and over the garage');
  const tight = cut(4, { site: { frontage: 20, depth: 30, outline: [[0, 4], [4, 0], [16, 0], [20, 4], [20, 26], [16, 30], [4, 30], [0, 26]] }, setbacks: { front: 0, rear: 0, left: 0, right: 0 } });
  ok(!tight.warnings.some((w) => /outside the site outline/.test(w)), 'inside a site cut the same way'); close(tight.quantities.siteOpenArea, 0, 'no open site', 1e-6);
}
{
  const t = cut(4, { useMix: { L4: [{ use: 'amenity' }] }, stepbacks: [{ fromStorey: 4, front: 5, rear: 5, left: 3, right: 3 }] });
  const d = on(t, 'L3', 'terrace')[0];
  ok(d && d.sub === 'amenity', 'an amenity deck'); close(sum(d.geom.polys, (p) => Math.abs(PL.ringArea(p))), d.area, 'drawn as measured', 1e-5); adds(t, 'amenity');
}
console.log(`cut-corners: ${passed} checks passed`);
