
const BFCrown = (() => {
  const EPS = 1e-6, sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0), num = (v) => (v == null || v === '' ? null : +v);
  const cross = (a, b, c) => { const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
    return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
  const polyArea = (q) => { let a = 0; for (let i = 1; i + 1 < q.length; i++) a += cross(q[0], q[i], q[i + 1]); return a; };
  const pathLength = (path) => (path || []).reduce((a, q, i) => a + (i ? Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) : 0), 0);

  function screens(p, stack) {
    const C = p.crown || {}, up = stack.filter((f) => f.type !== 'basement'), top = up[up.length - 1];
    return (C.screens || []).map((r, i) => {
      const under = up.find((f) => f.label === r.above) || top, z = under ? under.z1 : 0;
      const length = num(r.length) != null ? +r.length : pathLength(r.path), height = +r.height || 0;
      const area = num(r.area) != null ? +r.area : (r.panels || []).length ? sum(r.panels, polyArea) : length * height;
      const backup = ['concrete', 'none'].includes(r.backup) ? r.backup : 'steel', skin = ['louvre', 'none'].includes(r.skin) ? r.skin : 'glass';
      const wall = backup === 'concrete' ? (num(r.backupArea) != null ? +r.backupArea : area) : 0, thickness = num(r.thickness) != null ? +r.thickness : +C.wallThickness || 0;
      const quads = (r.panels || []).map((q) => q.map(([x, y, h]) => [x, y, z + h]));
      if (!quads.length && height > EPS) (r.path || []).forEach((b, k) => { if (!k) return; const a = r.path[k - 1]; quads.push([[...a, z], [...b, z], [...b, z + height], [...a, z + height]]); });
      return { name: r.name || `Screen ${i + 1}`, above: under ? under.label : null, z, area, skin, backup, steel: backup === 'steel' ? area * (num(r.steel) != null ? +r.steel : +C.steel || 0) : 0,
        wallArea: wall, thickness, concrete: wall * thickness, quads };
    });
  }

  function beams(p, stack) {
    const S = p.structure, below = new Set(stack.filter((f) => f.type === 'basement').map((f) => f.label));
    return (S.beams || []).map((r) => {
      const drawn = num(r.length) != null, n = num(r.count) == null ? 1 : +r.count;
      const form = drawn ? n * r.length * 2 * r.depth : +r.form, volume = drawn ? n * r.length * r.width * r.depth : num(r.concrete) != null ? +r.concrete : form * S.beamConcrete;
      return { floor: r.floor, form, volume, below: below.has(r.floor) };
    });
  }

  const measure = (p, stack) => {
    const R = screens(p, stack), B = beams(p, stack);
    return { screens: R, beams: B, quantities: {
      crownGlassArea: sum(R.filter((r) => r.skin === 'glass'), (r) => r.area), crownLouvreArea: sum(R.filter((r) => r.skin === 'louvre'), (r) => r.area), crownSteel: sum(R, (r) => r.steel),
      crownWallArea: sum(R, (r) => r.wallArea), crownWallConcrete: sum(R, (r) => r.concrete),
      beamForms: sum(B, (r) => r.form), beamConcrete: sum(B, (r) => r.volume), beamConcreteBelow: sum(B.filter((r) => r.below), (r) => r.volume) } };
  };

  function lean(p, stack, surfaces) {
    for (const [label, by] of Object.entries((p.crown || {}).lean || {})) {
      const l = +by.left || 0, r = +by.right || 0, f = stack.find((x) => x.label === label);
      if (!f || !(l > EPS || r > EPS)) continue;
      const own = surfaces.filter((s) => s.floor === label && s.geom && s.tag !== 'floorSlab'), xs = own.filter((s) => s.geom.kind === 'wall').flatMap((s) => [s.geom.x0, s.geom.x1]);
      if (!xs.length) continue;
      const x0 = Math.min(...xs) + l, x1 = Math.max(...xs) - r, kept = new Map(), clip = (x) => Math.min(x1, Math.max(x0, x));
      const inside = (list) => { if (!list) return list; if (!kept.has(list)) kept.set(list, list.filter((o) => Math.min(o.a[0], o.b[0]) >= x0 - EPS && Math.max(o.a[0], o.b[0]) <= x1 + EPS)); return kept.get(list); };
      for (const s of own) {
        const g = s.geom;
        if (g.kind === 'wall' && Math.abs(g.x0 - g.x1) < EPS && s.tag !== 'parapet') { if ((l > EPS && g.x0 < x0) || (r > EPS && g.x0 > x1)) { s.geom = null; if (s.windows) s.windows = null; } }
        else if (g.kind === 'wall') { s.geom = { ...g, x0: clip(g.x0), x1: clip(g.x1) }; if (s.openings) s.openings = inside(s.openings); if (s.windows) s.windows = inside(s.windows); }
        else if (g.kind === 'h' && g.rects) s.geom = { ...g, rects: g.rects.map((q) => ({ ...q, x0: clip(q.x0), x1: clip(q.x1) })).filter((q) => q.x1 - q.x0 > EPS) };
      }
    }
  }
  const draw = (rows) => { const out = rows.flatMap((r) => r.quads.map((pts) => ({ pts, skin: r.skin === 'none' ? 'concrete' : r.skin }))); return out.length ? { quads: out } : null; };

  return { measure, lean, draw };
})();

if (typeof module !== 'undefined') module.exports = BFCrown;
