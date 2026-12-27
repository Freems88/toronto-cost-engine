const assert = require('assert');
const BF = require('../src/geometry');

let passed = 0;
const close = (a, b, msg, tol = 1e-6) => { assert.ok(Math.abs(a - b) < tol, `${msg}: got ${a}, expected ${b}`); passed++; };

const BASE = {
  site: { frontage: 20, depth: 30 }, setbacks: { front: 0, rear: 0, left: 0, right: 0 },
  floors: { commercial: 1, residential: 4 }, bays: { street: 0 }, balconies: { street: 0, rear: 0 },
  spatialSeparation: { openings: null },
};
const run = (extra) => BF.compute(BF.merge(BASE, extra || {}));
const plate = (r, label) => r.floors.find((f) => f.label === label);

const none = run();
close(none.quantities.gea, 3000, 'no cap: GEA = 5 × 600');

const d = (50 - Math.sqrt(1300)) / 4;
const cap = run({ plateCap: { area: 300, podium: 1 } });
close(plate(cap, 'L1').area, 600, 'podium 1: L1 stays the lot');
close(plate(cap, 'L2').area, 300, 'L2 capped at 300');
close(plate(cap, 'L5').area, 300, 'L5 capped at 300');
close(plate(cap, 'L2').rect.x0, d, 'left side in by d');
close(plate(cap, 'L2').rect.x1, 20 - d, 'right side in by d');
close(plate(cap, 'L2').rect.y0, d, 'street side in by d');
close(plate(cap, 'L2').rect.y1, 30 - d, 'rear side in by d');
close(cap.quantities.gea, 1800, 'GEA = 600 + 4 × 300');
close(cap.quantities.roofArea + cap.quantities.terraceArea, 600, 'roof + terrace = 300 round the tower + 300 on top');

const d2 = (46 - Math.sqrt(1236)) / 4;
const least = run({ plateCap: { area: 300, podium: 1 }, stepbacks: [{ fromStorey: 2, front: 4 }] });
close(plate(least, 'L3').area, 300, 'with a 4 m front stepback: still 300');
close(plate(least, 'L3').rect.y0, 4 + d2, 'street wall at 4 + d');
close(plate(least, 'L3').rect.y1, 30 - d2, 'rear wall at 30 − d');
close(plate(least, 'L3').rect.x0, d2, 'left wall at d');

close(run({ plateCap: { area: 700, podium: 0 } }).quantities.gea, 3000, 'cap over the outline: no change');

const top = run({ plateCap: { area: 300, podium: 1 }, stepbacks: [{ fromStorey: 5, front: 5, rear: 5, left: 5, right: 5 }] });
close(plate(top, 'L5').area, 200, 'a smaller stepped floor keeps its own plate');
close(top.quantities.gea, 600 + 3 * 300 + 200, 'GEA = 600 + 3 × 300 + 200');

const band = run({ plateCap: { area: 300, podium: 3 } });
close(plate(band, 'L3').area, 600, 'podium 3: L3 stays the lot');
close(plate(band, 'L4').area, 300, 'podium 3: L4 is the tower');
close(band.quantities.gea, 3 * 600 + 2 * 300, 'podium 3: GEA = 3 × 600 + 2 × 300');
close(run({ plateCap: { area: 300, podium: 5 } }).quantities.gea, 3000, 'podium 5 of 5: no tower, no change');

close(run({ plateCap: { area: 0, podium: 1 } }).quantities.gea, 3000, 'area 0: off');
const bad = run({ plateCap: { area: -50, podium: 1 } });
close(bad.quantities.gea, 3000, 'negative area: read as 0, off');
assert.ok(bad.inputIssues.some((x) => /tower plate/i.test(x.label || x.message || JSON.stringify(x))), 'negative area is listed as an input issue'); passed++;

const base = run({ floors: { basement: 1, commercial: 1, residential: 4 }, plateCap: { area: 300, podium: 0 } });
close(base.floors.find((f) => f.type === 'basement').area, 600, 'basement stays the lot');
close(plate(base, 'L1').area, 300, 'podium 0: L1 is tower too');

const { stepbackAt } = require('../src/engine/stack.js');
const p = BF.merge(BF.DEFAULTS, BF.merge(BASE, { plateCap: { area: 300, podium: 1 } }));
close(stepbackAt(p, 2).left, d, 'stepbackAt carries the cap inset');
close(stepbackAt(p, 1).left, 0, 'none on the podium');

console.log(`platecap: ${passed} checks passed`);
