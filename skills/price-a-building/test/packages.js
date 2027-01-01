const assert = require('assert');
const BF = require('../src/geometry');
const EL = require('../src/elements');
const ASM = require('../data/assemblies');
const TPL = require('../data/packages/toronto-draft');
const Costing = require('../src/costing');
const PE = require('../src/packages');

let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); passed++; };
const close = (a, b, msg) => { assert.ok(Math.abs(a - b) < 1e-6, `${msg}: got ${a}, expected ${b}`); passed++; };
const throws = (fn, msg) => { assert.throws(fn, undefined, msg); passed++; };

const R = BF.compute({ heights: { parapet: 1.2 } });
const q = R.quantities;
const bare = Costing.compute(R, { elements: EL.ELEMENTS, assemblies: ASM, template: TPL });
const ones = {};
for (const e of bare.elements) for (const c of e.components) ones[c.key] = 1;
const run = (template) => Costing.compute(R, { elements: EL.ELEMENTS, assemblies: ASM, template, rates: ones });
const pkg = (c, id) => c.packages.find((p) => p.id === id);
const comp = (c, key) => c.elements.flatMap((e) => e.components).find((x) => x.key === key);
const frozen = JSON.stringify(TPL);

const base = run(TPL);

eq(PE.validate(TPL), [], 'Toronto draft has no problems');
const mine = PE.copy(TPL, 'Acme Builders');
eq(mine.id, 'my-acme-builders', 'copy id comes from its name');
eq(mine.basedOn, 'toronto-draft', 'copy remembers what it was cut from');
eq(PE.copy(TPL, 'Acme Builders', ['my-acme-builders']).id, 'my-acme-builders-2', 'a second copy with the same name gets its own id');
const same = run(mine);
close(same.total, base.total, 'an unedited copy gives the same total');
eq(same.packages.map((p) => [p.id, p.cost]), base.packages.map((p) => [p.id, p.cost]), 'and the same package costs');

const framing = base.elements.flatMap((e) => e.components).filter((c) => c.trade === 'framing-exterior' && c.cost != null);
const framingCost = framing.reduce((a, c) => a + c.cost, 0);
ok(framing.some((c) => c.key === 'B2010.studs') && framing.some((c) => c.key === 'B2010.sheathing'), 'studs and sheathing carry the tag');
const t2 = PE.moveTrade(mine, 'framing-exterior', 'envelope');
const c2 = run(t2);
eq(comp(c2, 'B2010.studs').package, 'envelope', 'studs now in the envelope package');
close(pkg(c2, 'drywall').cost, pkg(base, 'drywall').cost - framingCost, 'drywall drops by the framing');
close(pkg(c2, 'envelope').cost, pkg(base, 'envelope').cost + framingCost, 'envelope gains the same amount');
close(c2.total, base.total, 'the estimate total does not move');
close(c2.packageTotal, c2.total, 'packages still reconcile to the elemental total');
eq(t2.packages.filter((p) => p.trades.includes('framing-exterior')).map((p) => p.id), ['envelope'], 'the trade sits in exactly one package');
throws(() => PE.moveTrade(mine, 'framing-exterior', 'no-such-package'), 'cannot move a trade to a package that is not there');

const t3 = PE.moveItem(mine, 'B2010.gwb', 'envelope', 'drywall');
const c3 = run(t3);
eq(comp(c3, 'B2010.gwb').package, 'envelope', 'the one item moved');
eq(comp(c3, 'B2010.gwb').tradePackage, 'drywall', 'and still knows its trade belongs to drywall');
eq(comp(c3, 'C1010.gwb').package, 'drywall', 'other drywall items stay');
close(pkg(c3, 'drywall').cost, pkg(base, 'drywall').cost - q.opaqueWallArea, 'drywall drops by opaque wall area × $1');
close(pkg(c3, 'envelope').cost, pkg(base, 'envelope').cost + q.opaqueWallArea, 'envelope gains it');
close(c3.packageTotal, c3.total, 'still reconciles');
close(c3.total, base.total, 'total unchanged');
eq(PE.moveItem(t3, 'B2010.gwb', 'drywall', 'drywall').items, {}, "back to its trade's package clears the exception");
throws(() => PE.moveItem(mine, 'B2010.gwb', 'no-such-package', 'drywall'), 'cannot move an item to a package that is not there');

