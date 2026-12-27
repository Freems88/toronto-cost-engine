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
const plain = run(), sc = run({ core: { scissor: true } });

close(plain.floors[2].parts.stairs, 32, 'plain: 2 stairs × 16 m²');
close(run({ core: { scissor: false } }).quantities.gea, plain.quantities.gea, 'scissor off: nothing changes');

close(sc.floors[2].parts.stairs, 24, 'scissor: one 24 m² shaft');
close(sc.quantities.gea, plain.quantities.gea, 'GEA is the plate: unchanged');
assert.strictEqual(sc.egress.stairs, 2, 'still two stairs'); passed++;
close(sc.quantities.stairRisers, plain.quantities.stairRisers, 'risers are per stair: unchanged');
close(sc.doors.stair, plain.doors.stair, 'stair doors are per stair: unchanged');

close(sc.quantities.saleableResidential - plain.quantities.saleableResidential, 4 * 8, 'saleable +8 m² on each of 4 unit floors');

close(plain.quantities.stairWallArea, 2 * 2 * (2.6 + 16 / 2.6) * 16.5, 'plain stair walls');
close(sc.quantities.stairWallArea, (2 * (2.6 + 24 / 2.6) + 24 / 2.6) * 16.5, 'scissor stair walls: perimeter + the wall between');

close(run({ core: { scissor: true, scissorArea: 32 } }).floors[2].parts.stairs, 32, 'scissorArea 32 = two plain stairs');

const three = run({ egress: { regime: 'manual' }, core: { stairs: 3, scissor: true } });
close(three.floors[2].parts.stairs, 40, 'three stairs: a pair and a plain stair');
close(run({ egress: { regime: 'manual' }, core: { stairs: 1, scissor: true } }).floors[2].parts.stairs, 16, 'one stair stays plain');

const bad = run({ core: { scissor: true, scissorArea: -5 } });
assert.ok(bad.inputIssues.some((i) => i.path === 'core.scissorArea'), 'negative scissor area is corrected and listed'); passed++;

const said = (r) => r.flags.filter((f) => /^Scissor stair/.test(f)).join();
const at = (residential, coreWalls, scissor = true) => said(run({ floors: { residential }, structure: { coreWalls }, core: { scissor } }));
assert.ok(/5 storeys, under the 6/.test(at(4, 'concrete')) && !/not concrete/.test(at(4, 'concrete')), 'five storeys: flagged for height'); passed++;
assert.ok(/core walls are block, not concrete/.test(at(4, 'block')) && /5 storeys/.test(at(4, 'block')), 'a block core: both reasons'); passed++;
assert.strictEqual(at(5, 'concrete'), '', 'six storeys in concrete: no flag'); passed++;
assert.ok(/CLT/.test(at(5, 'clt')), 'a CLT core'); passed++;
assert.strictEqual(at(4, 'block', false), '', 'two separate stairs: no flag'); passed++;

console.log(`${passed} scissor stair checks pass`);
