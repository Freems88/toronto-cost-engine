
const BFParcel = (() => {
  const EPS = 1e-9;
  const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);

  function signedArea(ring) {
    let a = 0;
    for (let i = 0, n = ring.length; i < n; i++) {
      const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % n];
      a += x0 * y1 - x1 * y0;
    }
    return a / 2;
  }
  const polyArea = (rings) => rings.reduce((a, r) => a + signedArea(r), 0);
  const ccw = (ring) => (signedArea(ring) < 0 ? ring.slice().reverse() : ring);
  const cw = (ring) => (signedArea(ring) > 0 ? ring.slice().reverse() : ring);
  function inRing(ring, x, y) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  const inPoly = (rings, x, y) => rings.reduce((n, r) => n + (inRing(r, x, y) ? 1 : 0), 0) % 2 === 1;
  function orient(rings) {
    return rings.map((r, i) => (i > 0 && inRing(rings[0], ...r[0]) ? cw(r) : ccw(r)));
  }
  function clipRing(ring, r) {
    let pts = ring;
    const sides = [
      [(p) => p[0] >= r.x0, (a, b) => [r.x0, a[1] + (b[1] - a[1]) * (r.x0 - a[0]) / (b[0] - a[0])]],
      [(p) => p[0] <= r.x1, (a, b) => [r.x1, a[1] + (b[1] - a[1]) * (r.x1 - a[0]) / (b[0] - a[0])]],
      [(p) => p[1] >= r.y0, (a, b) => [a[0] + (b[0] - a[0]) * (r.y0 - a[1]) / (b[1] - a[1]), r.y0]],
      [(p) => p[1] <= r.y1, (a, b) => [a[0] + (b[0] - a[0]) * (r.y1 - a[1]) / (b[1] - a[1]), r.y1]],
    ];
    for (const [inside, cut] of sides) {
      if (!pts.length) break;
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[(i + pts.length - 1) % pts.length], b = pts[i];
        if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b));
      }
      pts = out;
    }
    return pts;
  }
  const areaIn = (rings, rects) => rects.reduce((a, rc) => a + rings.reduce((b, ring) => b + signedArea(clipRing(ring, rc)), 0), 0);
  const bboxOf = (rings) => {
    const pts = rings.flat();
    return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
      y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) };
  };
  const rectArea = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
  function rectMinus(a, b) {
    const i = { x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y0: Math.max(a.y0, b.y0), y1: Math.min(a.y1, b.y1) };
    if (i.x1 - i.x0 <= EPS || i.y1 - i.y0 <= EPS) return [a];
    const out = [];
    if (i.y0 - a.y0 > EPS) out.push({ x0: a.x0, x1: a.x1, y0: a.y0, y1: i.y0 });
    if (a.y1 - i.y1 > EPS) out.push({ x0: a.x0, x1: a.x1, y0: i.y1, y1: a.y1 });
    if (i.x0 - a.x0 > EPS) out.push({ x0: a.x0, x1: i.x0, y0: i.y0, y1: i.y1 });
    if (a.x1 - i.x1 > EPS) out.push({ x0: i.x1, x1: a.x1, y0: i.y0, y1: i.y1 });
    return out;
  }
  function coverage(rings, rects) {
    const area = polyArea(rings), inside = areaIn(rings, rects), region = rects.reduce((a, r) => a + rectArea(r), 0);
    const miss = Math.max(0, area - inside), over = Math.max(0, region - inside);
    return { area, region, inside, miss, over, missPct: area > EPS ? miss / area : 0, overPct: area > EPS ? over / area : 0 };
  }

  function projection(lon0, lat0) {
    const f = lat0 * Math.PI / 180;
    const ky = 111132.92 - 559.82 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f);
    const kx = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f);
    return { lon0, lat0, kx, ky,
      fwd: ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * ky],
      inv: ([x, y]) => [lon0 + x / kx, lat0 + y / ky] };
  }
  function decodeTile(tile, grid) {
    const Q = 1 / (grid.quantum || 1e-7);
    const ox = Math.round((grid.lon0 + tile.i * grid.cell) * Q), oy = Math.round((grid.lat0 + tile.j * grid.cell) * Q);
    return tile.p.map(([id, type, rings, addr]) => ({
      id, type,
      rings: rings.map((flat) => {
        const out = [];
        let x = ox, y = oy;
        for (let k = 0; k < flat.length; k += 2) { x += flat[k]; y += flat[k + 1]; out.push([x / Q, y / Q]); }
        return out;
      }),
      address: addr ? { label: addr[0], lon: (ox + addr[1]) / Q, lat: (oy + addr[2]) / Q, count: addr[3] || 1 } : null,
    }));
  }
  function decodeBuildings(tile, grid) {
    const Q = 1 / (grid.quantum || 1e-7);
    const ox = Math.round((grid.lon0 + tile.i * grid.cell) * Q), oy = Math.round((grid.lat0 + tile.j * grid.cell) * Q);
    return tile.b.map(([dm, rings]) => ({
      h: dm / 10,
      rings: rings.map((flat) => {
        const out = [];
        let x = ox, y = oy;
        for (let k = 0; k < flat.length; k += 2) { x += flat[k]; y += flat[k + 1]; out.push([x / Q, y / Q]); }
        return out;
      }),
    }));
  }
  const cellOf = (grid, lon, lat) => [Math.floor((lon - grid.lon0) / grid.cell), Math.floor((lat - grid.lat0) / grid.cell)];

  function union(polys, tol = 0.05) {
    const pts = [];
    const vid = ([x, y]) => {
      for (let i = 0; i < pts.length; i++) if (Math.hypot(pts[i][0] - x, pts[i][1] - y) <= tol) return i;
      pts.push([x, y]);
      return pts.length - 1;
    };
    let rings = polys.flatMap((rs) => orient(rs)).map((r) => r.map(vid));
    rings = rings.map((r) => r.filter((v, i) => v !== r[(i + 1) % r.length]));
    const onSeg = (p, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      if (L2 < EPS) return null;
      const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
      if (t <= EPS || t >= 1 - EPS) return null;
      return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) <= tol ? t : null;
    };
    const edges = [];
    for (const r of rings) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      const mids = [];
      for (let k = 0; k < pts.length; k++) {
        if (k === a || k === b) continue;
        const t = onSeg(pts[k], pts[a], pts[b]);
        if (t != null) mids.push([t, k]);
      }
      const chain = [a, ...mids.sort((p, q) => p[0] - q[0]).map((m) => m[1]), b];
      for (let k = 0; k + 1 < chain.length; k++) edges.push([chain[k], chain[k + 1]]);
    }
    const count = new Map();
    const key = (a, b) => `${a}>${b}`;
    for (const [a, b] of edges) count.set(key(a, b), (count.get(key(a, b)) || 0) + 1);
    const left = [];
    for (const [a, b] of edges) {
      const k = key(a, b), back = key(b, a);
      if (count.get(back) > 0 && count.get(k) > 0) { count.set(back, count.get(back) - 1); count.set(k, count.get(k) - 1); continue; }
      if (count.get(k) > 0) { left.push([a, b]); count.set(k, count.get(k) - 1); }
    }
    const from = new Map();
    for (const e of left) (from.get(e[0]) || from.set(e[0], []).get(e[0])).push(e);
    const used = new Set(), out = [];
    for (const e0 of left) {
      if (used.has(e0)) continue;
      const ring = [];
      let e = e0;
      while (e && !used.has(e)) {
        used.add(e); ring.push(e[0]);
        e = (from.get(e[1]) || []).find((x) => !used.has(x));
      }
      if (ring.length >= 3) out.push(dropCollinear(ring.map((v) => pts[v]), tol));
    }
    return out.filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > tol * tol)
      .sort((p, q) => signedArea(q) - signedArea(p));
  }
  function dropCollinear(ring, tol = 0.05) {
    let r = ring.slice(), changed = true;
    while (changed && r.length > 3) {
      changed = false;
      for (let i = 0; i < r.length; i++) {
        const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const d = L > EPS ? Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / L : 0;
        if (d <= tol) { r.splice(i, 1); changed = true; break; }
      }
    }
    return r;
  }

  function sides(ring, angle = 12) {
    const r = ccw(dropCollinear(ring, 0.02)), n = r.length;
    const dir = (i) => { const a = r[i], b = r[(i + 1) % n]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const turn = (i) => { let d = dir(i) - dir((i + n - 1) % n); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) * 180 / Math.PI; };
    let s0 = 0;
    for (let i = 1; i < n; i++) if (turn(i) > turn(s0)) s0 = i;
    const out = [];
    let cur = null;
    for (let k = 0; k < n; k++) {
      const i = (s0 + k) % n;
      if (!cur || turn(i) > angle) { cur = { from: i, pts: [r[i]] }; out.push(cur); }
      cur.pts.push(r[(i + 1) % n]);
    }
    return out.map((s, k) => {
      const a = s.pts[0], b = s.pts[s.pts.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { index: k, a, b, pts: s.pts, length: L, run: s.pts.reduce((t, p, i) => t + (i ? Math.hypot(p[0] - s.pts[i - 1][0], p[1] - s.pts[i - 1][1]) : 0), 0),
        u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out: [(b[1] - a[1]) / L, -(b[0] - a[0]) / L] };
    });
  }
  function distToSide(side, x, y) {
    let best = Infinity;
    for (let i = 0; i + 1 < side.pts.length; i++) {
      const [ax, ay] = side.pts[i], [bx, by] = side.pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const t = L2 > EPS ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
    }
    return best;
  }
  function streetLine(points, around, radius = 150) {
    const P = (points || []).filter((q) => !around || Math.hypot(q[0] - around[0], q[1] - around[1]) <= radius);
    if (P.length < 4) return null;
    const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cy = P.reduce((a, q) => a + q[1], 0) / P.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of P) { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy); }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), u = [Math.cos(th), Math.sin(th)];
    const along = P.reduce((a, [x, y]) => a + ((x - cx) * u[0] + (y - cy) * u[1]) ** 2, 0);
    const across = P.reduce((a, [x, y]) => a + (-(x - cx) * u[1] + (y - cy) * u[0]) ** 2, 0);
    if (along < 2.5 * 2.5 * across) return null;
    return { c: [cx, cy], u, n: P.length };
  }
  function chooseSide(sideList, opts = {}) {
    const { point, neighbours, street } = opts;
    const isOpen = (s) => {
      if (!neighbours || !neighbours.length) return true;
      const probes = [0.25, 0.5, 0.75].map((t) => [s.a[0] + (s.b[0] - s.a[0]) * t + s.out[0] * 0.5, s.a[1] + (s.b[1] - s.a[1]) * t + s.out[1] * 0.5]);
      return probes.filter(([x, y]) => !neighbours.some((nb) => inPoly(nb, x, y))).length >= 2;
    };
    const real = sideList.filter((s) => s.length > 1);
    const all = real.length ? real : sideList;
    const open = all.filter(isOpen);
    const mid = (s) => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    if (street) {
      const par = all.filter((s) => Math.abs(s.u[0] * street.u[0] + s.u[1] * street.u[1]) >= Math.cos(25 * Math.PI / 180));
      const pool = par.filter((s) => open.includes(s)).length ? par.filter((s) => open.includes(s)) : par;
      if (pool.length) {
        const off = (s) => { const [x, y] = mid(s); return Math.abs(-(x - street.c[0]) * street.u[1] + (y - street.c[1]) * street.u[0]); };
        return { index: pool.reduce((b, s) => (off(s) < off(b) ? s : b)).index, reason: 'street' };
      }
    }
    let pool = open.length ? open : all;
    if (point && !inRing(sideList.flatMap((s) => s.pts.slice(0, -1)), point[0], point[1])) {
      const facing = pool.filter((s) => { const [x, y] = mid(s); return s.out[0] * (point[0] - x) + s.out[1] * (point[1] - y) > 0; });
      if (facing.length) pool = facing;
    }
    return { index: pool.reduce((b, s) => (s.length < b.length ? s : b)).index, reason: 'shortest' };
  }
  const streetSide = (sideList, opts) => chooseSide(sideList, opts).index;

  function toFrame(rings, side) {
    const [ox, oy] = side.a, [ux, uy] = side.u;
    return rings.map((r) => r.map(([x, y]) => [(x - ox) * ux + (y - oy) * uy, -(x - ox) * uy + (y - oy) * ux]));
  }
  function argmin(f, lo, hi, it = 60) {
    const g = (Math.sqrt(5) - 1) / 2;
    let a = lo, b = hi, c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
    for (let k = 0; k < it && b - a > 1e-7; k++) {
      if (fc <= fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); }
      else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
    }
    return (a + b) / 2;
  }
  function bestRect(F) {
    const B = bboxOf(F), A = polyArea(F);
    const cost = (r) => rectArea(r) - 2 * areaIn(F, [r]);
    const r = { ...B };
    for (let round = 0; round < 4; round++) {
      r.x0 = argmin((v) => cost({ ...r, x0: v }), B.x0, (B.x0 + B.x1) / 2);
      r.x1 = argmin((v) => cost({ ...r, x1: v }), (B.x0 + B.x1) / 2, B.x1);
      r.y0 = argmin((v) => cost({ ...r, y0: v }), B.y0, (B.y0 + B.y1) / 2);
      r.y1 = argmin((v) => cost({ ...r, y1: v }), (B.y0 + B.y1) / 2, B.y1);
    }
    for (const k of ['x0', 'x1', 'y0', 'y1']) if (Math.abs(r[k] - B[k]) < 1e-3) r[k] = B[k];
    return { rect: r, cost: cost(r) + A };
  }
  function bestL(F) {
    const B = bboxOf(F), xs = [...new Set(F.flat().map((p) => p[0]))], ys = [...new Set(F.flat().map((p) => p[1]))];
    let best = null;
    for (const corner of ['rearRight', 'rearLeft', 'frontRight', 'frontLeft']) {
      const right = /Right$/.test(corner), rear = /^rear/.test(corner);
      for (const x of xs) for (const y of ys) {
        const n = { x0: right ? x : B.x0, x1: right ? B.x1 : x, y0: rear ? y : B.y0, y1: rear ? B.y1 : y };
        const na = rectArea(n);
        if (na < 0.1 * rectArea(B) || n.x1 - n.x0 > 0.9 * (B.x1 - B.x0) || n.y1 - n.y0 > 0.9 * (B.y1 - B.y0)) continue;
        if (areaIn(F, [n]) > 0.02 * na) continue;
        if (!best || na > best.area) best = { corner, notch: n, area: na };
      }
    }
    return best && { rect: B, corner: best.corner, notch: best.notch };
  }

  function fitLot(rings, opts = {}) {
    const P = orient(rings);
    const sideList = sides(P[0]);
    const ctr = P[0].reduce((a, q) => [a[0] + q[0] / P[0].length, a[1] + q[1] / P[0].length], [0, 0]);
    const street = opts.street || (opts.streetPoints ? streetLine(opts.streetPoints, ctr) : null);
    const chosen = opts.side != null && sideList[opts.side] ? { index: opts.side, reason: 'chosen' } : chooseSide(sideList, { ...opts, street });
    const si = chosen.index;
    const side = sideList[si];
    const dirs = [side.u];
    for (const s of sideList) {
      if (s.index === si || s.length <= 1 || Math.abs(s.u[0] * side.u[0] + s.u[1] * side.u[1]) > Math.sin(25 * Math.PI / 180)) continue;
      let d = [s.u[1], -s.u[0]];
      if (d[0] * side.u[0] + d[1] * side.u[1] < 0) d = [-d[0], -d[1]];
      dirs.push(d);
    }
    const tries = dirs.map((u) => { const F = toFrame(P, { a: side.a, u }), b = bestRect(F); return { u, F, R: b.rect, cost: b.cost }; });
    const pickT = tries.reduce((b, t) => (t.cost < b.cost - 1e-6 ? t : b));
    const F = pickT.F, R = pickT.R;
    const tol = opts.tolerance ?? 0.05;
    const toLot = (pts, o) => pts.map(([s, t]) => [s - o.x0, t - o.y0]);
    const lotRect = (o, r) => ({ x0: r.x0 - o.x0, x1: r.x1 - o.x0, y0: r.y0 - o.y0, y1: r.y1 - o.y0 });
    const rect = { frontage: R.x1 - R.x0, depth: R.y1 - R.y0, offset: [R.x0, R.y0],
      outline: F.map((r) => toLot(r, R)), ...coverage(F, [R]) };
    rect.poor = rect.missPct > tol || rect.overPct > tol;
    let L = null;
    const Lb = opts.rectOnly ? null : bestL(F);
    if (Lb) {
      const B = Lb.rect, N = lotRect(B, Lb.notch);
      L = { frontage: B.x1 - B.x0, depth: B.y1 - B.y0, offset: [B.x0, B.y0], corner: Lb.corner, notch: N,
        width: N.x1 - N.x0, notchDepth: N.y1 - N.y0, outline: F.map((r) => toLot(r, B)), ...coverage(F, rectMinus(B, Lb.notch)) };
      L.poor = L.missPct > tol || L.overPct > tol;
    }
    const err = (f) => f.miss + f.over;
    if (L && err(L) >= err(rect) - 1e-6) L = null;
    const best = L && err(L) <= 0.5 * err(rect) && err(rect) > tol * rect.area ? 'L' : 'rect';
    return { side: si, sideReason: chosen.reason, street, sides: sideList.map((s) => ({ index: s.index, a: s.a, b: s.b, pts: s.pts, length: s.length })), rect, L, best, tolerance: tol,
      frame: { origin: side.a, u: pickT.u } };
  }

  function worldToLot(fit, f, [x, y]) {
    const [ox, oy] = fit.frame.origin, [ux, uy] = fit.frame.u;
    return [(x - ox) * ux + (y - oy) * uy - f.offset[0], -(x - ox) * uy + (y - oy) * ux - f.offset[1]];
  }
  function lotToWorld(fit, f, [x, y]) {
    const [ox, oy] = fit.frame.origin, [ux, uy] = fit.frame.u, s = x + f.offset[0], t = y + f.offset[1];
    return [ox + s * ux - t * uy, oy + s * uy + t * ux];
  }

  function lotParams(fit, which = fit.best) {
    const f = which === 'L' && fit.L ? fit.L : fit.rect;
    const r2 = (v) => Math.round(v * 100) / 100;
    const out = { site: { frontage: r2(f.frontage), depth: r2(f.depth) } };
    out.shape = which === 'L' && fit.L
      ? { type: 'L', corner: f.corner, width: r2(f.width), depth: r2(f.notchDepth), fromStorey: 1 }
      : { type: 'rect' };
    return out;
  }

  function clipSeg([ax, ay], [bx, by], r) {
    const dx = bx - ax, dy = by - ay;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, ax - r.x0], [dx, r.x1 - ax], [-dy, ay - r.y0], [dy, r.y1 - ay]]) {
      if (Math.abs(p) < EPS) { if (q < 0) return null; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    if (t1 - t0 < EPS) return null;
    return { x0: ax + t0 * dx, y0: ay + t0 * dy, x1: ax + t1 * dx, y1: ay + t1 * dy };
  }
  function siteContext(rings, box, buildings, lot) {
    const parcels = [], edges = [];
    for (const ring of rings || []) {
      if (!Array.isArray(ring) || ring.length < 3) continue;
      const c = clipRing(ccw(ring), box);
      if (c.length >= 3 && signedArea(c) > 0.01) parcels.push(c);
      for (let i = 0; i < ring.length; i++) {
        const s = clipSeg(ring[i], ring[(i + 1) % ring.length], box);
        if (s) edges.push(s);
      }
    }
    const blocks = [];
    let onLot = 0, cutN = 0;
    const around = lot ? [
      { x0: box.x0, x1: lot.x0, y0: box.y0, y1: box.y1 }, { x0: lot.x1, x1: box.x1, y0: box.y0, y1: box.y1 },
      { x0: lot.x0, x1: lot.x1, y0: box.y0, y1: lot.y0 }, { x0: lot.x0, x1: lot.x1, y0: lot.y1, y1: box.y1 },
    ].filter((r) => r.x1 - r.x0 > EPS && r.y1 - r.y0 > EPS) : [box];
    const thick = (ring) => { const a = signedArea(ring); let per = 0; for (let i = 0; i < ring.length; i++) { const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length]; per += Math.hypot(x1 - x0, y1 - y0); } return per > 0 ? 2 * a / per : 0; };
    for (const b of buildings || []) {
      if (!b || !(b.h > 0) || !Array.isArray(b.rings) || !b.rings.length || b.rings[0].length < 3) continue;
      const poly = b.rings.map((r, i) => (i ? cw(r) : ccw(r)));
      const a = polyArea(poly);
      if (a <= 0.01) continue;
      const on = lot ? areaIn(poly, [lot]) : 0;
      if (on > a / 2) { onLot++; continue; }
      const regions = on > 0.01 ? around : [box];
      if (on > 0.01) cutN++;
      for (const rg of regions) {
        const outline = clipRing(poly[0], rg);
        if (outline.length < 3 || signedArea(outline) <= 0.01 || (regions === around && thick(outline) < 0.3)) continue;
        const courts = poly.slice(1).map((r) => clipRing(r, rg)).filter((r) => r.length >= 3 && -signedArea(r) > 0.01);
        blocks.push({ h: b.h, rings: [outline, ...courts] });
      }
    }
    return { box, parcels, edges, buildings: blocks, onLot, cut: cutN };
  }

  const pavementFor = (row, R) => {
    for (const t of R.pavement) if (row <= t.upTo + EPS) return t.value;
    return null;
  };
  const val = (x) => (x && typeof x === 'object' ? x.value : x);
  function streetBands(rings, box, rules, o = {}) {
    if (!rules || !Array.isArray(rules.pavement)) return null;
    const R = { gap: val(rules.gap) ?? 1, lane: val(rules.lane) ?? 10, maxStreet: val(rules.maxStreet) ?? 45, pavement: rules.pavement };
    const smooth = o.smooth ?? 0.75;
    const polys = (rings || []).filter((r) => Array.isArray(r) && r.length >= 3).map((r) => [r]);
    if (!polys.length) return null;
    const blocks = union(polys).map((r) => (r.length > 3 ? dropCollinear(r, smooth) : r)).filter((r) => r.length >= 3);
    const edges = [];
    for (const ring of blocks) {
      const start = edges.length;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.05) continue;
        const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        edges.push({ a, b, L, u, n: [u[1], -u[0]], ring: blocks.indexOf(ring) });
      }
      for (let k = start; k < edges.length; k++) { edges[k].prev = k === start ? edges.length - 1 : k - 1; edges[k].next = k === edges.length - 1 ? start : k + 1; }
    }
    const ray = (p, n, self) => {
      let best = Infinity;
      for (let k = 0; k < edges.length; k++) {
        if (k === self) continue;
        const { a, b } = edges[k], ex = b[0] - a[0], ey = b[1] - a[1];
        const den = n[0] * ey - n[1] * ex;
        if (Math.abs(den) < EPS) continue;
        const qx = a[0] - p[0], qy = a[1] - p[1];
        const s = (qx * ey - qy * ex) / den, v = (qx * n[1] - qy * n[0]) / den;
        if (s > 0.01 && v >= -EPS && v <= 1 + EPS && s < best) best = s;
      }
      return best;
    };
    const inBox = (e) => !box || clipSeg(e.a, e.b, { x0: box.x0 - 1, x1: box.x1 + 1, y0: box.y0 - 1, y1: box.y1 + 1 });
    const T = [0.1, 0.3, 0.5, 0.7, 0.9];
    edges.forEach((e, k) => {
      e.kind = 'none'; e.W = 0;
      if (!inBox(e)) { e.kind = 'outside'; return; }
      const hits = T.map((t) => ray([e.a[0] + t * (e.b[0] - e.a[0]), e.a[1] + t * (e.b[1] - e.a[1])], e.n, k)).sort((x, y) => x - y);
      const row = hits[2];
      e.row = row;
      if (!(row < Infinity) || row > R.maxStreet + EPS) { e.kind = 'unread'; return; }
      if (row < R.gap) { e.kind = 'gap'; return; }
      if (row <= R.lane + EPS) { e.kind = 'lane'; return; }
      e.kind = 'street'; e.pavement = pavementFor(row, R); e.W = Math.max(0, (row - e.pavement) / 2);
      if (!(e.W > 0)) e.kind = 'none';
    });
    const off = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
    const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
    const bands = [], kerbs = [];
    const addRing = (ring) => { const c = box ? clipRing(ccw(ring), box) : ccw(ring); if (c.length >= 3 && signedArea(c) > 1e-4) bands.push(c); };
    const addSeg = (p, q) => { const s = box ? clipSeg(p, q, box) : { x0: p[0], y0: p[1], x1: q[0], y1: q[1] }; if (s && Math.hypot(s.x1 - s.x0, s.y1 - s.y0) > 1e-3) kerbs.push(s); };
    const meet = (p, u, q, v) => { const d = cross(u, v); return Math.abs(d) < 1e-6 ? null : cross([q[0] - p[0], q[1] - p[1]], v) / d; };
    for (const e of edges) {
      if (e.kind !== 'street') continue;
      addRing([off(e.a, e.n, -smooth), off(e.b, e.n, -smooth), off(e.b, e.n, e.W), off(e.a, e.n, e.W)]);
      let p = off(e.a, e.n, e.W), q = off(e.b, e.n, e.W);
      for (const [nb, atEnd] of [[edges[e.next], true], [edges[e.prev], false]]) {
        if (nb.kind !== 'street') continue;
        const turn = atEnd ? cross(e.u, nb.u) : cross(nb.u, e.u);
        if (turn >= -1e-6) continue;
        const t = meet(off(e.a, e.n, e.W), e.u, off(nb.a, nb.n, nb.W), nb.u);
        if (t == null || t < -e.L || t > 2 * e.L) continue;
        if (atEnd && t < e.L) q = off(off(e.a, e.n, e.W), e.u, t);
        if (!atEnd && t > 0) p = off(off(e.a, e.n, e.W), e.u, t);
      }
      addSeg(p, q);
      const nb = edges[e.next];
      if (nb.kind === 'street' && cross(e.u, nb.u) > 1e-6) {
        const r = Math.min(e.W, nb.W), a0 = Math.atan2(e.n[1], e.n[0]);
        let a1 = Math.atan2(nb.n[1], nb.n[0]);
        while (a1 < a0) a1 += 2 * Math.PI;
        const steps = Math.max(1, Math.ceil((a1 - a0) / (Math.PI / 12)));
        const arc = [];
        for (let s = 0; s <= steps; s++) { const t = a0 + (a1 - a0) * s / steps; arc.push([e.b[0] + r * Math.cos(t), e.b[1] + r * Math.sin(t)]); }
        addRing([e.b, ...arc]);
        for (let s = 0; s + 1 < arc.length; s++) addSeg(arc[s], arc[s + 1]);
      }
    }
    const segments = edges.filter((e) => e.kind !== 'outside').map((e) => ({ a: e.a, b: e.b, kind: e.kind, row: e.row, pavement: e.pavement ?? null, boulevard: e.W }));
    return { bands, kerbs, segments };
  }

  const EXISTING = { storeyHeight: 3.0, roofAllowance: 1.5, basements: 0 };
  function existingOnLot(buildings, lot, o = {}) {
    const k = { ...EXISTING, ...o }, out = [];
    for (const b of buildings || []) {
      if (!b || !(b.h > 0) || !Array.isArray(b.rings) || !b.rings.length || b.rings[0].length < 3) continue;
      const poly = b.rings.map((r, i) => (i ? cw(r) : ccw(r)));
      const whole = polyArea(poly);
      const a = whole > 0.01 ? areaIn(poly, [lot]) : 0;
      if (!(a > 0.01)) continue;
      const storeys = Math.max(1, Math.round((b.h - k.roofAllowance) / k.storeyHeight));
      out.push({ footprint: a, wholeFootprint: whole, h: b.h, storeys, basements: k.basements, area: a * (storeys + k.basements) });
    }
    return { buildings: out, area: out.reduce((s, x) => s + x.area, 0), assumptions: k };
  }

  function lotCoverage(outline, lot, notch) {
    const rings = orient(outline);
    const rects = notch ? rectMinus(lot, notch) : [lot];
    const c = coverage(rings, rects);
    return { ...c, working: [
      `Parcel ${n2(c.area)} m²; lot ${notch ? `${n2(lot.x1 - lot.x0)} × ${n2(lot.y1 - lot.y0)} m less the L notch ${n2(notch.x1 - notch.x0)} × ${n2(notch.y1 - notch.y0)} m` : `${n2(lot.x1 - lot.x0)} × ${n2(lot.y1 - lot.y0)} m`} = ${n2(c.region)} m²`,
      `Parcel inside the lot ${n2(c.inside)} m²; missed ${n2(c.miss)} m² (${(c.missPct * 100).toFixed(1)}%), overhung ${n2(c.over)} m² (${(c.overPct * 100).toFixed(1)}%)`,
    ] };
  }

  return { signedArea, polyArea, inRing, inPoly, orient, clipRing, areaIn, coverage, rectMinus, bboxOf,
    projection, decodeTile, decodeBuildings, existingOnLot, cellOf, union, dropCollinear, sides, streetSide, chooseSide, streetLine, distToSide, toFrame, fitLot, lotParams, lotCoverage, worldToLot, lotToWorld, clipSeg, siteContext, streetBands };
})();

if (typeof module !== 'undefined') module.exports = BFParcel;