const t4 = PE.setScope(mine, 'B2010.cladding', 'excluded', 'Owner-supplied panels');
const c4 = run(t4);
eq(comp(c4, 'B2010.cladding').scope, 'excluded', 'status reaches the component');
close(pkg(c4, 'cladding').cost, pkg(base, 'cladding').cost, 'package cost unchanged');
close(pkg(c4, 'cladding').inScope, pkg(base, 'cladding').cost - q.opaqueWallArea, 'in-scope value drops by the excluded item');
close(pkg(c4, 'cladding').notInScope, q.opaqueWallArea, 'not-in-scope is exactly the excluded item');
close(c4.total, base.total, 'the estimate total does not move');
close(c4.notInScopeTotal, q.opaqueWallArea, 'reported for the whole estimate');
close(c4.inScopeTotal + c4.notInScopeTotal, c4.total, 'in scope + not in scope = total');
close(base.notInScopeTotal, 0, 'everything is included until someone says otherwise');
eq(c4.packages.reduce((a, p) => a + p.components.length, 0), c4.componentCount, 'every item sits in exactly one package');
ok(pkg(c4, 'cladding').components.some((c) => c.key === 'B2010.cladding'), 'the excluded item is still listed in its package');
ok(pkg(base, 'cladding').components.some((c) => c.key === 'B2016b.finish' && c.cost === 0), 'a zero-quantity item is still listed, at zero');
eq(PE.setScope(t4, 'B2010.cladding', 'included').scope, {}, 'back to included clears the record');
eq(PE.setScope(mine, 'B2010.cladding', 'included', 'incl. sub-girts').scope['B2010.cladding'],
  { status: 'included', note: 'incl. sub-girts' }, 'an included item can still carry a note');
throws(() => PE.setScope(mine, 'B2010.cladding', 'maybe'), 'unknown status is refused');

const envList = PE.checklist(c3, 'envelope'), dwList = PE.checklist(c3, 'drywall');
const inEnv = envList.find((r) => r.key === 'B2010.gwb'), inDw = dwList.find((r) => r.key === 'B2010.gwb');
eq([inEnv.status, inEnv.auto], ['included', false], 'included where it now sits');
eq([inDw.status, inDw.auto, inDw.note], ['byOthers', true, `In package: ${pkg(c3, 'envelope').name}`], 'by others where it came from');
eq(envList.length, pkg(c3, 'envelope').components.length, 'a checklist lists every item in the package');
eq(dwList.length, pkg(c3, 'drywall').components.length + 1, 'plus the one moved out of it');
const cl4 = PE.checklist(c4, 'cladding').find((r) => r.key === 'B2010.cladding');
eq([cl4.status, cl4.note], ['excluded', 'Owner-supplied panels'], 'a manual status and its note show on the checklist');
const csv = PE.scopeCsv(c4).split('\r\n');
eq(csv[0], 'Package,Division,Status,Item,Element,Quantity,Unit,Note', 'scope sheet header');
ok(csv.some((l) => l.startsWith('Cladding & soffits,07,Excluded,Cladding and sub-framing (mixed / not chosen),') && l.endsWith(',m2,Owner-supplied panels')), 'excluded item on the scope sheet');
eq(csv.length - 2, c4.componentCount, 'one scope sheet line per item (header and final newline aside)');

