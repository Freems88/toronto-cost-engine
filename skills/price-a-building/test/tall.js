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
for (const [n, k] of [[50, 1.545], [60, 1.645], [80, 1.8]]) { const x = cost(tower(n)).elements.find((e) => e.code === 'C1010c').components, z = (id) => x.find((y) => y.key === `C1010c.${id}`).qty; near(z('rebar') / z('supply'), 110 * k, `steel at ${n} storeys`, 0.01); }
ok(Math.abs(T.HIGH.reduce((a, g) => a + q[`concrete${g}`], 0) - q.highStrengthConcrete) < 1e-6 && q.highStrengthConcrete > 0, 'the grades add back');
near(q.elevatorSpeed, 3.5, 'speed'); near(q.elevatorExtraSpeed, 3.957143, 'speed over the usual');
near(q.extraWaterZones, 2.3259, 'zones', 0.0001); near(q.expressRiserLength, 578.312, 'express risers', 0.001); near(q.boosterExtraLift, 55.838, 'booster lift', 0.001);
near(q.loopBreaks, 1, '120 m of loop, broken once: from none at 80 m to one at 120');
near(q.reducingValves, 46, 'reducing valves'); near(q.highFireZones, 0.1326, 'the start of a high fire zone', 0.0001); near(tower(57).quantities.highFireZones, 1, '171 m: a high zone');
near(q.highFacadeArea, 8380.49, 'wall and window over 45 m', 0.05);
near(q.heightLabourPoints, 12.375, 'labour points'); near(q.heightLabour, 12.375 * q.geaAbove, 'by the floor above grade', 0.01);

