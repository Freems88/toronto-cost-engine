
const BFFins = (() => {
  const EPS = 1e-6, num = (v) => (v == null || v === '' ? null : +v), sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0);
  const onFloors = (text) => { const parts = String(text == null ? '' : text).split(',').map((t) => t.trim()).filter(Boolean).map((t) => t.split('-').map(Number));
    return (n) => !parts.length || parts.some(([a, b]) => n >= a && n <= (b == null ? a : b)); };
  const wallsOf = (r, surfaces) => { const on = onFloors(r.floors);
    return surfaces.filter((s) => (s.tag === 'wall' || s.tag === 'glazing') && /^L\d+$/.test(s.floor || '') && on(+s.floor.slice(1)) && (!r.face || s.face === r.face)); };

  function measure(p, surfaces) {
    const rows = ((p.wall && p.wall.fins) || []).map((r, i) => {
      const depth = num(r.depth) != null ? +r.depth : 0.2, spacing = +r.spacing || 0, across = r.run === 'across', walls = spacing > EPS || across ? wallsOf(r, surfaces) : [];
      const area = sum(walls, (s) => s.area), long = sum(walls.filter((s) => s.geom && s.geom.kind === 'wall'), (s) => s.area / Math.max(EPS, s.geom.z1 - s.geom.z0));
      const length = num(r.length) != null ? +r.length : num(r.height) != null ? (+r.count || 0) * +r.height : across ? long * (num(r.count) != null ? +r.count : 1) : spacing > EPS ? area / spacing : 0;
      return { name: r.name || `Fins ${i + 1}`, length, depth, area: length * depth, across, spacing, walls };
    });
    return { rows, quantities: { finLength: sum(rows, (r) => r.length), finArea: sum(rows, (r) => r.area) } };
  }

  function draw(rows) {
    const quads = [];
    for (const r of rows) {
      if (r.across || !(r.spacing > EPS)) continue;
      const runs = new Map();
      for (const s of r.walls) { const g = s.geom; if (!g || g.kind !== 'wall' || g.x0 == null) continue;
        const key = [s.face, g.x0, g.y0, g.x1, g.y1].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join(); if (!runs.has(key)) runs.set(key, { face: s.face, g, spans: new Map() });
        runs.get(key).spans.set(g.z0.toFixed(3), [g.z0, g.z1]); }
      for (const { face, g, spans } of runs.values()) {
        const L = Math.hypot(g.x1 - g.x0, g.y1 - g.y0), n = Math.round(L / r.spacing); if (!n) continue;
        const [nx, ny] = { street: [0, -1], rear: [0, 1], left: [-1, 0], right: [1, 0] }[face] || [0, 0]; if (!nx && !ny) continue;
        const up = [...spans.values()].sort((a, b) => a[0] - b[0]).reduce((out, [a, b]) => { const last = out[out.length - 1]; if (last && a - last[1] < 0.01) last[1] = b; else out.push([a, b]); return out; }, []);
        for (const [z0, z1] of up) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = g.x0 + (g.x1 - g.x0) * t, y = g.y0 + (g.y1 - g.y0) * t;
          quads.push([[x, y, z0], [x + nx * r.depth, y + ny * r.depth, z0], [x + nx * r.depth, y + ny * r.depth, z1], [x, y, z1]]); }
      }
    }
    return quads.length ? { quads } : null;
  }
  return { measure, draw };
})();

if (typeof module !== 'undefined') module.exports = BFFins;
