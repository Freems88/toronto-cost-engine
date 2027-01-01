// A mistake in a building file stops the run and is named.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { price } = require('../lib/engine.js');
const BASE = { name: 'Test', estimateDate: '2026-12-27', params: { site: { frontage: 30, depth: 40 }, setbacks: { front: 1, rear: 7.5, left: 0, right: 3 }, sides: { left: 'party', right: 'exposed' },
  floors: { basement: 1, commercial: 0, residential: 6 }, structure: { aboveGrade: 'concrete' } } };
const copy = () => JSON.parse(JSON.stringify(BASE));
let n = 0;
const stops = (change, says) => {
  const f = copy(); change(f);
  assert.throws(() => price(f), (e) => { assert.ok(says.test(e.message), `expected ${says}, got: ${e.message}`); return true; }); n++;
};
// the least a building takes: 30 - 0 - 3 = 27 wide, 40 - 1 - 7.5 = 31.5 deep = 850.5 m² a floor, on 7 floors, less nothing: bays add to it
const least = price({ ...copy(), params: { ...copy().params, bays: { street: 0 }, balconies: { street: 0, rear: 0 } } });
assert.ok(Math.abs(least.building.floorArea - 7 * 850.5) < 0.01, `floor area ${least.building.floorArea}`); n++;
assert.ok(least.leftAtDefault.some((x) => x.startsWith('wall.cladding')), 'what is left at a default is listed'); n++;

stops((f) => { f.params.floors.residental = 6; }, /Did you mean "floors\.residential"/);
stops((f) => { f.params.floor = { residential: 6 }; }, /Did you mean "floors"/);
stops((f) => { f.params.structure.aboveGrade = 'masstimber'; }, /Did you mean "massTimber"/);
stops((f) => { delete f.params.structure; }, /structure\.aboveGrade: say what it is/);
stops((f) => { f.params.glazing = { street: 40 }; }, /share from 0 to 1/);
stops((f) => { f.params.site.frontage = '30 m'; }, /should be a number/);
stops((f) => { f.params.site.frontage = -30; }, /more than 0/);
stops((f) => { f.params.stepbacks = [{ from: 3, front: 3 }]; }, /stepbacks, row 1: there is no "from"/);
stops((f) => { f.params.useMix = { L9: [{ use: 'residential' }] }; }, /there is no L9/);
stops((f) => { f.params.useMix = { L1: [{ use: 'shops' }] }; }, /"shops" is not a choice/);
stops((f) => { f.params.suites = { suiteTypes: [{ id: '1b', area: 50, mix: 0.5 }] }; }, /add to 0\.5, not 1/);
stops((f) => { f.rates = { 'B2010.cladbricks': 600 }; }, /Did you mean "B2010\.cladbrick"/);
stops((f) => { f.params.foundation = { type: 'caissons' }; }, /need foundation\.shaleDepth/);
stops((f) => { f.param = {}; }, /Did you mean "params"/);
stops((f) => { f.params.heights = { byFloor: { roof: 6 } }; }, /"roof" is not a floor/);
stops((f) => { f.params.heights = { byFloor: { L9: 6 } }; }, /there is no L9/);
stops((f) => { f.params.glazing = { faces: [{ face: 'west', share: 0.2 }] }; }, /"west" is not a choice/);
stops((f) => { f.stage = 'Finished'; }, /stage: "Finished" is not a choice/);
stops((f) => { f.structureAssumed = 'yes'; }, /structureAssumed: true or false/);
stops((f) => { f.workarounds = 'none'; }, /workarounds: should be a list/);
stops((f) => { f.workarounds = [{ input: 'wall.extra', drawn: 'a curve' }]; }, /row 1: entered should be a line of text/);
stops((f) => { f.workarounds = [{ input: 'wall.curve', drawn: 'a', entered: 'b' }]; }, /no input called "wall\.curve"/);
stops((f) => { f.workarounds = [{ input: 'wall.extra', drawn: 'a', entered: 'b', why: 'c' }]; }, /there is no "why"/);
const bent = copy(); bent.workarounds = [{ input: 'heights.residential', drawn: 'a sloped roof', entered: 'its average height' }];
assert.ok(price(bent).workarounds.length === 1 && price(bent).buildCost.amount === price(copy()).buildCost.amount && !price(copy()).workaroundsDeclared, 'a workaround is said and moves nothing'); n++;
const feet = copy(); feet.params.site = { frontage: 160, depth: 200 };
assert.ok(price(feet).warnings.some((x) => /in feet/.test(x)), 'a lot in feet is questioned'); n++;

// a garage's rows are read only on the site's outline: without that they are refused, not dropped
const row = { level: 1, left: 1, right: 1, front: 1, rear: 1 }, garage = (extent) => { const f = copy(); f.params.belowGrade = { ...(extent ? { extent } : {}), rows: [row] }; return f; };
assert.throws(() => price(garage()), /belowGrade\.rows: add "extent": "site"/); n++;
assert.ok(price(garage('site')).buildCost.amount > 0); n++;

// floors as drawn: 800 m² with 2 stairs of 16 and an elevator of 7, shafts 2 = 41 m² of core, halls 10%. 100 m² of shop as drawn carries
// its share of both: 100 ÷ (1 − 41/800 − 0.1) = 117.8 m² of floor
const d = copy();
Object.assign(d.params, { egress: { regime: 'manual' }, allowances: { circulation: 0.1, services: 0 }, core: { stairs: 2, stairArea: 16, elevators: 1, elevatorArea: 7, riserArea: 2 } });
d.drawn = { floors: { L1: { area: 850, rooms: { retail: 100 } }, 'L2-L6': { area: 850, homes: 640 } } };
assert.ok(price(d).building.homes > 0); n++;
const { uses } = require('../src/as-drawn.js');
assert.strictEqual(uses({ core: 41, circ: 0.1 })(800, { rooms: { retail: 100 } })[0].area, 117.82); n++;
d.drawn.floors['L2-L6'].homes = 900;
assert.throws(() => price(d), /more than it has/); n++;

// a file to send in: nothing without agreement, and a person's own rates stay out
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-')), mine = path.join(dir, 'mine.json'), cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'price.js'), mine, ...a], { encoding: 'utf8' });
fs.writeFileSync(mine, JSON.stringify({ ...copy(), rates: { 'B2010.cladbrick': 600 } }));
assert.strictEqual(cli('--submit', '--drawings', 'City application 1').status, 1); n++;
assert.strictEqual(cli('--submit', '--agree').status, 1); n++;
assert.strictEqual(cli('--submit', '--agree', '--drawings', 'City application 1').status, 0); n++;
const sent = JSON.parse(fs.readFileSync(path.join(dir, 'mine.submission.json'), 'utf8'));
assert.ok(!JSON.stringify(sent).includes('cladbrick') && sent.ratesIncluded === false && sent.licence === 'CC-BY-4.0'); n++;
for (const w of ['balcony', 'stairs', 'windows', 'structure', 'garage', 'height', 'washroom', 'fence']) { const o = spawnSync(process.execPath, [path.join(__dirname, '..', 'price.js'), '--find', w], { encoding: 'utf8' }).stdout; assert.ok(o.length > 40 && !/Nothing matches/.test(o), `--find ${w}`); n++; }
fs.rmSync(dir, { recursive: true });
console.log(`strict: ${n} checks passed`);
