
const BFProjections = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { diffList, edgeRect, intervalsMinus, rArea, rInter, rDiff, faceLine, facePt, offs, seg, outward, ringArea, ringBbox, ringOf, plateAreaOf, clipConvex, diffConvex, ringsArea, edgeLine, edgeNormal, lineIn, segLine, inRing, distToRing, FACE_N, FACE_T } = inNode ? require('../plan.js') : BFPlan;
  const { EPS, n2, overPlate, onPartyLine } = inNode ? require('./common.js') : BFCommon;
  const { insideStrip } = inNode ? require('./roofs.js') : BFRoofs;

  function bayCovers(ctx, fl, below, above, base) {
    const { add, bay } = ctx;
    for (const b of fl.bays) {
      const g = { kind: 'h', rects: [b.box] };
      const continuesBelow = below && below.bays.some((x) => x.key === b.key);
      const continuesAbove = above && above.bays.some((x) => x.key === b.key);
      if (!continuesBelow && fl.storey > 1) {
        const overBelow = below ? overPlate(b.box, below.rects) / rArea(b.box) : 0;
        const a = bay.area * (1 - overBelow);
        if (a > EPS) add({ ...base, face: b.face, tag: 'soffit', sub: 'bay', area: a,
          formula: `bay ${n2(bay.area)}` + (overBelow ? ` × (1 − ${n2(overBelow)} over ${below.label})` : ''),
          geom: { ...g, z: fl.z0 } });
      }
      if (!continuesAbove) {
        const underAbove = above ? overPlate(b.box, above.rects) / rArea(b.box) : 0;
        const a = bay.area * (1 - underAbove);
        if (a > EPS) add({ ...base, face: b.face, tag: 'roof', sub: 'bay', area: a,
          formula: `bay ${n2(bay.area)}` + (underAbove ? ` × (1 − ${n2(underAbove)} under ${above.label})` : ''),
          geom: { ...g, z: fl.z1 } });
      }
    }
  }

  function balconies(ctx, fl, below, above, base, tally) {
    const { p, add } = ctx;
    const B = p.balconies;
    for (const b of fl.balconies) {
      if (b.poly) {
        const bb = { ...base, face: b.face, corner: b.corner }, [p0, q0, q1, p1] = b.poly, c = b.poly.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
        const F = `(${n2(b.w)} + ${n2(b.front)}) ÷ 2 × ${n2(b.d)}`;
        add({ ...bb, tag: 'balcony', sub: 'projecting', over: 'open', area: b.area, formula: `${F} cantilevered on a cut corner`, geom: { kind: 'h', z: fl.z0, rects: [], polys: [b.poly] } });
        add({ ...bb, tag: 'balconySoffit', sub: 'projecting underside', area: b.area, formula: `underside of corner balcony ${F} (projection)`,
          geom: { kind: 'h', z: fl.z0 - 0.2, rects: [], polys: [b.poly] } });
        const side = (a, q) => seg(a, q, outward(a, q, c)), len = b.edgeLen + b.divider;
        const splay = (a, q) => Math.hypot(a[0] - q[0], a[1] - q[1]) > b.d + 1e-6;
        const segs = [side(q0, q1), ...(splay(p0, q0) ? [side(p0, q0)] : []), ...(splay(p1, q1) || b.divider ? [side(q1, p1)] : [])]
          .filter((s) => Math.hypot(s.x1 - s.x0, s.y1 - s.y0) > EPS);
        add({ ...bb, tag: 'balconyGuard', sub: 'projecting', length: len, area: len * B.guardHeight,
          formula: `${n2(b.front)} front${b.ends ? ` + ${b.ends} end${b.ends > 1 ? 's' : ''} × ${n2(b.d)} × √2` : ''}${b.divider ? ` + ${n2(b.divider)} divider (as guard)` : ''}`,
          geom: { kind: 'segs', z0: fl.z0, z1: fl.z0 + B.guardHeight, segs } });
        tally.thermalBreak += b.w;
        continue;
      }
      const a = b.w * b.d, nf = FACE_N[b.face], t = FACE_T[b.face];
      const p0 = facePt(b.er, b.face, b.center - b.w / 2), p1 = facePt(b.er, b.face, b.center + b.w / 2);
      const gz = { z0: fl.z0, z1: fl.z0 + B.guardHeight };
      const bb = { ...base, face: b.face };
      if (b.type === 'juliette') {
        const q0 = offs(p0, nf, 0.05), q1 = offs(p1, nf, 0.05);
        add({ ...bb, tag: 'balconyGuard', sub: 'juliette', length: b.w, area: b.w * B.guardHeight, formula: `${n2(b.w)} across the door opening (Juliette, no platform)`,
          geom: { kind: 'segs', ...gz, segs: [seg(q0, q1, nf)] } });
      } else if (b.type === 'projecting') {
        add({ ...bb, tag: 'balcony', sub: 'projecting', over: 'open', area: a, depth: b.d, ...(b.gallery ? { gallery: true } : {}),
          formula: `${n2(b.w)} × ${n2(b.d)} ${b.gallery ? 'open gallery' : 'cantilevered'}`, geom: { kind: 'h', z: fl.z0, rects: [b.box] } });
        add({ ...bb, tag: 'balconySoffit', sub: 'projecting underside', area: a,
          formula: `underside of balcony ${n2(b.w)} × ${n2(b.d)} (projection)`, geom: { kind: 'h', z: fl.z0 - 0.2, rects: [b.box] } });
        const q0 = offs(p0, nf, b.d), q1 = offs(p1, nf, b.d), len = b.guard || b.w + 2 * b.d;
        add({ ...bb, tag: 'balconyGuard', sub: 'projecting', length: len, area: len * B.guardHeight, formula: b.guard ? `${n2(b.guard)} m of railing as measured` : `${n2(b.w)} + 2 × ${n2(b.d)}`,
          geom: { kind: 'segs', ...gz, segs: [seg(q0, q1, nf), seg(p0, q0, [-t[0], -t[1]]), seg(p1, q1, t)] } });
        tally.thermalBreak += b.w;
      } else {
        const stacked = below && below.balconies.some((x) => x.key === b.key && x.type === 'recessed');
        const over = !below ? 'grade' : stacked ? 'balcony' : 'interior';
        add({ ...bb, tag: 'balcony', sub: 'recessed', over, area: a, depth: b.d,
          formula: `${n2(b.w)} × ${n2(b.d)} recessed, over ` +
            (over === 'interior' ? `enclosed ${below.label} (waterproofed deck)` : over === 'balcony' ? 'the balcony below' : 'grade'),
          geom: { kind: 'h', z: fl.z0, rects: [b.box] } });
        const stackedAbove = above && above.balconies.some((x) => x.key === b.key && x.type === 'recessed');
        const underLiving = above && !stackedAbove && overPlate(b.box, above.rects) >= rArea(b.box) - EPS;
        add({ ...bb, tag: underLiving ? 'soffit' : 'balconySoffit', sub: 'recess ceiling', area: a,
          formula: `ceiling of recessed balcony ${n2(b.w)} × ${n2(b.d)}, ` +
            (underLiving ? `under ${above.label} (insulated envelope)` : stackedAbove ? `under the balcony above (projection)` : 'under the roof slab (projection)'),
          geom: { kind: 'h', z: fl.z1, rects: [b.box] } });
        add({ ...bb, tag: 'balconyGuard', sub: 'recessed', length: b.w, area: b.w * B.guardHeight, formula: `${n2(b.w)} across the opening`,
          geom: { kind: 'segs', ...gz, segs: [seg(p0, p1, nf)] } });
      }
    }
  }

  function overhangs(ctx, fl, above, base) {
    const { p, add } = ctx;
    if (above && (fl.cut || above.cut) && !(fl.ring && !fl.cut)) return cutOverhangs(ctx, fl, above, base);
    const overhangs = above ? diffList(above.rects, fl.rects) : [];
    const drop = p.heights.soffitEdge;
    for (const o of overhangs) {
      add({ ...base, floor: above.label, tag: 'soffit', area: rArea(o), overhang: fl.type !== 'basement',
        formula: `${n2(o.x1 - o.x0)} × ${n2(o.y1 - o.y0)} overhang`, geom: { kind: 'h', z: fl.z1 - drop, rects: [o] } });
    }
    if (overhangs.length) for (const e of above.edges) {
      const against = onPartyLine(p, e.face, e.coord)
        && ((p.neighbourHeight || {})[e.face] == null || p.neighbourHeight[e.face] >= fl.z1 - EPS);
      if (against) continue;
      const along = e.face === 'street' || e.face === 'rear';
      const under = fl.rects.map((x) => rInter(insideStrip(e), x)).filter((x) => x && rArea(x) > EPS).map((x) => (along ? [x.x0, x.x1] : [x.y0, x.y1]));
      for (const [a0, a1] of intervalsMinus(e.a, e.b, under)) {
        const len = a1 - a0;
        if (len < 0.011) continue;
        add({ ...base, floor: above.label, face: e.face, tag: 'soffitEdge', length: len, area: len * drop,
          formula: `${n2(len)} m of soffit edge × ${n2(drop)} deep`,
          geom: { kind: 'wall', ...faceLine(edgeRect(e.face, e.coord, a0, a1), e.face), z0: fl.z1 - drop, z1: fl.z1 } });
      }
    }
  }

  function cutOverhangs(ctx, fl, above, base) {
    const { p, add } = ctx, drop = p.heights.soffitEdge;
    const polys = diffConvex(ringOf(above), ringOf(fl)), area = ringsArea(polys);
    if (!(area > 1e-6)) return;
    add({ ...base, floor: above.label, tag: 'soffit', area, overhang: fl.type !== 'basement',
      formula: `${n2(plateAreaOf(above))} of ${above.label} − ${n2(plateAreaOf(above) - area)} over ${fl.label} (cut corners)`, geom: { kind: 'h', z: fl.z1 - drop, rects: [], polys } });
    for (const e of above.edges) {
      if (onPartyLine(p, e.face, e.coord) && !e.cut && ((p.neighbourHeight || {})[e.face] == null || p.neighbourHeight[e.face] >= fl.z1 - EPS)) continue;
      const l = edgeLine(e), n = edgeNormal(e), on = lineIn(l, n, -1e-6, ringOf(fl));
      for (const [t0, t1] of intervalsMinus(0, 1, on ? [on] : [])) {
        const len = (t1 - t0) * e.len;
        if (len < 0.011) continue;
        add({ ...base, floor: above.label, face: e.face, tag: 'soffitEdge', length: len, area: len * drop, formula: `${n2(len)} m of soffit edge × ${n2(drop)} deep`,
          geom: { kind: 'wall', ...segLine(l, t0, t1), n, z0: fl.z1 - drop, z1: fl.z1 } });
      }
    }
  }

  function porches({ p, stack, add }) {
    const PO = p.porches || {};
    const g1 = stack.find((f) => f.type !== 'basement' && f.storey === 1);
    let porchCanopyAssumed = false;
    if (g1) for (const face of ['street', 'rear']) {
      const w = +PO[`${face}Width`] || 0, d = +PO[`${face}Depth`] || 0;
      if (!(w > EPS) || !(d > EPS)) continue;
      const r = g1.rect, align = PO[`${face}Align`] || 'centre', W = Math.min(w, r.x1 - r.x0);
      const x0 = align === 'left' ? r.x0 : align === 'right' ? r.x1 - W : (r.x0 + r.x1 - W) / 2, x1 = x0 + W;
      const st = face === 'street', wallY = st ? r.y0 : r.y1, outY = st ? r.y0 - d : r.y1 + d, out = st ? -1 : 1;
      const box = { x0, x1, y0: Math.min(wallY, outY), y1: Math.max(wallY, outY) };
      const bays = g1.bays.filter((b) => b.face === face).map((b) => b.box);
      let rects = [box];
      for (const b of bays) rects = rects.flatMap((q) => rDiff(q, b));
      const area = rects.reduce((a, q) => a + rArea(q), 0), cut = W * d - area;
      const h = g1.z0;
      const base = { floor: g1.label, floorType: g1.type, face, porch: face };
      add({ ...base, tag: 'porch', area,
        formula: `${n2(W)} × ${n2(d)}${cut > EPS ? ` − ${n2(cut)} under the bay` : ''}, ${n2(h)} m above grade`,
        geom: { kind: 'h', z: h, rects } });
      const riser = p.core.stairRiser || 0.185, risers = h > EPS ? Math.ceil(h / riser - 1e-9) : 0;
      const sw = Math.min(+PO.stairWidth || 0.914, W), run = +PO.tread || 0.28;
      const sx0 = align === 'left' ? x0 : align === 'right' ? x1 - sw : (x0 + x1 - sw) / 2, sx1 = sx0 + sw;
      if (risers > 0) {
        const rh = h / risers, steps = [];
        for (let k = 1; k < risers; k++) {
          const ya = outY + out * (k - 1) * run, yb = outY + out * k * run;
          steps.push({ rect: { x0: sx0, x1: sx1, y0: Math.min(ya, yb), y1: Math.max(ya, yb) }, z: h - k * rh, edge: ya });
        }
        add({ ...base, tag: 'porchStair', risers, area: sw * run * (risers - 1),
          formula: `${n2(h)} m ÷ ${riser} m a riser, rounded up = ${risers} risers, ${n2(sw)} m wide`,
          geom: { kind: 'steps', steps, rise: rh, bottom: outY + out * (risers - 1) * run, x0: sx0, x1: sx1 } });
      }
      if (h > 0.6 + EPS) {
        const gh = +PO.guardHeight || 0.9, segs = [], nOut = [0, out];
        const outer = risers > 0 ? [[x0, sx0], [sx1, x1]] : [[x0, x1]];
        for (const [a, b] of outer) if (b - a > EPS) segs.push(seg([a, outY], [b, outY], nOut));
        for (const [xe, nx] of [[x0, -1], [x1, 1]]) {
          let parts = [[Math.min(wallY, outY), Math.max(wallY, outY)]];
          for (const b of bays) if (b.x0 < xe - EPS && b.x1 > xe + EPS)
            parts = parts.flatMap(([a, c]) => [[a, Math.min(c, b.y0)], [Math.max(a, b.y1), c]]).filter(([a, c]) => c - a > EPS);
          for (const [a, c] of parts) segs.push(seg([xe, a], [xe, c], [nx, 0]));
        }
        const len = segs.reduce((a, q) => a + Math.hypot(q.x1 - q.x0, q.y1 - q.y0), 0);
        if (len > EPS) add({ ...base, tag: 'porchGuard', length: len, area: len * gh,
          formula: `open edges ${n2(W)} + 2 × ${n2(d)}${risers > 0 ? ` − ${n2(sw)} at the steps` : ''}${Math.abs(len - (W + 2 * d - (risers > 0 ? sw : 0))) > EPS ? ', less where it meets the bay' : ''}`,
          geom: { kind: 'segs', z0: h, z1: h + gh, segs } });
      }
      if (PO.canopy) {
        porchCanopyAssumed = true;
        add({ ...base, tag: 'canopy', area, formula: `over the porch, ${n2(area)} m² (taken as the deck's size)`,
          geom: { kind: 'h', z: g1.z1 - 0.25, rects } });
      }
    }
    return porchCanopyAssumed;
  }

  function homeStairs({ p, stack, add, warnings }) {
    const rows = (p.egress && p.egress.homeStairs) || [];
    const g1 = stack.find((f) => f.type !== 'basement' && f.storey === 1);
    if (!rows.length || !g1) return;
    const riser = p.core.stairRiser || 0.185, level = (k) => (k === 'grade' ? 0 : (stack.find((f) => f.label === k) || {}).z0);
    rows.forEach((r, i) => {
      const a = level(r.from), b = level(r.to), out = r.place === 'outside';
      if (a == null || b == null || Math.abs(a - b) < EPS) {
        warnings.push(`Home stairs row ${i + 1} (${r.from ?? 'no level'} to ${r.to ?? 'no level'}) does not join two levels of this building; it is left out.`);
        return;
      }
      const lo = Math.min(a, b), h = Math.abs(a - b), n = r.risers || Math.ceil(h / riser - 1e-9), rh = h / n, run = out ? 0.28 : 0.255;
      const width = +r.width || 0.914, across = r.dir === 'left' || r.dir === 'right', d = r.dir === 'front' || r.dir === 'left' ? -1 : 1, drawn = r.x != null && r.y != null;
      const names = [r.from, r.to].map((k) => (k === 'grade' ? 'grade' : k)), fl = stack.find((f) => f.label === (r.from === 'grade' ? r.to : r.from));
      for (let c = 0; c < (r.count ?? 1); c++) {
        let geom = null;
        if (drawn) {
          const x0 = (across ? g1.rect.y0 + r.y : g1.rect.x0 + r.x) + c * width, foot = across ? g1.rect.x0 + r.x : g1.rect.y0 + r.y, top = foot + d * (n - 1) * run, steps = [];
          for (let k = 1; k < n; k++) {
            const ya = top - d * (k - 1) * run, yb = top - d * k * run;
            const lo1 = Math.min(ya, yb), hi1 = Math.max(ya, yb), x1 = x0 + width;
            steps.push({ rect: across ? { x0: lo1, x1: hi1, y0: x0, y1: x1 } : { x0, x1, y0: lo1, y1: hi1 }, z: lo + h - k * rh, edge: ya });
          }
          geom = { kind: 'steps', steps, rise: rh, bottom: foot, z0: lo, x0, x1: x0 + width, ...(across ? { axis: 'x' } : {}), ...(out && r.landing ? { landing: r.landing } : {}) };
        }
        add({ floor: fl.label, floorType: fl.type, tag: out ? 'porchStair' : 'homeStair', risers: n, area: width * run * (n - 1),
          formula: r.risers ? `${names[0]} to ${names[1]}: ${n} risers as entered, ${n2(width)} m wide`
            : `${names[0]} to ${names[1]}: ${n2(h)} m ÷ ${riser} m a riser, rounded up = ${n} risers, ${n2(width)} m wide`, geom });
      }
    });
  }

  const PAST = 3.5, DROP = 3;
  const insideOf = (fl, x, y) => (fl.cut || fl.ring ? inRing(ringOf(fl), x, y) : fl.rects.some((r) => x > r.x0 - EPS && x < r.x1 + EPS && y > r.y0 - EPS && y < r.y1 + EPS));
  const awayFrom = (fl, x, y) => (fl.cut || fl.ring ? distToRing(ringOf(fl), x, y)
    : Math.min(...fl.rects.map((r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1)))));
  function posts({ p, stack, tall }) {
    const out = [], grid = p.foundation.columnGrid;
    stack.forEach((fl, i) => {
      const up = stack[i + 1];
      if (!up || fl.type === 'basement') return;
      const size = tall && tall.storeys[fl.label] ? tall.storeys[fl.label].size : p.structure.aboveColumnSize;
      const line = (a, b) => {
        const L = b - a - size, n = Math.max(1, Math.ceil(L / grid - 1e-9));
        return L > EPS ? Array.from({ length: n + 1 }, (_, k) => a + size / 2 + L * k / n) : [(a + b) / 2];
      };
      const mine = [];
      for (const r of up.cut || up.ring ? [ringBbox(ringOf(up))] : up.rects) for (const y of line(r.y0, r.y1)) for (const x of line(r.x0, r.x1)) {
        if (!insideOf(up, x, y) || insideOf(fl, x, y) || awayFrom(fl, x, y) < PAST - EPS) continue;
        if (mine.some((q) => Math.hypot(q.x - x, q.y - y) < grid * 0.4)) continue;
        let k = i - 1;
        while (k >= 0 && stack[k].type !== 'basement' && !insideOf(stack[k], x, y)) k--;
        const lands = k >= 0 && stack[k].type !== 'basement';
        if (i - k > DROP) continue;
        mine.push({ floor: up.label, x, y, size, z0: lands ? stack[k].z1 : 0, z1: fl.z1 - p.heights.soffitEdge });
      }
      out.push(...mine);
    });
    return out;
  }

  function drawnColumns({ p, stack }) {
    return (p.structure.openColumns || []).flatMap((r) => {
      const on = stack.find((fl) => fl.label === r.floor), z0 = on && on.type !== 'basement' ? on.z0 : 0;
      return (r.at || []).map(([x, y]) => {
        const over = stack.find((fl) => fl.z0 > z0 + EPS && insideOf(fl, x, y));
        return { x: +x, y: +y, ...(r.round ? { size: +r.round, round: true } : { width: +r.width, depth: +r.depth }), z0, z1: over ? over.z0 : z0 + +r.height };
      });
    });
  }

  return { bayCovers, balconies, overhangs, porches, homeStairs, posts, drawnColumns };
})();

if (typeof module !== 'undefined') module.exports = BFProjections;
