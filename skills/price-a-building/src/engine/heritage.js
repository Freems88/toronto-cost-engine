
const BFHeritage = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2 } = inNode ? require('./common.js') : BFCommon;

  const FRAME_KG = 220000 / (62 * 23 * 23);
  const SLOPE = 1.2;
  const ballastPerM = (h) => (1.5 * 1.0 * h * h / 2) / (Math.max(3, h / 3) / 2) / 9.81 / 2.4;

  function keepRoofs({ p, surfaces, warnings }) {
    const rows = ((p.heritage || {}).roofs || []).filter((r) => r.area > EPS), out = { plan: 0, sloped: 0, parapet: 0, working: [] };
    const sum = (ss, k) => ss.reduce((a, s) => a + (s[k] || 0), 0);
    const take = (ss, k, amount, keys) => { const all = sum(ss, k), t = Math.min(amount, all); if (t > EPS) for (const s of ss) {
      const was = s[k]; for (const q of keys) if (s[q]) s[q] *= 1 - t / all;
      s.formula = `(${s.formula}) − ${n2(was * t / all)} ${k === 'area' ? 'm²' : 'm'} where the old roof stays`; } return t > EPS ? t : 0; };
    for (const r of rows) {
      const on = (tag) => surfaces.filter((s) => s.floor === r.floor && s.tag === tag), slope = r.slope || SLOPE;
      let got = take(on('roof'), 'area', r.area, ['area']);
      got += take(on('terrace'), 'area', r.area - got, ['area']);
      const edge = take(on('parapet'), 'length', r.parapet || 0, ['length', 'area', 'guardLength']);
      if (got < r.area - 0.01) warnings.push(`Old roof kept: ${n2(r.area)} m² entered over ${r.floor}, but there is ${n2(got)} m² of roof there, so ${n2(got)} m² is used.`);
      if (edge < (r.parapet || 0) - 0.01) warnings.push(`Old roof kept: ${n2(r.parapet)} m of parapet entered over ${r.floor}, but there is ${n2(edge)} m there.`);
      if (!(got > EPS)) continue;
      out.plan += got; out.sloped += got * slope; out.parapet += edge;
      out.working.push(`Old roof kept over ${r.floor} = ${n2(got)} m² on plan × ${n2(slope)} for its slope = ${n2(got * slope)} m²; no new roof there${edge > EPS ? `, and ${n2(edge)} m less parapet` : ''}`);
    }
    return out;
  }

  function measure({ p, dig }) {
    const H = p.heritage || {}, zero = { heritageWallLength: 0, heritageWallArea: 0, heritageOpeningArea: 0, heritageSolidArea: 0,
      heritageFrameKg: 0, heritageBallast: 0, heritageCaissons: 0, heritageCaissonLength: 0, heritageTiedArea: 0 };
    const pieces = (Array.isArray(H.pieces) && H.pieces.length ? H.pieces : [{ length: H.length, from: 0, to: H.height }])
      .filter((x) => x.length > EPS && x.to - (x.from || 0) > EPS).map((x) => ({ length: x.length, from: x.from || 0, to: x.to, whole: H.method === 'whole' || x.whole === true }));
    const loose = pieces.filter((x) => !x.whole), looseLength = loose.filter((x) => x.from < EPS).reduce((a, x) => a + x.length, 0), looseArea = loose.reduce((a, x) => a + x.length * (x.to - x.from), 0);
    const length = pieces.filter((x) => x.from < EPS).reduce((a, x) => a + x.length, 0);
    const area = pieces.reduce((a, x) => a + x.length * (x.to - x.from), 0);
    if (!(area > EPS) || !(length > EPS)) return { quantities: zero, working: [] };
    const open = area * H.openings, held = H.method !== 'rebuilt' && looseArea > EPS && looseLength > EPS, caissons = held && H.support === 'caissons', w = [];
    const each = (f, of = pieces) => of.map(f).join(' + ');
    w.push(`Kept heritage wall = ${each((x) => `${n2(x.length)} m × ${x.from ? `(${n2(x.to)} − ${n2(x.from)})` : n2(x.to)} m`)} = ${n2(area)} m², ` +
      `${n2(open)} m² of it openings (${n2(H.openings * 100)}%), ${n2(area - open)} m² solid`);
    const Q = { ...zero, heritageWallLength: length, heritageWallArea: area, heritageOpeningArea: open, heritageSolidArea: area - open, heritageTiedArea: looseArea };
    if (looseArea > EPS && looseArea < area - EPS) w.push(`Of it, ${n2(area - looseArea)} m² belongs to an old building that stays whole: no frame and no ties there`);
    if (held) {
      Q.heritageFrameKg = FRAME_KG * loose.reduce((a, x) => a + x.length * (x.to * x.to - x.from * x.from), 0);
      w.push(`Temporary steel frame = ${n2(FRAME_KG)} kg × (${each((x) => `${n2(x.length)} m × ${x.from ? `(${n2(x.to)}² − ${n2(x.from)}²)` : `${n2(x.to)}²`}`, loose)}) = ${n2(Q.heritageFrameKg)} kg`);
    }
    if (caissons) {
      const past = dig > EPS ? dig + H.caissonToe : 0, depth = Math.max(H.caissonMin, past);
      Q.heritageCaissons = Math.ceil(looseLength / H.caissonSpacing - EPS);
      Q.heritageCaissonLength = Q.heritageCaissons * depth;
      w.push(`Caissons under the frame = ⌈${n2(looseLength)} m ÷ ${n2(H.caissonSpacing)} m⌉ = ${Q.heritageCaissons}, each ${n2(depth)} m deep ` +
        `(${past >= H.caissonMin ? `the dig ${n2(dig)} + ${n2(H.caissonToe)}` : 'the least'}) = ${n2(Q.heritageCaissonLength)} m`);
    } else if (held) {
      const h = looseArea / looseLength, per = ballastPerM(h);
      Q.heritageBallast = per * looseLength;
      w.push(`Concrete ballast = ${n2(per)} m³ a metre of wall ${n2(h)} m high on average × ${n2(looseLength)} m = ${n2(Q.heritageBallast)} m³`);
    }
    return { quantities: Q, working: w };
  }

  return { measure, keepRoofs, FRAME_KG, ballastPerM };
})();

if (typeof module !== 'undefined') module.exports = BFHeritage;
