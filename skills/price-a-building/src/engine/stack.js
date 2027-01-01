
const BFStack = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringArea, ringBbox, ringClean, ringEdges, ringInset, rectRing, taperPlate, cornersAt, cutPlate, inRing, distToRing, joinRings, ringPieces, ringRects, segPastRings, ringAreaIn, ringPerimeter, faceLine, bbox, diffList, plateEdges, edgeRect, rArea, rInter, rDiff } = inNode ? require('../plan.js') : BFPlan;
  const { mixFor, stairPopup } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2, walledAbove, onPartyLine, splitMeets, storeysOf } = inNode ? require('./common.js') : BFCommon;

  function p1Height(p, SL) {
    const H = p.heights, S = p.structure;
    if (!(p.floors.basement > 0)) return { h: +H.basement, driven: false, parts: [] };
    if (H.p1 != null && H.p1 !== '' && +H.p1 > 0) return { h: +H.p1, driven: false, entered: true, parts: [] };
    const parking = mixFor(p, { type: 'basement', label: 'B1', storey: 0 }).some((m) => m.use === 'parking');
    if (!parking) return { h: +H.basement, driven: false, parts: [] };
    const transfer = SL && SL.column ? (SL.above || []).some((b) => (b.transferArea || 0) > EPS)
      : walledAbove(S) && S.transferShare > 0;
    const top = transfer ? S.transferThickness : S.gradeSlabThickness;
    const slab = Math.max(0, top - S.basementSlabThickness), svc = Math.max(0, +H.p1Services || 0);
    return { h: +H.basement + slab + svc, driven: true, transfer, slab, svc, top,
      parts: [`a typical level ${n2(+H.basement)}`, `the ${transfer ? 'transfer zone' : 'slab at grade'} over it ${n2(top)} m deep, ${n2(slab)} more than a slab below grade`, `services under the slab at grade ${n2(svc)}`] };
  }

  function buildStack(p, SL) {
    const s = [];
    const f = p.floors;
    const P1 = p1Height(p, SL);
    const own = (label) => { const h = +((p.heights.byFloor || {})[label]); return h > 0 ? h : null; };
    const hB = (i) => own(`B${i}`) ?? (i === 1 ? P1.h : p.heights.basement);
    let z = f.basement > 0 ? Math.max(0, +p.heights.groundAboveGrade || 0) : 0;
    for (let i = f.basement; i >= 1; i--) { z -= hB(i); }
    for (let i = f.basement; i >= 1; i--) {
      s.push({ type: 'basement', label: `B${i}`, storey: 1 - i, z0: z, h: hB(i) });
      z += hB(i);
    }
    let storey = 1;
    const MT = mechTransfers(p), up = (st, base) => base + (MT.storeys.includes(st) ? MT.extra : 0);
    const tag = (st) => (MT.storeys.includes(st) ? { mechTransfer: true } : {});
    for (let i = 0; i < f.commercial; i++, storey++) {
      const h = own(`L${storey}`) ?? up(storey, p.heights.commercial);
      s.push({ type: 'commercial', label: `L${storey}`, storey, z0: z, h, ...tag(storey) });
      z += h;
    }
    const gf = +p.heights.groundFloor > 0 ? +p.heights.groundFloor : null;
    for (let i = 0; i < f.residential; i++, storey++) {
      const h = own(`L${storey}`) ?? up(storey, storey === 1 && gf ? gf : p.heights.residential);
      s.push({ type: 'residential', label: `L${storey}`, storey, z0: z, h, ...tag(storey) });
      z += h;
    }
    return s;
  }

  function mechTransfers(p) {
    const H = p.heights, S = (p.floors.commercial || 0) + (p.floors.residential || 0);
    const extra = Math.max(0, +H.mechTransferExtra || 0);
    if (!(extra > 0) || S <= 3 || p.townhouse) return { storeys: [], auto: [], entered: [], extra: 0 };
    const key = (o) => [o.x0, o.x1, o.y0, o.y1].map((v) => v.toFixed(3)).join();
    const notchFrom = notchOf(p) ? Math.max(1, (p.shape && p.shape.fromStorey) || 1) : 0;
    const auto = [];
    for (let st = 2; st <= S; st++) {
      const changes = key(outlineAt(p, st)) !== key(outlineAt(p, st - 1)) || (notchFrom > 1 && st === notchFrom) || (notchFrom > 0 && st === throughStorey(p))
        || JSON.stringify(ownNotches(p, st)) !== JSON.stringify(ownNotches(p, st - 1));
      if (changes && st - 1 >= 2) auto.push(st - 1);
    }
    const raw = Array.isArray(H.mechTransferAt) ? H.mechTransferAt : String(H.mechTransferAt || '').split(/[\s,;]+/);
    const entered = raw.map((v) => Math.round(+String(v).replace(/^L/i, ''))).filter((v) => v >= 2 && v <= S);
    const storeys = [...new Set([...auto, ...entered])].sort((a, b) => a - b);
    return { storeys, auto, entered: entered.filter((v) => !auto.includes(v)), extra };
  }

  function stepbackAt(p, storey) {
    const s = { front: 0, rear: 0, left: 0, right: 0 };
    if (storey < 1) return s;
    const entries = [...(p.stepbacks || [])].sort((a, b) => a.fromStorey - b.fromStorey);
    for (const e of entries) {
      if (e.fromStorey > storey) break;
      for (const k of Object.keys(s)) if (e[k] != null) s[k] = e[k];
    }
    const d = capInset(p, storey, s);
    if (d > 0) for (const k of Object.keys(s)) s[k] += d;
    return s;
  }
  function capInset(p, storey, s) {
    const C = p.plateCap || {}, A = +C.area || 0;
    if (!(A > 0) || storey <= Math.max(0, +C.podium || 0)) return 0;
    const W = p.site.frontage - p.setbacks.left - p.setbacks.right - s.left - s.right;
    const D = p.site.depth - p.setbacks.front - p.setbacks.rear - s.front - s.rear;
    if (!(W > 0) || !(D > 0) || W * D <= A + EPS) return 0;
    return (W + D - Math.sqrt((W - D) * (W - D) + 4 * A)) / 4;
  }

  function outlineAt(p, storey) {
    const sb = stepbackAt(p, storey);
    return { x0: p.setbacks.left + sb.left, x1: p.site.frontage - p.setbacks.right - sb.right,
      y0: p.setbacks.front + sb.front, y1: p.site.depth - p.setbacks.rear - sb.rear };
  }
  const notchStorey = (p) => Math.max(1, p.shape.placedAt || p.shape.fromStorey || 1);
  const throughStorey = (p) => (p.shape && p.shape.type === 'U' && p.shape.throughFrom ? Math.max(1, p.shape.throughFrom, p.shape.fromStorey || 1) : null);
  function throughCut(p, notch, rect) {
    const side = p.shape.side || 'rear';
    return side === 'rear' || side === 'street' ? { ...notch, y0: Math.min(notch.y0, rect.y0), y1: Math.max(notch.y1, rect.y1) }
      : { ...notch, x0: Math.min(notch.x0, rect.x0), x1: Math.max(notch.x1, rect.x1) };
  }
  function notchOf(p) {
    const S = p.shape || {};
    if ((S.type !== 'L' && S.type !== 'U') || !(S.width > 0) || !(S.depth > 0)) return null;
    const b = outlineAt(p, notchStorey(p));
    const w = S.width, d = S.depth;
    if (S.type === 'L') {
      const right = /Right$/.test(S.corner || 'rearRight'), rear = /^rear/.test(S.corner || 'rearRight');
      return { x0: right ? b.x1 - w : b.x0, x1: right ? b.x1 : b.x0 + w, y0: rear ? b.y1 - d : b.y0, y1: rear ? b.y1 : b.y0 + d };
    }
    const side = S.side || 'rear', cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    if (side === 'rear') { const x0 = S.at != null ? b.x0 + Number(S.at) : cx - w / 2; return { x0, x1: x0 + w, y0: b.y1 - d, y1: b.y1 }; }
    if (side === 'street') { const x0 = S.at != null ? b.x0 + Number(S.at) : cx - w / 2; return { x0, x1: x0 + w, y0: b.y0, y1: b.y0 + d }; }
    if (side === 'left') return { x0: b.x0, x1: b.x0 + d, y0: cy - w / 2, y1: cy + w / 2 };
    return { x0: b.x1 - d, x1: b.x1, y0: cy - w / 2, y1: cy + w / 2 };
  }
  function ownNotches(p, storey) {
    const S = p.shape || {};
    if ((S.type !== 'L' && S.type !== 'U') || !(storey >= 1)) return null;
    const rows = (S.notches || []).filter((r) => storeysOf(r.floors).has(storey));
    if (!rows.length) return null;
    const b = outlineAt(p, storey);
    return rows.filter((r) => r.width > 0 && r.depth > 0).map((r) => {
      const along = r.side === 'left' || r.side === 'right', from = along ? b.y0 : b.x0, to = along ? b.y1 : b.x1;
      const a = r.at != null ? from + Number(r.at) : (from + to - r.width) / 2, z = a + r.width, d = r.depth;
      return r.side === 'left' ? { x0: b.x0, x1: b.x0 + d, y0: a, y1: z } : r.side === 'right' ? { x0: b.x1 - d, x1: b.x1, y0: a, y1: z }
        : r.side === 'street' ? { x0: a, x1: z, y0: b.y0, y1: b.y0 + d } : { x0: a, x1: z, y0: b.y1 - d, y1: b.y1 };
    });
  }
  function taperOf(p) {
    const S = p.shape || {};
    if (S.type !== 'taper') return null;
    const l = +S.taperLeft || 0, r = +S.taperRight || 0;
    if (Math.abs(l) < EPS && Math.abs(r) < EPS) return null;
    const b = outlineAt(p, 0), D = b.y1 - b.y0;
    if (!(D > EPS)) return null;
    return { left: l, right: r, y0: b.y0, y1: b.y1, D, xL: (y) => b.x0 + l * (y - b.y0) / D, xR: (y) => b.x1 - r * (y - b.y0) / D };
  }
  function cutOf(p, storey) {
    const S = p.shape || {};
    if (S.type !== 'cutCorners' || storey < Math.max(1, S.fromStorey || 1)) return null;
    let c = +S.cut || 0, at = S.cutAt || 'all';
    for (const e of [...(p.stepbacks || [])].sort((a, b) => a.fromStorey - b.fromStorey)) {
      if (e.fromStorey > storey) break;
      if (e.cut != null) c = +e.cut || 0;
      if (e.cutAt) at = e.cutAt;
    }
    return c > EPS ? { c, at } : null;
  }
  function pastGarage(fl, garage, span) {
    const grown = ringPieces(garage).map((r) => (span > EPS ? ringInset(r, () => -span) : r)), whole = fl.rects.reduce((a, x) => a + rArea(x), 0);
    const area = whole - grown.reduce((a, r) => a + ringAreaIn(r, fl.rects), 0);
    if (area < 0.01) return null;
    const edges = fl.edges.flatMap((e) => { const l = faceLine(e.r, e.face); return segPastRings([l.x0, l.y0], [l.x1, l.y1], grown).map(([a, b]) => ({ a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]), face: e.face })); });
    const sq = grown.map(ringRects);
    return { area, span, grown, edges, rects: sq.every(Boolean) ? diffList(fl.rects, sq.flat()) : null };
  }

  function floorStack(p, warnings) {
    const BG = { extent: 'building', shoringOffset: 0.6, ...(p.belowGrade || {}) };
    const SL = { shared: false, onGarage: false, column: false, above: [], serviceClass: null, ...(p.siteLayer || {}) };
    const aboveSite = SL.column ? (SL.above || []) : [];
    if (SL.onGarage && p.floors.basement > 0) warnings.push('A building on the shared garage has no basement of its own: its basement levels are ignored (the garage is the Site column\'s).');
    if (SL.onGarage) p.floors = { ...p.floors, basement: 0 };
    let siteRing = null, siteFrom = null, garageRing = null;
    const shoringOffset = Math.max(0, +BG.shoringOffset || 0);
    const siteOL = p.site.outline, parcelOL = p.site.parcel && p.site.parcel.outline;
    const hasOutline = (Array.isArray(siteOL) && siteOL.length >= 3) || (Array.isArray(parcelOL) && parcelOL.length >= 3);
    if (BG.extent === 'site' || hasOutline) {
      const src = Array.isArray(siteOL) && siteOL.length >= 3 ? (siteFrom = 'outline', siteOL)
        : Array.isArray(parcelOL) && parcelOL.length >= 3 ? (siteFrom = 'parcel', parcelOL)
          : (siteFrom = 'lot', rectRing({ x0: 0, x1: p.site.frontage, y0: 0, y1: p.site.depth }));
      siteRing = ringClean(src);
      if (siteRing.length < 3 || ringArea(siteRing) <= EPS) throw new Error('The site outline encloses no area');
      if (BG.extent === 'site' && p.floors.basement > 0) {
        garageRing = ringInset(siteRing, (e) => ((e.face === 'left' || e.face === 'right') && p.sides[e.face] === 'party' ? 0 : shoringOffset));
        if (!garageRing) throw new Error(`The site is too narrow for the ${n2(shoringOffset)} m shoring offset: no garage is left`);
      }
    }
    const rings = {}, rows = garageRing ? BG.rows || [] : [];
    if (rows.length) for (let n = 1, last = garageRing, was = null; n <= p.floors.basement; n++) {
      const at = rows.filter((x) => +x.level === n && x.level !== ''), mine = at.length ? at : rows.filter((x) => x.level == null || x.level === '');
      const bb = ringBbox(siteRing), d = (v) => (v == null || v === '' ? shoringOffset : +v);
      if (mine.length && mine[0] !== was) {
        was = mine[0];
        const pieces = mine.map((r) => {
          const box = { x0: bb.x0 + d(r.left), x1: bb.x1 - d(r.right), y0: bb.y0 + d(r.front), y1: bb.y1 - d(r.rear) };
          if (!r.outline && (box.x1 - box.x0 <= EPS || box.y1 - box.y0 <= EPS)) throw new Error(`B${n}: the garage's distances from the lot lines leave no floor`);
          const g = ringClean(r.outline || rectRing(box));
          if (g.length < 3 || ringArea(g) <= EPS) throw new Error(`B${n}: the garage outline encloses no area`);
          return g;
        });
        if (pieces.some((a, i) => pieces.some((b, j) => j !== i && (a.some(([x, y]) => inRing(b, x, y) || distToRing(b, x, y) < 0.01))))) warnings.push(`B${n} of the garage is drawn in pieces that touch or overlap: enter them as one outline`);
        const g = joinRings(pieces), out = (a, b) => a.some(([x, y]) => !inRing(b, x, y) && distToRing(b, x, y) > 0.01);
        if (out(g, siteRing)) warnings.push(`B${n} of the garage is drawn past the site's outline: check its distances from the lot lines`);
        if (n > 1 && out(g, last)) warnings.push(`B${n} of the garage reaches past the level above it: a wider level below is not modelled, so its roof there is not priced`);
        last = g;
      }
      rings[`B${n}`] = last;
      if (n === 1) garageRing = last;
    }
    const notch = notchOf(p), T = garageRing ? null : taperOf(p);
    if (garageRing && taperOf(p)) warnings.push('A tapered plate over a garage on the site: not modelled together yet; the floors are rectangles.');
    const ownWall = garageRing && BG.wallLength != null && BG.wallLength !== '' ? +BG.wallLength / ringPerimeter(garageRing) : 1;
    const cutCapped = [];
    const P1 = p1Height(p, SL), MT = mechTransfers(p);
    const built = buildStack(p, SL), popup = stairPopup(p, built);
    const stack = built.map((fl) => {
      if (garageRing && fl.type === 'basement') {
        const ring = rings[fl.label] || garageRing, bb = ringBbox(ring);
        return { ...fl, ring, ...(rows.length ? { drawn: true } : {}), rect: bb, rects: [bb], edges: ringEdges(ring), ownWall, z1: fl.z0 + fl.h };
      }
      const sb = stepbackAt(p, fl.storey);
      const stepped = sb.front || sb.rear || sb.left || sb.right;
      if (T && (!stepped || (Math.abs(sb.left) < EPS && Math.abs(sb.right) < EPS))) {
        const tp = taperPlate((y) => T.xL(y) + sb.left, (y) => T.xR(y) - sb.right, p.setbacks.front + sb.front, p.site.depth - p.setbacks.rear - sb.rear);
        if (!tp) throw new Error(`${fl.label}: the taper (${n2(T.left)} m left, ${n2(T.right)} m right) closes the plate`);
        return { ...fl, ring: tp.ring, taper: T, rect: tp.rect, rects: [tp.rect], edges: tp.edges, z1: fl.z0 + fl.h };
      }
      const rect = {
        x0: p.setbacks.left + sb.left, x1: p.site.frontage - p.setbacks.right - sb.right,
        y0: p.setbacks.front + sb.front, y1: p.site.depth - p.setbacks.rear - sb.rear,
      };
      if (T) { rect.x0 = Math.max(rect.x0, T.xL(rect.y0), T.xL(rect.y1)); rect.x1 = Math.min(rect.x1, T.xR(rect.y0), T.xR(rect.y1)); }
      if (rArea(rect) <= EPS) throw new Error(`${fl.label}: setbacks and stepbacks leave no floor`);
      const C = fl.storey === (popup && popup.storey) ? null : cutOf(p, fl.storey);
      if (C) {
        const party = { left: onPartyLine(p, 'left', rect.x0), right: onPartyLine(p, 'right', rect.x1), rear: onPartyLine(p, 'rear', rect.y1) };
        const corners = cornersAt(C.at).filter((k) => !Object.keys(party).some((f) => party[f] && k.toLowerCase().includes(f)));
        const c = Math.min(C.c, (rect.x1 - rect.x0) / 2, (rect.y1 - rect.y0) / 2);
        if (c < C.c - EPS) cutCapped.push(fl.label);
        if (corners.length) return { ...fl, ...cutPlate(rect, c, corners), cut: { c, corners }, rect, rects: [rect], z1: fl.z0 + fl.h };
      }
      const cut = notch && (fl.storey >= Math.max(1, p.shape.fromStorey || 1) || (p.shape.type === 'L' && p.shape.notchOnLotLine) || p.shape.notchBelow)
        ? (throughStorey(p) && fl.storey >= throughStorey(p) ? throughCut(p, notch, rect) : notch) : null;
      const mine = ownNotches(p, fl.storey), rects = mine ? diffList([rect], mine) : cut ? rDiff(rect, cut) : [rect];
      if (!rects.length || rects.reduce((a, x) => a + rArea(x), 0) <= EPS) throw new Error(`${fl.label}: the ${p.shape.type}-shape notch leaves no floor`);
      const edges = fl.type === 'basement' ? plateEdges(rects) : splitMeets(plateEdges(rects), fl.storey, p.wall && p.wall.meets,
        (e, a, b) => ({ ...e, a, b, len: b - a, r: edgeRect(e.face, e.coord, a, b) }));
      return { ...fl, rect: bbox(rects), rects, edges, z1: fl.z0 + fl.h };
    });
    const open = notch && !throughStorey(p) ? (p.shape.type === 'U' ? [p.shape.side || 'rear'] : [/Right$/.test(p.shape.corner || 'rearRight') ? 'right' : 'left', /^front/.test(p.shape.corner || '') ? 'street' : 'rear']) : [];
    const past = { right: (r) => r.x1 - notch.x1, left: (r) => notch.x0 - r.x0, rear: (r) => r.y1 - notch.y1, street: (r) => notch.y0 - r.y0 };
    const wells = open.length ? stack.filter((f) => f.type !== 'basement' && f.storey >= Math.max(1, p.shape.fromStorey || 1) && f.rects.length > 1 && !ownNotches(p, f.storey) && open.every((s) => past[s](f.rect) > EPS)).map((f) => f.label) : [];
    if (wells.length) warnings.push(`The notch is placed on storey ${notchStorey(p)}'s plate, and ${wells.join(', ')} reach${wells.length > 1 ? '' : 'es'} past it: a well closed on every side there. Give those storeys their own notch (shape.notches)`);
    if (cutCapped.length) warnings.push(`Cut corners: ${n2(+p.shape.cut || 0)} m or a row's own cut is past the middle of the shorter side on ${cutCapped.join(', ')}; held there`);
    if (notch && stack.some((f) => f.rects.length > 1)) {
      const b = outlineAt(p, notchStorey(p));
      if (rArea(rInter(notch, b) || null) < rArea(notch) - EPS) warnings.push(`The ${p.shape.type}-shape notch is bigger than the plate at storey ${notchStorey(p)}; only the part inside counts`);
    }
    const low = garageRing && !SL.column ? stack.find((f) => f.type !== 'basement') : null;
    if (low && !low.ring) low.past = pastGarage(low, garageRing, Math.max(0, +p.foundation.spanFromGarage || 0));
    return { BG, SL, aboveSite, siteRing, siteFrom, garageRing, shoringOffset, ownWall, notch, taper: T, P1, MT, stack };
  }

  return { floorStack, stepbackAt, capInset, taperOf };
})();

if (typeof module !== 'undefined') module.exports = BFStack;
