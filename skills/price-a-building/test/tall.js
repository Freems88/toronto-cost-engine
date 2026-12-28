const assert = require('assert');
const BF = require('../src/geometry'), T = require('../src/engine/tall'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) < tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const D = BF.DEFAULTS.tall, CODES = ['B1010hs', 'D10v', 'D20z', 'D20x', 'D40x', 'D40y', 'B2010w', 'Z20h'];

const tower = (n, extra = {}) => BF.compute(BF.merge({ site: { frontage: 30, depth: 25 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, sides: { left: 'open', right: 'open' },
  bylaw: { type: 'none' }, floors: { basement: 0, commercial: 0, residential: n }, heights: { residential: 3, commercial: 3, groundFloor: 3 }, stepbacks: [], bays: { street: 0 },
  structure: { aboveGrade: 'concrete' }, core: { stairs: 2, elevators: 2 }, services: { heating: 'central', firePump: 'yes' } }, extra));

near(T.columnStress(35, 0.02), 19.664, '35 MPa', 0.001);
near(T.columnStress(60, 0.02), 28.678, '60 MPa', 0.001);
ok(T.column(3900, 0.45, D).fc === 35, 'a light column stays at 35 MPa');
ok(T.column(5000, 0.45, D).fc === 50 && T.column(5000, 0.45, D).size === 0.45, 'strength first, the size kept');
near(T.column(10000, 0.45, D).size, 0.6, 'then the column grows, in 50 mm steps');

const r = tower(40), q = r.quantities, S = r.params.structure;
near(S.coreWallThicknessAs, 0.25 + 2.5 / 61, 'core walls'); near(S.shearWallThicknessAs, 0.225 + 25 * 0.133 / 61, 'shear walls');
ok(tower(40, { structure: { coreWallThickness: 0.3 } }).params.structure.coreWallThicknessAs === 0.3, 'a thickness of your own stands');
ok(T.gradeAt(0, 60, D) === 60 && T.gradeAt(0.27, 60, D) === 60 && T.gradeAt(0.44, 60, D) === 50 && T.gradeAt(0.61, 60, D) === 35 && T.gradeAt(0.9, 60, D) === 35, 'strength by height');
ok(T.gradeAt(0.27, 45, D) === 45 && T.gradeAt(0.5, 45, D) === 40, 'from the ground\'s own grade: 2 steps × 0.11 ÷ 0.34 = 0.65, one step over 35');
near(T.column(5000, 0.45, D, 35).size, 0.55, 'sized for the strength used there');
{
  const fl = Array.from({ length: 40 }, (_, i) => ({ label: `L${i + 1}`, type: 'residential', area: 750 })), P = JSON.parse(JSON.stringify(BF.DEFAULTS)); P.structure.aboveGrade = 'concrete';
  const st = Object.values(T.structure({ p: P, floors: fl, DEFAULTS: BF.DEFAULTS }).storeys);
  ok(st.every((x, i) => !i || (x.fc <= st[i - 1].fc && x.size <= st[i - 1].size + 1e-9)) && st[0].fc > st[39].fc && st[0].size > st[39].size, 'both come down going up');
}
for (const [n, k] of [[50, 1.5], [60, 1.6], [75, 1.8]]) { const x = cost(tower(n)).elements.find((e) => e.code === 'C1010c').components, z = (id) => x.find((y) => y.key === `C1010c.${id}`).qty; near(z('rebar') / z('supply'), 110 * k, `steel at ${n} storeys`, 0.01); }
ok(Math.abs(T.HIGH.reduce((a, g) => a + q[`concrete${g}`], 0) - q.highStrengthConcrete) < 1e-6 && q.highStrengthConcrete > 0, 'the grades add back');
near(q.elevatorSpeed, 3.5, 'speed'); near(q.elevatorExtraSpeed, 3.5, 'speed over the usual');
near(q.extraWaterZones, 2, 'zones'); near(q.expressRiserLength, 458.716, 'express risers', 0.001); near(q.boosterExtraLift, 55.838, 'booster lift', 0.001);
near(q.loopBreaks, 1, '120 m of loop, broken once at 100');
near(q.reducingValves, 46, 'reducing valves'); near(q.highFireZones, 0, 'one fire zone to 140 m'); near(tower(48).quantities.highFireZones, 1, '144 m: a high zone');
near(q.highFacadeArea, 8250, 'wall and window over 45 m', 0.01);
near(q.heightLabourPoints, 12.375, 'labour points'); near(q.heightLabour, 12.375 * q.geaAbove, 'by the floor above grade', 0.01);

const off = tower(40, { tall: { structure: false, elevators: false, mechanical: false, facade: false, labour: false } });
const lines = (x) => { const c = cost(x); return CODES.map((k) => (c.elements.find((e) => e.code === k) || { cost: NaN }).cost); };
ok(lines(off).every((x) => x === 0), 'all off, all $0');
ok(lines(r).filter((x) => x > 0).length === 7, 'all but the high fire zone at 40 storeys');
ok(off.params.structure.coreWallThicknessAs === 0.25, 'walls as entered');
ok(lines(tower(8)).every((x) => x === 0) && Math.abs(cost(tower(8)).total - cost(tower(8, { tall: { structure: false } })).total) < 0.01, 'nothing at 8 storeys');
const per = (n) => { const x = tower(n, { core: { elevators: Math.round(n / 9) } }); return cost(x).total / x.quantities.gea; };
const [a, b, c] = [per(20), per(40), per(55)];
ok(b > a && c > b, `cost a m² rises: ${[a, b, c].map(Math.round)}`);
ok(tower(12, { structure: { aboveGrade: 'massTimber' } }).quantities.highStrengthConcrete === 0, 'timber takes no stronger concrete');
const gcs = C.compute(tower(50), { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date }).elements.find((e) => e.code === 'Z10');
near(tower(50).quantities.gea, 37500, '50 floors of 750 m²', 0.01);
const line = (id) => gcs.components.find((x) => x.id === id), apm = line('apm');
near(apm.qty / (apm.window[1] - apm.window[0]), 1.5, 'assistant PMs at 37,500 m²');
near(line('hoistClimb').qty, 30, 'hoist climbs');
console.log(`Height OK: ${passed} checks. $ a m² at 20, 40, 55 storeys: ${[a, b, c].map(Math.round).join(', ')}`);
