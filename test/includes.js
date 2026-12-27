const assert = require('assert');
const I = require('../data/rates/includes.js'), set = require('../data/rates/toronto-2026-draft.js'), A = require('../data/assemblies.js'), { ELEMENTS } = require('../src/elements.js');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const lines = new Map(), codes = new Set();
for (const e of ELEMENTS) { codes.add(e.code); for (const c of (A[e.code] || { components: [{ id: 'item', trade: e.trade }] }).components) lines.set(`${e.code}.${c.id}`, c.trade || e.trade); }
codes.add('Z10'); for (const k of require('../data/rates/toronto-2026-draft.js').divisionOne ? ['super', 'asstSuper', 'pm', 'apm', 'coordinator', 'foreman', 'labourer', 'labourers2', 'hoist', 'hoistOp', 'hoistErect', 'hoistClimb', 'hoarding', 'security', 'cleaning', 'lead', 'office'] : []) lines.set(`Z10.${k}`, 'gc');
for (const t of Object.keys(I.byTrade)) ok([...lines.values()].includes(t), `${t} is a trade`);
for (const [k, v] of [...Object.entries(I.items), ...Object.entries(I.byTrade)]) {
  ok(v.length === 4 && v.every((x) => typeof x === 'string' && x) && ['stated', 'draft'].includes(v[3]), `${k}: four parts`);
  for (const m of (v[0] + v[1]).matchAll(/\(([A-Z]\d*[a-z]*(?:\.\w+)?)\)/g)) ok((lines.has(m[1]) || codes.has(m[1])) && m[1] !== k, `${k} points at ${m[1]}`);
}
for (const k of Object.keys(I.items)) ok(lines.has(k), `${k} is a line`);
ok(I.of('B1010.form', 'formwork').per === 'm² of concrete face touched by a form' && I.of('D10.item', 'elevators').per.startsWith('a stop') && I.of('G20f.item', 'landscape') === null, 'found by line, then by trade');
ok(set.items['B2010.cladbrick'].unit === 'm2', 'and the rate file is the one meant');
console.log(`includes: ${passed} checks passed`);
