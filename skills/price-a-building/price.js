#!/usr/bin/env node
// node price.js building.json          the price, in words
//   --json                              everything, as JSON
//   --full                              every cost line, and every assumption
//   --benchmark FILE                    beside the closest buildings of the open set (STANDARD.md says where to get it)
//   --record                            this building in the open standard format
//   --private FILE                      a file to open beside the studied buildings, in your own browser (nothing is sent)
//   --out FILE                          write it to a file instead
// node price.js --find balcony          the inputs that match a word
// node price.js --rates brick           the rates that match a word, with the key to replace each
// node price.js building.json --submit --drawings "City application 22 123456" --credit "Your name" --agree
//                                       a file to send in for the public benchmark (nothing is sent; see CONTRIBUTING.md)
const fs = require('fs'), path = require('path');
const { price, record, privateFile, Benchmark, schema, region, elements, version } = require('./lib/engine.js');
const assemblies = require('./data/assemblies.js'), Includes = require('./data/rates/includes.js');
const args = process.argv.slice(2), has = (f) => args.includes(f), after = (f) => { const i = args.indexOf(f); return i < 0 ? null : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : ''; };
const TAKES = ['--out', '--find', '--rates', '--drawings', '--credit', '--benchmark', '--private'], KNOWN = [...TAKES, '--json', '--full', '--submit', '--agree', '--include-rates', '--record', '--help'];
const fail = (s) => { console.error(s); process.exit(1); };
const odd = args.find((a) => a.startsWith('--') && !KNOWN.includes(a));
if (odd) fail(`There is no ${odd}. Options: ${KNOWN.join(' ')}`);
const $ = (v) => `$${Math.round(v).toLocaleString('en-CA')}`, n = (v, d = 0) => Number(v).toLocaleString('en-CA', { maximumFractionDigits: d }), pad = (s, w) => String(s).padEnd(w), left = (s, w) => String(s).padStart(w);

