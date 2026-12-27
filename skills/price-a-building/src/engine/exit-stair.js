
const BFExitStair = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringOf, inRing } = inNode ? require('../plan.js') : BFPlan;
  const { EPS } = inNode ? require('./common.js') : BFCommon;

  const ACROSS = 2.3, FLIGHT = 1.1, GUARD = 1.07, POST = 0.12;

  function plan(p, stack) {
    const E = p.egress || {}, above = stack.filter((f) => f.type !== 'basement');
    if (!E.exteriorStair || !above.length) return null;
    const riser = p.core.stairRiser || 0.185, going = p.core.stairGoing || 0.28;
    const levels = [...(above[0].z0 > EPS ? [{ z: 0, floor: null }] : []), ...above.map((f) => ({ z: f.z0, floor: f }))];
    const storeys = levels.slice(1).map((to, i) => {
      const n = Math.ceil((to.z - levels[i].z) / riser - 1e-9), first = Math.ceil(n / 2);
      return { from: levels[i], to, risers: n, flights: [first, n - first] };
    });
    if (!storeys.length) return null;
    const run = Math.max(1, ...storeys.map((s) => s.flights[0] - 1)) * going;
    const land = Math.max(0.9, (E.exteriorStairLanding ?? 5) / 2 / ACROSS), long = 2 * land + run;
    const wall = Math.max(...storeys.map((s) => s.to.floor.rect.y1)), r = above[0].rect, width = r.x1 - r.x0;
    const along = long > p.site.depth - wall + EPS && long <= width + EPS;
    const PO = p.porches || {}, porchRight = PO.rearAlign === 'right' && +PO.rearWidth > EPS && +PO.rearDepth > EPS;
    const given = E.exteriorStairAt === 'left' || E.exteriorStairAt === 'right', end = given ? E.exteriorStairAt : porchRight ? 'left' : 'right';
    return { end, given, along, wall, run, land, long, storeys, width: along ? long : ACROSS };
  }

  function pieces(p, stack) {
    const S = plan(p, stack);
    if (!S) return null;
    const { land: L, run, long, along, end } = S, r = stack.find((f) => f.type !== 'basement').rect;
    const x0 = end === 'left' ? r.x0 : r.x1 - S.width, x1 = x0 + S.width;
    const wall = Math.max(S.wall, ...stack.flatMap((f) => (f.balconies || []).filter((b) => b.face === 'rear' && b.type === 'projecting' && b.box.x0 < x1 - EPS && b.box.x1 > x0 + EPS).map((b) => b.box.y1)));
    const at = (u, v) => (along ? [end === 'left' ? r.x0 + long - u : r.x1 - long + u, wall + v]
      : [end === 'left' ? r.x0 + v : r.x1 - v, wall + u]);
    const quads = [], quad = (part, ...pts) => quads.push({ part, pts: pts.map(([u, v, z]) => [...at(u, v), z]) });
    const upright = (part, a, b, za, zb, h) => quad(part, [...a, za], [...b, zb], [...b, zb + h], [...a, za + h]);
    const rail = (a, b, za, zb = za) => {
      upright('rail', a, b, za + GUARD - 0.06, zb + GUARD - 0.06, 0.06);
      upright('rail', a, b, za + 0.12, zb + 0.12, 0.04);
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.28)), t = 0.025, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let i = 0; i <= n; i++) {
        const k = Math.min(i / n, 1 - t / d), m = k + t / d, q = (s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], z = za + (zb - za) * k;
        quad('rail', [...q(k), z], [...q(m), z], [...q(m), z + GUARD], [...q(k), z + GUARD]);
      }
    };
    const platform = (u0, u1, z) => {
      quad('landing', [u0, 0, z], [u1, 0, z], [u1, ACROSS, z], [u0, ACROSS, z]);
      const ring = [[u0, 0], [u1, 0], [u1, ACROSS], [u0, ACROSS]];
      ring.forEach((a, i) => upright('stringer', a, ring[(i + 1) % 4], z - 0.2, z - 0.2, 0.2));
    };
    let landings = 0;
    const flight = (u0, u1, v0, z0, z1, n) => {
      const dz = (z1 - z0) / n, du = (u1 - u0) / Math.max(1, n - 1), v1 = v0 + FLIGHT;
      for (let k = 1; k < n; k++) quad('tread', [u0 + (k - 1) * du, v0, z0 + k * dz], [u0 + k * du, v0, z0 + k * dz], [u0 + k * du, v1, z0 + k * dz], [u0 + (k - 1) * du, v1, z0 + k * dz]);
      for (const v of [v0, v1]) { upright('stringer', [u0, v], [u1, v], Math.max(z0 - 0.1, 0), z1 - 0.1, 0.25); rail([u0, v], [u1, v], z0 + dz, z1); }
    };
    S.storeys.forEach((s, i) => {
      const [a, b] = s.flights, za = s.from.z, zb = s.to.z, mid = za + (zb - za) * a / s.risers, um = L + run, f = s.to.floor;
      flight(L, um, 0, za, mid, a);
      if (b > 0) flight(um, L, ACROSS - FLIGHT, mid, zb, b);
      platform(um, long, mid);
      rail([long, 0], [long, ACROSS], mid); rail([um, 0], [long, 0], mid); rail([um, ACROSS], [long, ACROSS], mid);
      platform(0, L, zb);
      landings += 2;
      if (along) { rail([0, 0], [0, ACROSS], zb); rail([0, ACROSS], [L, ACROSS], zb); }
      else { rail([0, 0], [L, 0], zb); rail([0, ACROSS], [L, ACROSS], zb); }
      if (i === S.storeys.length - 1) rail([L, 0], [L, ACROSS - FLIGHT], zb);
      const gap = wall - f.rect.y1;
      if (gap > EPS) {
        const [u0, u1, v0, v1] = along ? [0, L, -gap, 0] : [-gap, 0, 0, ACROSS];
        quad('landing', [u0, v0, zb + 0.02], [u1, v0, zb + 0.02], [u1, v1, zb + 0.02], [u0, v1, zb + 0.02]);
      }
    });
    const last = S.storeys[S.storeys.length - 1], top = last.to.z + GUARD, half = last.from.z + (last.to.z - last.from.z) * last.flights[0] / last.risers + GUARD, h = POST / 2;
    const posts = [[h, h], [h, ACROSS - h], [long - h, h], [long - h, ACROSS - h], [L, ACROSS - h], [L + run, ACROSS - h]]
      .map(([u, v]) => { const [x, y] = at(u, v); return { x, y, size: POST, z0: 0, z1: u > L ? half : top }; });
    return { quads, posts, risers: S.storeys.reduce((a, s) => a + s.risers, 0), landings, along, end };
  }

  function stepLandings(stack, surfaces) {
    const g1 = stack.find((f) => f.type !== 'basement');
    if (!g1) return [];
    const inside = (x, y) => (g1.cut || g1.ring ? inRing(ringOf(g1), x, y) : g1.rects.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1));
    const out = [];
    for (const s of surfaces) {
      const g = s.geom;
      if (s.tag !== 'porchStair' || s.porch || !g || g.kind !== 'steps' || !g.steps.length || g.z0 < -EPS) continue;
      const top = g.steps[0].edge, d = Math.sign(top - g.bottom), mid = (g.x0 + g.x1) / 2, STEP = 0.02;
      const xy = (e, a) => (g.axis === 'x' ? [e, a] : [a, e]);
      let k = g.landing ? g.landing / STEP : 0;
      while (!g.landing && k <= 150 && !inside(...xy(top + d * k * STEP, mid))) k++;
      if (!g.landing && (k < 5 || k > 150)) continue;
      const e1 = top + d * k * STEP, z = g.steps[0].z + g.rise, P = (e, a, h) => [...xy(e, a), h];
      const quad = (...pts) => out.push({ part: 'step', pts });
      quad(P(top, g.x0, z), P(e1, g.x0, z), P(e1, g.x1, z), P(top, g.x1, z));
      for (const a of [g.x0, g.x1]) quad(P(top, a, 0), P(e1, a, 0), P(e1, a, z), P(top, a, z));
    }
    return out;
  }

  function outside(p, stack, surfaces) {
    const stair = pieces(p, stack), steps = stepLandings(stack, surfaces);
    return { quads: [...(stair ? stair.quads : []), ...steps], posts: stair ? stair.posts : [], stair: stair && { risers: stair.risers, landings: stair.landings, along: stair.along, end: stair.end } };
  }

  return { plan, outside };
})();

if (typeof module !== 'undefined') module.exports = BFExitStair;
