
const BFPlan = (() => {
  const FACES = ['street', 'rear', 'left', 'right'];
  const EPS = 1e-9;
  const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);

  const rArea = (r) => (r ? Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0) : 0);
  function rInter(a, b) {
    const r = { x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y0: Math.max(a.y0, b.y0), y1: Math.min(a.y1, b.y1) };
    return r.x1 - r.x0 > EPS && r.y1 - r.y0 > EPS ? r : null;
  }
  function rDiff(a, b) {
    const i = b && rInter(a, b);
    if (!i) return [a];
    const out = [];
    if (i.y0 - a.y0 > EPS) out.push({ x0: a.x0, x1: a.x1, y0: a.y0, y1: i.y0 });
    if (a.y1 - i.y1 > EPS) out.push({ x0: a.x0, x1: a.x1, y0: i.y1, y1: a.y1 });
    if (i.x0 - a.x0 > EPS) out.push({ x0: a.x0, x1: i.x0, y0: i.y0, y1: i.y1 });
    if (a.x1 - i.x1 > EPS) out.push({ x0: i.x1, x1: a.x1, y0: i.y0, y1: i.y1 });
    return out;
  }
  const rGrow = (r, d) => ({ x0: r.x0 - d, x1: r.x1 + d, y0: r.y0 - d, y1: r.y1 + d });
  function splitBand(rects, a, d) {
    const g = rGrow(a, d);
    return { near: rects.map((x) => rInter(x, g)).filter(Boolean), far: rects.flatMap((x) => rDiff(x, g)) };
  }
  function faceLine(r, face) {
    if (face === 'street') return { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y0 };
    if (face === 'rear') return { x0: r.x0, y0: r.y1, x1: r.x1, y1: r.y1 };
    if (face === 'left') return { x0: r.x0, y0: r.y0, x1: r.x0, y1: r.y1 };
    return { x0: r.x1, y0: r.y0, x1: r.x1, y1: r.y1 };
  }
  const segLine = (l, t0, t1) => ({
    x0: l.x0 + (l.x1 - l.x0) * t0, y0: l.y0 + (l.y1 - l.y0) * t0,
    x1: l.x0 + (l.x1 - l.x0) * t1, y1: l.y0 + (l.y1 - l.y0) * t1,
  });
  const faceLen = (r, face) => (face === 'street' || face === 'rear' ? r.x1 - r.x0 : r.y1 - r.y0);
  const faceCoord = (r, face) => ({ street: r.y0, rear: r.y1, left: r.x0, right: r.x1 })[face];

  const bbox = (rects) => ({ x0: Math.min(...rects.map((r) => r.x0)), x1: Math.max(...rects.map((r) => r.x1)),
    y0: Math.min(...rects.map((r) => r.y0)), y1: Math.max(...rects.map((r) => r.y1)) });
  const diffList = (rects, cutters) => cutters.reduce((acc, c) => acc.flatMap((x) => rDiff(x, c)), rects);
  const edgeRect = (face, c, a, b) => (face === 'street' || face === 'rear' ? { x0: a, x1: b, y0: c, y1: c } : { x0: c, x1: c, y0: a, y1: b });
  const along = (r, face) => (face === 'street' || face === 'rear' ? [r.x0, r.x1] : [r.y0, r.y1]);
  const OPP = { street: 'rear', rear: 'street', left: 'right', right: 'left' };
  function intervalsMinus(a, b, cuts) {
    let keep = [[a, b]];
    for (const [c0, c1] of cuts) keep = keep.flatMap(([u, v]) => [[u, Math.min(v, c0)], [Math.max(u, c1), v]]).filter(([u, v]) => v - u > EPS);
    return keep;
  }
  function plateEdges(rects) {
    const B = bbox(rects), pieces = [];
    for (const r of rects) for (const face of FACES) {
      const c = faceCoord(r, face), [a, b] = along(r, face);
      const cuts = rects.filter((q) => q !== r && Math.abs(faceCoord(q, OPP[face]) - c) < EPS).map((q) => along(q, face));
      for (const [u, v] of intervalsMinus(a, b, cuts)) pieces.push({ face, coord: c, a: u, b: v });
    }
    pieces.sort((p, q) => FACES.indexOf(p.face) - FACES.indexOf(q.face) || p.coord - q.coord || p.a - q.a);
    const out = [];
    for (const e of pieces) {
      const last = out[out.length - 1];
      if (last && last.face === e.face && Math.abs(last.coord - e.coord) < EPS && Math.abs(last.b - e.a) < EPS) last.b = e.b;
      else out.push({ ...e });
    }
    return out.map((e) => ({ ...e, len: e.b - e.a, r: edgeRect(e.face, e.coord, e.a, e.b),
      outer: Math.abs(e.coord - faceCoord(B, e.face)) < EPS }));
  }
  const inPlate = (rects, x, y) => rects.some((r) => x > r.x0 + EPS && x < r.x1 - EPS && y > r.y0 + EPS && y < r.y1 - EPS);
  function plateCorners(rects, edges) {
    const pts = new Map();
    for (const e of edges) for (const t of [e.a, e.b]) {
      const xy = e.face === 'street' || e.face === 'rear' ? [t, e.coord] : [e.coord, t];
      const k = `${xy[0].toFixed(6)}|${xy[1].toFixed(6)}`;
      (pts.get(k) || pts.set(k, { x: xy[0], y: xy[1], edges: [] }).get(k)).edges.push(e);
    }
    const d = 1e-4;
    return [...pts.values()].map((c) => {
      const n = [[d, d], [-d, d], [d, -d], [-d, -d]].filter(([dx, dy]) => inPlate(rects, c.x + dx, c.y + dy)).length;
      return { ...c, kind: n === 1 ? 'outside' : n === 3 ? 'inside' : 'straight' };
    }).filter((c) => c.kind !== 'straight');
  }
  function bandSplit(rects, aRects, d) {
    if (aRects.length === 1) return splitBand(rects, aRects[0], d);
    const far = diffList(rects, aRects.map((a) => rGrow(a, d)));
    return { near: diffList(rects, far), far };
  }

  function bayGeom(b) {
    const p = b.projection, w = b.width;
    if (b.shape === 'box') return { area: w * p, wallLen: w + 2 * p, front: w, side: p };
    const front = Math.max(w - 2 * p, 0);
    return { area: p * (w + front) / 2, wallLen: front + 2 * p * Math.SQRT2, front, side: p * Math.SQRT2 };
  }
  function bayBox(r, face, center, w, p) {
    if (face === 'street') return { x0: center - w / 2, x1: center + w / 2, y0: r.y0 - p, y1: r.y0 };
    if (face === 'rear') return { x0: center - w / 2, x1: center + w / 2, y0: r.y1, y1: r.y1 + p };
    if (face === 'left') return { x0: r.x0 - p, x1: r.x0, y0: center - w / 2, y1: center + w / 2 };
    return { x0: r.x1, x1: r.x1 + p, y0: center - w / 2, y1: center + w / 2 };
  }

  function recessBox(r, face, center, w, d) {
    if (face === 'street') return { x0: center - w / 2, x1: center + w / 2, y0: r.y0, y1: r.y0 + d };
    if (face === 'rear') return { x0: center - w / 2, x1: center + w / 2, y0: r.y1 - d, y1: r.y1 };
    if (face === 'left') return { x0: r.x0, x1: r.x0 + d, y0: center - w / 2, y1: center + w / 2 };
    return { x0: r.x1 - d, x1: r.x1, y0: center - w / 2, y1: center + w / 2 };
  }
  const FACE_N = { street: [0, -1], rear: [0, 1], left: [-1, 0], right: [1, 0] };
  const FACE_T = { street: [1, 0], rear: [1, 0], left: [0, 1], right: [0, 1] };
  const facePt = (r, face, s) => (face === 'street' ? [s, r.y0] : face === 'rear' ? [s, r.y1] : face === 'left' ? [r.x0, s] : [r.x1, s]);
  const offs = (pt, v, k) => [pt[0] + v[0] * k, pt[1] + v[1] * k];
  const seg = (a, b, n) => ({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], n });

  function bayPoly(box, face, shape) {
    const c = shape === 'canted' ? Math.min(box.x1 - box.x0, box.y1 - box.y0) : 0;
    if (face === 'street') return [[box.x0, box.y1], [box.x0 + c, box.y0], [box.x1 - c, box.y0], [box.x1, box.y1]];
    if (face === 'rear') return [[box.x0, box.y0], [box.x0 + c, box.y1], [box.x1 - c, box.y1], [box.x1, box.y0]];
    if (face === 'left') return [[box.x1, box.y0], [box.x0, box.y0 + c], [box.x0, box.y1 - c], [box.x1, box.y1]];
    return [[box.x0, box.y0], [box.x1, box.y0 + c], [box.x1, box.y1 - c], [box.x0, box.y1]];
  }
  function outward(a, b, centre) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    let n = [dy / L, -dx / L];
    if (n[0] * ((a[0] + b[0]) / 2 - centre[0]) + n[1] * ((a[1] + b[1]) / 2 - centre[1]) < 0) n = [-n[0], -n[1]];
    return n;
  }
  function planSegments(s, shape) {
    const g = s.geom;
    if (g.kind === 'segs') return g.segs.map((q) => ({ a: [q.x0, q.y0], b: [q.x1, q.y1], n: q.n }));
    if (g.kind === 'bays') return g.bays.flatMap((box) => {
      const poly = bayPoly(box, s.face, shape);
      const cx = poly.reduce((a, p) => a + p[0], 0) / 4, cy = poly.reduce((a, p) => a + p[1], 0) / 4;
      return [[poly[0], poly[1]], [poly[1], poly[2]], [poly[2], poly[3]]]
        .filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6)
        .map(([a, b]) => ({ a, b, n: outward(a, b, [cx, cy]) }));
    });
    const a = [g.x0, g.y0], b = [g.x1, g.y1], n = g.n || FACE_N[s.face] || [0, 0];
    if (!g.holes || !g.holes.length) return [{ a, b, n }];
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const tOf = (q) => ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2;
    let keep = [[0, 1]];
    for (const h of g.holes) {
      const t0 = Math.max(0, Math.min(tOf(h.a), tOf(h.b))), t1 = Math.min(1, Math.max(tOf(h.a), tOf(h.b)));
      if (t1 <= t0) continue;
      keep = keep.flatMap(([u0, u1]) => [[u0, Math.min(u1, t0)], [Math.max(u0, t1), u1]]).filter(([u0, u1]) => u1 - u0 > 1e-6);
    }
    const at = (t) => [a[0] + dx * t, a[1] + dy * t];
    return keep.map(([u0, u1]) => ({ a: at(u0), b: at(u1), n }));
  }
  function windowLayout(seg, z0, z1, g, opts = {}) {
    const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1], L = Math.hypot(dx, dy), h = z1 - z0;
    if (L < 0.3 || g <= 0) return [];
    const A = L * h * g, wide = g >= 0.6;
    let wh = wide ? h * 0.85 : Math.max(1.0, Math.min(1.8, h - 1.0));
    let W = A / wh;
    if (W > 0.92 * L) { W = 0.92 * L; wh = Math.min(A / W, h * 0.95); }
    const n = Math.max(1, Math.round(wide ? L / 3 : W / (opts.windowWidth || 1.4)));
    const ww = W / n, slot = L / n, room = h - wh;
    const sill = z0 + (wide ? room / 2 : Math.min(0.9, Math.max(room - 0.3, room / 2)));
    const ux = dx / L, uy = dy / L;
    const pane = (s0, extra) => ({ a: [seg.a[0] + ux * s0, seg.a[1] + uy * s0], b: [seg.a[0] + ux * (s0 + ww), seg.a[1] + uy * (s0 + ww)], n: seg.n, z0: sill, z1: sill + wh, w: ww, h: wh, ...extra });
    const k = wide ? 1 : Math.max(1, Math.floor(opts.group || 1));
    if (k > 1 && n > 1) {
      const m = Math.ceil(n / k), base = Math.floor(n / m), extra = n % m;
      const sizes = Array(m).fill(base);
      const order = [];
      if (extra % 2 && m % 2) order.push((m - 1) / 2);
      for (let i = 0; order.length < extra; i++) { order.push(i); if (order.length < extra) order.push(m - 1 - i); }
      order.forEach((i) => { sizes[i]++; });
      const gap = Math.max(0, Math.min(opts.gap ?? 0.1, (L - W) / 2 / (n - m)));
      const widths = sizes.map((c) => c * ww + (c - 1) * gap), pier = (L - widths.reduce((a, x) => a + x, 0)) / m;
      const out = [];
      let at = pier / 2;
      sizes.forEach((c, j) => {
        for (let i = 0; i < c; i++) out.push(pane(at + i * (ww + gap), { gp: c, gi: i, gw: widths[j] }));
        at += widths[j] + pier;
      });
      return out;
    }
    const shift = opts.stagger ? opts.stagger * (slot - ww) * 0.45 : 0;
    return Array.from({ length: n }, (_, i) => pane((i + 0.5) * slot - ww / 2 + shift));
  }

  function windowQuantities(wins, extDepth, intDepth) {
    const units = wins.filter((w) => !w.gp || w.gi === 0).map((w) => ({ w: w.gp ? w.gw : w.w, h: w.h, sill: w.sill }));
    const sill = units.reduce((a, w) => a + w.w, 0), jh = units.reduce((a, w) => a + w.w + 2 * w.h, 0);
    const extSill = units.reduce((a, w) => a + w.w * (w.sill ?? 1), 0);
    return {
      windowCount: units.length,
      windowPaneCount: wins.length,
      windowPerimeter: units.reduce((a, w) => a + 2 * (w.w + w.h), 0),
      windowMullionLength: wins.reduce((a, w) => a + (w.gp && w.gi > 0 ? w.h : 0), 0),
      exteriorSillDepth: extDepth, interiorSillDepth: intDepth,
      exteriorSillLength: extDepth > 0.01 ? extSill : 0,
      exteriorRevealArea: jh * extDepth,
      interiorSillLength: intDepth > 0.01 ? sill : 0,
      interiorReturnArea: jh * intDepth,
    };
  }


  function ringArea(ring) {
    let a = 0;
    for (let i = 0; i < ring.length; i++) { const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length]; a += x0 * y1 - x1 * y0; }
    return a / 2;
  }
  const ringCcw = (ring) => (ringArea(ring) < 0 ? ring.slice().reverse() : ring.slice());
  const ringPerimeter = (ring) => ringEdges(ring).reduce((a, e) => a + e.len, 0);
  const ringBbox = (ring) => ({ x0: Math.min(...ring.map((q) => q[0])), x1: Math.max(...ring.map((q) => q[0])),
    y0: Math.min(...ring.map((q) => q[1])), y1: Math.max(...ring.map((q) => q[1])) });
  const faceOfNormal = ([nx, ny]) => (Math.abs(ny) >= Math.abs(nx) ? (ny < 0 ? 'street' : 'rear') : (nx < 0 ? 'left' : 'right'));
  function ringClean(ring, minLen = 0.05, tolDeg = 1) {
    let r = ringCcw(ring.map(([x, y]) => [+x, +y]));
    for (let pass = 0; pass < 6; pass++) {
      const out = [];
      for (const q of r) if (!out.length || Math.hypot(q[0] - out[out.length - 1][0], q[1] - out[out.length - 1][1]) >= minLen) out.push(q);
      while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < minLen) out.pop();
      const keep = out.filter((q, i) => {
        const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length];
        const u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]];
        const ang = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI;
        return ang > tolDeg;
      });
      const done = keep.length === r.length;
      r = keep;
      if (done) break;
    }
    return r;
  }
  const seamAt = (ring, i) => { const a = ring[i], b = ring[(i + 1) % ring.length];
    return ring.findIndex((c, j) => { const d = ring[(j + 1) % ring.length]; return j !== i && c[0] === b[0] && c[1] === b[1] && d[0] === a[0] && d[1] === a[1]; }); };
  function ringEdges(ring) {
    return ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const n = len > EPS ? [dy / len, -dx / len] : [0, 0];
      return { a, b, len, n, face: faceOfNormal(n) };
    }).filter((e, i) => seamAt(ring, i) < 0);
  }
  function joinRings(rings) {
    return rings.slice(1).reduce((A, B) => {
      let best = null;
      A.forEach((a, i) => B.forEach((b, j) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!best || d < best.d) best = { d, i, j }; }));
      return [...A.slice(0, best.i + 1), ...B.slice(best.j), ...B.slice(0, best.j + 1), ...A.slice(best.i)];
    }, rings[0]);
  }
  function ringPieces(ring) {
    for (let i = 0; i < ring.length; i++) {
      const j = seamAt(ring, i);
      if (j > i) return [...ringPieces(ring.slice(i + 1, j)), ...ringPieces([...ring.slice(0, i), ...ring.slice(j + 1)])];
    }
    return [ring];
  }
  function ringRects(ring) {
    if (ringEdges(ring).some((e) => Math.abs(e.n[0]) > 1e-6 && Math.abs(e.n[1]) > 1e-6)) return null;
    const cuts = (k) => [...new Set(ring.map((q) => +q[k].toFixed(6)))].sort((a, b) => a - b), xs = cuts(0), ys = cuts(1), out = [];
    for (let j = 1; j < ys.length; j++) for (let i = 1, last = null; i < xs.length; i++) {
      if (!inRing(ring, (xs[i - 1] + xs[i]) / 2, (ys[j - 1] + ys[j]) / 2)) { last = null; continue; }
      if (last) last.x1 = xs[i]; else out.push(last = { x0: xs[i - 1], x1: xs[i], y0: ys[j - 1], y1: ys[j] });
    }
    return out;
  }
  function segPastRings(a, b, rings) {
    const dx = b[0] - a[0], dy = b[1] - a[1], ts = [0, 1], at = (t) => [a[0] + dx * t, a[1] + dy * t];
    for (const r of rings) r.forEach((c, i) => {
      const d = r[(i + 1) % r.length], ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) return;
      const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
      if (t > 0 && t < 1 && u > -1e-9 && u < 1 + 1e-9) ts.push(t);
    });
    ts.sort((u, v) => u - v);
    const out = [];
    for (let i = 1; i < ts.length; i++) {
      const [x, y] = at((ts[i - 1] + ts[i]) / 2);
      if (ts[i] - ts[i - 1] < 1e-9 || rings.some((r) => inRing(r, x, y) || distToRing(r, x, y) < 1e-6)) continue;
      const last = out[out.length - 1];
      if (last && Math.abs(last[1] - ts[i - 1]) < 1e-9) last[1] = ts[i]; else out.push([ts[i - 1], ts[i]]);
    }
    return out.map(([u, v]) => [at(u), at(v)]);
  }
  function ringInset(ring, d) {
    const r = ringCcw(ring);
    const dOf = typeof d === 'function' ? d : () => d;
    if (typeof d !== 'function' && !(d > 0)) return r;
    let lines = ringEdges(r).filter((e) => e.len > EPS).map((e) => ({ p: [e.a[0] - e.n[0] * dOf(e), e.a[1] - e.n[1] * dOf(e)], t: [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len] }));
    const meet = (l1, l2) => {
      const den = l1.t[0] * l2.t[1] - l1.t[1] * l2.t[0];
      if (Math.abs(den) < 1e-12) return [l2.p[0], l2.p[1]];
      const s = ((l2.p[0] - l1.p[0]) * l2.t[1] - (l2.p[1] - l1.p[1]) * l2.t[0]) / den;
      return [l1.p[0] + l1.t[0] * s, l1.p[1] + l1.t[1] * s];
    };
    for (let guard = 0; guard < 200 && lines.length >= 3; guard++) {
      const pts = lines.map((l, i) => meet(lines[(i - 1 + lines.length) % lines.length], l));
      const bad = lines.findIndex((l, i) => { const a = pts[i], b = pts[(i + 1) % pts.length]; return (b[0] - a[0]) * l.t[0] + (b[1] - a[1]) * l.t[1] < -1e-9; });
      if (bad < 0) return ringArea(pts) > EPS ? pts : null;
      lines = lines.filter((_, i) => i !== bad);
    }
    return null;
  }
  function ringClipRect(ring, r) {
    let out = ring;
    const edges = [[(q) => q[0] >= r.x0, (a, b) => [r.x0, a[1] + (b[1] - a[1]) * (r.x0 - a[0]) / (b[0] - a[0])]],
      [(q) => q[0] <= r.x1, (a, b) => [r.x1, a[1] + (b[1] - a[1]) * (r.x1 - a[0]) / (b[0] - a[0])]],
      [(q) => q[1] >= r.y0, (a, b) => [a[0] + (b[0] - a[0]) * (r.y0 - a[1]) / (b[1] - a[1]), r.y0]],
      [(q) => q[1] <= r.y1, (a, b) => [a[0] + (b[0] - a[0]) * (r.y1 - a[1]) / (b[1] - a[1]), r.y1]]];
    for (const [inside, cut] of edges) {
      const src = out; out = [];
      for (let i = 0; i < src.length; i++) {
        const a = src[(i - 1 + src.length) % src.length], b = src[i];
        if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b));
      }
      if (!out.length) break;
    }
    return out;
  }
  const disjoint = (rects) => rects.reduce((acc, r) => acc.concat(diffList([r], acc)), []);
  const ringAreaIn = (ring, rects) => disjoint(rects).reduce((a, r) => a + Math.abs(ringArea(ringClipRect(ring, r))), 0);
  function taperPlate(xL, xR, y0, y1) {
    const fl = xL(y0), fr = xR(y0), rl = xL(y1), rr = xR(y1);
    if (!(fr - fl > EPS && rr - rl > EPS && y1 - y0 > EPS)) return null;
    const ring = [[fl, y0], [fr, y0], [rr, y1], [rl, y1]];
    const rect = { x0: (fl + rl) / 2, x1: (fr + rr) / 2, y0, y1, taper: true };
    const side = (face, xf, xr) => ({ face, coord: xf, a: y0, b: y1, len: Math.hypot(xr - xf, y1 - y0), r: edgeRect(face, xf, y0, y1),
      outer: true, slant: true, line: { x0: xf, y0, x1: xr, y1 } });
    const edges = [
      { face: 'street', coord: y0, a: fl, b: fr, len: fr - fl, r: edgeRect('street', y0, fl, fr), outer: true },
      { face: 'rear', coord: y1, a: rl, b: rr, len: rr - rl, r: edgeRect('rear', y1, rl, rr), outer: true },
      side('left', fl, rl), side('right', fr, rr),
    ];
    return { ring, rect, edges };
  }
  const CORNERS = ['frontLeft', 'frontRight', 'rearRight', 'rearLeft'];
  const cornersAt = (at) => CORNERS.filter((k) => !at || at === 'all' || k === at || k.toLowerCase().includes(String(at).toLowerCase()));
  function cutPlate(r, c, corners) {
    const on = (k) => c > EPS && corners.includes(k), { x0, x1, y0, y1 } = r;
    const P = { frontLeft: [[x0, y0 + c], [x0 + c, y0]], frontRight: [[x1 - c, y0], [x1, y0 + c]], rearRight: [[x1, y1 - c], [x1 - c, y1]], rearLeft: [[x0 + c, y1], [x0, y1 - c]] };
    const sq = { frontLeft: [x0, y0], frontRight: [x1, y0], rearRight: [x1, y1], rearLeft: [x0, y1] };
    const ring = CORNERS.flatMap((k) => (on(k) ? P[k] : [sq[k]])).filter((q, i, l) => { const o = l[(i - 1 + l.length) % l.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > EPS; });
    const inn = (k) => (on(k) ? c : 0);
    const wall = (face, coord, a, b) => ({ face, coord, a, b, len: b - a, r: edgeRect(face, coord, a, b), outer: true });
    const edges = [wall('street', y0, x0 + inn('frontLeft'), x1 - inn('frontRight')), wall('rear', y1, x0 + inn('rearLeft'), x1 - inn('rearRight')),
      wall('left', x0, y0 + inn('frontLeft'), y1 - inn('rearLeft')), wall('right', x1, y0 + inn('frontRight'), y1 - inn('rearRight'))].filter((e) => e.len > EPS);
    for (const k of CORNERS) if (on(k)) {
      const [p, q] = P[k], len = c * Math.SQRT2, face = /Left$/.test(k) ? 'left' : 'right', coord = face === 'left' ? x0 : x1;
      const a = Math.min(p[1], q[1]), b = Math.max(p[1], q[1]);
      edges.push({ face, coord, a, b, len, r: edgeRect(face, coord, a, b), outer: true, cut: k,
        line: { x0: p[0], y0: p[1], x1: q[0], y1: q[1] }, n: [(q[1] - p[1]) / len, -(q[0] - p[0]) / len] });
    }
    return { ring, edges };
  }
  const ringOf = (fl) => fl.ring || rectRing(fl.rect);
  const plateAreaOf = (fl) => (fl.cut ? ringArea(fl.ring) : fl.rects.reduce((a, x) => a + rArea(x), 0));
  function clipLine(ring, a, b, keep = 1) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d = (q) => keep * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / L, out = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[(i - 1 + ring.length) % ring.length], q = ring[i], dp = d(p), dq = d(q);
      if ((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      if (dq >= -EPS) out.push(q);
    }
    return out.length >= 3 && Math.abs(ringArea(out)) > 1e-7 ? out : [];
  }
  const clipConvex = (ring, convex) => convex.reduce((r, a, i) => (r.length ? clipLine(r, a, convex[(i + 1) % convex.length]) : r), ring);
  function diffConvex(ring, convex) {
    const out = [];
    let rest = ring;
    convex.forEach((a, i) => {
      if (!rest.length) return;
      const b = convex[(i + 1) % convex.length], piece = clipLine(rest, a, b, -1);
      if (piece.length) out.push(piece);
      rest = clipLine(rest, a, b);
    });
    return out;
  }
  const ringsArea = (rings) => rings.reduce((a, r) => a + Math.abs(ringArea(r)), 0);
  const edgeLine = (e) => e.line || faceLine(e.r, e.face);
  const edgeNormal = (e) => e.n || FACE_N[e.face];
  function lineIn(l, n, k, convex) {
    const a = [l.x0 + n[0] * k, l.y0 + n[1] * k], dx = l.x1 - l.x0, dy = l.y1 - l.y0;
    let t0 = 0, t1 = 1;
    for (let i = 0; i < convex.length; i++) {
      const p = convex[i], q = convex[(i + 1) % convex.length], ex = q[0] - p[0], ey = q[1] - p[1];
      const d0 = ex * (a[1] - p[1]) - ey * (a[0] - p[0]), d1 = ex * dy - ey * dx;
      if (Math.abs(d1) < 1e-12) { if (d0 < 0) return null; continue; }
      const t = -d0 / d1;
      if (d1 > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    }
    if (t0 < 1e-5) t0 = 0;
    if (t1 > 1 - 1e-5) t1 = 1;
    return t1 - t0 > 1e-5 ? [t0, t1] : null;
  }
  const slantPart = (l, t0, t1) => {
    const at = (t) => l.x0 + (l.x1 - l.x0) * (t - l.y0) / (l.y1 - l.y0);
    return { x0: at(t0), y0: t0, x1: at(t1), y1: t1 };
  };
  function inRing(ring, x, y) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function distToRing(ring, x, y) {
    let d = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0;
      d = Math.min(d, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
    }
    return d;
  }
  function segOutside(a, b, rects) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    const ins = [];
    for (const r of rects) {
      let t0 = 0, t1 = 1;
      for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
        if (Math.abs(p) < 1e-12) { if (q < 0) { t0 = 1; t1 = 0; } continue; }
        const t = q / p;
        if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
      }
      if (t1 > t0) ins.push([t0, t1]);
    }
    ins.sort((u, v) => u[0] - v[0]);
    let covered = 0, end = 0;
    for (const [u, v] of ins) { if (v > end) { covered += v - Math.max(u, end); end = v; } }
    return L * (1 - covered);
  }
  const rectRing = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];

  return { ringArea, ringCcw, ringPerimeter, ringBbox, faceOfNormal, ringClean, ringEdges, joinRings, ringPieces, ringRects, segPastRings, ringInset, ringClipRect, disjoint, ringAreaIn, taperPlate, cornersAt, cutPlate, ringOf, plateAreaOf, clipConvex, diffConvex, ringsArea, edgeLine, edgeNormal, lineIn, slantPart, inRing, distToRing, segOutside, rectRing,
    bbox, diffList, edgeRect, intervalsMinus, plateEdges, inPlate, plateCorners, bandSplit, rArea, rInter, rDiff, rGrow, splitBand, faceLine, segLine, faceLen, faceCoord, bayGeom, bayBox, recessBox, FACE_N, FACE_T, facePt, offs, seg, bayPoly, outward, planSegments, windowLayout, windowQuantities, FACES };
})();

if (typeof module !== 'undefined') module.exports = BFPlan;
