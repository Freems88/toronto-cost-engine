// The engine as one function: a building file in, its price out. price.js prints it; use this from your own code.
//   const { price } = require('./lib/engine.js');
//   const out = price(JSON.parse(fs.readFileSync('building.json')));   // throws, with every problem listed, if the file is wrong
const path = require('path');
const Project = require('../src/project.js'), BuiltForm = require('../src/geometry.js'), Costing = require('../src/costing.js'), AsDrawn = require('../src/as-drawn.js'), RollUp = require('../src/roll-up.js');
const elements = require('../src/elements.js').ELEMENTS, assemblies = require('../data/assemblies.js'), region = require('../data/regions/toronto.js');
const Benchmark = require('../src/benchmark-format.js'), Includes = require('../data/rates/includes.js');
const schema = require('../schema.json'), strict = require('./strict.js');

const FILE = ['name', 'about', 'measuredFrom', 'stage', 'structureAssumed', 'estimateDate', 'params', 'drawn', 'workarounds', 'rates', 'expected'];
const WORKAROUND = ['input', 'drawn', 'entered', 'effect'];
const DRAWN = ['floors', 'coreWall', 'elevatorStops', 'halls'], FLOOR = ['area', 'homes', 'rooms', 'rest', 'frontage'];
// the engine marks a draft figure with a flag sign, and names a few of its own screens
const say = (s) => String(s).replace(/tick "([^"]+)" under Site services/g, 'set services.hydroUpgrade to true').replace(/(placeholder|draft)( rates?| figures?)? ⚑/g, '$1$2').replace(/\s*⚑/g, ', draft');
const problem = (errors) => Object.assign(new Error(`The building file has ${errors.length} problem${errors.length > 1 ? 's' : ''}:\n- ${errors.join('\n- ')}`), { errors });

