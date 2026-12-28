// The five worked buildings still come out as they did: homes exactly, floor area and build cost within 0.1%.
const fs = require('fs'), path = require('path'), assert = require('assert'), { spawnSync } = require('child_process');
const { price } = require('../lib/engine.js');
const dir = path.join(__dirname, '..', 'examples');
let n = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const b = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), r = price(b), e = b.expected;
  assert.strictEqual(r.building.homes, e.homes, `${f}: ${r.building.homes} homes, expected ${e.homes}`);
  for (const [name, got, want] of [['floor area', r.building.floorArea, e.floorArea], ['build cost', r.buildCost.amount, e.buildCost]]) {
    assert.ok(Math.abs(got / want - 1) < 0.001, `${f}: ${name} is ${Math.round(got)}, expected ${want}`);
  }
  const parts = r.elements.reduce((a, x) => a + x.cost, 0), packages = r.packages.reduce((a, x) => a + x.cost, 0);
  assert.ok(Math.abs(packages - r.buildCost.amount) < 100 && Math.abs(parts - packages) < 200, `${f}: the parts and the trade packages add to the build cost`);
  // the two tables every report shows: each adds to the build cost, but for rounding a line to the dollar, and a unit cost is its cost over its quantity
  for (const k of ['elements', 'trades']) {
    const t = r.breakdown[k], sum = t.reduce((a, x) => a + x.cost, 0);
    assert.ok(t.length > 15 && Math.abs(sum - r.buildCost.amount) <= t.length, `${f}: cost by ${k} adds to ${sum}, the build cost is ${r.buildCost.amount}`);
    for (const x of t) assert.ok(x.name && (!x.unit || Math.abs(x.perUnit * x.quantity - x.cost) <= 0.005 * x.quantity + 1), `${f}: ${x.code} ${x.name}`);
  }
  const text = spawnSync(process.execPath, [path.join(__dirname, '..', 'price.js'), path.join(dir, f)], { encoding: 'utf8' }).stdout;
  for (const h of ['| Element ', '| Trade ']) assert.ok(text.includes(h), `${f}: the price prints the table ${h}`);
  n++;
}
assert.strictEqual(n, 5);
console.log(`examples: ${n} buildings as expected`);
