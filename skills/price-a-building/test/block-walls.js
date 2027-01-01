const assert = require('assert');
const BF = require('../src/geometry'), C = require('../src/costing');
const EL = require('../src/elements'), ASM = require('../data/assemblies'), TPL = require('../data/packages/toronto-draft'), RS = require('../data/rates/toronto-2026-draft');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: got ${a}, expected ${b}`);
const cost = (r) => C.compute(r, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL, rateSet: RS, estimateDate: RS.date });
const el = (c, code) => c.elements.find((e) => e.code === code);
const run = (partitions = {}, structure = {}) => BF.compute(BF.merge(BF.DEFAULTS, { site: { frontage: 40, depth: 40 }, setbacks: { front: 5, rear: 5, left: 5, right: 5 }, floors: { basement: 1, commercial: 1, residential: 5 },
  heights: { basement: 3.5, commercial: 4.5, residential: 3 }, partitions, structure,
  useMix: { basement: [{ use: 'parking', share: 0.8 }, { use: 'storage', share: 0.2 }], commercial: [{ use: 'retail', share: 0.7 }, { use: 'residentialLobby', share: 0.1 }, { use: 'loading', share: 0.2 }] } }));

const r = run(), q = r.quantities;
near(q.blockPartitionArea, 585.97, 'service rooms and closets, B1 to L2');
near(run({ blockStoreys: 0 }).quantities.blockPartitionArea, 282.39, 'below grade only');
near(run({ blockStoreys: 1 }).quantities.blockPartitionArea, 549.93, 'to the ground floor: 282.39 + 267.53');
ok(r.assumptions.some((a) => /concrete block below grade and up to storey 2/.test(a)), 'listed as an assumption');

near(q.blockPartitionArea + q.roomDrywallArea, q.roomWallArea, 'adds back');
const dryRun = run({ serviceWalls: 'drywall' }), a = cost(r), b = cost(dryRun), walls = (c) => ['C1010r', 'C1010o', 'C1010m'].reduce((s, k) => s + el(c, k).cost, 0);
near(walls(a) - walls(b), 46878, 'block over drywall', 1);
ok(q.otherPartitionArea === dryRun.quantities.otherPartitionArea, 'other partitions as before');
ok(el(b, 'C1010m').cost === 0 && el(b, 'C1010m').qty === 0, 'drywall chosen: the block line stays, at zero');
ok(el(a, 'C1010m').components[0].package === 'masonry', 'block sits with masonry');

const g = run({ overallRatio: 2 }), cats = g.partitions.byCategory, of = (c) => cats.find((x) => x.category === c);
near(of('parking').walls + of('service rooms on garage levels').walls, 225, 'whole garage level × 0.25');
near(of('service').walls, 360, 'loading at grade: 180 × the overall 2');
near(cats.reduce((s, x) => s + x.area, 0), g.quantities.gea, 'the areas still add to GEA', 0.1);
near(q.garageConcreteWallArea, 27, 'ramp walls'); near(el(a, 'A20g').components.find((x) => x.id === 'form').qty, 57.24, 'both faces formed'); near(el(a, 'A20g').components.find((x) => x.id === 'place').qty, 6.075, 'their concrete');
ok(BF.compute(BF.merge(BF.DEFAULTS, { floors: { basement: 0 } })).quantities.garageConcreteWallArea === 0, 'no garage, no ramp walls');

ok(run({}, { aboveGrade: 'woodFrame' }).quantities.blockPartitionArea === 0, 'wood frame: drywall');
ok(run({ serviceWalls: 'block' }, { aboveGrade: 'woodFrame' }).quantities.blockPartitionArea > 500, 'wood frame, block chosen');
console.log(`block-walls: ${passed} checks passed`);
