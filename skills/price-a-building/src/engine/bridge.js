
const BFBridge = (() => {
  const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0), num = (v, d = 0) => (v == null || v === '' ? d : +v);

  function one(r, B, i) {
    const L = num(r.length), W = num(r.width), h = num(r.height, 3), k = Math.min(1, num(r.share, 1)), sides = 2 * L, n = num(r.columns);
    const faces = sides * h, glass = faces * Math.min(1, num(r.glass)), spandrel = faces * Math.min(1 - Math.min(1, num(r.glass)), num(r.spandrel)), solid = faces - glass - spandrel;
    const band = sides * num(r.band), parapet = sides * num(r.parapet), posts = n * num(r.columnFace) * num(r.columnClear);
    const tall = num(r.columnClear) + num(r.band) + h, c = B.column;
    const deck = (b) => ({ form: L * W + sides * (2 * b.depth + B.slab), concrete: L * W * B.slab + sides * b.width * b.depth });
    const floor = deck(B.floorBeam), roof = deck(B.roofBeam), other = r.bandCladding || r.cladding, clad = {};
    clad[r.cladding] = solid + parapet + posts; clad[other] = (clad[other] || 0) + band;
    const q = { area: L * W, glass, spandrel, solid, band, parapetLength: num(r.parapet) > 0 ? sides : 0, parapet, clad: solid + parapet + posts + band, angles: ['brick', 'stone'].includes(r.cladding) ? sides : 0,
      columnForm: n * 4 * c * tall, columnConcrete: n * c * c * tall, floorForm: floor.form, floorConcrete: floor.concrete, roofForm: roof.form, roofConcrete: roof.concrete,
      inside: L * Math.max(0, W - 2 * B.wall), doors: num(r.doors), joints: num(r.joints) };
    return { name: r.name || `Bridge ${i + 1}`, length: L, width: W, share: k, columns: n, ...Object.fromEntries(Object.entries(q).map(([x, v]) => [x, v * k])), cladding: Object.fromEntries(Object.entries(clad).map(([x, v]) => [x, v * k])) };
  }

  function measure(p) {
    const B = p.bridge || {}, R = (B.rows || []).map((r, i) => one(r, B, i)), cladding = {};
    for (const r of R) for (const [m, a] of Object.entries(r.cladding)) cladding[m] = (cladding[m] || 0) + a;
    return { rows: R, quantities: { bridgeArea: sum(R, 'area'), bridgeGlassArea: sum(R, 'glass'), bridgeSpandrelArea: sum(R, 'spandrel'), bridgeSolidArea: sum(R, 'solid'), bridgeBandArea: sum(R, 'band'), bridgeCladArea: sum(R, 'clad'),
      bridgeParapetLength: sum(R, 'parapetLength'), bridgeParapetArea: sum(R, 'parapet'), bridgeAngles: sum(R, 'angles'), bridgeColumnForm: sum(R, 'columnForm'), bridgeColumnConcrete: sum(R, 'columnConcrete'),
      bridgeFloorForm: sum(R, 'floorForm'), bridgeFloorConcrete: sum(R, 'floorConcrete'), bridgeRoofForm: sum(R, 'roofForm'), bridgeRoofConcrete: sum(R, 'roofConcrete'),
      bridgeInsideArea: sum(R, 'inside'), bridgeDoors: sum(R, 'doors'), bridgeJoints: sum(R, 'joints'), ...(R.length ? { bridgeCladding: cladding } : {}) } };
  }
  const TALL = 0.8, BAY = 4.5;
  function draw(p) {
    const quads = [];
    for (const r of (p.bridge || {}).rows || []) {
      if (!Array.isArray(r.at) || !Array.isArray(r.to)) continue;
      const far = Math.hypot(r.to[0] - r.at[0], r.to[1] - r.at[1]); if (!(far > 0)) continue;
      const u = [(r.to[0] - r.at[0]) / far, (r.to[1] - r.at[1]) / far], n = [-u[1], u[0]], L = num(r.length) * Math.min(1, num(r.share, 1)), w = num(r.width) / 2, h = num(r.height, 3);
      const z0 = num(r.columnClear), z1 = z0 + num(r.band), z2 = z1 + h, z3 = z2 + num(r.parapet), other = r.bandCladding || r.cladding;
      const at = (d, s, z) => [r.at[0] + u[0] * d + n[0] * s, r.at[1] + u[1] * d + n[1] * s, z];
      const side = (s, a, b, lo, hi, part, cladding) => { if (b - a > 1e-6 && hi - lo > 1e-6) quads.push({ pts: [at(a, s, lo), at(b, s, lo), at(b, s, hi), at(a, s, hi)], part, ...(cladding ? { cladding } : {}) }); };
      const flat = (z, part) => quads.push({ pts: [at(0, -w, z), at(L, -w, z), at(L, w, z), at(0, w, z)], part });
      const g = Math.min(1, num(r.glass)), sp = Math.min(1 - g, num(r.spandrel)), wide = Math.min(1, g / TALL), high = wide > 0 ? (g / wide) * h : 0, over = wide > 0 ? Math.min(h - high, (sp / wide) * h) : 0;
      const bays = Math.max(1, Math.round(L / BAY)), step = L / bays, pier = step * (1 - wide) / 2;
      for (const s of [-w, w]) {
        side(s, 0, L, z0, z1, 'band', other); side(s, 0, L, z2, z3, 'parapet', r.cladding);
        for (let i = 0; i < bays; i++) {
          const a = i * step, b = a + step;
          side(s, a, a + pier, z1, z2, 'wall', r.cladding); side(s, b - pier, b, z1, z2, 'wall', r.cladding);
          side(s, a + pier, b - pier, z1, z1 + high, 'glass'); side(s, a + pier, b - pier, z1 + high, z1 + high + over, 'spandrel'); side(s, a + pier, b - pier, z1 + high + over, z2, 'wall', r.cladding);
        }
      }
      flat(z0, 'soffit'); flat(z2, 'roof');
      const c = num(r.columnFace) / 8;
      if (c > 0) for (const d of r.columnsAt || []) if (d <= L + 1e-6) for (const s of [-(w - c), w - c]) {
        const q = [[d - c, s - c], [d + c, s - c], [d + c, s + c], [d - c, s + c]];
        q.forEach((a, i) => { const b = q[(i + 1) % 4]; quads.push({ pts: [at(...a, 0), at(...b, 0), at(...b, z0), at(...a, z0)], part: 'column', cladding: r.cladding }); });
      }
    }
    return { quads };
  }
  return { measure, draw };
})();

if (typeof module !== 'undefined') module.exports = BFBridge;