function unknown(o, names, where, errors) {
  for (const k of Object.keys(o || {})) if (!names.includes(k)) { const c = strict.closest(k, names); errors.push(`${where}: there is no "${k}". ${c ? `Did you mean "${c}"?` : `It takes: ${names.join(', ')}.`}`); }
}
// an input bent because the engine can't take what is drawn: [{ input, drawn, entered, effect? }], said beside the price wherever it goes
function workarounds(list, errors) {
  if (list == null) return [];
  if (!Array.isArray(list)) { errors.push('workarounds: should be a list of rows, or [] for none.'); return []; }
  const real = (p) => { const at = String(p).replace(/\[.*$/, ''); return at.startsWith('drawn.') || [...Object.keys(schema.inputs), ...Object.keys(schema.rows), ...Object.keys(schema.dynamic)].some((x) => x === at || x.startsWith(`${at}.`) || at.startsWith(`${x}.`)); };
  list.forEach((w, i) => {
    const at = `workarounds, row ${i + 1}`;
    if (!w || typeof w !== 'object' || Array.isArray(w)) { errors.push(`${at}: should be an object with ${WORKAROUND.join(', ')}.`); return; }
    unknown(w, WORKAROUND, at, errors);
    for (const k of WORKAROUND) if (w[k] == null ? k !== 'effect' : typeof w[k] !== 'string' || !w[k].trim() || w[k].length > 300 || /[\u0000-\u001f\u007f-\u009f]/.test(w[k])) errors.push(`${at}: ${k} should be a line of text, 300 characters or fewer.`);
    if (typeof w.input === 'string' && !real(w.input)) errors.push(`${at}: there is no input called "${w.input.slice(0, 60)}".`);
  });
  return errors.length ? [] : list.map((w) => ({ ...w }));
}
// "L5-L7" -> L5, L6, L7
const labels = (key) => { const m = key.match(/^([LB])(\d+)-(?:[LB])?(\d+)$/); return m ? Array.from({ length: m[3] - m[2] + 1 }, (_, i) => `${m[1]}${Number(m[2]) + i}`) : [key]; };

// what is drawn on each floor -> the engine's uses, core walls and halls
function fromDrawn(params, drawn, errors) {
  if (!drawn) return params;
  unknown(drawn, DRAWN, 'drawn', errors);
  let p = params;
  if (drawn.floors) {
    const D = BuiltForm.DEFAULTS, core = { ...D.core, ...params.core }, circ = (params.allowances || {}).circulation;
    if (circ == null) errors.push('drawn.floors needs params.allowances.circulation: the halls\' share of a typical floor, from the plan (hall m² ÷ floor m²).');
    if (((params.allowances || {}).services ?? D.allowances.services) !== 0) errors.push('drawn.floors needs params.allowances.services set to 0: list garbage, electrical and mechanical rooms as rooms on their floors.');
    if ((params.egress || {}).regime !== 'manual') errors.push('drawn.floors needs params.egress.regime "manual": the core and halls are then the ones you measured.');
    if (errors.length) return p;
    const stairs = core.scissor ? core.scissorArea * core.stairs / 2 : core.stairs * core.stairArea;
    const uses = AsDrawn.uses({ core: stairs + core.elevators * core.elevatorArea + core.riserArea, circ }), mix = { ...params.useMix };
    for (const [key, f] of Object.entries(drawn.floors)) {
      unknown(f, FLOOR, `drawn.floors.${key}`, errors); unknown(f.rooms, schema.rows.useMix.fields.use[1], `drawn.floors.${key}.rooms`, errors);
      if (!(f.area > 0)) { errors.push(`drawn.floors.${key}: give the floor's area (m²).`); continue; }
      try { for (const l of labels(key)) mix[l] = uses(f.area, f); } catch (e) { errors.push(`drawn.floors.${key}: ${e.message}`); }
    }
    p = { ...p, useMix: mix };
  }
  if (errors.length) return p;
  if (drawn.coreWall || drawn.elevatorStops) p = AsDrawn.withCore(p, { drawn: drawn.coreWall, stops: drawn.elevatorStops }, AsDrawn.coreRule(p));
  const { errors: e } = strict.check(p, schema);
  return e.length ? p : AsDrawn.garageHalls(p, drawn.halls || {});
}

// the standard: a roof level of equipment only is priced, and isn't a storey
function storeysOf(r) {
  const above = r.floors.filter((f) => f.type !== 'basement');
  let n = above.length;
  while (n > 1 && above[n - 1].uses.every((u) => u.use === 'mechanical')) n--;
  return { storeys: n, roofLevels: above.length - n };
}
// the build cost twice over: by element, each over its own quantity, and by trade package. Each adds to the build cost, but for rounding.
function breakdownOf(E, build) {
  const s = RollUp.sheetOf(E), by = { element: {}, trade: {} }, add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  for (const e of E.cost.elements) for (const c of e.components || []) if (c.cost) { add(by.element, RollUp.level2(e.code), c.cost); add(by.trade, RollUp.sheetPackage(c, e.code), c.cost); }
  const row = (code, name, cost, unit, quantity) => ({ code, name, cost: Math.round(cost), share: Math.round(cost / build * 1000) / 1000, ...(unit && quantity ? { quantity, unit, perUnit: Math.round(cost / quantity * 100) / 100 } : {}) });
  const packs = region.template.packages.flatMap((p) => (p.id === 'forming' ? Object.entries(RollUp.FORMING).map(([id, name]) => ({ ...p, id, name })) : [p])).sort((a, b) => a.mf.localeCompare(b.mf));
  return { elements: RollUp.LEVEL2.filter(([k]) => by.element[k]).map(([k, name, unit]) => row(k, name, by.element[k], unit, s.level2Qty[k])),
    trades: packs.filter((p) => by.trade[p.id]).map((p) => row(p.mf, p.name, by.trade[p.id], (RollUp.PACKAGE_MEASURE[p.id] || [])[0], s.packageQty[p.id])) };
}
const EVALUATED = Symbol('evaluated');   // the engine's own result, kept off the printed price
function price(file) {
  const errors = [];
  if (!file || typeof file !== 'object' || Array.isArray(file)) throw problem(['It should be one JSON object. See examples/.']);
  unknown(file, FILE, 'The building file', errors);
  if (file.estimateDate != null && !/^\d{4}-\d{2}-\d{2}$/.test(file.estimateDate)) errors.push('estimateDate: should look like 2026-12-27.');
  if (file.stage != null && !Benchmark.FIELDS.stage[1].includes(file.stage)) errors.push(`stage: "${file.stage}" is not a choice. Choices: ${Benchmark.FIELDS.stage[1].join(', ')}.`);
  if (file.structureAssumed != null && typeof file.structureAssumed !== 'boolean') errors.push('structureAssumed: true or false.');
  const bent = workarounds(file.workarounds, errors);
  const params = fromDrawn(file.params || {}, file.drawn, errors), c = strict.check(params, schema);
  errors.push(...c.errors);
  // your own rates: a key that no line uses would be ignored
  const keys = new Set(Object.keys(region.rateSet.items));
  for (const e of elements) for (const x of (assemblies[e.code] || { components: [{ id: 'item' }] }).components) keys.add(`${e.code}.${x.id}`);
  for (const [k, v] of Object.entries(file.rates || {})) {
    if (!keys.has(k) && !/^(oncost|escalation|schedule|gc|div01)\./.test(k)) { const n = strict.closest(k, [...keys]); errors.push(`rates: no line is called "${k}". ${n ? `Did you mean "${n}"? ` : ''}Look it up: node price.js --rates <word>`); }
    if (typeof v !== 'number' || !(v >= 0)) errors.push(`rates: ${k} should be a number, 0 or more, in dollars per metric unit.`);
  }
  if ((params.foundation || {}).type === 'caissons' && params.foundation.shaleDepth == null) errors.push('foundation.type: caissons need foundation.shaleDepth, the metres down to shale. Without it the engine would price pads.');
  if (errors.length) throw problem([...new Set(errors)]);
  const E = Project.evaluate(Project.make({ name: file.name, estimateDate: file.estimateDate, params, rates: file.rates }), { BuiltForm, Costing, elements, assemblies, region });
  const { result: r, cost } = E, q = r.quantities, sub = (id) => cost.subtotals.find((x) => x.id === id);
  const fixed = [...(r.inputIssues || []), ...(cost.inputIssues || [])].map((x) => x.message || String(x));
  if (fixed.length) throw problem(fixed);
  const build = sub('construction'), hard = sub('hard'), all = sub('allin'), money = (x) => ({ amount: Math.round(x.amount), low: Math.round(x.low), high: Math.round(x.high) });
  const shares = cost.costByStatus, total = Object.values(shares).reduce((a, b) => a + b, 0) || 1;
  return Object.defineProperty({
    name: E.name, estimateDate: E.estimateDate,
    building: { storeys: storeysOf(r).storeys, roofLevels: storeysOf(r).roofLevels, basements: r.floors.filter((f) => f.type === 'basement').length, homes: q.suiteCount, floorArea: q.gea, floorAreaAbove: r.floors.filter((f) => f.type !== 'basement').reduce((a, f) => a + f.area - f.uses.filter((u) => u.use === 'parking').reduce((x, u) => x + u.saleable, 0), 0), homesArea: q.saleableResidential, foundation: { pads: 'pads and strip footings', raft: 'raft', caissons: 'caissons to shale' }[q.foundationType] || 'none', foundationChosen: !!(params.foundation || {}).type, floors: r.floors.map((f) => ({ floor: f.label, area: f.area })) },
    buildCost: { ...money(build), perM2: Math.round(build.amount / q.gea), perHome: q.suiteCount ? Math.round(build.amount / q.suiteCount) : null },
    withFeeAndInsurance: money(hard), withContingenciesAndEscalation: money(all),
    restsOn: Object.fromEntries(Object.entries(shares).map(([k, v]) => [{ sme: 'our working rates', list: 'published prices', placeholder: 'draft rates', yours: 'your rates' }[k] || k, Math.round(v / total * 1000) / 1000])),
    breakdown: breakdownOf(E, build.amount),
    packages: cost.packages.map((p) => ({ id: p.id, name: p.name, division: p.mf, cost: Math.round(p.cost) })),
    elements: cost.elements.map((e) => ({ code: e.code, name: e.name, unit: e.unit, quantity: e.qty, cost: Math.round(e.cost),
      lines: e.components.filter((x) => x.cost).map((x) => ({ key: x.key, name: x.name, unit: x.unit, quantity: x.qty, rate: x.rate, status: x.status, cost: Math.round(x.cost) })) })),
    openQuestions: Includes.openFor(cost.elements.flatMap((e) => e.components.filter((x) => x.cost).map((x) => x.key))).map((o) => ({ question: o.question, ourTotalMayBe: `too ${o.total}`, lines: o.keys })),
    workarounds: bent, workaroundsDeclared: file.workarounds != null, warnings: [...c.warnings, ...r.warnings].map(say), leftAtDefault: c.defaults, flags: r.flags.map(say), assumptions: r.assumptions.map(say),
  }, EVALUATED, { value: E });
}
// a priced building in the open standard format (STANDARD.md), to set beside the published set or send in
const STRUCTURE = { concrete: 'Concrete', massTimber: 'Mass timber', woodFrame: 'Wood frame', hollowcore: 'Precast plank', icf: 'ICF', steelDeck: 'Steel', lightGauge: 'Steel' };
function record(file, out = price(file), more = {}) {
  const b = out.building;
  return Benchmark.record({ id: String(out.name || 'building').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'building', name: String(out.name || 'A building').slice(0, 120), stage: file.stage, storeys: b.storeys, storeysBelow: b.basements, homes: b.homes, structure: STRUCTURE[file.params.structure.aboveGrade] || 'Other', structureAssumed: file.structureAssumed || undefined,
    floorArea: Math.round(b.floorArea * 10) / 10, floorAreaAbove: Math.round(b.floorAreaAbove * 10) / 10, homesArea: Math.round(b.homesArea * 10) / 10, buildCost: out.buildCost.amount, costKind: 'estimate', costDate: out.estimateDate, ...more });
}
// the building with its floor by use and its cost line by line, to open beside the published set in a browser (price.js --private)
function privateFile(file, out = price(file)) {
  const r = record(file, out);
  return Benchmark.set([r], { detail: { [r.id]: { ...RollUp.detailOf(out[EVALUATED], Object.keys(file.rates || {}).length), ...(out.workaroundsDeclared ? { workarounds: out.workarounds } : {}) } } });
}
const version = require('../package.json').version;
module.exports = { price, record, privateFile, Benchmark, schema, region, elements, version, ROOT: path.join(__dirname, '..') };