const off = tower(40, { tall: { structure: false, elevators: false, mechanical: false, facade: false, labour: false } });
const lines = (x) => { const c = cost(x); return CODES.map((k) => (c.elements.find((e) => e.code === k) || { cost: NaN }).cost); };
ok(lines(off).every((x) => x === 0), 'all off, all $0');
ok(lines(r).every((x) => x > 0), 'each cause at 40 storeys');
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
{
  const NEW = ['A10kr', 'B1010or', 'B1010td', 'B2010t', 'C1020l', 'D30s', 'D40b', 'D50x', 'D50a9', 'Z20c', 'Z20s', 'G30w', 'E1099f'];
  const at = (x) => { const c = cost(x); return Object.fromEntries([...NEW, 'B1010sd'].map((k) => [k, c.elements.find((e) => e.code === k).cost])); };
  const x = tower(80, { core: { elevators: 6 } }), Q = x.quantities, c = at(x);
  near(Q.slenderness, 9.6, 'height over the narrow side'); near(Q.sloshTankVolume, 450, 'the tank it takes'); near(Q.sloshTankConcrete, 168.75, 'its concrete'); near(Q.outriggerConcrete, 0, 'no outriggers');
  ok(tower(80, { extras: { sloshTank: 600 } }).quantities.sloshTankVolume === 600 && tower(80, { extras: { massDamper: 700 } }).quantities.sloshTankVolume === 0, 'a tank or a steel weight of your own stands');
  near(cost(tower(80, { extras: { massDamper: 700 } })).elements.find((e) => e.code === 'B1010td').qty, 700, 'a steel weight');
  near(tower(100).quantities.outriggerConcrete, 0, 'none by themselves, however slender'); const o = tower(100, { tall: { outriggers: 2 } }); near(o.quantities.outriggerConcrete, 320, 'outriggers'); near(o.quantities.outriggerForms, 800, 'their forms'); ok(at(o).B1010or > 0, 'priced');
  near(tower(60, { tall: { outriggers: 1 } }).quantities.outriggerConcrete, 160, 'one set, as entered');
  ok(Q.secondWaterMains === 1 && tower(28).quantities.secondWaterMains === 1 && tower(27).quantities.secondWaterMains === 0, 'a second main from 84 m');
  near(Q.backupFirePumps, 2, 'backup pumps'); near(tower(34).quantities.backupFirePumps, 0, 'none at 102 m');
  near(Q.upperElectricalRooms, 1, 'one electrical room up'); near(Q.upperCableLength, 240, 'two cables to half way, 120 m'); near(Q.upperStairSections, 2, 'two stairs'); near(Q.lobbyDoors, 160, 'two doors a floor');
  near(tower(145).quantities.upperElectricalRooms, 2, 'two rooms'); near(tower(145).quantities.upperCableLength, 870, 'their cables');
  near(Q.aircraftLights, 24, 'lights'); near(Q.craneExtraHeight, 40, 'crane'); near(Q.climbingScreenArea, 26400, 'screens', 0.01); ok(Q.facadeMachines === 1 && Q.facadeTests === 1, 'roof machine and wall test');
  ok(['B2010t', 'C1020l', 'D30s', 'D40b', 'D50x', 'D50a9', 'Z20c', 'Z20s', 'G30w', 'E1099f', 'B1010sd'].every((k) => c[k] > 0), 'each priced');
  near(tower(80, { core: { elevators: 6 } }).quantities.elevatorExtraSpeed, 33.128571, 'all to the top'); near(tower(80, { core: { elevators: 6, lowElevators: 2, lowElevatorsTo: 40 } }).quantities.elevatorExtraSpeed, 26.042857, 'two to the 40th');
  near(tower(80, { foundation: { type: 'raft', raftCaissons: 21, raftCaissonLength: 21.5 } }).quantities.raftCaissonConcrete, 599.29, 'caissons under the raft', 0.05);
  ok(Object.entries(at(tower(55))).filter(([, v]) => v > 0).map(([k]) => k).sort().join() === 'D40b,E1099f,G30w,Z20s', 'only those two, the BMU and the start of the screens, to 170 m');
  near(T.ramp(200, 170, 230), 0.5, 'half at 200 m'); near(T.breaks(120, 100, 0.2), 1, 'one break'); near(T.breaks(90, 100, 0.2), 0.25, 'a quarter of one');
  near(T.pricedSpeed(3, [1, 1.75, 2.5, 3.5, 4]), 3.5, 'the middle of a step is its top speed'); near(T.pricedSpeed(9, [1, 1.75, 2.5]), 2.5, 'never past the fastest');
  { const t = []; for (let n = 28; n <= 92; n++) t.push(cost(tower(n, { core: { elevators: 6 }, tall: { bmu: 0 } })).total);
    const d = t.slice(1).map((v, i) => v - t[i]), mid = [...d].sort((a, b) => a - b)[d.length >> 1]; ok(Math.max(...d) < 1.6 * mid && Math.min(...d) > 0.4 * mid, `no storey leaps: ${Math.round(Math.min(...d))} to ${Math.round(Math.max(...d))}, usually ${Math.round(mid)}`); }
  const e = tower(8).quantities, f = tower(40).quantities; near(e.roofAnchors, 36.667, 'anchors', 0.001); near(e.davitBases, 1.8333, 'davit bases', 0.001); near(e.davitArms, 1.8333, 'arms', 0.001);
  near(f.davitBases, 18.333, 'davits all round', 0.001); near(f.davitArms, 2, 'a pair of arms'); near(tower(4).quantities.roofAnchors, 0, 'none on a four-storey building');
  near(Q.davitBases, 0, 'the BMU takes over'); near(Q.bmuTravel, 240, 'its reach'); near(Q.bmuTrack, 0, 'a fixed mast: no track'); near(tower(80, { tall: { bmu: 0 } }).quantities.davitBases, 18.333, 'davits only, as entered', 0.001);
  {
    const wall = (x0, x1, z0) => ({ tag: 'parapet', face: 'street', length: x1 - x0, geom: { x0, x1, y0: 0, y1: 0, z0 } }), E = T.roofEdges([wall(0, 10, 20), wall(0, 5, 15)]);
    near(E.filter((y) => y.z === 20 && y.drop === 5).reduce((a, y) => a + y.length, 0), 5, 'half of it over the terrace'); near(E.filter((y) => y.drop === 20).reduce((a, y) => a + y.length, 0), 5, 'half to the ground'); }
  near(tower(80, { tall: { lobbyDoors: false } }).quantities.lobbyDoors, 0, 'the lobby doors have their own switch');
  { const a = tower(50).quantities, b = tower(51).quantities; ok(a.facadeMachines === 0 && a.davitBases > 18 && b.facadeMachines === 1 && b.davitBases === 0, 'a BMU past 150 m, at once');
    near(b.bmuTravel, 153, 'its reach'); ok(tower(12, { tall: { bmu: 1 } }).quantities.facadeMachines === 1, 'as entered'); }
  { const b = cost(x).elements.find((y) => y.code === 'E1099f'), base = b.components.reduce((a, y) => a + y.qty * { item: 1.2e6, travel: 2000, track: 2500 }[y.id], 0); near(base, 1680000, 'the BMU by its parts');
    const railed = cost(tower(80, { tall: { bmuTrack: 110 } })).elements.find((y) => y.code === 'E1099f').components.reduce((a, y) => a + y.qty * { item: 1.2e6, travel: 2000, track: 2500 }[y.id], 0); near(railed, 1955000, 'on a track, as entered');
    ok(tower(12, { tall: { bmuTrack: 50 } }).quantities.bmuTrack === 0, 'no BMU, no track'); }
  const none = at(tower(80, { tall: { steady: false, systems: false, site: false } })); ok(Object.values(none).every((v) => v === 0), 'each can be turned off');
  ok(Object.values(at(tower(27))).every((v) => v === 0) && Object.values(at(tower(8))).every((v) => v === 0), 'nothing on lower buildings');
  ok(T.ITEMS.every(([, m]) => Object.keys(m).every((k) => EL.ELEMENTS.some((e) => e.code === k))), 'the list names real lines');
}
console.log(`Height OK: ${passed} checks. $ a m² at 20, 40, 55 storeys: ${[a, b, c].map(Math.round).join(', ')}`);
