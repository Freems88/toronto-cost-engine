
const PackageEditor = (() => {
  const STATUSES = ['included', 'excluded', 'byOthers'];
  const STATUS_LABEL = { included: 'Included', excluded: 'Excluded', byOthers: 'By others' };
  const FORMAT = 'builtform-package-template';

  const norm = (t) => {
    const c = JSON.parse(JSON.stringify(t));
    c.items = c.items || {};
    c.scope = c.scope || {};
    return c;
  };
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
  const uniqueId = (base, taken) => { let id = base, n = 2; while (taken.includes(id)) id = `${base}-${n++}`; return id; };
  const need = (t, pkgId) => { if (!t.packages.some((p) => p.id === pkgId)) throw new Error(`No package "${pkgId}" in this template`); };

  function copy(template, name, takenIds = []) {
    const c = norm(template);
    c.name = (name || '').trim() || `${template.name} (my copy)`;
    c.id = uniqueId(`my-${slug(c.name)}`, [template.id, ...takenIds]);
    c.basedOn = template.id;
    return c;
  }
  function rename(template, name) {
    if (!String(name || '').trim()) throw new Error('A template needs a name');
    const c = norm(template); c.name = String(name).trim(); return c;
  }

  function tradePackage(template, trade) {
    const p = template.packages.find((x) => x.trades.includes(trade));
    return p ? p.id : 'unassigned';
  }
  function packageOf(template, key, trade) {
    const own = template.items && template.items[key];
    return own && template.packages.some((p) => p.id === own) ? own : tradePackage(template, trade);
  }

  function moveTrade(template, trade, pkgId) {
    const c = norm(template);
    if (pkgId && pkgId !== 'unassigned') need(c, pkgId);
    for (const p of c.packages) p.trades = p.trades.filter((x) => x !== trade);
    if (pkgId && pkgId !== 'unassigned') c.packages.find((p) => p.id === pkgId).trades.push(trade);
    return c;
  }
  function moveItem(template, key, pkgId, trade) {
    const c = norm(template);
    if (!pkgId || pkgId === tradePackage(c, trade)) { delete c.items[key]; return c; }
    need(c, pkgId);
    c.items[key] = pkgId;
    return c;
  }

  const DIVISIONS = { 1: 'General requirements', 2: 'Existing conditions', 3: 'Concrete', 4: 'Masonry', 5: 'Metals', 6: 'Wood, plastics and composites', 7: 'Thermal and moisture protection',
    8: 'Openings', 9: 'Finishes', 10: 'Specialties', 11: 'Equipment', 12: 'Furnishings', 13: 'Special construction', 14: 'Conveying equipment', 21: 'Fire suppression', 22: 'Plumbing', 23: 'HVAC',
    25: 'Integrated automation', 26: 'Electrical', 27: 'Communications', 28: 'Electronic safety and security', 31: 'Earthwork', 32: 'Exterior improvements', 33: 'Utilities' };
  const SECTIONS = {
    demolition: ['02 41 00'], heritage: ['02 03 00'],
    forming: ['03 10 00', '03 30 00'], icf: ['03 11 19'], rebar: ['03 20 00'], readymix: ['03 31 00'], plank: ['03 41 00'], precast: ['03 45 00'],
    steel: ['05 12 00', '05 31 00'], lgs: ['05 40 00'], metals: ['05 50 00', '05 51 00'], railings: ['05 52 00'],
    carpentry: ['06 10 00'], masstimber: ['06 17 00', '06 18 00'], millwork: ['06 40 00'],
    envelope: ['07 27 00', '07 21 00'], cladding: ['07 42 00'], roofing: ['07 50 00', '07 10 00'], fireproofing: ['07 81 00'], firestop: ['07 84 00', '07 92 00'],
    doors: ['08 10 00', '08 70 00'], storefront: ['08 40 00'], windows: ['08 50 00'],
    drywall: ['09 20 00'], tile: ['09 30 00'], resilient: ['09 65 00', '09 64 00'], carpet: ['09 68 00'], painting: ['09 90 00'],
    cabinets: ['12 35 00'], countertops: ['12 36 00'], elevators: ['14 20 00'],
  };
  function sectionsOf(p) {
    const mf = p.mf || '', own = SECTIONS[p.id] || [];
    return mf.length > 2 ? [mf] : own.length && own[0].slice(0, 2) === mf ? own : [];
  }
  const GROUPS = {
    gc: [
      ['01 31 00', 'Project management and supervision', ['siteLead', 'officePM', 'pm', 'apm', 'coordinator', 'super', 'asstSuper', 'fieldCoord', 'meCoord']],
      ['', 'Site labour', ['foreman', 'labourer']],
      ['01 35 00', 'Safety, security and traffic', ['siteSafety', 'safety', 'security', 'flagman']],
      ['01 51 00', 'Temporary power, water and heat', ['power', 'water', 'heat', 'connections', 'buildingServices']],
      ['01 52 00', 'Site offices and facilities', ['office', 'officeSetup', 'toilets', 'it', 'towerServices']],
      ['01 54 00', 'Hoisting and material handling', ['hoist', 'hoistOp', 'hoistErect', 'hoistClimb', 'elevOp', 'handling', 'Z20h.item', 'Z20c.item', 'A2010l.item', 'A2010ts.item']],
      ['01 56 00', 'Hoarding, climbing screens and signage', ['hoarding', 'signage', 'Z20s.item']],
      ['01 70 00', 'Survey, cleaning and closeout', ['survey', 'waste', 'cleaning', 'handyman']],
    ].map(([mf, name, ids]) => [mf, name, ids.map((i) => (i.includes('.') ? i : `Z10.${i}`))]),
    plumbing: [
      ['22 10 00', 'Piping and pumps', ['D20.dist', 'D20.stack', 'D20.stackbase', 'D20.entry', 'D20b.item', 'D20wt.item', 'D20z.station', 'D20z.riser', 'D20z.pump']],
      ['22 30 00', 'Hot water', ['D20.heater', 'D20.dhwplant', 'D20.recirc']],
      ['22 40 00', 'Fixtures', ['D20.wc', 'D20.lav', 'D20.tub', 'D20.sink', 'D20.dw', 'D20.washer', 'D20lf.lowflow']],
      ['23', 'Heating and cooling loop, heat pumps and boreholes', ['D20.heatpump', 'D20.looppipe', 'D20.loopplant', 'D20.borefield', 'D20.boresetup', 'D20.radtube', 'D20.radzone', 'D20.radplant', 'D20x.item', 'D20x.area']],
      ['', 'Allowances', ['D20.part9', 'D20n.item']],
    ],
  };
  function groupsIn(pkgId, items) {
    const sets = GROUPS[pkgId]; if (!sets) return null;
    const put = new Map();
    for (const I of items) { const i = sets.findIndex(([, , ids]) => ids.includes(I.item)), k = i < 0 ? sets.length : i; put.set(k, [...(put.get(k) || []), I]); }
    if (put.size < 2) return null;
    const sum = (list, k) => list.reduce((a, x) => a + (x[k] || 0), 0);
    return [...put.keys()].sort((a, b) => a - b).map((k) => { const [mf, name] = sets[k] || ['', 'Other items'], list = put.get(k);
      return { id: `${pkgId}/${name}`, mf, name, items: list, cost: sum(list, 'cost'), inScope: sum(list, 'inScope'), pricedCount: sum(list, 'pricedCount') }; });
  }
  const isEmpty = (I) => I.qty === 0 && !I.cost;
  const isEmptyPackage = (p, bare = true) => (p.items.length ? p.items.every(isEmpty) : bare);
  const emptyIn = (all, bare = true) => ({ packages: all.filter((p) => isEmptyPackage(p, bare)).length, items: all.reduce((a, p) => a + p.items.filter(isEmpty).length, 0) });
  function byDivision(all) {
    const divOf = (p) => (/^\d+/.test(p.mf || '') ? parseInt(String(p.mf).slice(0, 2), 10) : null), out = [], sum = (list, k) => list.reduce((a, p) => a + (p[k] || 0), 0);
    const key = (p) => (sectionsOf(p)[0] || '99').padEnd(8);
    const packages = all.map((p, i) => [p, i]).sort(([a, i], [b, j]) => (divOf(a) != null && divOf(a) === divOf(b) ? key(a).localeCompare(key(b)) : 0) || i - j).map(([p]) => p);
    for (const p of packages) {
      const n = divOf(p), mates = n == null ? [p] : packages.filter((x) => divOf(x) === n);
      if (mates.length === 1) { out.push({ package: p }); continue; }
      if (mates[0] !== p) continue;
      const mf = String(n).padStart(2, '0');
      out.push({ id: mf, mf, name: DIVISIONS[n] || `Division ${mf}`, packages: mates, cost: sum(mates, 'cost'), inScope: sum(mates, 'inScope'), pricedCount: sum(mates, 'pricedCount') });
    }
    return out;
  }
  function addPackage(template, name, mf = '') {
    if (!String(name || '').trim()) throw new Error('A package needs a name');
    const c = norm(template);
    const id = uniqueId(slug(name), ['unassigned', ...c.packages.map((p) => p.id)]);
    c.packages.push({ id, name: String(name).trim(), mf: String(mf || ''), trades: [] });
    return c;
  }
  function renamePackage(template, pkgId, name, mf) {
    const c = norm(template); need(c, pkgId);
    const p = c.packages.find((x) => x.id === pkgId);
    if (name != null) { if (!String(name).trim()) throw new Error('A package needs a name'); p.name = String(name).trim(); }
    if (mf != null) p.mf = String(mf);
    return c;
  }
  function removePackage(template, pkgId) {
    const c = norm(template); need(c, pkgId);
    c.packages = c.packages.filter((p) => p.id !== pkgId);
    for (const [k, v] of Object.entries(c.items)) if (v === pkgId) delete c.items[k];
    return c;
  }

  function setScope(template, key, status, note = '') {
    if (!STATUSES.includes(status)) throw new Error(`Scope status must be one of ${STATUSES.join(', ')}`);
    const c = norm(template);
    const n = String(note || '').trim();
    if (status === 'included' && !n) delete c.scope[key]; else c.scope[key] = { status, note: n };
    return c;
  }

  function validate(template) {
    const out = [];
    if (!template || typeof template !== 'object' || !Array.isArray(template.packages)) return ['Not a package template (no package list)'];
    if (!String(template.name || '').trim()) out.push('The template has no name');
    const ids = new Set(), where = {};
    for (const p of template.packages) {
      if (!p || !p.id || !String(p.name || '').trim() || !Array.isArray(p.trades)) { out.push('A package is missing its id, name or trade list'); continue; }
      if (p.id === 'unassigned') out.push('"unassigned" is reserved and cannot be a package id');
      if (ids.has(p.id)) out.push(`Package id "${p.id}" is used twice`);
      ids.add(p.id);
      for (const t of p.trades) {
        if (where[t] && where[t] !== p.id) out.push(`Trade "${t}" is in two packages (${where[t]} and ${p.id})`);
        where[t] = p.id;
      }
    }
    for (const [k, v] of Object.entries(template.items || {})) if (!ids.has(v)) out.push(`Item ${k} is moved to a package that does not exist (${v})`);
    for (const [k, v] of Object.entries(template.scope || {})) if (!v || !STATUSES.includes(v.status)) out.push(`Item ${k} has an unknown scope status`);
    return out;
  }

  function checklist(cost, pkgId) {
    const rows = [];
    const row = (c, extra) => ({ key: c.key, name: c.name, element: c.element, elementName: c.elementName, trade: c.trade,
      unit: c.unit, qty: c.qty, cost: c.cost, ...extra });
    for (const pk of cost.packages) for (const c of pk.components) {
      if (pk.id === pkgId) rows.push(row(c, { status: c.scope, note: c.scopeNote, auto: false }));
      else if (c.tradePackage === pkgId) rows.push(row(c, { status: 'byOthers', note: `In package: ${pk.name}`, auto: true }));
    }
    const order = { included: 0, excluded: 1, byOthers: 2 };
    return rows.sort((a, b) => order[a.status] - order[b.status]);
  }

  function scopeCsv(cost) {
    const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [['Package', 'Division', 'Status', 'Item', 'Element', 'Quantity', 'Unit', 'Note']];
    for (const pk of cost.packages) for (const r of checklist(cost, pk.id))
      lines.push([pk.name, pk.mf, STATUS_LABEL[r.status], r.name, `${r.element} ${r.elementName}`,
        r.qty == null ? 'TBC' : Math.round(r.qty * 100) / 100, r.unit, r.note]);
    return lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n';
  }

  function serialize(template) {
    return JSON.stringify({ format: FORMAT, version: 1, template: norm(template) }, null, 2);
  }
  function parse(input) {
    let o;
    try { o = typeof input === 'string' ? JSON.parse(input) : input; }
    catch (e) { throw new Error('Not a package template file (could not read it as JSON)'); }
    if (!o || o.format !== FORMAT || !o.template) throw new Error('Not a package template file');
    const problems = validate(o.template);
    if (!o.template.id) problems.push('The template has no id');
    if (problems.length) throw new Error(`Package template has problems: ${problems.join('; ')}`);
    return norm(o.template);
  }

  return { DIVISIONS, isEmpty, isEmptyPackage, emptyIn, byDivision, SECTIONS, GROUPS, sectionsOf, groupsIn, STATUSES, STATUS_LABEL, copy, rename, tradePackage, packageOf, moveTrade, moveItem, addPackage, renamePackage,
    removePackage, setScope, validate, checklist, scopeCsv, serialize, parse };
})();

if (typeof module !== 'undefined') module.exports = PackageEditor;
