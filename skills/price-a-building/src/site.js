
const BFSite = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const engine = () => (inNode ? require('./geometry.js') : BuiltForm);
  const common = () => (inNode ? require('./engine/common.js') : BFCommon);
  const inputs = () => (inNode ? require('./inputs.js') : BFInputs);
  const separationRules = () => (inNode ? require('../data/regions/toronto-separation.js') : (typeof SEPARATION_TORONTO !== 'undefined' ? SEPARATION_TORONTO : null));
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const EPS = 1e-9;
  const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);

  const DEFAULTS = {
    outline: null,
    parcels: [],
    belowGrade: { extent: 'building', shoringOffset: 0.6, shoringOffsetStatus: 'sme', levels: null },
    sides: null,
    separation: {},
    eastEnd: false,
    demolition: null,
    parcel: null,
    courtyard: null,
    coveredLane: null,
  };
  const SURFACES = ['hard', 'soft'];
  const KINDS = ['principal', 'garden', 'laneway'];

  function fromParams(params, BuiltForm = engine()) {
    if (!params || typeof params !== 'object') throw new Error('A site needs its building inputs.');
    const lot = { ...BuiltForm.DEFAULTS.site, ...(params.site || {}) };
    const pc = lot.parcel && Array.isArray(lot.parcel.outline)
      ? [{ id: (lot.parcel.ids && lot.parcel.ids[0]) || 'p1', outline: lot.parcel.outline, label: lot.parcel.label || '' }] : [];
    const bg = params.belowGrade || {};
    return {
      frontage: lot.frontage, depth: lot.depth,
      outline: Array.isArray(lot.outline) && lot.outline.length >= 3 ? lot.outline : DEFAULTS.outline, parcels: pc,
      belowGrade: { ...DEFAULTS.belowGrade, ...(bg.extent ? { extent: bg.extent } : {}), ...(bg.shoringOffset != null ? { shoringOffset: bg.shoringOffset } : {}) },
      buildings: [{ id: 'A', name: 'Building A', x: 0, y: 0, parcel: pc.length ? pc[0].id : null, params }],
      separation: {},
    };
  }

  function lotFor(b, s) {
    const L = b.lot;
    return L && L.x1 > L.x0 && L.y1 > L.y0 ? { x0: +L.x0, x1: +L.x1, y0: +L.y0, y1: +L.y1 } : { x0: 0, x1: +s.frontage || 0, y0: 0, y1: +s.depth || 0 };
  }
  function place(b, s) {
    const P = b.placement, L = lotFor(b, s), FB = (b.params && b.params.building) || {};
    const fixed = FB.width > 0 && FB.depth > 0;
    const w = fixed ? +FB.width : +P.width, d = fixed ? +FB.depth : +P.depth;
    if (!(w > 0 && d > 0)) throw new Error(`Building ${b.id}: its footprint needs a width and a depth.`);
    const x = +P.x || 0, y = +P.y || 0;
    const setbacks = { left: x - L.x0, right: L.x1 - x - w, front: y - L.y0, rear: L.y1 - y - d };
    const r3 = (v) => Math.round(v * 1e6) / 1e6;
    for (const k of Object.keys(setbacks)) setbacks[k] = r3(setbacks[k]);
    const params = { ...b.params, site: { ...((b.params && b.params.site) || {}), frontage: r3(L.x1 - L.x0), depth: r3(L.y1 - L.y0) },
      setbacks: { ...((b.params && b.params.setbacks) || {}), ...setbacks } };
    if (fixed) {
      params.building = { ...FB };
      for (const k of Object.keys(setbacks)) params.setbacks[k] = Math.max(0, setbacks[k]);
    }
    return { x: L.x0, y: L.y0, placement: { x, y, width: w, depth: d }, lot: b.lot || null, params };
  }
  function toPlacement(site, BuiltForm = engine(), lots = 'all') {
    const D = BuiltForm.DEFAULTS;
    return { ...site, buildings: site.buildings.map((b) => {
      if (b.placement) return b;
      const P = BuiltForm.merge(D, b.params || {});
      let sb = P.setbacks;
      if (P.building && P.building.width > 0 && P.building.depth > 0) sb = BuiltForm.compute(P).building.setbacks;
      else sb = BuiltForm.check(P).params.setbacks;
      const F2 = BuiltForm.check(P).params.site;
      const x0 = +b.x || 0, y0 = +b.y || 0;
      const keep = lots === 'all' || (lots === 'parcels' && b.parcel);
      return { ...b, x: 0, y: 0, lot: keep ? { x0, x1: x0 + F2.frontage, y0, y1: y0 + F2.depth } : null,
        placement: { x: x0 + sb.left, y: y0 + sb.front, width: F2.frontage - sb.left - sb.right, depth: F2.depth - sb.front - sb.rear } };
    }) };
  }
  function placedParams(site, i) {
    const b = site.buildings[i];
    return b.placement ? place(b, { frontage: site.frontage, depth: site.depth }).params : b.params;
  }
  const lotOf = (site, b) => lotFor(b, site);
  function addHalf(state, i, id, BuiltForm = engine()) {
    const s = clone(state), cur = s.buildings[i], L = lotFor(cur, s), pl = cur.placement, h = halves(cur.params, BuiltForm);
    const r3 = (v) => Math.round(v * 1e6) / 1e6;
    const line = r3(pl.x + pl.width), W = line - L.x0;
    const lotB = { x0: line, x1: r3(line + W), y0: L.y0, y1: L.y1 };
    const alone = s.buildings.length === 1;
    cur.params = h.left; cur.lot = { ...L, x1: line };
    if (!cur.parcel) cur.parcel = `parcel ${cur.id}`;
    s.frontage = alone ? lotB.x1 : Math.max(s.frontage, lotB.x1);
    s.buildings.push({ id, name: `Building ${id}`, x: 0, y: 0, kind: 'principal', parcel: `parcel ${id}`, lot: lotB, placement: { ...pl, x: line }, params: h.right });
    return s;
  }

  function relot(b, site, lot) {
    const L0 = lotFor(b, site), P = b.placement, FB = (b.params && b.params.building) || {};
    const fixed = FB.width > 0 && FB.depth > 0;
    const left = P.x - L0.x0, right = L0.x1 - P.x - P.width, front = P.y - L0.y0, rear = L0.y1 - P.y - P.depth;
    const r3 = (v) => Math.round(v * 1e6) / 1e6;
    if (fixed) {
      const x = FB.side === 'right' ? lot.x1 - right - P.width : lot.x0 + left;
      return { ...b, lot: { ...lot }, placement: { ...P, x: r3(x), y: r3(lot.y0 + front) } };
    }
    return { ...b, lot: { ...lot }, placement: { x: r3(lot.x0 + left), y: r3(lot.y0 + front), width: r3(lot.x1 - lot.x0 - left - right), depth: r3(lot.y1 - lot.y0 - front - rear) } };
  }

  function normalize(site) {
    if (!site || !Array.isArray(site.buildings) || !site.buildings.length) throw new Error('A site needs at least one building.');
    const s = { ...DEFAULTS, ...site, belowGrade: { ...DEFAULTS.belowGrade, ...(site.belowGrade || {}) } };
    s.buildings = site.buildings.map((b, i) => ({ id: b.id || String.fromCharCode(65 + i), name: b.name || `Building ${b.id || String.fromCharCode(65 + i)}`,
      x: +b.x || 0, y: +b.y || 0, parcel: b.parcel ?? null, kind: b.kind || 'principal', params: b.params,
      ...(b.placement ? place(b, s) : {}) }));
    if (s.belowGrade.extent !== 'building' && s.belowGrade.extent !== 'site') throw new Error(`Below grade follows 'building' or 'site', not '${s.belowGrade.extent}'.`);
    const ids = s.buildings.map((b) => b.id);
    if (new Set(ids).size !== ids.length) throw new Error(`Each building on a site needs its own name: ${ids.join(', ')}.`);
    for (const b of s.buildings) if (!KINDS.includes(b.kind)) throw new Error(`Building ${b.id}: kind is one of ${KINDS.join(', ')}, not '${b.kind}'.`);
    if (s.buildings.length === 1 && (s.buildings[0].x || s.buildings[0].y)) throw new Error('With one building, it stands on its own lot at 0, 0.');
    if (s.buildings.length > 1 && !(s.frontage > 0 && s.depth > 0) && !s.outline) throw new Error('A site with several buildings needs its frontage and depth (or an outline).');
    return s;
  }

  const shift = (r, x, y) => ({ x0: r.x0 + x, x1: r.x1 + x, y0: r.y0 + y, y1: r.y1 + y });
  const rArea = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
  function rectGap(a, b) {
    const dx = Math.max(0, b.x0 - a.x1, a.x0 - b.x1), dy = Math.max(0, b.y0 - a.y1, a.y0 - b.y1);
    const over = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS;
    const axis = (a0, a1, b0, b1) => { const lo = Math.max(a0, b0), hi = Math.min(a1, b1);
      return lo <= hi + EPS ? [(lo + hi) / 2, (lo + hi) / 2] : a1 < b0 ? [a1, b0] : [a0, b1]; };
    const [ax, bx] = axis(a.x0, a.x1, b.x0, b.x1), [ay, by] = axis(a.y0, a.y1, b.y0, b.y1);
    return { d: Math.hypot(dx, dy), kind: dx > EPS && dy > EPS ? 'corner' : 'face', over, from: [ax, ay], to: [bx, by] };
  }

  const LARGEST = ['storeysAbove', 'storeysBelow', 'height', 'heightToParapet', 'excavationDepth', 'foundingDepth', 'topResidentialFloorLevel'];
  const NOT_ADDED = ['obcPart', 'serviceSprinklered', 'serviceLoadKva', 'buildingWidth', 'buildingDepth', 'coreWallsAs', 'encapsulationAs', 'excavationMethod', 'shoredSides',
    'foundationType', 'bearingPressure', 'footingCoverage', 'raftReason', 'padWidth', 'perimeterPadWidth', 'padWidthMin', 'onGarage', 'siteColumn',
    'siteArea', 'garageOnSite', 'wallThickness', 'exteriorSillDepth', 'interiorSillDepth', 'formFactor'];
  function sumQuantities(results, siteArea) {
    const out = {};
    for (const r of results) for (const [k, v] of Object.entries(r.quantities)) {
      if (LARGEST.includes(k)) { if (typeof v === 'number') out[k] = Math.max(out[k] ?? -Infinity, v); continue; }
      if (NOT_ADDED.includes(k) || typeof v !== 'number') continue;
      out[k] = (out[k] || 0) + v;
    }
    const div = (a, b) => (b > EPS ? a / b : 0);
    Object.assign(out, {
      siteArea,
      netToGross: div(out.netArea, out.gea), areaInUsesToGea: div(out.areaInUses, out.gea),
      saleableResidentialToGea: div(out.saleableResidential, out.gea), saleableToResidentialGea: div(out.saleableResidential, out.geaResidentialBuilding),
      windowToWall: div(out.glazedArea, out.exposedWallArea), wallToFloor: div(out.exposedWallArea, out.gea),
    });
    return out;
  }

  function separation(s, placed, R, shared = []) {
    const out = [], flags = [], warnings = [], assumptions = [];
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      const A = placed[i], B = placed[j];
      const sw = shared.find((w) => (w.a === A.id && w.b === B.id) || (w.a === B.id && w.b === A.id));
      if (sw) { out.push({ a: A.id, b: B.id, distance: 0, kind: 'shared wall', overlap: false, required: 0, status: 'shared', source: sw.rating, basis: null, ok: true, shared: true }); continue; }
      let best = null;
      for (const a of A.floorRects) for (const b of B.floorRects) { const g = rectGap(a, b); if (!best || g.d < best.d - EPS || (g.over && !best.over)) best = g; }
      if (!best) continue;
      const key = `${A.id}|${B.id}`, keyR = `${B.id}|${A.id}`;
      const suite = [A, B].find((x) => x.kind === 'garden' || x.kind === 'laneway');
      const main = suite && [A, B].find((x) => x !== suite);
      let req;
      const entered = s.separation[key] ?? s.separation[keyR];
      if (entered != null) req = { value: +entered, status: 'yours', source: 'Entered for this site' };
      else if (suite && main && main.kind === 'principal' && R) {
        const tall = suite.height > R.suite.lowHeight + EPS;
        const t = !tall ? R.suite.low : suite.kind === 'garden' && s.eastEnd ? R.suite.eastEndGarden : R.suite.tall;
        req = { value: t.value, status: t.status, source: t.source, basis: `${suite.kind} unit ${n2(suite.height)} m tall` };
      } else {
        const v = (A.height + B.height) / 2;
        req = { value: v, status: R ? R.principal.status : 'placeholder', source: R ? R.principal.source : 'No separation rules loaded',
          basis: `half the combined height (${n2(A.height)} + ${n2(B.height)}) ÷ 2` };
        assumptions.push(`Separation ${A.name} to ${B.name}: ${n2(v)} m, half the combined height ⚑ (rezoning: the figure comes from the site-specific by-law)`);
      }
      const row = { a: A.id, b: B.id, distance: best.d, kind: best.kind, overlap: best.over, from: best.from, to: best.to, required: req.value, status: req.status, source: req.source, basis: req.basis || null,
        ok: !best.over && best.d >= req.value - 1e-6 };
      out.push(row);
      if (best.over) warnings.push(`${A.name} and ${B.name} overlap on the site: move one (x, y) or change its size.`);
      else if (best.d <= EPS) flags.push(`${A.name} and ${B.name} touch, but not as a pair (side by side, each wall on its own lot line): each is priced with its own walls.`);
      else if (!row.ok) flags.push(`Separation ${A.name} to ${B.name}: ${n2(best.d)} m ${best.kind === 'corner' ? 'corner to corner' : 'face to face'}, under the ${n2(req.value)} m ${req.basis ? `(${req.basis}) ` : ''}required.`);
    }
    return { pairs: out, flags, warnings, assumptions };
  }

  function courtyardOf(s, placed, q) {
    const c = s.courtyard;
    if (!c || (c.rect == null && !(+c.area > 0))) return null;
    const surface = SURFACES.includes(c.surface) ? c.surface : 'soft', name = c.name || 'Shared courtyard';
    const flags = [], warnings = [], working = [];
    let asked, rect = null;
    if (c.rect) {
      rect = { x0: +c.rect.x0, x1: +c.rect.x1, y0: +c.rect.y0, y1: +c.rect.y1 };
      if (!(rect.x1 > rect.x0 && rect.y1 > rect.y0)) throw new Error('The courtyard rectangle needs x1 > x0 and y1 > y0.');
      asked = rArea(rect);
      working.push(`${name}: ${n2(rect.x1 - rect.x0)} m × ${n2(rect.y1 - rect.y0)} m = ${n2(asked)} m² (${surface} landscape)`);
      let t = asked;
      if (!s.outline) {
        const on = rArea({ x0: Math.max(rect.x0, 0), x1: Math.min(rect.x1, s.frontage), y0: Math.max(rect.y0, 0), y1: Math.min(rect.y1, s.depth) });
        if (asked - on > 0.01) { warnings.push(`${name}: ${n2(asked - on)} m² of it lies outside the site and is not counted.`); working.push(`− outside the site ${n2(asked - on)} m²`); }
        t = on;
      }
      let under = 0;
      for (const p of placed) for (const r of p.footprint) under += rArea({ x0: Math.max(r.x0, rect.x0), x1: Math.min(r.x1, rect.x1), y0: Math.max(r.y0, rect.y0), y1: Math.min(r.y1, rect.y1) });
      if (under > 0.01) { warnings.push(`${name}: ${n2(under)} m² of it is under a building and is not counted: move it, or make it smaller.`); working.push(`− under buildings ${n2(under)} m²`); }
      asked = Math.max(0, t - under);
    } else {
      asked = +c.area;
      working.push(`${name}: ${n2(asked)} m² entered (${surface} landscape; no place on the plan)`);
    }
    const open = (q.siteHardscapeArea || 0) + (q.siteDriveArea || 0) + (q.siteSoftscapeArea || 0);
    const area = Math.min(asked, open);
    if (asked > open + 0.01) { warnings.push(`${name}: ${n2(asked)} m² is more than the open site (${n2(open)} m²): counted as ${n2(open)} m².`); working.push(`capped at the open site ${n2(open)} m²`); }
    const f = open > EPS ? (open - area) / open : 0;
    const out = { name, surface, area, asked, rect, open, factor: f, flags, warnings, working,
      hard: surface === 'hard' ? area : 0, soft: surface === 'soft' ? area : 0,
      reduced: { siteHardscapeArea: (q.siteHardscapeArea || 0) * f, siteDriveArea: (q.siteDriveArea || 0) * f, siteSoftscapeArea: (q.siteSoftscapeArea || 0) * f } };
    working.push(`Taken out of the open site (${n2(open)} m²) in proportion: hardscape ${n2(q.siteHardscapeArea || 0)} → ${n2(out.reduced.siteHardscapeArea)}, drive ${n2(q.siteDriveArea || 0)} → ${n2(out.reduced.siteDriveArea)}, softscape ${n2(q.siteSoftscapeArea || 0)} → ${n2(out.reduced.siteSoftscapeArea)} m²; courtyard ${n2(area)} m² on its own line (${surface === 'hard' ? 'G20ch' : 'G20cs'}), so the open site's total is unchanged`);
    return out;
  }

  function laneOf(s, placed, q, zDefault) {
    const c = s.coveredLane;
    if (!c || !c.rect) return null;
    const name = c.name || 'Covered lane', warnings = [], working = [];
    const rect = { x0: +c.rect.x0, x1: +c.rect.x1, y0: +c.rect.y0, y1: +c.rect.y1 };
    if (!(rect.x1 > rect.x0 && rect.y1 > rect.y0)) throw new Error('The covered lane rectangle needs x1 > x0 and y1 > y0.');
    const asked = rArea(rect);
    working.push(`${name}: ${n2(rect.x1 - rect.x0)} m × ${n2(rect.y1 - rect.y0)} m = ${n2(asked)} m² of deck over the lane`);
    let t = asked;
    if (!s.outline) {
      const on = rArea({ x0: Math.max(rect.x0, 0), x1: Math.min(rect.x1, s.frontage), y0: Math.max(rect.y0, 0), y1: Math.min(rect.y1, s.depth) });
      if (asked - on > 0.01) { warnings.push(`${name}: ${n2(asked - on)} m² of it lies outside the site and is not counted.`); working.push(`− outside the site ${n2(asked - on)} m²`); }
      t = on;
    }
    let under = 0;
    for (const p of placed) for (const r of p.footprint) under += rArea({ x0: Math.max(r.x0, rect.x0), x1: Math.min(r.x1, rect.x1), y0: Math.max(r.y0, rect.y0), y1: Math.min(r.y1, rect.y1) });
    if (under > 0.01) { warnings.push(`${name}: ${n2(under)} m² of it is over a building and is not counted: it runs between the buildings.`); working.push(`− over buildings ${n2(under)} m²`); }
    const open = (q.siteHardscapeArea || 0) + (q.siteDriveArea || 0) + (q.siteSoftscapeArea || 0);
    const area = Math.min(Math.max(0, t - under), open);
    const z = c.z != null && +c.z > 0 ? +c.z : zDefault;
    const f = open > EPS ? (open - area) / open : 0;
    const reduced = { siteHardscapeArea: (q.siteHardscapeArea || 0) * f, siteDriveArea: (q.siteDriveArea || 0) * f + area, siteSoftscapeArea: (q.siteSoftscapeArea || 0) * f };
    working.push(`Deck ${n2(area)} m² at ${n2(z)} m (${c.z != null && +c.z > 0 ? 'entered' : 'the buildings’ second-floor level'}), on its own line (G20lc)`);
    working.push(`The lane under it is drive: ${n2(area)} m² out of the open site (${n2(open)} m²) in proportion and onto the drive: hardscape ${n2(q.siteHardscapeArea || 0)} → ${n2(reduced.siteHardscapeArea)}, drive ${n2(q.siteDriveArea || 0)} → ${n2(reduced.siteDriveArea)}, softscape ${n2(q.siteSoftscapeArea || 0)} → ${n2(reduced.siteSoftscapeArea)} m²`);
    return { name, rect, area, z, warnings, working, reduced };
  }

  function compute(site, BuiltForm = engine()) {
    const several = !!(site && Array.isArray(site.buildings) && site.buildings.length > 1);
    const checked = several ? inputs().checkSite(site) : null;
    const s = normalize(checked ? checked.site : site);
    if (s.buildings.length === 1) {
      const own = (b) => {
        const bg = b.params.belowGrade || {}, patch = {};
        if (s.belowGrade.extent !== (bg.extent || 'building') || (s.belowGrade.extent === 'site' && s.belowGrade.shoringOffset !== (bg.shoringOffset ?? 0.6)))
          patch.belowGrade = { extent: s.belowGrade.extent, shoringOffset: s.belowGrade.shoringOffset };
        if (s.outline) patch.site = { outline: s.outline };
        return Object.keys(patch).length ? BuiltForm.merge(b.params, patch) : b.params;
      };
      const buildings = s.buildings.map((b) => ({ id: b.id, name: b.name, x: b.x, y: b.y, parcel: b.parcel, kind: b.kind, result: BuiltForm.compute(own(b)) }));
      const only = buildings[0].result;
      const flags1 = s.courtyard ? [...only.flags, 'The site has a shared courtyard, which a site of one building does not price: add a second building, or it is the building’s own open site.'] : only.flags;
      return {
        site: { frontage: s.frontage, depth: s.depth, outline: s.outline, parcels: s.parcels, belowGrade: s.belowGrade, separation: s.separation },
        buildings, column: null, separation: [],
        quantities: only.quantities, inputIssues: only.inputIssues,
        flags: flags1, warnings: only.warnings, assumptions: only.assumptions,
        result: only,
      };
    }

    const kindPatch = (b) => {
      const T = { garden: 'gardenSuite', laneway: 'lanewaySuite' }[b.kind], bl = (b.params && b.params.bylaw) || {};
      return T && (!bl.type || bl.type === 'auto') ? { bylaw: { type: T } } : {};
    };
    const D = BuiltForm.DEFAULTS, A0 = BuiltForm.check(BuiltForm.merge(s.buildings[0].params, { siteLayer: { placed: !!s.buildings[0].placement } })).params;
    const garage = s.belowGrade.extent === 'site';
    const levels = s.belowGrade.levels != null ? Math.max(0, Math.round(+s.belowGrade.levels || 0)) : ((A0.floors && A0.floors.basement) ?? D.floors.basement);
    const labels = s.buildings.map((b) => b.parcel), ownServices = !(garage && levels > 0) && labels.every(Boolean) && new Set(labels).size >= 2;
    const carrier = s.buildings.map((b, i) => ownServices && labels.indexOf(b.parcel) === i);
    const buildings = s.buildings.map((b) => {
      const patch = { siteLayer: { shared: true, onGarage: garage && levels > 0, ownService: carrier[s.buildings.indexOf(b)], placed: !!b.placement }, belowGrade: { extent: 'building' }, ...kindPatch(b) };
      if (garage && levels > 0) patch.floors = { basement: 0 };
      const result = BuiltForm.compute(BuiltForm.merge(b.params, patch));
      return { id: b.id, name: b.name, x: b.x, y: b.y, parcel: b.parcel, kind: b.kind, result };
    });
    const boxOf = (b) => {
      const rs = b.result.floors.filter((f) => f.type !== 'basement').flatMap((f) => f.rects.map((r) => shift(r, b.x, b.y)));
      return rs.length ? { x0: Math.min(...rs.map((r) => r.x0)), x1: Math.max(...rs.map((r) => r.x1)), y0: Math.min(...rs.map((r) => r.y0)), y1: Math.max(...rs.map((r) => r.y1)) } : null;
    };
    const boxes = buildings.map(boxOf), spatial = [];
    const across = (a, b, axis) => (axis === 'x' ? Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) : Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) > EPS;
    const TOL = 0.01, sharedWalls = [], pairPatch = buildings.map(() => null);
    const lotOf = (i) => { const b = buildings[i], P = b.result.params; return { x0: b.x, x1: b.x + P.site.frontage, y0: b.y, y1: b.y + P.site.depth }; };
    const stacked = (b) => !b.result.params.townhouse && b.result.floors.filter((f) => f.type !== 'basement' && f.uses.some((u) => u.use === 'residential' && u.area > EPS)).length >= 2;
    const townFirewall = (b) => !!b.result.params.townhouse && b.result.params.townhouse.firewall !== false;
    for (let i = 0; i < buildings.length; i++) for (let j = 0; j < buildings.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (i === j || !a || !b || Math.abs(a.x1 - b.x0) > TOL || !across(a, b, 'x')) continue;
      const la = lotOf(i), lb = lotOf(j);
      if (Math.abs(la.x1 - a.x1) > TOL || Math.abs(lb.x0 - b.x0) > TOL) continue;
      const top = (bb) => Math.max(...bb.result.floors.filter((f) => f.type !== 'basement').map((f) => f.z0 + f.height));
      const A = buildings[i], B = buildings[j], hA = top(A), hB = top(B);
      const len = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), two = stacked(A) || stacked(B), town = townFirewall(A) || townFirewall(B);
      sharedWalls.push({ a: A.id, b: B.id, line: a.x1, length: len, height: Math.min(hA, hB),
        rating: two ? '2 h noncombustible firewall (OBC 9.10.11.1, 3.1.10.2: a unit above another)'
          : town ? '2 h noncombustible firewall (OBC Div A 1.3.3.4: the townhouse row in parts, each its own Part 9 building)' : '1 h fire separation (OBC 9.10.11.2: no unit above another)',
        frr: two || town ? 2 : 1, townhouse: town, parcels: [A.parcel, B.parcel] });
      const patch = (side, h) => ({ sides: { [side]: 'party' }, partyShare: { [side]: 0.5 }, neighbourHeight: { [side]: h } });
      pairPatch[i] = BuiltForm.merge(pairPatch[i] || {}, patch('right', hB));
      pairPatch[j] = BuiltForm.merge(pairPatch[j] || {}, patch('left', hA));
      for (const [k, side] of [[i, 'right'], [j, 'left']]) {
        const bb = buildings[k], P0 = bb.result.params, bl = (s.buildings[k].params && s.buildings[k].params.bylaw) || {};
        const exempt = [...new Set([...((pairPatch[k].bylaw && pairPatch[k].bylaw.exempt) || []), side])];
        let type = bl.type && bl.type !== 'auto' ? bl.type : null;
        if (!type && kindPatch(s.buildings[k]).bylaw) type = kindPatch(s.buildings[k]).bylaw.type;
        if (!type) {
          const other = side === 'right' ? 'left' : 'right', otherParty = P0.sides[other] === 'party' && !exempt.includes(other);
          const tall = (bb.result.quantities.storeysAbove || 0) > ((P0.rules && P0.rules.tallFromStoreys) || Infinity);
          type = tall ? 'tower' : otherParty ? 'mainStreet' : 'freestanding';
        }
        pairPatch[k] = { ...pairPatch[k], bylaw: { ...(pairPatch[k].bylaw || {}), type, exempt } };
      }
    }
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i], me = boxes[i], P = b.result.params, lot = { x0: b.x, x1: b.x + P.site.frontage, y0: b.y, y1: b.y + P.site.depth };
      if (!me) continue;
      const own = { ...(BuiltForm.check(s.buildings[i].params).params.beyondLotLine || {}) }, beyond = {};
      const others = boxes.map((o, j) => ({ o, j })).filter(({ o, j }) => j !== i && o);
      const near = (face) => {
        const list = others.filter(({ o }) => (face === 'left' ? o.x1 <= me.x0 + EPS && across(me, o, 'x') : face === 'right' ? o.x0 >= me.x1 - EPS && across(me, o, 'x')
          : face === 'rear' ? o.y0 >= me.y1 - EPS && across(me, o, 'y') : o.y1 <= me.y0 + EPS && across(me, o, 'y')));
        if (!list.length) return null;
        const mid = ({ o }) => (face === 'left' ? (me.x0 + o.x1) / 2 : face === 'right' ? (me.x1 + o.x0) / 2 : face === 'rear' ? (me.y1 + o.y0) / 2 : (me.y0 + o.y1) / 2);
        const best = list.reduce((a, c) => ((face === 'left' || face === 'street') ? (mid(c) > mid(a) ? c : a) : (mid(c) < mid(a) ? c : a)));
        return { line: mid(best), id: buildings[best.j].id };
      };
      for (const face of ['left', 'right', 'rear', 'street']) {
        const n = near(face);
        if (n) {
          beyond[face] = face === 'left' ? lot.x0 - n.line : face === 'right' ? n.line - lot.x1 : face === 'rear' ? n.line - lot.y1 : lot.y0 - n.line;
          spatial.push({ building: b.id, face, against: n.id, line: n.line, beyond: beyond[face] });
        } else if (face !== 'street') {
          const edge = face === 'left' ? lot.x0 : face === 'right' ? s.frontage - lot.x1 : s.depth - lot.y1;
          beyond[face] = edge + (own[face] || 0);
          if (Math.abs(beyond[face] - (own[face] || 0)) > EPS) spatial.push({ building: b.id, face, against: 'site', beyond: beyond[face] });
        }
      }
      const changed = ['left', 'right', 'rear', 'street'].some((f) => Math.abs((beyond[f] ?? 0) - (own[f] ?? 0)) > EPS || (f === 'street' && beyond.street != null));
      if (changed || pairPatch[i]) {
        const patch = { siteLayer: { shared: true, onGarage: garage && levels > 0, ownService: carrier[i], placed: !!s.buildings[i].placement, limitsSet: true }, belowGrade: { extent: 'building' }, beyondLotLine: beyond, ...kindPatch(s.buildings[i]) };
        if (garage && levels > 0) patch.floors = { basement: 0 };
        const result = BuiltForm.compute(BuiltForm.merge(BuiltForm.merge(s.buildings[i].params, pairPatch[i] || {}), patch));
        const lost = b.result.inputIssues.filter((x) => !result.inputIssues.some((y) => y.message === x.message));
        result.inputIssues.unshift(...lost);
        result.warnings.unshift(...lost.map((x) => x.message));
        buildings[i] = { ...b, result };
      }
    }
    const placed = buildings.map((b) => {
      const above = b.result.floors.filter((f) => f.type !== 'basement');
      return { id: b.id, name: b.name, kind: b.kind, height: b.result.quantities.height,
        footprint: (above[0] ? above[0].rects : []).map((r) => shift(r, b.x, b.y)),
        floorRects: above.flatMap((f) => f.rects.map((r) => shift(r, b.x, b.y))) };
    });
    if (ownServices) {
      const bb = (i) => { const r = placed[i].footprint; return r.length ? { x0: Math.min(...r.map((q) => q.x0)), x1: Math.max(...r.map((q) => q.x1)), y0: Math.min(...r.map((q) => q.y0)), y1: Math.max(...r.map((q) => q.y1)) } : null; };
      const gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
      const onParcel = (i) => buildings.filter((x, j) => s.buildings[j].parcel === s.buildings[i].parcel);
      buildings.forEach((b, i) => {
        const q = b.result.quantities, c = labels.indexOf(s.buildings[i].parcel);
        if (c === i) {
          q.siteHydroServices = 1;
          q.serviceSuites = onParcel(i).reduce((a, x) => a + (x.result.quantities.suiteCount || 0), 0);
          q.serviceSprinklered = onParcel(i).some((x) => x.result.params.sprinklers && x.result.params.sprinklers.system) ? 1 : 0;
          q.serviceLoadKva = onParcel(i).reduce((a, x) => a + (x.result.quantities.ownLoadKva || 0), 0);
        } else {
          q.siteHydroServices = 0; q.serviceSuites = 0; q.serviceSprinklered = 0; q.serviceLoadKva = 0;
          if (bb(i) && bb(c)) q.sitePrivateRun = gap(bb(c).x0, bb(c).x1, bb(i).x0, bb(i).x1) + gap(bb(c).y0, bb(c).y1, bb(i).y0, bb(i).y1);
        }
      });
    }
    const Rq = buildings.map((b) => b.result.quantities);
    const suitesAll = Rq.reduce((a, q) => a + (q.suiteCount || 0), 0);
    const serviceClass = { obcPart: Rq.every((q) => q.obcPart === 9) ? 9 : 3, loadKva: Rq.reduce((a, q) => a + (q.ownLoadKva || 0), 0),
      suites: suitesAll, sprinklered: buildings.some((b) => b.result.params.sprinklers && b.result.params.sprinklers.system) };
    const above = buildings.map((b, i) => {
      const P = b.result.params, S = P.structure, fp = placed[i].footprint, A = fp.reduce((a, r) => a + rArea(r), 0);
      return { id: b.id, rects: fp, load: b.result.quantities.buildingLoad || 0,
        transferArea: common().walledAbove(S) ? A * S.transferShare : 0,
        tall: (b.result.quantities.storeysAbove || 0) > ((P.rules && P.rules.tallFromStoreys) || Infinity) };
    });
    const stairs = buildings.reduce((a, b) => a + (b.result.egress.stairs || 0), 0);
    const elevators = buildings.reduce((a, b) => a + (b.result.egress.elevators || 0), 0);
    const demolitionArea = s.demolition && s.demolition.area != null ? +s.demolition.area || 0
      : buildings.reduce((a, b) => a + (+b.result.params.demolition.area || 0), 0);
    const pc = s.parcels.length === 1 ? { outline: s.parcels[0].outline, label: s.parcels[0].label, ids: [s.parcels[0].id] } : null;
    const colParams = BuiltForm.merge(A0, {
      site: { frontage: s.frontage, depth: s.depth, outline: s.outline, ...(s.parcel ? { parcel: s.parcel } : pc ? { parcel: pc } : {}) },
      setbacks: { front: 0, rear: 0, left: 0, right: 0 }, stepbacks: [], shape: { type: 'rect' }, building: { width: 0, depth: 0 },
      sides: s.sides || A0.sides || D.sides,
      floors: { basement: garage ? levels : 0, commercial: 0, residential: 0 },
      belowGrade: { extent: garage ? 'site' : 'building', shoringOffset: s.belowGrade.shoringOffset },
      egress: { regime: 'manual', exteriorStair: false }, core: { lowerStairs: [], stairs: garage && levels > 0 ? stairs : 0, elevators: garage && levels > 0 ? elevators : 0 },
      porches: { streetWidth: 0, rearWidth: 0 }, bylaw: { type: 'none' }, demolition: { area: demolitionArea }, extras: D.extras, crashWall: D.crashWall, crown: D.crown,
      sprinklers: { windowSprinklers: 0 },
      siteLayer: { shared: false, onGarage: false, column: true, above, serviceClass },
    });
    colParams.townhouse = null;
    if (!((colParams.useMix || {}).basement || []).length) colParams.useMix = { ...colParams.useMix, basement: D.useMix.basement };
    const column = { id: 'site', name: 'Site', result: BuiltForm.compute(colParams) };
    if (ownServices) column.result.quantities.siteConnections = column.result.quantities.siteHydroServices = 0;
    const siteArea = column.result.quantities.siteArea;
    const cy = courtyardOf(s, placed, column.result.quantities);
    if (cy) {
      Object.assign(column.result.quantities, cy.reduced, { courtyardHardArea: cy.hard, courtyardSoftArea: cy.soft });
      if (column.result.site) column.result.site.working = [...(column.result.site.working || []), ...cy.working];
    }
    const secondFloor = Math.min(...buildings.map((b) => { const up = b.result.floors.filter((f) => f.type !== 'basement'); return up[1] ? up[1].z0 : Infinity; }));
    const lane = laneOf(s, placed, column.result.quantities, Number.isFinite(secondFloor) ? secondFloor : 3);
    if (lane) {
      Object.assign(column.result.quantities, lane.reduced, { laneCoverArea: lane.area });
      if (column.result.site) column.result.site.working = [...(column.result.site.working || []), ...lane.working];
      const sf = column.result.surfaces;
      sf.push({ id: sf.length, tag: 'laneCover', label: lane.name, area: lane.area, formula: lane.working[0], geom: { kind: 'h', z: lane.z, rects: [lane.rect] } });
    }
    const sep = separation(s, placed, separationRules(), sharedWalls);
    const lotKey = (b) => { const P = b.result.params; return [b.x, b.y, P.site.frontage, P.site.depth].map((v) => (+v).toFixed(3)).join(','); };
    const lots = [];
    for (const b of buildings) {
      const k = lotKey(b), fp = b.result.quantities.footprint || 0, ex = lots.find((l) => l.key === k);
      if (ex) { ex.footprint += fp; ex.buildings.push(b.id); ex.building = ex.buildings.join(' + '); ex.coverage = ex.area > EPS ? ex.footprint / ex.area : 0; continue; }
      const P = b.result.params, A = P.site.frontage * P.site.depth;
      lots.push({ key: k, building: b.id, buildings: [b.id], parcel: b.parcel, area: A, footprint: fp, coverage: A > EPS ? fp / A : 0 });
    }
    const warnings = checked.issues.map((i) => `Site: ${i.message}`), flags = [], assumptions = [];
    const siteBox = { x0: 0, x1: s.frontage, y0: 0, y1: s.depth };
    for (const pl of placed) {
      const out = pl.footprint.reduce((a, r) => a + rArea(r) - rArea({ x0: Math.max(r.x0, siteBox.x0), x1: Math.min(r.x1, siteBox.x1), y0: Math.max(r.y0, siteBox.y0), y1: Math.min(r.y1, siteBox.y1) }), 0);
      if (!s.outline && out > 0.01) warnings.push(`${pl.name} stands ${n2(out)} m² outside the site: move it, or make the site larger.`);
    }
    for (const b of buildings) {
      for (const f of b.result.flags) flags.push(`${b.name}: ${f}`);
      for (const w of b.result.warnings) warnings.push(`${b.name}: ${w}`);
      for (const a of b.result.assumptions) if (!assumptions.includes(a)) assumptions.push(a);
    }
    for (const f of column.result.flags) flags.push(`Site: ${f}`);
    for (const w of column.result.warnings) warnings.push(`Site: ${w}`);
    for (const a of column.result.assumptions) if (!assumptions.includes(a)) assumptions.push(a);
    flags.push(...sep.flags); warnings.push(...sep.warnings); assumptions.push(...sep.assumptions);
    if (lane) {
      warnings.push(...lane.warnings);
      assumptions.push(`${lane.name}: ${n2(lane.area)} m² of deck over the lane, a structure of its own; rate ⚑ (G20lc: placeholder, no source yet)`);
    }
    if (cy) {
      warnings.push(...cy.warnings);
      assumptions.push(`${cy.name}: ${n2(cy.area)} m² of ${cy.surface} landscape, rates ⚑ (G20${cy.surface === 'hard' ? 'ch' : 'cs'}: placeholder, no source yet)`);
    }
    for (const w of sharedWalls) {
      const A = buildings.find((b) => b.id === w.a), B = buildings.find((b) => b.id === w.b);
      if (w.townhouse) { flags.push(`${A.name} and ${B.name}: one townhouse row in two parts, a 2 h firewall between them so each part is its own building for Part 9 (OBC Div A 1.3.3.4; building area 600 m² or less, Div A 1.3.3.3). Priced as a block firewall, half in each.`); continue; }
      const nA = A.result.quantities.suiteCount || 0, nB = B.result.quantities.suiteCount || 0;
      if ([nA, nB].some((n) => n > 4 && n <= 6)) flags.push(`${A.name} and ${B.name} are a semi pair of ${nA} and ${nB} units: not as of right (a fiveplex or sixplex must be detached, By-law 569-2013 600.60.20; a semi-detached houseplex is at most four units a half, Chapter 800). A minor variance or a rezoning.`);
      if (!(w.parcels[0] && w.parcels[1] && w.parcels[0] !== w.parcels[1])) flags.push(`${A.name} and ${B.name} are on one lot: with no property line between them the code does not require the firewall. Priced with it (two buildings); without it the pair is one building, its building area both halves together (which can tip a large pair into Part 3): enter it as one wider building to compare.`);
    }
    return {
      site: { frontage: s.frontage, depth: s.depth, outline: s.outline, parcels: s.parcels, belowGrade: { ...s.belowGrade, levels }, sides: colParams.sides, separation: s.separation },
      buildings, column, placed, separation: sep.pairs, spatial, sharedWalls, lots, courtyard: cy, coveredLane: lane,
      quantities: sumQuantities([...buildings.map((b) => b.result), column.result], siteArea),
      flags, warnings, assumptions,
      inputIssues: [...checked.issues.map((x) => ({ ...x, message: `Site: ${x.message}` })),
        ...[...buildings, column].flatMap((b) => b.result.inputIssues.map((x) => ({ ...x, building: b.id, message: `${b.name}: ${x.message}` })))],
      result: null,
    };
  }

  function siteSchedule(colScheds, garageSched, rates = {}, crews = Infinity) {
    const ph = (sc, id) => sc.phases.find((x) => x.id === id) || { months: 0, low: 0, high: 0 };
    const up = (sc, k) => ['belowGrade', 'structure', 'tail'].reduce((a, id) => a + ph(sc, id)[k], 0);
    const held = (sc, k) => ['belowGrade', 'structure'].reduce((a, id) => a + ph(sc, id)[k], 0);
    const stagger = (k) => {
      const free = Array(Math.max(1, Math.min(crews, colScheds.length))).fill(0);
      return colScheds.map((c) => {
        const i = free.indexOf(Math.min(...free)), off = free[i];
        free[i] = off + held(c.schedule, k);
        return { c, off, end: off + up(c.schedule, k) };
      });
    };
    const last = (list) => list.reduce((a, x) => (!a || x.end > a.end ? x : a), null);
    const first = colScheds[0].schedule, start = ph(first, 'start'), g = garageSched ? ph(garageSched, 'belowGrade') : null;
    const sv = stagger('months'), Lx = last(sv), L = Lx.c, endLo = last(stagger('low')).end, endHi = last(stagger('high')).end;
    const staggered = sv.some((x) => x.off > 0);
    const r1 = (x) => Math.round(x * 100) / 100;
    const phases = [{ ...start },
      ...(g && g.months > 0 ? [{ id: 'garage', name: 'Shared garage below grade (the Site column): shoring, excavation, foundations, walls and slabs', months: g.months, low: g.low, high: g.high, working: g.working }] : []),
      { id: 'buildings', name: staggered ? `The buildings, ${crews} at a time below grade and in structure: the last to finish is ${L.name}` : `The buildings in parallel: the longest is ${L.name}`,
        months: Lx.end, low: endLo, high: endHi,
        working: sv.map((x) => `${x.c.name} ${staggered ? `from month ${r1(x.off)}, ` : ''}${r1(up(x.c.schedule, 'months'))}`).join('; ') + ' months (below grade of its own, structure, after top-out)' +
          (staggered ? `; ${crews} building${crews > 1 ? 's' : ''} at a time below grade and in structure (placeholder ⚑)` : '') }];
    const sum = (k) => phases.reduce((a, x) => a + x[k], 0);
    const myDur = rates['schedule.duration'], myStart = rates['schedule.monthsToStart'];
    const duration = myDur != null ? myDur : sum('months'), durationLow = myDur != null ? myDur : sum('low'), durationHigh = myDur != null ? myDur : sum('high');
    const monthsToStart = myStart != null ? myStart : first.monthsToStart, startLow = myStart != null ? myStart : first.monthsToStartLow, startHigh = myStart != null ? myStart : first.monthsToStartHigh;
    const k = myDur != null && sum('months') > 0 ? myDur / sum('months') : 1;
    const unk = (sc) => (sc.durationStatus === 'yours' && sc.duration > 0 ? sc.worked / sc.duration : 1);
    const shift = (sc, d, name) => (sc.activities || []).filter((a) => a.id !== 'start')
      .map((a) => ({ ...a, name: name ? `${name}: ${a.name}` : a.name, start: (a.start * unk(sc) + d) * k, end: (a.end * unk(sc) + d) * k, months: a.months * unk(sc) * k }));
    const st0 = (sc) => ph(sc, 'start').months;
    const gm = g && g.months > 0 ? g.months : 0;
    const activities = [{ ...(first.activities || []).find((a) => a.id === 'start'), start: 0, end: start.months * k, months: start.months * k },
      ...(gm ? shift(garageSched, start.months - st0(garageSched), 'Shared garage').filter((a) => a.phase === 'belowGrade') : []),
      ...shift(L.schedule, start.months + gm + Lx.off - st0(L.schedule), colScheds.length > 1 ? L.name : null)];
    const milestones = (L.schedule.milestones || []).map((m) => ({ ...m, month: (m.month * unk(L.schedule) + start.months + gm + Lx.off - st0(L.schedule)) * k }));
    const buildingStarts = sv.map((x) => ({ id: x.c.id, name: x.c.name, start: (start.months + gm + x.off) * k, end: (start.months + gm + x.end) * k }));
    return { ...first, site: true, overlap: null, phases, activities, milestones, buildingStarts, crews: staggered ? crews : null, worked: sum('months'), duration, durationLow, durationHigh, durationStatus: myDur != null ? 'yours' : first.durationStatus,
      monthsToStart, monthsToStartLow: startLow, monthsToStartHigh: startHigh,
      toMidpoint: monthsToStart + duration / 2, toMidpointLow: startLow + durationLow / 2, toMidpointHigh: startHigh + durationHigh / 2 };
  }

  function cost(siteResult, opts, Costing) {
    if (!siteResult.column && siteResult.buildings.length === 1) {
      const c = Costing.compute(siteResult.buildings[0].result, opts);
      return { ...c, columns: [{ id: siteResult.buildings[0].id, name: siteResult.buildings[0].name, cost: c }] };
    }
    const own0 = inputs().checkRates(opts.rates || {});
    opts = { ...opts, rates: own0.rates };
    const S = opts.rateSet && opts.rateSet.schedule;
    const cols = [...siteResult.buildings.map((b) => ({ id: b.id, name: b.name, result: b.result })), { id: 'site', name: 'Site', result: siteResult.column.result }];
    const own = cols.map((c) => ({ ...c, schedule: S ? Costing.schedule(c.result, S, opts.rates || {}, opts.preconstruction || null) : null }));
    const garage = siteResult.column.result.quantities.storeysBelow > 0 ? own[own.length - 1].schedule : null;
    const sched = S ? siteSchedule(own.filter((c) => c.id !== 'site'), garage, opts.rates || {}, S.site && S.site.crews ? S.site.crews.value : Infinity) : null;
    const bq = siteResult.buildings.map((b) => b.result);
    const siteSize = {
      gea: cols.reduce((a, c) => a + (c.result.quantities.gea || 0), 0),
      storeysAbove: Math.max(0, ...bq.map((r) => r.quantities.storeysAbove || 0)),
      obcPart: bq.every((r) => r.quantities.obcPart === 9) ? 9 : 3,
      structure: bq.every((r) => ['woodFrame', 'massTimber'].includes(r.params.structure && r.params.structure.aboveGrade))
        ? (bq.every((r) => r.params.structure.aboveGrade === 'massTimber') ? 'massTimber' : 'woodFrame') : 'concrete',
      suiteCount: bq.reduce((a, r) => a + (r.quantities.suiteCount || 0), 0),
      buildings: bq.length,
    };
    const costs = cols.map((c) => ({ id: c.id, name: c.name, cost: Costing.compute(c.result, { ...opts, schedule: sched,
      divisionOneMode: c.id === 'site' ? { shared: siteSize } : 'perBuilding' }) }));
    const range = Costing.combineRange(costs.map((c) => c.cost));
    const addBy = (list, key) => {
      const m = new Map();
      for (const c of costs) for (const x of c.cost[list]) {
        const k = x[key], row = m.get(k) || { [key]: k, name: x.name, ...(x.mf != null ? { mf: x.mf } : {}), ...(x.unit != null ? { unit: x.unit } : {}), cost: 0, qty: 0, by: {} };
        row.cost += x.cost || 0; row.qty += x.qty || 0; row.by[c.id] = (row.by[c.id] || 0) + (x.cost || 0);
        m.set(k, row);
      }
      return [...m.values()];
    };
    const addAmounts = (list) => {
      const m = new Map();
      for (const c of costs) for (const x of c.cost[list] || []) {
        const row = m.get(x.id) || { id: x.id, name: x.name, ...(x.kind ? { kind: x.kind } : {}), ...(x.pct != null ? { pct: x.pct } : {}), amount: 0, low: 0, high: 0 };
        row.amount += x.amount || 0; row.low += x.low ?? x.amount ?? 0; row.high += x.high ?? x.amount ?? 0;
        for (const k of ['running', 'runningLow', 'runningHigh']) if (x[k] != null) row[k] = (row[k] || 0) + x[k];
        m.set(x.id, row);
      }
      return [...m.values()];
    };
    const siteLadder = (rows) => {
      const gc = rows.find((x) => x.id === 'gc'), tr = rows.find((x) => x.id === 'trades');
      if (gc && costs.some((c) => c.cost.divisionOneInUse)) Object.assign(gc, { itemised: true, pct: tr && tr.amount ? gc.amount / tr.amount : null,
        name: 'General conditions (Div 01), itemised: one team for the site, and each building’s own items' });
      return rows;
    };
    const costByStatus = {};
    for (const c of costs) for (const [k, v] of Object.entries(c.cost.costByStatus || {})) costByStatus[k] = (costByStatus[k] || 0) + v;
    const packages = addBy('packages', 'id');
    const sps = costs.map((c) => c.cost.spend).filter(Boolean);
    let spend = null;
    if (sps.length === costs.length && sps.length) {
      const grand = range.grandTotal;
      let cum = 0;
      const months = sps[0].months.map((M, i) => {
        const byGroup = {};
        for (const sp of sps) for (const [g, a] of Object.entries(sp.months[i].byGroup)) byGroup[g] = (byGroup[g] || 0) + a;
        const s = sps.reduce((a, sp) => a + sp.months[i].spend, 0);
        cum += s;
        return { month: M.month, from: M.from, to: M.to, trade: sps.reduce((a, sp) => a + sp.months[i].trade, 0), spend: s, cumulative: cum, pct: grand ? cum / grand : 0, byGroup };
      });
      const groups = sps[0].groups.map((g) => ({ ...g, trade: sps.reduce((a, sp) => a + (sp.groups.find((x) => x.id === g.id) || {}).trade || 0, 0),
        amount: sps.reduce((a, sp) => a + ((sp.groups.find((x) => x.id === g.id) || {}).amount || 0), 0), elements: [...new Set(sps.flatMap((sp) => (sp.groups.find((x) => x.id === g.id) || {}).elements || []))] }));
      const milestones = sps[0].milestones.map((m) => { const c = sps.reduce((a, sp) => a + sp.milestones.find((x) => x.id === m.id).cumulative, 0); return { ...m, cumulative: c, pct: grand ? c / grand : 0 }; });
      spend = { ...sps[0], total: grand, tradeTotal: costs.reduce((a, c) => a + c.cost.total, 0), addOnFactor: null, groups, months, milestones };
    }
    return { columns: costs, inputIssues: own0.issues, schedule: sched, spend, ...range, total: costs.reduce((a, c) => a + c.cost.total, 0),
      packages, packageTotal: packages.reduce((a, x) => a + x.cost, 0), elements: addBy('elements', 'code'),
      subtotals: siteLadder(addAmounts('subtotals')), oncosts: addAmounts('oncosts'), costByStatus };
  }

  function forProforma(siteResult) {
    if (!siteResult.column) return siteResult.buildings[0].result;
    const types = new Map(), abc = {};
    for (const b of siteResult.buildings) for (const t of (b.result.suites && b.result.suites.types) || []) {
      if (!(t.count > 0)) continue;
      const st = (((b.result.params || {}).suites || {}).suiteTypes || []).find((y) => y.id === t.id);
      const x = types.get(t.id) || { id: t.id, name: t.name, count: 0, totalArea: 0, bedrooms: st && st.rooms ? st.rooms.bedroom : undefined };
      x.count += t.count; x.totalArea += t.count * t.area; x.sizes = (x.sizes || 0) + t.count * ((st && st.area) || t.area); types.set(t.id, x);
    }
    const abu = {};
    for (const r of [...siteResult.buildings.map((b) => b.result), siteResult.column.result])
      for (const [into, from] of [[abc, r.areasByCategory], [abu, r.areasByUse]])
        for (const [c, a] of Object.entries(from || {})) {
          const t = into[c] || (into[c] = { gross: 0, net: 0, saleable: 0 });
          for (const k of Object.keys(t)) t[k] += a[k] || 0;
        }
    const A = siteResult.buildings[0].result;
    const byParcel = new Map(), deferredIds = new Set();
    for (const b of siteResult.buildings) {
      const k = b.parcel || '(the site)', p = byParcel.get(k) || { units: 0, deferred: 0 }, n = b.result.quantities.suiteCount || 0;
      if ((b.kind === 'garden' || b.kind === 'laneway') && n === 1 && !p.deferred) { p.deferred = 1; deferredIds.add(b.id); } else p.units += n;
      byParcel.set(k, p);
    }
    const dcGroups = siteResult.buildings.map((b) => {
      const st = ((b.result.params || {}).suites || {}).suiteTypes || [];
      return { id: b.id, name: b.name || b.id, kind: b.kind, deferred: deferredIds.has(b.id), units: b.result.quantities.suiteCount || 0, cls: (b.result.params && b.result.params.dc && b.result.params.dc.class) || null,
        types: ((b.result.suites && b.result.suites.types) || []).filter((t) => t.count > 0).map((t) => {
          const s = st.find((y) => y.id === t.id);
          return { id: t.id, name: t.name, count: t.count, bedrooms: s && s.rooms ? s.rooms.bedroom : undefined, size: (s && s.area) || t.area, den: !!(s && s.rooms && s.rooms.den) };
        }) };
    });
    let homes = 0, below = 0;
    for (const b of siteResult.buildings) for (const f of b.result.floors || []) for (const u of f.uses) if (u.use === 'residential') { homes += u.area; if (f.type === 'basement') below += u.area; }
    return { site: true, homesBelowGrade: homes > 0 ? below / homes : 0, courtyard: siteResult.courtyard || null, quantities: siteResult.quantities, areasByCategory: abc, areasByUse: abu, dcGroups,
      parcelUnits: [...byParcel].map(([id, p]) => ({ id, units: p.units, ...(p.deferred ? { deferred: p.deferred } : {}) })),
      suites: { types: [...types.values()].map(({ sizes, ...x }) => ({ ...x, area: x.totalArea / x.count, size: sizes / x.count })), count: siteResult.quantities.suiteCount || 0 },
      params: { ...A.params, site: siteResult.column.result.params.site } };
  }

  function halves(params, BuiltForm = engine()) {
    const D = BuiltForm.DEFAULTS;
    const left = BuiltForm.merge(params, { setbacks: { right: 0 }, sides: { right: 'party' } });
    const sb = { ...D.setbacks, ...(left.setbacks || {}) }, sd = { ...D.sides, ...(left.sides || {}) };
    const swap = (o) => { if (!o || typeof o !== 'object') return o; const r = { ...o }; const L = o.left, R = o.right; if ('left' in o || 'right' in o) { r.left = R; r.right = L; } return r; };
    const flip = (v) => (typeof v === 'string' ? v.replace(/Right$|Left$|^left$|^right$/, (m) => ({ Right: 'Left', Left: 'Right', left: 'right', right: 'left' }[m])) : v);
    const copy = clone(left);
    if (copy.site) delete copy.site.parcel;
    for (const k of ['neighbourHeight', 'beyondLotLine', 'bays', 'balconies', 'partyShare']) if (copy[k]) copy[k] = swap(copy[k]);
    if (Array.isArray(copy.stepbacks)) copy.stepbacks = copy.stepbacks.map(swap);
    if (copy.shape) copy.shape = { ...copy.shape, ...(copy.shape.corner ? { corner: flip(copy.shape.corner) } : {}), ...(copy.shape.side ? { side: flip(copy.shape.side) } : {}), ...((copy.shape.notches || []).length ? { notches: copy.shape.notches.map((r) => ({ ...r, side: flip(r.side) })) } : {}) };
    if (copy.porches) copy.porches = { ...copy.porches, ...(copy.porches.streetAlign ? { streetAlign: flip(copy.porches.streetAlign) } : {}), ...(copy.porches.rearAlign ? { rearAlign: flip(copy.porches.rearAlign) } : {}) };
    copy.setbacks = { ...sb, left: 0, right: sb.left };
    copy.sides = { ...sd, left: 'party', right: sd.left };
    if (left.building && left.building.width > 0) { left.building = { ...left.building, side: 'right' }; copy.building = { ...copy.building, side: 'left' }; }
    return { left, right: copy };
  }

  const onLot = (params, frontage, depth) => {
    const c = clone(params);
    c.site = { ...(c.site || {}), frontage, depth };
    delete c.site.parcel;
    return c;
  };

  function pairSite(params, split, parcel, demolition, BuiltForm = engine()) {
    const bg = params.belowGrade || {}, h = halves(params, BuiltForm);
    const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
    const site = {
      frontage: +(split.left.frontage + split.right.frontage).toFixed(2), depth: split.depth, eastEnd: false, separation: {},
      parcel: parcel || null, demolition: demolition ?? null, fromPick: true,
      pairOrigin: { setback: has(params.setbacks, 'right') ? params.setbacks.right : undefined, side: has(params.sides, 'right') ? params.sides.right : undefined,
        buildingSide: params.building && has(params.building, 'side') ? params.building.side : undefined },
      belowGrade: { extent: bg.extent || 'building', shoringOffset: bg.shoringOffset ?? 0.6, levels: null },
      buildings: [{ id: 'A', name: 'Building A', x: 0, y: 0, kind: 'principal', parcel: split.left.id, params: onLot(h.left, split.left.frontage, split.depth) },
        { id: 'B', name: 'Building B', x: split.left.frontage, y: 0, kind: 'principal', parcel: split.right.id, params: onLot(h.right, split.right.frontage, split.depth) }],
      cur: 0,
    };
    return toPlacement(site, BuiltForm, 'parcels');
  }

  function unpair(state) {
    const p = clone(placedParams(state, 0)), o = state.pairOrigin || {};
    const put = (obj, k, v) => { if (!obj) return; if (v === undefined) delete obj[k]; else obj[k] = v; };
    put(p.setbacks, 'right', o.setback);
    put(p.sides, 'right', o.side);
    if (p.building) put(p.building, 'side', o.buildingSide);
    if (p.site) delete p.site.parcel;
    return p;
  }

  function withPick(state, pick, params, BuiltForm = engine()) {
    const s = state ? clone(state) : null;
    const demo = (p) => (p && p.demolition != null ? { area: p.demolition } : null);
    if (!pick) {
      if (!s) return { site: null };
      s.parcel = null; s.demolition = null; s.fromPick = false;
      return { site: s };
    }
    const pickedPair = s && s.fromPick && s.buildings.length === 2;
    if (pick.split) {
      const sp = pick.split;
      if (pickedPair && String(s.buildings[0].parcel) === String(sp.left.id) && String(s.buildings[1].parcel) === String(sp.right.id)) {
        const t = toPlacement(s, BuiltForm, 'all'), L = sp.left.frontage, F = +(L + sp.right.frontage).toFixed(2);
        s.buildings = [relot(t.buildings[0], t, { x0: 0, x1: L, y0: 0, y1: sp.depth }), relot(t.buildings[1], t, { x0: L, x1: F, y0: 0, y1: sp.depth })];
        Object.assign(s, { frontage: +(sp.left.frontage + sp.right.frontage).toFixed(2), depth: sp.depth, parcel: pick.parcel || null, demolition: demo(pick) });
        return { site: s };
      }
      if (s && !pickedPair) throw new Error('A site you built has its own buildings: take the parcels as one lot.');
      const pair = pairSite(pickedPair ? unpair(s) : params, sp, pick.parcel, demo(pick), BuiltForm);
      return { site: pair };
    }
    if (pickedPair) return { site: null, one: unpair(s) };
    if (!s) return { site: null };
    Object.assign(s, { frontage: pick.frontage, depth: pick.depth, parcel: pick.parcel || null, demolition: demo(pick), fromPick: false });
    return { site: s };
  }

  function plan(siteResult) {
    const one = !siteResult.column, rectRing = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
    const boxOf = (rs) => (rs.length ? { x0: Math.min(...rs.map((r) => r.x0)), x1: Math.max(...rs.map((r) => r.x1)), y0: Math.min(...rs.map((r) => r.y0)), y1: Math.max(...rs.map((r) => r.y1)) } : null);
    const ref = one ? siteResult.buildings[0].result : siteResult.column.result;
    const F = one ? ref.params.site.frontage : siteResult.site.frontage, D = one ? ref.params.site.depth : siteResult.site.depth;
    const pc = ref.params.site.parcel;
    const outline = (ref.belowGrade && ref.belowGrade.site) || (pc && Array.isArray(pc.outline) && pc.outline.length >= 3 ? pc.outline : null) || rectRing({ x0: 0, x1: F, y0: 0, y1: D });
    const parcels = pc && Array.isArray(pc.parts) && pc.parts.length > 1 ? pc.parts : [];
    const garage = !one && ref.belowGrade && ref.belowGrade.garage ? ref.belowGrade.garage : one && ref.belowGrade && ref.belowGrade.garage ? ref.belowGrade.garage : null;
    const buildings = siteResult.buildings.map((b, i) => {
      const P = b.result.params, lot = { x0: b.x, x1: b.x + P.site.frontage, y0: b.y, y1: b.y + P.site.depth };
      const above = b.result.floors.filter((f) => f.type !== 'basement');
      const footprint = (above[0] ? above[0].rects : []).map((r) => shift(r, b.x, b.y));
      const upper = above.slice(1).flatMap((f) => f.rects.map((r) => shift(r, b.x, b.y)));
      const box = boxOf(footprint);
      const cx = box ? (box.x0 + box.x1) / 2 : 0, cy = box ? (box.y0 + box.y1) / 2 : 0;
      const yards = box ? [
        { side: 'front', from: [cx, lot.y0], to: [cx, box.y0], value: box.y0 - lot.y0 },
        { side: 'rear', from: [cx, box.y1], to: [cx, lot.y1], value: lot.y1 - box.y1 },
        { side: 'left', from: [lot.x0, cy], to: [box.x0, cy], value: box.x0 - lot.x0 },
        { side: 'right', from: [box.x1, cy], to: [lot.x1, cy], value: lot.x1 - box.x1 }] : [];
      const ownLot = !one && Math.abs(lot.x0) + Math.abs(lot.y0) + Math.abs(lot.x1 - F) + Math.abs(lot.y1 - D) > 1e-6;
      return { id: b.id, name: b.name, kind: b.kind, index: i, lot, ownLot, footprint, upper, box, yards, height: b.result.quantities.height };
    });
    const crosses = (y, box) => { const [a, c] = [y.from, y.to]; const lo = [Math.min(a[0], c[0]), Math.min(a[1], c[1])], hi = [Math.max(a[0], c[0]), Math.max(a[1], c[1])];
      return lo[0] < box.x1 - EPS && hi[0] > box.x0 + EPS && lo[1] < box.y1 - EPS && hi[1] > box.y0 + EPS; };
    for (const b of buildings) for (const y of b.yards) y.through = buildings.filter((o) => o !== b && o.box && crosses(y, o.box)).map((o) => o.id);
    const separation = (siteResult.separation || []).filter((x) => !x.shared && x.from).map((x) => ({ a: x.a, b: x.b, kind: x.kind, from: x.from, to: x.to, distance: x.distance, required: x.required, ok: x.ok, overlap: x.overlap }));
    const cy = siteResult.courtyard;
    return { frontage: F, depth: D, outline, parcels, garage, courtyard: cy && cy.rect ? { name: cy.name, surface: cy.surface, rect: cy.rect, area: cy.area } : null,
      coveredLane: siteResult.coveredLane ? { name: siteResult.coveredLane.name, rect: siteResult.coveredLane.rect, area: siteResult.coveredLane.area, z: siteResult.coveredLane.z } : null, buildings, separation, shared: (siteResult.sharedWalls || []).map((w) => {
      const A = buildings.find((b) => b.id === w.a).box, B = buildings.find((b) => b.id === w.b).box;
      return { a: w.a, b: w.b, from: [w.line, Math.max(A.y0, B.y0)], to: [w.line, Math.min(A.y1, B.y1)] }; }) };
  }

  function snaps(siteResult, i) {
    const pl = plan(siteResult), b = pl.buildings[i];
    if (!b || !b.box) return { x: [], y: [] };
    const L = b.lot, B = b.box, w = B.x1 - B.x0, d = B.y1 - B.y0, F = pl.frontage, D = pl.depth;
    const r = siteResult.buildings[i].result, typ = r.bylaw ? r.bylaw.typical : null, tname = r.bylaw ? r.bylaw.name : '';
    const x = [], y = [];
    const vx = (at, y0, y1) => [[at, y0], [at, y1]], hy = (at, x0, x1) => [[x0, at], [x1, at]];
    const add = (list, value, kind, label, guide) => { if (Number.isFinite(value)) list.push({ value, kind, label, guide }); };
    add(x, L.x0, 'lot', 'left lot line', vx(L.x0, L.y0, L.y1));
    add(x, L.x1 - w, 'lot', 'right lot line', vx(L.x1, L.y0, L.y1));
    add(y, L.y0, 'lot', 'front lot line', hy(L.y0, L.x0, L.x1));
    add(y, L.y1 - d, 'lot', 'rear lot line', hy(L.y1, L.x0, L.x1));
    if (typ) {
      const yd = (v) => `${n2(v)} m`;
      if (typ.left > 0) add(x, L.x0 + typ.left, 'yard', `left yard ${yd(typ.left)} (typical, ${tname})`, vx(L.x0 + typ.left, L.y0, L.y1));
      if (typ.right > 0) add(x, L.x1 - typ.right - w, 'yard', `right yard ${yd(typ.right)} (typical, ${tname})`, vx(L.x1 - typ.right, L.y0, L.y1));
      if (typ.front > 0) add(y, L.y0 + typ.front, 'yard', `front yard ${yd(typ.front)} (typical, ${tname})`, hy(L.y0 + typ.front, L.x0, L.x1));
      if (typ.rear > 0) add(y, L.y1 - typ.rear - d, 'yard', `rear yard ${yd(typ.rear)} (typical, ${tname})`, hy(L.y1 - typ.rear, L.x0, L.x1));
    }
    for (const o of pl.buildings) {
      if (o.index === i || !o.box) continue;
      const O = o.box;
      const row = (siteResult.separation || []).find((s) => (s.a === b.id && s.b === o.id) || (s.a === o.id && s.b === b.id));
      const req = row ? row.required : null, by = `${o.name}`;
      if (req != null && req > 0) {
        const t = `${n2(req)} m from ${by} (required)`;
        add(x, O.x1 + req, 'separation', t, vx(O.x1 + req, 0, D));
        add(x, O.x0 - req - w, 'separation', t, vx(O.x0 - req, 0, D));
        add(y, O.y1 + req, 'separation', t, hy(O.y1 + req, 0, F));
        add(y, O.y0 - req - d, 'separation', t, hy(O.y0 - req, 0, F));
      }
      add(x, O.x0, 'align', `left face in line with ${by}`, vx(O.x0, 0, D));
      add(x, O.x1 - w, 'align', `right face in line with ${by}`, vx(O.x1, 0, D));
      add(y, O.y0, 'align', `front face in line with ${by}`, hy(O.y0, 0, F));
      add(y, O.y1 - d, 'align', `rear face in line with ${by}`, hy(O.y1, 0, F));
    }
    return { box: B, x, y };
  }
  function snapTo(targets, dx, dy, tol) {
    const near = (list, at) => list.reduce((best, c) => { const e = Math.abs(c.value - at); return e <= tol && (!best || e < best.e) ? { ...c, e } : best; }, null);
    const sx = near(targets.x, targets.box.x0 + dx), sy = near(targets.y, targets.box.y0 + dy);
    return { dx: sx ? sx.value - targets.box.x0 : dx, dy: sy ? sy.value - targets.box.y0 : dy, x: sx, y: sy };
  }

  return { DEFAULTS: clone(DEFAULTS), KINDS, plan, snaps, snapTo, fromParams, normalize, compute, cost, forProforma, siteSchedule, sumQuantities, halves, pairSite, unpair, withPick, toPlacement, placedParams, relot, lotOf, addHalf };
})();

if (typeof module !== 'undefined') module.exports = BFSite;
