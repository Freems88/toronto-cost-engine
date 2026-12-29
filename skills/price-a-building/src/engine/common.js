
const BFCommon = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { rArea, rInter } = inNode ? require('../plan.js') : BFPlan;

  const EPS = 1e-9;
  const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
  const r3 = (v) => String(Math.round(v * 1000) / 1000);
  const fmt0 = (v) => Math.round(v).toLocaleString('en-CA');
  const REACH = 40;
  const total = (arr, k) => arr.reduce((a, f) => a + f[k], 0);
  const overPlate = (box, rects) => rects.reduce((a, x) => a + rArea(rInter(box, x)), 0);

  const onPartyLine = (p, face, coord) => face !== 'street' && !!p.sides && p.sides[face] === 'party' &&
    Math.abs(face === 'left' ? coord : face === 'right' ? p.site.frontage - coord : p.site.depth - coord) < EPS;

  function scissorDoubts(p, storeys) {
    const from = +((p.rules || {}).scissorFromStoreys) || 0, core = (p.structure || {}).coreWallsAs;
    return [...(core && core !== 'concrete' ? [`the core walls are ${core === 'clt' ? 'CLT' : core}, not concrete`] : []),
      ...(storeys < from ? [`${storeys} storey${storeys === 1 ? '' : 's'}, under the ${from} it usually takes for precast flights to pay ⚑`] : [])];
  }
  function scissorPairs(core, egress) {
    if (!core || !core.scissor || !(egress.cores > 0) || !(egress.stairs > 0)) return 0;
    return egress.cores * Math.floor(egress.stairs / egress.cores / 2);
  }
  function stairsArea(core, egress) {
    const pairs = scissorPairs(core, egress);
    return pairs * (+core.scissorArea || 0) + (egress.stairs - 2 * pairs) * core.stairArea;
  }
  function stairsPerimeter(core, egress, sw) {
    if (!(sw > 0)) return 0;
    const pairs = scissorPairs(core, egress), A = +core.scissorArea || 0;
    const perim = (a) => (a > 0 ? 2 * (sw + a / sw) : 0);
    return pairs * (perim(A) + (A > 0 ? A / sw : 0)) + (egress.stairs - 2 * pairs) * perim(core.stairArea);
  }

  function lowerStairs(p, floors) {
    const sw = (p.partitions || {}).stairWidth || 0, a = +p.core.stairArea || 0;
    const perimeter = sw > 0 && a > 0 ? 2 * (sw + a / sw) : 0;
    return (p.core.lowerStairs || []).map((r) => {
      const on = floors.filter((f) => f.storey >= +r.from && f.storey <= +r.to);
      return { from: +r.from, to: +r.to, floors: on, perimeter, wallArea: perimeter * total(on, 'height'),
        wallBelow: perimeter * total(on.filter((f) => f.type === 'basement'), 'height'),
        risers: on.slice(0, -1).reduce((s, f) => s + Math.ceil(f.height / (p.core.stairRiser || 0.185) - 1e-9), 0) };
    }).filter((s) => s.floors.length > 1);
  }

  const BASE_STEP = 0.1;
  function towerFromStorey(floors, rules) {
    const set = Math.round(+((rules || {}).towerFromStorey) || 0);
    if (set > 0) return set;
    const above = floors.filter((f) => f.type !== 'basement').sort((a, b) => a.storey - b.storey);
    if (above.length < 3) return 1;
    const plate = (f) => f.area - (f.bayArea || 0), ref = plate(above[above.length - 2]);
    let base = 0;
    for (const f of above.slice(0, -2)) if (plate(f) > ref * (1 + BASE_STEP) + EPS) base = f.storey;
    return base + 1;
  }

  const SYSTEMS = {
    concrete:   { floor: 'concrete',   family: 'castInPlace', bearing: null,    noncombustible: true,  name: 'cast-in-place concrete' },
    massTimber: { floor: 'timber',     family: 'wood',        bearing: null,    noncombustible: false, name: 'mass timber' },
    woodFrame:  { floor: 'timber',     family: 'wood',        bearing: null,    noncombustible: false, name: 'wood frame' },
    hollowcore: { floor: 'hollowcore', family: 'precast',     bearing: 'block', noncombustible: true,  name: 'hollowcore plank on block bearing walls' },
    icf:        { floor: 'hollowcore', family: 'precast',     bearing: 'icf',   noncombustible: true,  name: 'ICF walls with hollowcore plank floors' },
    steelDeck:  { floor: 'deck',       family: 'steel',       bearing: null,    noncombustible: true,  name: 'steel frame with composite steel deck' },
    lightGauge: { floor: 'deck',       family: 'steel',       bearing: 'lgs',   noncombustible: true,  name: 'load-bearing light-gauge steel with composite deep deck' },
  };
  const systemOf = (S) => SYSTEMS[(S && S.aboveGrade) || 'concrete'] || SYSTEMS.concrete;
  const walledAbove = (S) => (S.aboveGrade === 'concrete' && S.shearDemisingShareAs > 0) || (!!S.bearingAs && S.bearingDemisingShareAs > 0);

  function storeysOf(v) {
    const out = new Set();
    for (const part of String(v == null ? '' : v).split(',')) {
      const m = part.trim().match(/^(\d+)\s*(?:-|–|to)\s*(\d+)$/), one = part.trim().match(/^\d+$/);
      if (m) { const a = Math.min(+m[1], +m[2]), b = Math.min(Math.max(+m[1], +m[2]), a + 500); for (let k = a; k <= b; k++) out.add(k); }
      else if (one) out.add(+one[0]);
    }
    return out;
  }

  function splitMeets(edges, storey, rows, part) {
    for (const row of rows || []) {
      if (!storeysOf(row.floors).has(storey)) continue;
      edges = edges.flatMap((e) => {
        if ((row.on === 'court') === !!e.outer || e.meets || e.face !== row.face) return [e];
        const a = Math.max(e.a, e.a + (+row.at || 0)), b = row.length == null || row.length === '' ? e.b : Math.min(e.b, a + +row.length);
        if (!(b - a > EPS)) return [e];
        return [[e.a, a], [a, b, row.as], [b, e.b]].filter(([u, v]) => v - u > EPS).map(([u, v, as]) => ({ ...part(e, u, v), ...(as ? { meets: as } : {}) }));
      });
    }
    return edges;
  }

  return { splitMeets, storeysOf, EPS, n2, r3, fmt0, REACH, SYSTEMS, systemOf, walledAbove, total, overPlate, onPartyLine, scissorPairs, scissorDoubts, stairsArea, stairsPerimeter, lowerStairs, towerFromStorey, BASE_STEP };
})();

if (typeof module !== 'undefined') module.exports = BFCommon;