{
  const pk = (id, mf, cost, inScope = cost) => ({ id, mf, cost, inScope, pricedCount: 1 });
  const g = PE.byDivision([pk('forming', '03', 100), pk('rebar', '03 20', 40, 0), pk('masonry', '04', 25), pk('odd', '', 5)]);
  eq(g.length, 3, 'one division, two packages alone');
  eq([g[0].mf, g[0].name, g[0].cost, g[0].inScope, g[0].packages.length].join('|'), '03|Concrete|140|100|2', 'division 03 adds up');
  eq(g[1].package.id + g[2].package.id, 'masonryodd', 'alone in its division, or without one');
  const T = require('../data/packages/toronto-draft.js').packages, all = PE.byDivision(T);
  eq(all.flatMap((x) => (x.package ? [x.package] : x.packages)).map((x) => x.id).sort().join(), T.map((x) => x.id).sort().join(), 'each package once');
  ok(T.every((x) => PE.DIVISIONS[+x.mf]), 'every division has a title');
  const inDiv = (mf) => all.find((x) => x.mf === mf).packages.map((x) => x.id).join();
  eq(inDiv('05'), 'steel,lgs,metals,railings', 'division 05 by section number');
  eq(inDiv('09'), 'drywall,tile,resilient,carpet,painting,finishes', 'division 09, finishes without a number last');
  ok(T.every((x) => PE.sectionsOf(x).every((n) => /^\d\d \d\d \d\d$/.test(n) && n.slice(0, 2) === x.mf)), 'a section is in its package\'s division');
  eq(PE.sectionsOf({ id: 'steel', mf: '13' }).length, 0, 'moved to another division, it loses ours'); eq(PE.sectionsOf({ id: 'steel', mf: '05 30' })[0], '05 30', 'a number of your own stands');
}
{
  const it = (item, cost, inScope = cost) => ({ item, cost, inScope, pricedCount: 1 });
  const g = PE.groupsIn('gc', [it('Z10.hoist', 50, 40), it('Z10.super', 300), it('D40.heads', 7), it('Z10.coordinator', 100)]);
  eq(g.map((x) => [x.mf, x.cost, x.inScope].join(' ')).join('|'), '01 31 00 400 400|01 54 00 50 40| 7 7', 'groups add up, the moved item last');
  eq(PE.groupsIn('gc', [it('Z10.item', 9)]), null, 'one line, nothing to group'); eq(PE.groupsIn('tile', [it('a', 1), it('b', 2)]), null, 'no groups for a short package');
  const set = require('../data/rates/toronto-2026-draft.js'), T = require('../data/packages/toronto-draft.js').packages, { ELEMENTS } = require('../src/elements.js'), ASM = require('../data/assemblies.js');
  const ids = (k) => PE.GROUPS[k].flatMap((x) => x[2]).sort().join();
  eq(ids('gc'), [...Object.keys(set.divisionOne.items).map((k) => `Z10.${k}`), 'Z20h.item', 'Z20c.item', 'Z20s.item', 'A2010l.item', 'A2010ts.item'].sort().join(), 'every Division 01 item, and what working at height and in a pit adds');
  const A = ASM.ASSEMBLIES || ASM, plumbing = T.find((p) => p.id === 'plumbing').trades;
  eq(ids('plumbing'), ELEMENTS.flatMap((e) => (A[e.code] ? A[e.code].components : [{ id: 'item', trade: e.trade }]).filter((c) => plumbing.includes(c.trade)).map((c) => `${e.code}.${c.id}`)).sort().join(), 'every plumbing item');
}
{
  const z = { qty: 0, cost: 0 }, P = [{ items: [z, z] }, { items: [z, { qty: 5, cost: 0 }, { qty: null, cost: 0 }] }, { items: [] }];
  eq(JSON.stringify(PE.emptyIn(P)), '{"packages":2,"items":3}', 'empty packages and items'); eq(PE.emptyIn(P, false).packages, 1, 'a package just added is shown');
  ok(!PE.isEmpty({ qty: 0, cost: 40 }), 'a cost is never hidden');
}
const t6 = PE.addPackage(mine, 'Building envelope (single source)', '07');
const added = t6.packages[t6.packages.length - 1];
eq([added.id, added.trades], ['building-envelope-single-source', []], 'new package starts empty');
ok(run(t6).packages.some((p) => p.id === added.id && p.components.length === 0), 'an empty package is still listed');
eq(PE.addPackage(t6, 'Building envelope (single source)').packages.pop().id, 'building-envelope-single-source-2', 'ids stay unique');
throws(() => PE.addPackage(mine, '  '), 'a package needs a name');
eq(PE.renamePackage(mine, 'drywall', 'Interior systems').packages.find((p) => p.id === 'drywall').name, 'Interior systems', 'rename keeps the id');
const t6b = PE.removePackage(mine, 'painting');
const c6b = run(t6b);
ok(!pkg(c6b, 'painting'), 'package gone');
close(pkg(c6b, 'unassigned').cost, pkg(base, 'painting').cost, 'its cost shows as unassigned');
close(c6b.packageTotal, base.total, 'nothing is lost from the total');
const t6c = PE.removePackage(PE.moveItem(t6, 'B2010.gwb', added.id, 'drywall'), added.id);
eq(t6c.items, {}, 'the exception goes with the package');
eq(comp(run(t6c), 'B2010.gwb').package, 'drywall', 'item back with drywall');

const twice = JSON.parse(frozen); twice.packages[0].trades.push('drywall');
ok(PE.validate(twice).some((m) => m.includes('"drywall" is in two packages')), 'a trade in two packages');
ok(PE.validate({ ...mine, items: { 'B2010.gwb': 'gone' } }).some((m) => m.includes('does not exist')), 'an item moved to a missing package');
ok(PE.validate({ ...mine, scope: { 'B2010.gwb': { status: 'maybe' } } }).some((m) => m.includes('unknown scope status')), 'an unknown status');
ok(PE.validate({ name: 'x' }).length === 1, 'not a template at all');
eq(comp(run({ ...mine, items: { 'B2010.gwb': 'gone' } }), 'B2010.gwb').package, 'drywall', "falls back to the trade's package");

const edited = PE.setScope(PE.moveItem(t2, 'B2010.gwb', 'envelope', 'drywall'), 'B2012.framing', 'byOthers', 'Roofer');
eq(PE.parse(PE.serialize(edited)), edited, 'round trip through a file');
close(run(PE.parse(PE.serialize(edited))).total, base.total, 'a loaded template still prices the whole estimate');
throws(() => PE.parse('not json'), 'not JSON');
throws(() => PE.parse('{"packages":[]}'), 'JSON, but not a template file');
throws(() => PE.parse(JSON.stringify({ format: 'builtform-package-template', version: 1, template: twice })), 'a template file with problems');

eq(JSON.stringify(TPL), frozen, 'the built-in template is untouched after all of the above');
ok(!('items' in TPL) && !('scope' in TPL), 'and gained no fields');

console.log(`All ${passed} package editor checks passed.`);
