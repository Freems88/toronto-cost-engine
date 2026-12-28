// The building files shown in the README and the skill run as they are, and the inputs and commands they name exist.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { price, schema } = require('../lib/engine.js');
const ROOT = path.join(__dirname, '../../..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const README = read('README.md'), SKILL = read('skills/price-a-building/SKILL.md');
const least = JSON.parse(README.match(/```json\n([\s\S]*?)```/)[1]), shown = JSON.parse(SKILL.match(/```json\n([\s\S]*?)```/)[1]);
let n = 0;
assert.ok(price(least).building.homes > 0); n++;
// the skill's example leaves the lot out: on a 24 x 40 lot it prices, with 8 storeys above and one below
const p = shown.params, r = price({ ...shown, name: 'Shown', params: { ...p, site: { frontage: 24, depth: 40 }, setbacks: { front: 1, rear: 8, left: 0, right: 1 }, sides: { left: 'party', right: 'exposed' }, structure: { aboveGrade: 'concrete' } } });
assert.ok(r.building.storeys === 8 && r.building.basements === 1); n++;
// the person gets both breakdowns, asked for or not
assert.ok(/always show both tables/.test(SKILL)); n++;
const known = (x) => schema.inputs[x] || schema.rows[x] || schema.groups[x] || Object.keys(schema.inputs).some((k) => k.startsWith(`${x}.`)) || schema.dynamic[x];
for (const m of SKILL.matchAll(/^\| [^|]+ \| ([^|]+) \|/gm)) for (const x of m[1].matchAll(/`([\w.]+)`/g)) { assert.ok(known(x[1]), `the skill names ${x[1]}`); n++; }
for (const doc of [README, SKILL, read('CONTRIBUTING.md'), read('CLAUDE.md')]) for (const m of doc.matchAll(/\]\((?!http)([^)#]+)\)/g)) { assert.ok(fs.existsSync(path.join(ROOT, m[1])), `link to ${m[1]}`); n++; }
console.log(`docs: ${n} checks passed`);
