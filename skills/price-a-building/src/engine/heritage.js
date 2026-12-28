
const BFHeritage = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2 } = inNode ? require('./common.js') : BFCommon;

  const FRAME_KG = 220000 / (62 * 23 * 23);
  const ballastPerM = (h) => (1.5 * 1.0 * h * h / 2) / (Math.max(3, h / 3) / 2) / 9.81 / 2.4;

  function measure({ p, dig }) {
    const H = p.heritage || {}, zero = { heritageWallLength: 0, heritageWallArea: 0, heritageOpeningArea: 0, heritageSolidArea: 0,
      heritageFrameKg: 0, heritageBallast: 0, heritageCaissons: 0, heritageCaissonLength: 0 };
    const pieces = (Array.isArray(H.pieces) && H.pieces.length ? H.pieces : [{ length: H.length, from: 0, to: H.height }])
      .filter((x) => x.length > EPS && x.to - (x.from || 0) > EPS).map((x) => ({ length: x.length, from: x.from || 0, to: x.to }));
    const length = pieces.filter((x) => x.from < EPS).reduce((a, x) => a + x.length, 0);
    const area = pieces.reduce((a, x) => a + x.length * (x.to - x.from), 0);
    if (!(area > EPS) || !(length > EPS)) return { quantities: zero, working: [] };
    const open = area * H.openings, held = H.method !== 'rebuilt' && H.method !== 'whole', caissons = held && H.support === 'caissons', w = [];
    const each = (f) => pieces.map(f).join(' + ');
    w.push(`Kept heritage wall = ${each((x) => `${n2(x.length)} m × ${x.from ? `(${n2(x.to)} − ${n2(x.from)})` : n2(x.to)} m`)} = ${n2(area)} m², ` +
      `${n2(open)} m² of it openings (${n2(H.openings * 100)}%), ${n2(area - open)} m² solid`);
    const Q = { ...zero, heritageWallLength: length, heritageWallArea: area, heritageOpeningArea: open, heritageSolidArea: area - open };
    if (held) {
      Q.heritageFrameKg = FRAME_KG * pieces.reduce((a, x) => a + x.length * (x.to * x.to - x.from * x.from), 0);
      w.push(`Temporary steel frame = ${n2(FRAME_KG)} kg × (${each((x) => `${n2(x.length)} m × ${x.from ? `(${n2(x.to)}² − ${n2(x.from)}²)` : `${n2(x.to)}²`}`)}) = ${n2(Q.heritageFrameKg)} kg`);
    }
    if (caissons) {
      const past = dig > EPS ? dig + H.caissonToe : 0, depth = Math.max(H.caissonMin, past);
      Q.heritageCaissons = Math.ceil(length / H.caissonSpacing - EPS);
      Q.heritageCaissonLength = Q.heritageCaissons * depth;
      w.push(`Caissons under the frame = ⌈${n2(length)} m ÷ ${n2(H.caissonSpacing)} m⌉ = ${Q.heritageCaissons}, each ${n2(depth)} m deep ` +
        `(${past >= H.caissonMin ? `the dig ${n2(dig)} + ${n2(H.caissonToe)}` : 'the least'}) = ${n2(Q.heritageCaissonLength)} m`);
    } else if (held) {
      const h = area / length, per = ballastPerM(h);
      Q.heritageBallast = per * length;
      w.push(`Concrete ballast = ${n2(per)} m³ a metre of wall ${n2(h)} m high on average × ${n2(length)} m = ${n2(Q.heritageBallast)} m³`);
    }
    return { quantities: Q, working: w };
  }

  return { measure, FRAME_KG, ballastPerM };
})();

if (typeof module !== 'undefined') module.exports = BFHeritage;
