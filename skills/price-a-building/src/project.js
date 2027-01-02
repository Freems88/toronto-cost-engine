
const Project = (() => {
  const FORMAT = 'builtform-project', VERSION = 1;
  const STAGES = ['built', 'construction', 'permit'];
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const today = (now = new Date()) => { const at = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map((x) => [x.type, x.value])); return `${at.year}-${at.month}-${at.day}`; };
  const inputs = () => (typeof module !== 'undefined' && typeof require === 'function' ? require('./inputs.js') : BFInputs);
  const packages = () => (typeof module !== 'undefined' && typeof require === 'function' ? require('./packages.js') : PackageEditor);
  const templateOf = (project, region) => {
    const t = project.template;
    if (!t) return region.template;
    return t.format ? packages().parse(t) : t;
  };

  function make({ name, estimateDate, location, region, preset, params, rates, useRateSet, template, notes, proforma, site, stage, study }) {
    const several = site && Array.isArray(site.buildings) && site.buildings.length > 1;
    if (several && !site.buildings.every((b) => b && b.params && typeof b.params === 'object')) throw new Error('Every building on the site needs its inputs.');
    if (several) params = site.buildings[0].params;
    if (!params || typeof params !== 'object') throw new Error('A project needs its building inputs.');
    return {
      format: FORMAT, version: VERSION,
      name: String(name || 'Untitled project').slice(0, 120),
      estimateDate: /^\d{4}-\d{2}-\d{2}$/.test(estimateDate || '') ? estimateDate : today(),
      location: String(location || '').slice(0, 60) || null,
      region: region || 'toronto',
      preset: preset || null,
      params: clone(params),
      rates: clone(rates || {}),
      useRateSet: useRateSet !== false,
      template: template ? clone(template) : null,
      proforma: proforma && typeof proforma === 'object' ? clone(proforma) : {},
      ...(several ? { site: clone(site) } : {}),
      ...(STAGES.includes(stage) ? { stage } : {}),
      ...(study && /^[a-z0-9-]{1,60}$/.test(study.slug) && study.name ? { study: { slug: study.slug, name: String(study.name).slice(0, 120), about: String(study.about || '').slice(0, 900), ...(study.changed ? { changed: true } : {}) } } : {}),
      notes: String(notes || ''),
      savedAt: new Date().toISOString(),
    };
  }

  const serialize = (project) => JSON.stringify(project, null, 2);

  function parse(input) {
    let p;
    try { p = typeof input === 'string' ? JSON.parse(input) : clone(input); }
    catch (e) { throw new Error('This file is not readable as a project (it is not valid JSON).'); }
    if (!p || p.format !== FORMAT) {
      if (p && Array.isArray(p.packages)) throw new Error('This is a package template, not a project. Load it under Cost → By trade package.');
      throw new Error('This is not a project file saved by the cost model.');
    }
    if (p.version > VERSION) throw new Error(`This project was saved by a newer version of the tool (version ${p.version}).`);
    if (!p.params || typeof p.params !== 'object') throw new Error('This project file has no building inputs.');
    const ok = inputs().checkProject({ rates: p.rates, proforma: p.proforma });
    const out = make({ ...p, rates: ok.rates, proforma: ok.proforma });
    Object.defineProperty(out, 'inputNotes', { value: ok.notes, enumerable: false });
    return out;
  }

  function evaluate(project, deps) {
    const { BuiltForm, Costing, elements, assemblies, region, Proforma } = deps;
    const withRegion = (pp) => (region && region.params ? BuiltForm.merge(region.params, pp) : pp);
    const params = withRegion(project.params);
    const Site = deps.Site || (typeof module !== 'undefined' && typeof require === 'function' ? require('./site.js') : (typeof BFSite !== 'undefined' ? BFSite : null));
    const pf = Proforma && region && region.proforma ? region.proforma : null;
    if (Site && project.site && (project.site.buildings || []).length > 1) {
      const site = Site.compute({ ...project.site, buildings: project.site.buildings.map((b) => ({ ...b, params: withRegion(b.params) })) }, BuiltForm);
      const cost = Site.cost(site, {
        preconstruction: pf ? Proforma.preconstruction(pf, project.proforma || {}) : null, elements, assemblies,
        template: templateOf(project, region), rates: project.rates || {}, rateSet: project.useRateSet ? region.rateSet : null,
        estimateDate: project.estimateDate, location: project.location || (region.rateSet && region.rateSet.location) || null }, Costing);
      const result = Site.forProforma(site);
      const proforma = pf ? Proforma.compute({ result, cost, data: pf, values: project.proforma || {} }) : null;
      return { name: project.name, estimateDate: project.estimateDate, inputNotes: project.inputNotes, site, result, cost, proforma };
    }
    const site = Site ? Site.compute(Site.fromParams(params), BuiltForm) : null;
    const result = site ? site.buildings[0].result : BuiltForm.compute(params);
    const cost = Costing.compute(result, {
      preconstruction: pf ? Proforma.preconstruction(pf, project.proforma || {}) : null,
      elements, assemblies,
      template: templateOf(project, region),
      rates: project.rates || {},
      rateSet: project.useRateSet ? region.rateSet : null,
      estimateDate: project.estimateDate,
      location: project.location || (region.rateSet && region.rateSet.location) || null,
    });
    const proforma = pf ? Proforma.compute({ result, cost, data: pf, values: project.proforma || {} }) : null;
    return { name: project.name, estimateDate: project.estimateDate, inputNotes: project.inputNotes, site, result, cost, proforma };
  }

  function compare(A, B) {
    const qa = A.result.quantities, qb = B.result.quantities, ca = A.cost, cb = B.cost;
    const row = (label, a, b, unit) => ({ label, a, b, diff: b - a, pct: a ? (b - a) / a : null, unit });
    const per = (c, area) => (area ? c / area : 0);
    const ph = (c) => (c.total ? (c.costByStatus.placeholder || 0) / c.total : 0);
    const summary = [
      row('Total construction cost', ca.grandTotal, cb.grandTotal, '$'),
      ...['trades', 'construction', 'hard'].map((id) => {
        const a = (ca.subtotals || []).find((x) => x.id === id), b = (cb.subtotals || []).find((x) => x.id === id);
        return a || b ? row((a || b).name, a ? a.amount : 0, b ? b.amount : 0, '$') : null;
      }).filter(Boolean),
      row('Total construction cost per m² of GEA', per(ca.grandTotal, qa.gea), per(cb.grandTotal, qb.gea), '$/m2'),
      row('Total construction cost per unit', per(ca.grandTotal, qa.suiteCount), per(cb.grandTotal, qb.suiteCount), '$'),
      row('Total construction cost per m² of saleable residential', per(ca.grandTotal, qa.saleableResidential), per(cb.grandTotal, qb.saleableResidential), '$/m2'),
      row('GEA', qa.gea, qb.gea, 'm2'),
      row('Saleable residential', qa.saleableResidential, qb.saleableResidential, 'm2'),
      row('Units', qa.suiteCount, qb.suiteCount, 'no.'),
      row('Storeys above grade', qa.storeysAbove, qb.storeysAbove, 'no.'),
      row('Wall : floor', qa.wallToFloor, qb.wallToFloor, 'ratio'),
      row('Trade cost on placeholder rates', ph(ca), ph(cb), 'share'),
      ...(A.proforma && B.proforma ? [row('Residual land value (placeholder pro forma)', A.proforma.residual.value, B.proforma.residual.value, '$'),
        row('Months from land closing to exit', A.proforma.timeline.exit, B.proforma.timeline.exit, 'months')] : []),
    ];
    const byId = (list) => new Map(list.map((x) => [x.id, x]));
    const pa = byId(ca.packages), pb = byId(cb.packages);
    const pids = [...new Set([...ca.packages.map((x) => x.id), ...cb.packages.map((x) => x.id)])];
    const packages = pids.map((id) => {
      const a = pa.get(id), b = pb.get(id);
      return { id, name: (a || b).name, mf: (a || b).mf, a: a ? a.cost : 0, b: b ? b.cost : 0, diff: (b ? b.cost : 0) - (a ? a.cost : 0) };
    });
    const ea = new Map(ca.elements.map((x) => [x.code, x])), eb = new Map(cb.elements.map((x) => [x.code, x]));
    const codes = [...new Set([...ca.elements.map((x) => x.code), ...cb.elements.map((x) => x.code)])];
    const elementRows = codes.map((code) => {
      const a = ea.get(code), b = eb.get(code);
      return { code, name: (a || b).name, unit: (a || b).unit, qa: a ? a.qty : 0, qb: b ? b.qty : 0, a: a ? a.cost : 0, b: b ? b.cost : 0, diff: (b ? b.cost : 0) - (a ? a.cost : 0) };
    });
    const biggest = elementRows.filter((r) => Math.abs(r.diff) > 0.005).sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff)).slice(0, 8);
    const said = (X) => [...(X.inputNotes || []), ...[(X.site && X.site.inputIssues) || X.result.inputIssues, X.cost.inputIssues, X.proforma && X.proforma.inputIssues]
      .flatMap((list) => (list || []).map((x) => x.message))];
    return { a: A.name, b: B.name, summary, packages, elements: elementRows, biggest, notes: { a: said(A), b: said(B) } };
  }

  function forLink(project) {
    const p = make(project);
    delete p.savedAt;
    const pf = Object.fromEntries(['exit', 'route', 'rentArea', 'rentFree'].filter((k) => p.proforma && p.proforma[k] != null).map((k) => [k, p.proforma[k]]));
    return { ...p, rates: {}, useRateSet: true, template: null, proforma: pf, notes: '' };
  }
  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  function diff(a, b) {
    const d = {}, gone = Object.keys(a).filter((k) => !(k in b) || b[k] === undefined);
    for (const k of Object.keys(b)) {
      if (b[k] === undefined || JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
      d[k] = isObj(a[k]) && isObj(b[k]) ? diff(a[k], b[k]) : clone(b[k]);
    }
    if (gone.length) d['$-'] = gone;
    return d;
  }
  function patch(a, d) {
    const o = clone(a);
    for (const k of d['$-'] || []) delete o[k];
    for (const [k, v] of Object.entries(d)) if (k !== '$-') o[k] = isObj(o[k]) && isObj(v) ? patch(o[k], v) : clone(v);
    return o;
  }
  const b64url = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const unb64url = (t) => {
    const b = t.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(b + '='.repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0));
  };
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  const pack = async (obj) => b64url(await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream('deflate-raw')));
  const unpack = async (t) => JSON.parse(new TextDecoder().decode(await pipe(unb64url(t), new DecompressionStream('deflate-raw'))));

  async function toLink(project) { return 'p=' + await pack(forLink(project)); }
  async function toCompareLink(a, b) {
    const A = forLink(a), B = forLink(b);
    return 'ab=' + await pack({ a: A, d: diff(A, B) });
  }
  async function fromLink(hash) {
    const m = String(hash || '').replace(/^#/, '').match(/^(p|ab)=([A-Za-z0-9_-]+)$/);
    if (!m) return null;
    let data;
    try { data = await unpack(m[2]); }
    catch (e) { throw new Error('This link is damaged or incomplete (it may have been cut short when it was copied).'); }
    if (m[1] !== 'ab') return { project: parse(data) };
    if (!data || !data.a || !data.d) throw new Error('This comparison link is incomplete.');
    return { a: parse(data.a), b: parse(patch(data.a, data.d)) };
  }

  return { FORMAT, VERSION, today, make, serialize, parse, evaluate, compare, forLink, diff, patch, toLink, toCompareLink, fromLink };
})();

if (typeof module !== 'undefined') module.exports = Project;
