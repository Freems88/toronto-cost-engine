const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const run = (fins) => BF.compute(BF.merge({ bays: { street: 0 }, setbacks: { front: 5, rear: 5, left: 5, right: 5 }, site: { frontage: 30, depth: 40 }, floors: { basement: 1, commercial: 0, residential: 8 }, heights: { residential: 3, basement: 3.5 }, structure: { aboveGrade: 'concrete' } }, { wall: { fins } }));
const line = (r) => cost(r).elements.find((e) => e.code === 'B2010fn').cost;
const plain = run([]), base = cost(plain);
near(line(plain), 0, 'nothing unless entered'); ok(plain.fins === null, 'nothing drawn');

const a = run([{ length: 100, depth: 0.25 }, { count: 12, height: 9 }]);
near(a.quantities.finLength, 208, 'metres'); near(a.quantities.finArea, 46.6, 'area, one side'); near(line(a), 100 * (100 + 100 * 0.25 / 0.175) + 108 * (100 + 100 * 0.2 / 0.175), '$200 a metre at 175 mm, half of it by the depth: $242.86 and $214.29'); ok(a.fins === null, 'no spacing, no place to draw them');
const b = run([{ floors: '2-8', face: 'street', spacing: 2, depth: 0.3 }]), f = b.floors.find((x) => x.label === 'L2');
const width = b.surfaces.filter((s) => s.floor === 'L2' && s.face === 'street' && s.tag === 'wall')[0].geom; near(width.x1 - width.x0, 20, 'the wall is 20 m wide');
near(b.quantities.finLength, 210, 'one every 2 m'); ok(b.fins.quads.length === 10, `ten drawn, each in one piece: ${b.fins.quads.length}`);
near(b.fins.quads[0][0][2], f.z0, 'from the 2nd floor'); near(b.fins.quads[0][2][2] - b.fins.quads[0][0][2], 21, '21 m up'); near(b.fins.quads[0][0][1] - b.fins.quads[0][1][1], 0.3, 'standing out to the street');
near(run([{ floors: '2-8', face: 'street', run: 'across', count: 2 }]).quantities.finLength, 280, 'across');
const d = run([{ length: 50, floors: '2-8', face: 'street', spacing: 4 }]); near(d.quantities.finLength, 50, 'the length wins'); ok(d.fins.quads.length === 5, 'and five are drawn');
near(line(run([{ length: 10, depth: 0.175 }])), 2000, '$200 a metre at 175 mm'); near(line(run([{ length: 10, depth: 0.35 }])), 3000, '$300 at twice that');
for (const k of ['gea', 'exposedWallArea', 'residentialWindowArea', 'roofArea', 'concretePlacedAbove']) ok(b.quantities[k] === plain.quantities[k], `${k} does not move`);
ok(b.assumptions.some((t) => /metal fins/.test(t)), 'said');
{ const bad = run([{ depth: 0.2 }, { length: 10 }, { length: 5, face: 'top' }]); ok(bad.quantities.finLength === 10 && bad.inputIssues.length === 2, 'a row with nothing to measure, or no such side, is dropped and said'); }
near(cost(run([{ length: 0, count: 1, height: 1 }])).grandTotal, base.grandTotal, 'no metres, no cost', 0.01);
console.log(`fins: ${passed} checks passed`);
