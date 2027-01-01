
const BFWalls = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { rArea, rInter, ringOf, lineIn, faceLine, segLine, facePt, offs, seg, planSegments, windowLayout, FACE_N, FACE_T } = inNode ? require('../plan.js') : BFPlan;
  const { useInfo, useGlazing } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2, r3, onPartyLine, storeysOf } = inNode ? require('./common.js') : BFCommon;

  function glazingRatio(p, face, type) {
    if (type === 'basement') return 0;
    if (type === 'commercial') return face === 'street' ? p.glazing.storefront : face === 'rear' ? p.glazing.rear : p.glazing.side;
    return face === 'street' ? p.glazing.street : face === 'rear' ? p.glazing.rear : p.glazing.side;
  }

  function spatialSeparation(p) {
    const spatial = [];
    const SSP = p.spatialSeparation || {}, OB = SSP.openings;
    const tableFor = (fl) => fl.uses.map((u) => (OB.tableOf || {})[u.use]).find(Boolean) || 'D';
    const builtAs = (table, pct) => (OB.construction ? OB.construction(table, pct) : null) || { frr: 0, ncConstruction: false, ncCladding: false };
    function spatialCap(fl, e, L, hasBays, asked, asDrawn) {
      const streetChecked = e.face === 'street' && (p.beyondLotLine || {}).street != null;
      if (!OB || (e.face === 'street' && !streetChecked) || fl.type === 'basement' || !(L > EPS)) return null;
      const lot = e.face === 'left' ? { x0: 0, x1: e.coord, y0: e.a, y1: e.b }
        : e.face === 'right' ? { x0: e.coord, x1: p.site.frontage, y0: e.a, y1: e.b }
          : e.face === 'street' ? { x0: e.a, x1: e.b, y0: 0, y1: e.coord }
            : { x0: e.a, x1: e.b, y0: e.coord, y1: p.site.depth };
      if (fl.rects.some((x) => rInter(lot, x))) return null;
      const toLot = e.face === 'left' ? e.coord : e.face === 'right' ? p.site.frontage - e.coord : e.face === 'street' ? e.coord : p.site.depth - e.coord;
      const ld = Math.max(0, toLot + ((p.beyondLotLine || {})[e.face] || 0) - (hasBays ? p.bays.projection : 0));
      const area = L * fl.h;
      const table = tableFor(fl);
      const al = OB.allowed(table, ld, area);
      const limit = al.pct * area;
      const over = asked > limit + EPS, factor = over && !asDrawn ? limit / asked : 1;
      const rec = { floor: fl.label, face: e.face, ld, area, table: al.table, ldCol: al.ldCol, areaRow: al.areaRow,
        allowed: al.pct, asked: asked / area, factor, ...(over && asDrawn ? { asDrawn: true } : {}), ...builtAs(table, al.pct) };
      spatial.push(rec);
      return rec;
    }
    return { spatial, OB, tableFor, builtAs, spatialCap };
  }

  function floorWalls(ctx, fl, base, spatialSep) {
    const { p, surfaces, add, bay, shareOf } = ctx;
    const B = p.balconies;
    const { spatial, OB, tableFor, builtAs, spatialCap } = spatialSep;
    const useSegs = fl.uses.filter((u) => u.frontage > EPS).map((u) => ({ use: u.use, len: u.frontage, g: useGlazing(p, u.use) }));
    const sliceSegs = (from, to) => {
      const out = []; let at = 0;
      for (const sg of useSegs) {
        const a = Math.max(at, from), b = Math.min(at + sg.len, to);
        if (b - a > EPS) out.push({ ...sg, len: b - a });
        at += sg.len;
      }
      return out;
    };
    let streetAt = 0;
    if (fl.type !== 'basement') for (const r of (p.wall && p.wall.extra) || []) {
      if (!(+r.length > 0) || !storeysOf(r.floors).has(fl.storey)) continue;
      add({ ...base, face: 'rear', tag: 'wall', exposure: 'exposed', sub: 'beyond the outline', area: r.length * fl.h, formula: `${n2(r.length)} m of wall beyond the outline, as measured × ${n2(fl.h)}`, geom: null });
    }

    const own = fl.ownWall ?? 1, around = own !== 1 ? p.belowGrade.wallLength / own : 0;
    const ownNote = own < 1 ? 'of garage wall is this building\'s' : 'round the garage\'s outline: the wall as drawn';
    for (const [ei, e] of fl.edges.entries()) {
      if (fl.ring && !fl.taper && !fl.cut) {
        const zg = Math.min(fl.z1, Math.max(fl.z0, 0)), hb = zg - fl.z0, ha = fl.z1 - zg;
        const geom = { kind: 'wall', x0: e.a[0], y0: e.a[1], x1: e.b[0], y1: e.b[1], z0: fl.z0, z1: fl.z1, holes: [], n: e.n };
        if (hb > EPS) add({ ...base, face: e.face, tag: 'belowGradeWall', exposure: 'below-grade', area: e.len * hb * own,
          formula: `${n2(e.len)} × ${n2(hb)}` + (own !== 1 ? ` × ${r3(own)} (${n2(p.belowGrade.wallLength)} ${own < 1 ? 'of' : 'm, against'} ${n2(around)} m ${ownNote})` : '') + (ha > EPS ? ' (below grade)' : ''), geom: { ...geom, z1: zg } });
        if (ha > EPS) add({ ...base, face: e.face, tag: 'wall', exposure: 'exposed', sub: 'basement above grade', area: e.len * ha * own,
          formula: `${n2(e.len)} × ${n2(ha)}${own !== 1 ? ` × ${r3(own)}` : ''} (basement wall above grade; no windows modelled)`, geom: { ...geom, z0: zg } });
        continue;
      }
      const face = e.face, er = e.r;
      const L = e.len;
      const fBays = fl.bays.filter((b) => b.edge === ei);
      const fRec = fl.balconies.filter((b) => b.edge === ei && b.type === 'recessed');
      const line = e.line || faceLine(er, face);
      const recGroups = [];
      for (const b of fRec) {
        const gr = recGroups.find((x) => Math.abs(x.w - b.w) < EPS && Math.abs(x.d - b.d) < EPS);
        if (gr) gr.list.push(b); else recGroups.push({ w: b.w, d: b.d, list: [b] });
      }
      const recLen = fRec.reduce((a, b) => a + b.w, 0);
      const plainLen = L - fBays.length * p.bays.width - recLen;
      const bayNote = (fBays.length ? ` − ${fBays.length} bays × ${n2(p.bays.width)}` : '') +
        recGroups.map((gr) => ` − ${gr.list.length} recesses × ${n2(gr.w)}`).join('');
      const holes = fRec.map((b) => ({ a: facePt(er, face, b.center - b.w / 2), b: facePt(er, face, b.center + b.w / 2) }));
      const geom = { kind: 'wall', ...line, z0: fl.z0, z1: fl.z1, holes, ...(e.cut ? { n: e.n } : {}) };

      if (fl.type === 'basement') {
        const zg = Math.min(fl.z1, Math.max(fl.z0, 0)), hb = zg - fl.z0, ha = fl.z1 - zg;
        const bShare = onPartyLine(p, face, e.coord) ? shareOf(face) : 1;
        if (hb > EPS) add({ ...base, face, tag: 'belowGradeWall', exposure: 'below-grade', area: L * hb * bShare,
          formula: `${n2(L)} × ${n2(hb)}` + (ha > EPS ? ' (below grade)' : '') + (bShare < 1 ? ` × ${r3(bShare)} (shared with the other half of the pair)` : ''), geom: { ...geom, z1: zg } });
        const nhB = onPartyLine(p, face, e.coord) ? (p.neighbourHeight[face] == null ? Infinity : p.neighbourHeight[face]) : -Infinity;
        const pa = Math.max(0, Math.min(fl.z1, nhB) - zg), xa = ha - pa;
        if (pa > EPS) add({ ...base, face, tag: 'partyWall', exposure: 'party', area: L * pa * bShare, ...(bShare < 1 ? { paired: true } : {}), ...(p.structure.partyWallsAs === 'block' ? { foundation: true } : {}),
          formula: `${n2(L)} × ${n2(pa)} (basement wall above grade on the party line: the ground floor is ${n2(Math.max(0, +p.heights.groundAboveGrade || 0))} m up)` +
            (bShare < 1 ? ` × ${r3(bShare)} (the shared wall of a pair: half in each building)` : ''), geom: { ...geom, z0: zg, z1: zg + pa } });
        if (xa > EPS) add({ ...base, face, tag: 'wall', exposure: 'exposed', sub: 'basement above grade', area: L * xa,
          formula: `${n2(L)} × ${n2(xa)} (basement wall above grade: the ground floor is ${n2(Math.max(0, +p.heights.groundAboveGrade || 0))} m up; no windows modelled)`,
          geom: { ...geom, z0: zg + pa } });
        continue;
      }
      if (e.meets) {
        if (face === 'street') streetAt += L;
        if (e.meets === 'own') add({ ...base, face, tag: 'partyWall', exposure: 'party', area: L * fl.h, formula: `${n2(L)} × ${n2(fl.h)} (a blank wall against the building beside it)`, geom });
        continue;
      }
      const drawn = (p.glazing.faces || []).filter((x) => (!x.face || x.face === (e.outer ? face : 'court')) && (x.floors == null || x.floors === '' || storeysOf(x.floors).has(fl.storey))).pop();
      if (onPartyLine(p, face, e.coord)) {
        const nh = p.neighbourHeight[face] == null ? Infinity : p.neighbourHeight[face];
        const partyH = Math.max(0, Math.min(fl.z1, nh) - fl.z0);
        const expH = fl.h - partyH;
        const share = shareOf(face);
        if (partyH > EPS) add({ ...base, face, tag: 'partyWall', exposure: 'party', area: L * partyH * share, ...(share < 1 ? { paired: true } : {}),
          formula: `${n2(L)} × ${n2(partyH)}` + (partyH < fl.h ? ` (up to neighbour at ${n2(nh)} m)` : '') +
            (share < 1 ? ` × ${r3(share)} (the shared wall of a pair: half in each building)` : ''),
          geom: { ...geom, z1: fl.z0 + partyH } });
        if (expH > EPS) {
          const g = drawn && drawn.drawn === true ? +drawn.share : 0, shown = { ...geom, z0: fl.z0 + partyH };
          const ll = OB ? { floor: fl.label, face, ld: 0, area: L * expH, table: (OB.tables[tableFor(fl)] || {}).name, allowed: 0, asked: g,
            factor: 1, lotLine: true, ...(g > 0 ? { asDrawn: true } : {}), ...builtAs(tableFor(fl), 0) } : null;
          if (ll) spatial.push(ll);
          add({ ...base, face, tag: 'wall', exposure: 'lot-line', area: L * expH * (1 - g),
            formula: `${n2(L)} × ${n2(expH)}${g > 0 ? ` × (1 − ${r3(g)}) (above neighbour; lot line, windows as drawn)` : ' (above neighbour; lot line, no openings)'}`,
            geom: shown, ...(ll && ll.frr ? { rated: ll.frr } : {}), ...(ll && ll.ncCladding ? { ncClad: true } : {}) });
          if (g > 0) add({ ...base, face, tag: 'glazing', exposure: 'lot-line', area: L * expH * g, formula: `${n2(L)} × ${n2(expH)} × ${r3(g)} (above neighbour; as drawn)`, geom: shown, ratio: g });
        }
        continue;
      }
      const notchLL = !e.outer && p.shape && p.shape.type === 'L' && p.shape.notchOnLotLine;
      if (e.slant || notchLL) {
        const ll = OB ? { floor: fl.label, face, ld: 0, area: L * fl.h, table: (OB.tables[tableFor(fl)] || {}).name, allowed: 0, asked: 0,
          factor: 1, lotLine: true, ...builtAs(tableFor(fl), 0) } : null;
        if (ll) spatial.push(ll);
        add({ ...base, face, tag: 'wall', exposure: 'lot-line', area: L * fl.h,
          formula: `${n2(L)} × ${n2(fl.h)} (${notchLL ? 'notch wall on its lot line: no openings' : 'angled end wall on its lot line: no openings for now ⚑'})`,
          geom, ...(ll && ll.frr ? { rated: ll.frr } : {}), ...(ll && ll.ncCladding ? { ncClad: true } : {}) });
        continue;
      }
      const windowless = fl.uses.length > 0 && fl.uses.every((u) => useInfo(u.use).front === 'none');
      const segs = face === 'street' && e.outer
        ? sliceSegs(streetAt, streetAt + L)
        : [{ use: null, len: L, g: windowless ? 0 : glazingRatio(p, e.outer ? face : 'rear', fl.type) }];
      if (drawn) for (const sg of segs) sg.g = +drawn.share;
      if (face === 'street' && e.outer) streetAt += L;
      const k = L > EPS ? plainLen / L : 0;
      const ss = spatialCap(fl, e, L, fBays.length > 0,
        segs.reduce((a, sg) => a + sg.len * k * fl.h * sg.g, 0) +
        fBays.length * bay.wallLen * fl.h * p.bays.glazing + recLen * fl.h * B.glazing, !!(drawn && drawn.drawn === true));
      const ssF = ss ? ss.factor : 1;
      const capNote = (g0) => (ssF < 1 ? ` (${n2(g0)} capped, OBC ${n2(ss.ld)} m)` : '');
      const firstOfEdge = surfaces.length;
      let along = 0;
      for (const sg0 of segs) {
        const sg = { ...sg0, g: sg0.g * ssF };
        const gross = sg.len * k * fl.h;
        const what = sg.use
          ? `${useInfo(sg.use).label} frontage ${n2(sg.len)}` + (fBays.length ? ` × ${n2(k)} net of bays` : '')
          : `(${n2(L)}${bayNote})`;
        const sGeom = sg.use ? { ...geom, ...segLine(line, along / L, (along + sg.len) / L) } : geom;
        along += sg.len;
        const meta = { ...base, face, exposure: 'exposed', use: sg.use,
          storefront: !!sg.use && useInfo(sg.use).front === 'storefront' };
        add({ ...meta, tag: 'wall', area: gross * (1 - sg.g), formula: `${what} × ${n2(fl.h)} × (1 − ${r3(sg.g)})${capNote(sg0.g)}`, geom: sGeom });
        if (sg.g > 0) add({ ...meta, tag: 'glazing', area: gross * sg.g, formula: `${what} × ${n2(fl.h)} × ${r3(sg.g)}${capNote(sg0.g)}`, geom: sGeom, ratio: sg.g });
      }
      if (fBays.length) {
        const bGross = fBays.length * bay.wallLen * fl.h;
        const bg = p.bays.glazing * ssF;
        const bGeom = { kind: 'bays', face, bays: fBays.map((b) => b.box), shape: p.bays.shape, z0: fl.z0, z1: fl.z1 };
        add({ ...base, face, tag: 'wall', exposure: 'exposed', sub: 'bay', area: bGross * (1 - bg),
          formula: `${fBays.length} bays × ${n2(bay.wallLen)} × ${n2(fl.h)} × (1 − ${r3(bg)})`, geom: bGeom });
        add({ ...base, face, tag: 'glazing', exposure: 'exposed', sub: 'bay', area: bGross * bg,
          formula: `${fBays.length} bays × ${n2(bay.wallLen)} × ${n2(fl.h)} × ${r3(bg)}`, geom: bGeom, ratio: bg });
      }
      for (const { w, d, list } of recGroups) {
        const nf = FACE_N[face], t = FACE_T[face], h = fl.h, fRec = list;
        const ends = fRec.map((b) => [facePt(er, face, b.center - w / 2), facePt(er, face, b.center + w / 2)]);
        const backs = ends.map(([a, c]) => seg(offs(a, nf, -d), offs(c, nf, -d), nf));
        const rets = ends.flatMap(([a, c]) => [seg(a, offs(a, nf, -d), t), seg(c, offs(c, nf, -d), [-t[0], -t[1]])]);
        const g = B.glazing * ssF, backGross = fRec.length * w * h;
        const bm = { ...base, face, exposure: 'exposed', sub: 'recess' };
        const backGeom = { kind: 'segs', segs: backs, z0: fl.z0, z1: fl.z1 };
        add({ ...bm, tag: 'wall', area: backGross * (1 - g), formula: `${fRec.length} recess back walls × ${n2(w)} × ${n2(h)} × (1 − ${r3(g)})`, geom: backGeom });
        if (g > 0) add({ ...bm, tag: 'glazing', area: backGross * g, ratio: g, formula: `${fRec.length} recess back walls × ${n2(w)} × ${n2(h)} × ${r3(g)}`, geom: backGeom });
        add({ ...bm, sub: 'recess return', tag: 'wall', area: fRec.length * 2 * d * h,
          formula: `${fRec.length} recesses × 2 returns × ${n2(d)} × ${n2(h)}`, geom: { kind: 'segs', segs: rets, z0: fl.z0, z1: fl.z1 } });
      }
      if (ss && ss.frr) for (let i = firstOfEdge; i < surfaces.length; i++) if (surfaces[i].tag === 'wall') {
        surfaces[i].rated = ss.frr;
        if (ss.ncCladding) surfaces[i].ncClad = true;
      }
    }
  }

  function windows({ p, stack, surfaces }) {
    const storeyOf = Object.fromEntries(stack.map((f) => [f.label, f.storey]));
    const stackIdx = Object.fromEntries(stack.map((f, i) => [f.label, i]));
    const framed = p.glazing.system === 'windowWall' || p.glazing.system === 'curtainWall';
    function sillShare(s) {
      if (!framed || s.storefront) return 1;
      if (s.sub === 'recess') return 1;
      const g = s.geom, below = stack[stackIdx[s.floor] - 1];
      if (g.kind !== 'wall' || !below || below.type === 'basement') return 0;
      if (below.cut || g.n) { const on = lineIn(g, g.n || FACE_N[s.face], 1e-6, ringOf(below)); return on ? on[1] - on[0] : 0; }
      const t = 0.01, horiz = Math.abs(g.y0 - g.y1) < EPS, len = Math.hypot(g.x1 - g.x0, g.y1 - g.y0);
      const a0 = horiz ? Math.min(g.x0, g.x1) : Math.min(g.y0, g.y1), a1 = horiz ? Math.max(g.x0, g.x1) : Math.max(g.y0, g.y1);
      const strip = s.face === 'street' ? { x0: a0, x1: a1, y0: g.y0 - t, y1: g.y0 } : s.face === 'rear' ? { x0: a0, x1: a1, y0: g.y0, y1: g.y0 + t }
        : s.face === 'left' ? { x0: g.x0 - t, x1: g.x0, y0: a0, y1: a1 } : { x0: g.x0, x1: g.x0 + t, y0: a0, y1: a1 };
      const over = below.rects.reduce((a, x) => a + rArea(rInter(strip, x)), 0) / t;
      return len > EPS ? Math.min(1, over / len) : 0;
    }
    for (const s of surfaces) if (s.tag === 'glazing') {
      const stagger = p.glazing.pattern === 'staggered' && !s.storefront ? (storeyOf[s.floor] % 2 ? 1 : -1) : 0;
      const sill = sillShare(s);
      s.windows = planSegments(s, p.bays.shape).flatMap((seg, si) =>
        windowLayout(seg, s.geom.z0, s.geom.z1, s.ratio || 0, { windowWidth: p.glazing.windowWidth, stagger, ...(p.glazing.pattern === 'grouped' ? { group: p.glazing.groupSize, gap: p.glazing.groupGap } : {}) }).map((w) => ({ ...w, si, ...(sill < 1 ? { sill } : {}) })));
      const wall = surfaces.find((w) => w.tag === 'wall' && w.geom === s.geom);
      if (wall) wall.openings = s.windows;
    }
    const Wl = p.wall;
    const wallT = Wl.claddingZone + Wl.exteriorInsulation + Wl.structure + Wl.interiorFinish;
    const winOffset = { outie: Wl.claddingZone, inline: Wl.claddingZone + Wl.exteriorInsulation / 2, innie: Wl.claddingZone + Wl.exteriorInsulation }[Wl.windowPosition] ?? Wl.claddingZone + Wl.exteriorInsulation / 2;
    const extDepth = winOffset, intDepth = Math.max(0, wallT - winOffset - Wl.frameDepth);
    return { storeyOf, wallT, extDepth, intDepth };
  }

  function claddingMix(p, floors, surfaces) {
    const W = p.wall, rows = (Array.isArray(W.faces) ? W.faces : []).map((r) => ({ face: r.face || null,
      storeys: r.floors == null || r.floors === '' ? null : storeysOf(r.floors),
      share: r.share == null ? 1 : Math.min(1, Math.max(0, +r.share)), cladding: r.cladding, backup: r.backup || (r.cladding === 'perforated' ? 'none' : W.backup),
      between: r.between == null || r.between === '' ? null : Math.min(1, Math.max(0, +r.between)) }));
    const raised = surfaces.filter((s) => s.tag === 'wall' && s.sub === 'basement above grade');
    if (!rows.length && !(raised.length && W.backup !== 'icf')) return null;
    const storey = Object.fromEntries(floors.map((f) => [f.label, f.storey]));
    const partsOf = (s) => {
      const out = []; let left = 1;
      for (const r of rows) {
        if ((r.face && r.face !== s.face) || (r.storeys && (s.floorType === 'basement' || !r.storeys.has(storey[s.floor])))) continue;
        if (r.cladding === 'perforated' && s.tag === 'parapet') continue;
        const share = Math.min(left, r.share);
        if (share > EPS) out.push({ cladding: r.cladding, backup: r.backup, share, between: r.between });
        left -= share;
      }
      if (left > EPS) out.push({ cladding: W.cladding, backup: W.backup, share: left });
      return s.foundation ? out.map((x) => (x.backup === 'icf' ? x : { ...x, backup: 'none' })) : out;
    };
    for (const s of raised) if (partsOf(s).sort((a, b) => b.share - a.share)[0].backup !== 'icf') s.foundation = true;
    for (const s of surfaces) if (s.spandrel && rows.some((r) => r.between != null)) s.cladded = partsOf(s).reduce((a, x) => a + x.share * (x.between ?? s.cladded), 0);
    const mix = (test, measure = 'area', part = () => 1) => {
      const by = new Map(); let sum = 0;
      for (const s of surfaces) if (test(s)) for (const x of partsOf(s)) {
        const k = `${x.cladding}|${x.backup}`, m = by.get(k) || { cladding: x.cladding, backup: x.backup, amount: 0 };
        const amount = s[measure] * x.share * part(s);
        m.amount += amount; sum += amount; by.set(k, m);
      }
      return sum > 0 ? [...by.values()].map(({ amount, ...m }) => ({ ...m, share: amount / sum })) : null;
    };
    const wall = (s) => s.tag === 'wall';
    const out = { B2010: mix(wall, 'area', (s) => s.cladded), B2012: mix((s) => s.tag === 'parapet', 'length'),
      B2010r45: mix((s) => wall(s) && s.rated === 45), B2010r1: mix((s) => wall(s) && s.rated === 60), B2010r2: mix((s) => wall(s) && s.rated === 120),
      B2010n: mix((s) => wall(s) && s.ncClad, 'area', (s) => s.cladded) };
    if (rows.some((r) => r.cladding === 'kept')) Object.assign(out, { B2010s: mix(wall, 'area', (s) => 1 - s.cladded),
      B2020: mix((s) => s.tag === 'glazing' && !s.storefront), B2020s: mix((s) => s.tag === 'glazing' && s.storefront) });
    if (!rows.length) delete out.B2012;
    if (rows.length) for (const s of surfaces) if (wall(s) || s.tag === 'parapet') s.cladding = partsOf(s).sort((a, b) => b.share - a.share)[0].cladding;
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
  }

  return { spatialSeparation, floorWalls, windows, claddingMix };
})();

if (typeof module !== 'undefined') module.exports = BFWalls;