const UNIT = { m: 'm', m2: 'm²', m3: 'm³', pct: 'share, 0 to 1', n: 'count', x: 'number', bool: 'true / false' };
if (has('--find')) {
  const words = (after('--find') || '').toLowerCase().split(/\s+/).filter(Boolean).map((w) => (w.length > 4 ? w.replace(/(?:ies|es|y|s)$/, '') : w)), hit = (s) => words.length && words.every((w) => s.toLowerCase().includes(w));
  let count = 0;
  for (const [p, o] of Object.entries(schema.inputs)) {
    if (o.hidden || !hit(`${p} ${o.label || ''} ${(o.options || []).join(' ')}`)) continue;
    count++; console.log(`${p}  ${o.label || ''}  [${o.options ? o.options.join(' | ') : UNIT[o.unit] || 'see INPUTS.md'}]  default: ${o.default == null ? 'blank' : JSON.stringify(o.default)}`);
  }
  for (const [p, r] of Object.entries(schema.rows)) if (hit(`${p} ${r.about} ${Object.keys(r.fields).join(' ')}`)) { count++; console.log(`${p}  ${r.about}\n  fields: ${Object.entries(r.fields).map(([k, [l, u]]) => `${k} (${l}${Array.isArray(u) ? `: ${u.join(' | ')}` : UNIT[u] ? `, ${UNIT[u]}` : ''})`).join('; ')}`); }
  for (const [p, [l, u]] of Object.entries(schema.byFloor)) if (hit(`${p} ${l}`)) { count++; console.log(`${p}  ${l}  [${UNIT[u]}]  default: blank`); }
  for (const [g, G] of Object.entries(schema.groups)) if (G.hint && hit(`${g} ${G.name}`)) console.log(`\nAbout ${g}: ${G.hint}`);
  if (!count) console.log('Nothing matches. Try one shorter word.');
  process.exit(0);
}
if (has('--rates')) {
  const w = (after('--rates') || '').toLowerCase(), items = region.rateSet.items, seen = new Set();
  const say = (k, name, r, trade) => { if (seen.has(k) || !`${k} ${name}`.toLowerCase().includes(w)) return; seen.add(k); console.log(`${pad(k, 28)} ${pad(`$${r.rate} per ${r.unit}`, 20)} ${pad(r.low == null ? '' : `(${r.low} to ${r.high})`, 20)} ${r.status === 'placeholder' ? 'draft' : r.status === 'list' ? 'published' : 'working rate'}  ${name}`);
    const i = Includes.of(k, trade); if (i) console.log(`    Includes: ${i.includes}\n    Leaves out: ${i.leavesOut}\n    Measured by: ${i.per}${i.basis === 'draft' ? '\n    (our reading, still to be confirmed)' : ''}`);
    for (const o of Includes.open) if (o.keys.includes(k)) console.log(`    Open: ${o.question}`); };
  for (const [k, r] of Object.entries(items)) if (r.name) say(k, r.name, r, Object.keys(region.rateSet.byTrade).find((t) => region.rateSet.byTrade[t] === k));
  for (const e of elements) for (const c of (assemblies[e.code] || { components: [{ id: 'item', name: e.name, trade: e.trade }] }).components) {
    const k = `${e.code}.${c.id}`, r = items[k]; if (r) say(k, c.name || e.name, r, c.trade);
  }
  if (!seen.size) console.log('No rate matches.');
  process.exit(0);
}
const file = args.find((a, i) => !a.startsWith('--') && !TAKES.includes(args[i - 1]));
if (!file || has('--help')) fail(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
let input, out;
try { input = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { fail(`${file} can't be read as JSON: ${e.message}`); }
try { out = price(input); } catch (e) { fail(e.errors ? e.message : `The engine stopped: ${e.message}`); }

if (has('--submit')) {
  const drawings = after('--drawings') || input.measuredFrom, errors = [];
  if (!drawings) errors.push('--drawings: which drawings it was measured from (a City application number or a public link, not the files).');
  if (!has('--agree')) errors.push('--agree: the person agrees that the measurements are published under CC BY 4.0, credited to the name given with --credit.');
  if (errors.length) fail(`Not ready to submit. It still needs:\n- ${errors.join('\n- ')}`);
  const { rates, expected, ...building } = input, own = rates && Object.keys(rates).length;
  const body = { format: 'toronto-cost-engine/submission', version: 1, engine: version, measuredFrom: drawings, credit: after('--credit') || null, licence: 'CC-BY-4.0', ratesIncluded: !!(own && has('--include-rates')),
    building: { ...building, measuredFrom: drawings, ...(own && has('--include-rates') ? { rates } : {}) }, 
    // priced with the engine's own rates unless theirs are included, so a private rate can't be read back out of the total
    record: record(input, own && !has('--include-rates') ? price({ ...input, rates: undefined }) : out) };
  const to = after('--out') || file.replace(/\.json$/i, '') + '.submission.json';
  fs.writeFileSync(to, JSON.stringify(body, null, 1) + '\n');
  console.log(`Written to ${to}. Nothing has been sent. ${own && !has('--include-rates') ? 'Your own rates were left out. ' : ''}\nRead it first: an issue is public. Then open one with this file's contents: ${require('./package.json').bugs.url}/new?template=building.md`);
  process.exit(0);
}

if (has('--record')) {
  const text = JSON.stringify(record(input, out), null, 1);
  if (after('--out')) { fs.writeFileSync(path.resolve(after('--out')), text + '\n'); console.log(`Written to ${after('--out')}`); } else console.log(text);
  process.exit(0);
}
if (has('--private')) {
  if (!after('--private')) fail('--private: give the file to write, such as my-building.private.json');
  fs.writeFileSync(path.resolve(after('--private')), JSON.stringify(privateFile(input, out)) + '\n');
  console.log(`Written to ${after('--private')}. Nothing has been sent.\nTo see it beside the studied buildings, open https://cost.nestforge.ca/benchmark?own and choose this file. Your browser reads it; it isn't uploaded.${Object.keys(input.rates || {}).length ? '\nIt holds costs at your own rates: keep it as private as they are.' : ''}`);
  process.exit(0);
}
if (has('--benchmark')) {
  let set;
  if (!after('--benchmark')) fail(`--benchmark: give the file. Download it first (the engine never goes online): ${Benchmark.URL}`);
  try { set = JSON.parse(fs.readFileSync(after('--benchmark'), 'utf8')); } catch (e) { fail(`${after('--benchmark')} can't be read as JSON: ${e.message}`); }
  const bad = Benchmark.problems(set);
  if (bad.length) fail(`${after('--benchmark')} can't be used:\n- ${bad.slice(0, 10).join('\n- ')}`);
  if (!set.buildings.length) fail(`${after('--benchmark')} has no buildings in it.`);
  out.benchmark = Benchmark.compare(set, record(input, out));
}

// ---------- in words ----------
// a table that reads in a terminal and pastes into a chat as one
function table(first, rows, total) {
  const cells = [[first, 'Cost', 'Share', 'Quantity', 'Cost per unit'], ...rows.map((x) => [`${x.code} ${x.name}`, $(x.cost), `${(x.share * 100).toFixed(1)}%`, x.unit ? `${n(x.quantity)} ${n(x.quantity) === '1' ? x.unit.replace(/s$/, '') : x.unit}` : '', x.unit ? (x.perUnit < 20 ? `$${x.perUnit.toFixed(2)}` : $(x.perUnit)) : '']), ['Build cost', $(total), '100.0%', '', '']];
  const w = cells[0].map((_, i) => Math.max(...cells.map((r) => r[i].length))), line = (r) => `| ${r.map((c, i) => (i === 1 || i === 2 || i === 4 ? left(c, w[i]) : pad(c, w[i]))).join(' | ')} |`;
  return [line(cells[0]), `| ${w.map((x, i) => (i === 1 || i === 2 || i === 4 ? `${'-'.repeat(x - 1)}:` : '-'.repeat(x))).join(' | ')} |`, ...cells.slice(1).map(line)];
}
function words(o) {
  const b = o.building, c = o.buildCost, L = [];
  L.push(o.name, `${b.storeys} storeys${b.roofLevels ? ` and ${b.roofLevels > 1 ? `${b.roofLevels} roof levels` : 'a roof level'} of equipment` : ''} above grade, ${b.basements} below, ${b.homes} homes, ${n(b.floorArea)} m² of floor (${n(b.floorArea * 10.7639)} ft²)`, '');
  L.push(`Build cost (trades and general conditions): ${$(c.amount)}, range ${$(c.low)} to ${$(c.high)}`);
  L.push(`  ${$(c.perM2)} per m² (${$(c.perM2 / 10.7639)} per ft²)${c.perHome ? `, ${$(c.perHome)} per home` : ''}`);
  L.push(`Foundation priced: ${b.foundation}${b.foundationChosen ? '' : ', chosen by the engine'}`);
  L.push(`With fee and insurance: ${$(o.withFeeAndInsurance.amount)}. With contingencies and escalation too: ${$(o.withContingenciesAndEscalation.amount)}`);
  L.push(`Rests on: ${Object.entries(o.restsOn).filter((x) => x[1] >= 0.005).map(([k, v]) => `${Math.round(v * 100)}% ${k}`).join(', ')}. Early estimate, Toronto, dollars of ${o.estimateDate}. Not a quote.`, '');
  L.push('Cost by trade (show the person this table)', '', ...table('Trade', o.breakdown.trades, c.amount));
  L.push('', 'Cost by element (show the person this table)', '', ...table('Element', o.breakdown.elements, c.amount));
  const lines = o.elements.flatMap((e) => e.lines.map((x) => ({ ...x, code: e.code }))).sort((x, y) => y.cost - x.cost), top = has('--full') ? lines : lines.slice(0, 12);
  L.push('', has('--full') ? 'Every cost line' : 'Biggest cost lines (--full for all)');
  for (const x of top) L.push(`  ${pad(x.key, 22)} ${pad(x.name.slice(0, 46), 46)} ${left(n(x.quantity), 9)} ${pad(x.unit, 6)} × $${n(x.rate, 2)} = ${$(x.cost)}${x.status === 'placeholder' ? '  draft' : ''}`);
  const list = (title, a) => { if (a.length) L.push('', title, ...a.map((x) => `- ${x}`)); };
  if (o.benchmark) {
    const B = o.benchmark, at = B.perM2 < B.low ? 'below all of them' : B.perM2 > B.high ? 'above all of them' : 'inside their range';
    L.push('', `Closest buildings on the benchmark: ${$(B.low)} to ${$(B.high)} per m². This one is ${$(B.perM2)}, ${at}`);
    for (const x of B.buildings) L.push(`  ${pad(x.name.slice(0, 34), 34)} ${left(x.storeys, 2)} storeys ${left(x.homes, 4)} homes  ${pad(x.structure, 12)} ${left($(x.perM2), 7)} per m²${x.costKind === 'contract' ? '  real contract price' : ''}`);
    if (B.buildings.every((x) => x.costKind === 'estimate')) L.push('  All estimates from this same engine: a match checks your measuring, not the prices');
  }
  L.push('', 'Floor areas, to check against the drawings', `  ${b.floors.map((f) => `${f.floor} ${n(f.area)}`).join(', ')} m²`);
  list('WORKAROUNDS: inputs bent because the engine can\'t take what is drawn', o.workarounds.map((w) => `${w.input}: drawn as ${w.drawn}; entered as ${w.entered}.${w.effect ? ` ${w.effect}` : ''}`));
  if (!o.workaroundsDeclared) L.push('', 'Workarounds: the file doesn\'t say. List any input that isn\'t as drawn under "workarounds", or write "workarounds": [] for none.');
  list('WARNINGS: fix or explain each one', o.warnings);
  list('Left at a default: say what they are if the drawings show them', o.leftAtDefault);
  list('Worth knowing', o.flags);
  list('Open questions in our rates that touch this building (nothing has been adjusted for them)', o.openQuestions.map((x) => `${x.question} (This total may be ${x.ourTotalMayBe}.)`));
  if (has('--full')) list('Assumptions in use', o.assumptions); else L.push('', `${o.assumptions.length} assumptions in use (--full lists them)`);
  return L.join('\n');
}
const text = has('--json') ? JSON.stringify(out, null, 1) : words(out);
if (after('--out')) { fs.writeFileSync(path.resolve(after('--out')), text + '\n'); console.log(`Written to ${after('--out')}`); } else console.log(text);
