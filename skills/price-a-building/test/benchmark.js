// The open standard format: what the engine writes is valid, a bad set is refused, and the comparison picks and ranges as worked by hand.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { price, record, Benchmark: B } = require('../lib/engine.js');
const file = JSON.parse(fs.readFileSync(path.join(__dirname, '../examples/1423-dufferin.json'), 'utf8')), mine = record(file);
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(!B.problems(B.set([mine])).length, B.problems(B.set([mine])).join());
ok(mine.perM2 === Math.round(mine.buildCost / mine.floorArea) && mine.homes === 60 && mine.storeys === 9 && mine.structure === 'Concrete', 'the example as a record');
// no basement and no garage: above grade is all of it. 23 Greenbriar has two garage levels: less than all of it
const tower = record(JSON.parse(fs.readFileSync(path.join(__dirname, '../examples/23-greenbriar.json'), 'utf8')));
ok(mine.floorAreaAbove === mine.floorArea && tower.floorAreaAbove < tower.floorArea, 'the floor above grade');

// a roof level of equipment is priced and isn't a storey, on the printed price and in the record alike; the stage and an assumed structure carry over
const roof = JSON.parse(JSON.stringify(file)), top = roof.params.floors.commercial + roof.params.floors.residential;
roof.params.useMix[`L${top}`] = [{ use: 'mechanical' }]; Object.assign(roof, { stage: 'Approved', structureAssumed: true });
const R = price(roof), said = record(roof, R);
ok(R.building.storeys === said.storeys && said.storeys === top - 1 && R.building.roofLevels === 1, 'one roof level');
ok(said.stage === 'Approved' && said.structureAssumed === true && !B.problems(B.set([said])).length, 'stage and assumed structure');

// four buildings of 1,000 m²: at $3,000, $4,000, $5,000 and $9,000 per m²; the last a 40-storey tower of 400 homes
const b = (id, storeys, homes, cost, more = {}) => B.record({ id, name: id, storeys, storeysBelow: 0, homes, structure: 'Concrete', floorArea: 1000, floorAreaAbove: 800, homesArea: 700, buildCost: cost, costKind: 'estimate', costDate: '2026-01-01', ...more });
const set = B.set([b('a', 9, 60, 3e6), b('b', 8, 55, 4e6), b('c', 10, 70, 5e6), b('tower', 40, 400, 9e6)]);
ok(set.buildings[0].perM2 === 3000 && set.buildings[0].perM2Above === 3750 && set.buildings[0].perHome === 50000, '3,000,000 over 1,000 m², 800 m² and 60 homes');
const c = B.compare(set, mine, 3);
ok(c.low === 3000 && c.high === 5000 && !c.buildings.some((x) => x.id === 'tower') && c.buildings[0].id === 'a', 'the three like it, the tower left out');

const bad = (change, says) => { const s = JSON.parse(JSON.stringify(set)); change(s); assert.ok(B.problems(s).some((x) => says.test(x)), `${says}: ${B.problems(s)}`); n++; };
bad((s) => { s.format = 'x'; }, /isn't a benchmark set/);
bad((s) => { s.version = 2; }, /version 2/);
bad((s) => { delete s.buildings[1].homes; }, /building 2: homes is missing/);
bad((s) => { s.buildings[0].buildCost = '3M'; }, /buildCost can't be/);
bad((s) => { s.buildings[0].floorArea = 0; }, /floorArea can't be 0/);
bad((s) => { s.buildings[0].structure = 'Straw'; }, /structure can't be/);
bad((s) => { s.buildings[0].costKind = 'guess'; }, /costKind can't be/);
bad((s) => { s.buildings[0].name = 'x\u001b[2J'; }, /name can't be/);
bad((s) => { s.buildings[0].name = 'x'.repeat(500); }, /name can't be/);
bad((s) => { s.buildings[1].id = 'a'; }, /used twice/);

// on the command line; and a private rate can't be read out of a submission
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-set-')), at = (f, o) => { const p = path.join(dir, f); fs.writeFileSync(p, JSON.stringify(o)); return p; };
const cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, '../price.js'), ...a], { encoding: 'utf8' });
const own = at('own.json', { ...file, rates: { 'B2010.cladbrick': 1987.65 }, workarounds: [{ input: 'wall.extra', drawn: 'a curved front', entered: 'a straight one' }] }), good = at('set.json', set);
ok(/Closest buildings on the benchmark: \$3,000 to \$9,000/.test(cli(own, '--benchmark', good).stdout), 'compared');
ok(cli(own, '--benchmark', at('no.json', { hello: 1 })).status === 1 && cli(own, '--benchmark', at('none.json', B.set([]))).status === 1 && /never goes online/.test(cli(own, '--benchmark').stderr), 'a bad, empty or missing set stops it');
ok(JSON.parse(cli(own, '--record').stdout).buildCost > mine.buildCost, 'the record holds their own price');
const kept = path.join(dir, 'kept.json'); cli(own, '--private', kept);
const P = JSON.parse(fs.readFileSync(kept, 'utf8')), d = P.detail[P.buildings[0].id], add = (o) => Object.values(o).reduce((a, v) => a + v, 0);
// 9 floors over their uses, and about 115 lines each saved to the dollar
ok(!B.problems(P).length && Math.abs(add(d.floor) - P.buildings[0].floorArea) < 1 && Math.abs(add(d.cells) - P.buildings[0].buildCost) < 100 && d.ownRates === 1, 'the private file: valid, its parts the whole, and it says there is a rate of their own');
ok(!JSON.stringify(P).includes('1987.65') && cli(own, '--private').status === 1, 'the rate itself is not in it; a file name is needed');
ok(P.detail[P.buildings[0].id].workarounds[0].drawn === 'a curved front' && /WORKAROUNDS[^]*wall\.extra: drawn as a curved front/.test(cli(own).stdout), 'a workaround goes with the price and the private file');
cli(own, '--submit', '--agree', '--drawings', 'City application 1');
const sent = JSON.parse(fs.readFileSync(path.join(dir, 'own.submission.json'), 'utf8'));
ok(sent.building.workarounds.length === 1, 'and with a submission');
ok(sent.record.buildCost === price({ ...file, rates: undefined }).buildCost.amount, 'a submission without their rates is priced on ours');
fs.rmSync(dir, { recursive: true });
console.log(`benchmark: ${n} checks passed`);
