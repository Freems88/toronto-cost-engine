
const BFSiteWorks = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringArea, ringEdges, ringClipRect, disjoint, ringAreaIn, segOutside, diffList, bandSplit, clipConvex, plateAreaOf, rArea, rGrow } = inNode ? require('../plan.js') : BFPlan;
  const Parcel = inNode ? require('../parcel.js') : (typeof BFParcel !== 'undefined' ? BFParcel : null);
  const { EPS, n2, REACH } = inNode ? require('./common.js') : BFCommon;
  const STREET_DATA = typeof module !== 'undefined' && typeof require === 'function'
    ? require('../../data/regions/toronto-streets.js')
    : (typeof STREETS_TORONTO !== 'undefined' ? STREETS_TORONTO : null);
  const streetMemo = new Map();
  function streetsFor(rings, box) {
    let sum = rings.length;
    for (const r of rings) for (const [x, y] of r) sum += x * 1.37 + y * 2.11;
    const key = `${box.x0},${box.x1},${box.y0},${box.y1},${sum.toFixed(4)}`;
    if (streetMemo.has(key)) return streetMemo.get(key);
    const out = Parcel.streetBands(rings, box, STREET_DATA);
    if (streetMemo.size > 8) streetMemo.delete(streetMemo.keys().next().value);
    streetMemo.set(key, out);
    return out;
  }
  function lotStreets(p) {
    const PC = p.site.parcel;
    if (!STREET_DATA || !Parcel || !PC || !Array.isArray(PC.outline) || PC.outline.length < 3 || !Array.isArray(PC.context) || !PC.context.length) return null;
    const F = p.site.frontage;
    const st = streetsFor([PC.outline, ...PC.context.filter((r) => Array.isArray(r) && r.length >= 3)], { x0: -REACH, x1: F + REACH, y0: -REACH, y1: p.site.depth + REACH });
    if (!st) return null;
    const dist = (g, x, y) => { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - g.a[0]) * dx + (y - g.a[1]) * dy) / L2)); return Math.hypot(g.a[0] + t * dx - x, g.a[1] + t * dy - y); };
    const front = st.segments.filter((g) => g.kind === 'street' && g.b[0] - g.a[0] > 0.9 * Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) && dist(g, F / 2, 0) < 1.5)
      .sort((g, h) => dist(g, F / 2, 0) - dist(h, F / 2, 0))[0];
    return { ...st, front: front ? { row: front.row, pavement: front.pavement, boulevard: front.boulevard } : null,
      status: 'placeholder', source: 'Pavement by right-of-way width, data/regions/toronto-streets.js (DRAFT ⚑)' };
  }

  function measure({ p, ground, aboveSite, siteRing, siteFrom, SL }) {
    const SW = p.siteWorks || {}, siteLot = { x0: 0, x1: p.site.frontage, y0: 0, y1: p.site.depth };
    const groundRects = ground ? ground.rects : aboveSite.flatMap((b) => b.rects);
    const siteArea = siteRing ? ringArea(siteRing) : p.site.frontage * p.site.depth;
    const cutG = ground && ground.cut ? ground : null;
    const fpInSite = !siteRing ? 0 : cutG ? Math.abs(ringArea(clipConvex(siteRing, cutG.ring))) : ringAreaIn(siteRing, groundRects);
    const siteOpen = siteRing ? [] : diffList([siteLot], groundRects);
    const openA = siteRing ? Math.max(0, siteArea - fpInSite) : siteOpen.reduce((a, r) => a + rArea(r), 0) + (cutG ? rArea(cutG.rect) - plateAreaOf(cutG) : 0);
    const hardA = openA * (SW.hardscapeShare || 0), driveA = openA * (SW.driveShare || 0), softA = Math.max(0, openA - hardA - driveA);
    let sitePaved = [], sitePlanted = siteOpen, siteRings = null;
    const pavedA = Math.min(openA, hardA + driveA);
    if (siteRing) {
      const pieces = (d) => diffList(disjoint(groundRects.map((r) => rGrow(r, d))), groundRects).map((x) => ringClipRect(siteRing, x)).filter((q) => q.length >= 3);
      const bandA = (d) => pieces(d).reduce((a, q) => a + Math.abs(ringArea(q)), 0);
      let hi = 0;
      if (ground && pavedA > EPS) {
        let lo = 0; hi = Math.max(p.site.frontage, p.site.depth, ...siteRing.flat().map(Math.abs));
        for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (bandA(mid) < pavedA) lo = mid; else hi = mid; }
      }
      siteRings = { site: siteRing, paved: ground && pavedA > EPS ? pieces(hi) : [] };
    } else if (ground && pavedA > EPS) {
      const bandA = (d) => bandSplit(siteOpen, ground.rects, d).near.reduce((a, x) => a + rArea(x), 0);
      let lo = 0, hi = Math.max(p.site.frontage, p.site.depth);
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (bandA(mid) < pavedA) lo = mid; else hi = mid; }
      ({ near: sitePaved, far: sitePlanted } = bandSplit(siteOpen, ground.rects, hi));
    }
    const fenceDrawn = SW.fenceLength != null && SW.fenceLength !== '' ? Math.max(0, +SW.fenceLength || 0) : null;
    const fenceL = fenceDrawn != null ? fenceDrawn : siteRing ? ringEdges(siteRing).filter((e) => e.face !== 'street').reduce((a, e) => a + segOutside(e.a, e.b, groundRects), 0) : siteOpen.reduce((a, r) => a + (r.x0 < EPS ? r.y1 - r.y0 : 0) + (r.x1 > p.site.frontage - EPS ? r.y1 - r.y0 : 0)
      + (r.y1 > p.site.depth - EPS ? r.x1 - r.x0 : 0), 0);
    const streets = lotStreets(p);
    const measuredBlvd = SW.boulevardMeasured !== false && streets && streets.front ? streets.front : null;
    const blvdDepth = measuredBlvd ? measuredBlvd.boulevard : (SW.boulevardDepth || 0);
    const boulevardA = p.site.frontage * blvdDepth;
    const streetTrees = SW.streetTreeSpacing > 0 ? Math.floor(p.site.frontage / SW.streetTreeSpacing + 1e-9) : 0;
    const demolitionA = Math.max(0, Number(p.demolition && p.demolition.area) || 0);
    const siteShared = !!SL.shared;
    const siteWorking = [
      siteRing ? `Open site = site outline ${n2(siteArea)} (${siteFrom === 'parcel' ? 'the picked parcel' : siteFrom === 'outline' ? 'as entered' : 'the lot'}) − ground floor ${n2(fpInSite)} = ${n2(openA)} m²`
        : `Open site = lot ${n2(p.site.frontage * p.site.depth)} − ground floor ${n2(ground ? plateAreaOf(ground) : 0)} = ${n2(openA)} m²`,
      `Hardscape ${Math.round((SW.hardscapeShare || 0) * 100)}% = ${n2(hardA)} m²; drive and parking ${Math.round((SW.driveShare || 0) * 100)}% = ${n2(driveA)} m²; softscape the rest = ${n2(softA)} m² (placeholder shares)`,
      fenceDrawn != null ? `Fencing as entered = ${n2(fenceL)} m` : `Fencing along the open site's side and rear ${siteRing ? 'sides of the site outline' : 'lot lines'} = ${n2(fenceL)} m`,
      `Boulevard = ${n2(p.site.frontage)} m frontage × ${n2(blvdDepth)} m${measuredBlvd ? ` (measured in front: right-of-way ${n2(measuredBlvd.row)} m − ${n2(measuredBlvd.pavement)} m pavement (placeholder ⚑), ÷ 2)` : ''} = ${n2(boulevardA)} m²; street trees ⌊${n2(p.site.frontage)} ÷ ${n2(SW.streetTreeSpacing || 0)}⌋ = ${streetTrees}`,
      `Demolition: existing floor area entered = ${n2(demolitionA)} m² (above-grade floors; any basement is in the rate${demolitionA > 0 ? '' : '; 0 = nothing to demolish'})`,
    ];
    return { siteLot, groundRects, siteArea, fpInSite, siteOpen, openA, hardA, driveA, softA, sitePaved, sitePlanted, siteRings, fenceL, streets, measuredBlvd, boulevardA, streetTrees, demolitionA, siteShared, siteWorking };
  }

  return { measure };
})();

if (typeof module !== 'undefined') module.exports = BFSiteWorks;
