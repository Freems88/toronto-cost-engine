
const BFBalconies = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { rArea, rInter, bayBox, recessBox, ringOf, ringBbox, edgeNormal, edgeLine, lineIn, FACES } = inNode ? require('../plan.js') : BFPlan;
  const { hasSuites } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2, onPartyLine, storeysOf } = inNode ? require('./common.js') : BFCommon;
  const ExitStair = inNode ? require('./exit-stair.js') : BFExitStair;

  const TYPES = ['recessed', 'projecting', 'juliette'];

  function place({ p, stack, warnings }) {
    const B = p.balconies;
    const balconyDropped = [];
    const balconyTop = B.toStorey == null || B.toStorey === '' ? Infinity : +B.toStorey;
    const widthOf = (type, w) => (+w > 0 ? +w : type === 'juliette' ? +B.julietteWidth || 1.8 : B.width);
    const depthOf = (type, d) => (type === 'juliette' ? 0 : +d > 0 ? +d : B.depth);
    const rows = (Array.isArray(B.rows) ? B.rows : []).map((r, i) => ({ r, i })).filter(({ r }) => r && (FACES.includes(r.face) || r.face === 'corner') && TYPES.includes(r.type))
      .map(({ r, i }) => ({ i, floors: r.floors, face: r.face, type: r.type, n: Math.max(0, Math.round(+r.count || 0)), storeys: storeysOf(r.floors),
        w: widthOf(r.type, r.width), d: depthOf(r.type, r.depth), on: r.on === 'outer' || r.on === 'court' ? r.on : null,
        gallery: r.gallery === true && r.type === 'projecting', guard: +r.guard > 0 ? +r.guard : null, used: false, named: false }));
    const exit = ExitStair.plan(p, stack);
    const suiteFloor = (fl) => fl.type !== 'basement' && hasSuites(p, fl) && !(fl.type === 'residential' && fl.storey === 1);
    const groupsAt = (fl, face) => {
      if (!fl || fl.type === 'basement') return [];
      const here = rows.filter((r) => r.face === face && r.storeys.has(fl.storey));
      if (here.length) {
        const ok = suiteFloor(fl);
        here.forEach((r) => { r.named = true; if (ok) r.used = true; });
        return ok ? here.map((r) => ({ type: r.type, n: r.n, w: r.w, d: r.d, on: r.on, gallery: r.gallery, guard: r.guard })) : [];
      }
      const n = suiteFloor(fl) && fl.storey <= balconyTop ? (B[face] || 0) : 0;
      return n > 0 ? [{ type: B.type, n, w: widthOf(B.type), d: depthOf(B.type) }] : [];
    };
    const widthSum = (gs) => gs.reduce((a, g) => a + (g.n == null ? 1 : g.n) * g.w, 0);
    const cornerNotes = new Set();
    function cornerBalconies(fl, onTerrace) {
      const here = rows.filter((r) => r.face === 'corner' && r.storeys.has(fl.storey));
      if (!here.length) return;
      here.forEach((r) => { r.named = true; });
      if (!suiteFloor(fl)) return;
      const es = fl.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.cut && !onTerrace(e)), r = here[0];
      r.used = true;
      if (here.length > 1) cornerNotes.add('one row a storey: the first is used');
      if (r.type !== 'projecting') cornerNotes.add('only projecting balconies go on a cut corner; taken as projecting');
      if (!es.length) { if (r.n > 0) cornerNotes.add(`${fl.label} has no cut corner to carry them; none placed`); return; }
      es.forEach(({ e, i }, k) => {
        let n = Math.floor(r.n / es.length) + (k < r.n % es.length ? 1 : 0);
        const w = r.w || B.width, fit = Math.floor(e.len / w + 1e-6);
        if (n > fit) { cornerNotes.add(`${n} × ${n2(w)} m don't fit on a ${n2(e.len)} m corner; capped at ${fit}`); n = fit; }
        if (!n) return;
        const half = n * w / 2, d = Math.min(r.d || B.depth, half);
        if (d < (r.d || B.depth) - EPS) cornerNotes.add(`${n2(r.d || B.depth)} m is deeper than the corner; held to ${n2(d)} m`);
        const nf = e.n, l = e.line, t = [(l.x1 - l.x0) / e.len, (l.y1 - l.y0) / e.len], mx = (l.x0 + l.x1) / 2, my = (l.y0 + l.y1) / 2;
        const at = (s, o) => [mx + t[0] * s + nf[0] * o, my + t[1] * s + nf[1] * o];
        for (let j = 0; j < n; j++) {
          const s0 = -half + j * w, s1 = s0 + w, first = j === 0, last = j === n - 1;
          const f0 = Math.min(first ? s0 + d : s0, half - d), f1 = Math.max(last ? s1 - d : s1, d - half);
          const poly = [at(s0, 0), at(f0, d), at(f1, d), at(s1, 0)], front = f1 - f0, ends = (first ? 1 : 0) + (last ? 1 : 0);
          fl.balconies.push({ face: e.face, corner: e.cut, edge: i, center: (s0 + s1) / 2, key: `${e.cut}|${n2(l.x0)}|${n2(l.y0)}|${j}`, type: 'projecting', w, d,
            poly, front, ends, divider: last ? 0 : d, area: (w + front) / 2 * d, edgeLen: front + ends * d * Math.SQRT2, box: ringBbox(poly) });
        }
      });
    }
    const boxOf = (er, face, center, it) => (it.type === 'projecting' ? bayBox(er, face, center, it.w, it.d)
      : it.type === 'juliette' ? bayBox(er, face, center, it.w, 0.05) : recessBox(er, face, center, it.w, it.d));
    let juliettes = 0;
    const PO = p.porches || {};
    const porchEnd = (face) => {
      if (face !== 'street' && face !== 'rear') return null;
      const al = PO[`${face}Align`];
      return (+PO[`${face}Width`] || 0) > EPS && (+PO[`${face}Depth`] || 0) > EPS && (al === 'left' || al === 'right') ? al : null;
    };
    for (const [si, fl] of stack.entries()) {
      fl.bays = [];
      fl.balconies = [];
      if (fl.type === 'basement') continue;
      const groundRes = fl.type === 'residential' && fl.storey === 1;
      const suites = hasSuites(p, fl) && !groundRes;
      const bayTop = p.bays.toStorey == null || p.bays.toStorey === '' ? Infinity : +p.bays.toStorey;
      const bayFloor = fl.storey <= bayTop && (fl.type === 'commercial' ? p.bays.onCommercial : groundRes ? hasSuites(p, fl) && p.bays.onGround : suites);
      const offLot = (e) => !e.outer && p.shape && p.shape.type === 'L' && p.shape.notchOnLotLine;
      const allowedEdge = (e) => !e.meets && !e.slant && !e.cut && !offLot(e) && !onPartyLine(p, e.face, e.coord) && (e.face === 'street' || e.face === 'rear' || p.sides[e.face] === 'exposed' || !e.outer);
      const below = stack[si - 1];
      const onTerrace = (e) => {
        if (!below || below.type === 'basement') return false;
        if (e.cut || below.cut) { const over = lineIn(edgeLine(e), edgeNormal(e), 1e-6, ringOf(below)); return !!over && over[1] - over[0] >= 0.5; }
        const t = 0.01, strip = e.face === 'street' ? { x0: e.a, x1: e.b, y0: e.coord - t, y1: e.coord }
          : e.face === 'rear' ? { x0: e.a, x1: e.b, y0: e.coord, y1: e.coord + t }
            : e.face === 'left' ? { x0: e.coord - t, x1: e.coord, y0: e.a, y1: e.b } : { x0: e.coord, x1: e.coord + t, y0: e.a, y1: e.b };
        return below.rects.reduce((a, x) => a + rArea(rInter(strip, x)), 0) / t >= e.len / 2;
      };
      const share = (n, face, forBalconies, g = {}) => {
        const on = (e) => !g.on || (g.on === 'outer') === !!e.outer;
        const es = fl.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.face === face && allowedEdge(e) && on(e) && !(forBalconies && !g.gallery && onTerrace(e)));
        const drop = `${fl.label} ${face}`;
        if (forBalconies && !g.gallery && n > 0 && suites && !balconyDropped.includes(drop) && fl.edges.some((e) => e.face === face && allowedEdge(e) && on(e) && onTerrace(e))) balconyDropped.push(drop);
        const tot = es.reduce((a, { e }) => a + e.len, 0), out = {};
        if (!tot) return out;
        const raw = es.map(({ e, i }) => ({ i, v: n * e.len / tot }));
        raw.forEach((x) => { out[x.i] = Math.floor(x.v + 1e-9); });
        let left = n - raw.reduce((a, x) => a + out[x.i], 0);
        for (const x of [...raw].sort((a, b) => (b.v - Math.floor(b.v + 1e-9)) - (a.v - Math.floor(a.v + 1e-9)) || a.i - b.i)) { if (left <= 0) break; out[x.i]++; left--; }
        return out;
      };
      const nbBy = {}, kBy = {}, groups = {};
      for (const face of FACES) {
        Object.assign(nbBy, share(bayFloor ? (p.bays[face] || 0) : 0, face, false));
        groups[face] = groupsAt(fl, face);
        for (const g of groups[face]) {
          for (const [ei, n] of Object.entries(share(g.n, face, true, g))) for (let k = 0; k < n; k++) (kBy[ei] = kBy[ei] || []).push(g);
        }
      }
      cornerBalconies(fl, onTerrace);
      fl.edges.forEach((e, ei) => {
        const face = e.face;
        if (!allowedEdge(e)) return;
        const L = e.len;
        let nb = nbBy[ei] || 0;
        const items = (kBy[ei] || []).map((g) => ({ type: g.type, w: g.w, d: g.d, ...(g.gallery ? { gallery: true } : {}), ...(g.guard && g.type === 'projecting' ? { guard: g.guard } : {}) }));
        if (nb * p.bays.width > L + EPS) {
          warnings.push(`${fl.label} ${face}: ${nb} bays don't fit in ${n2(L)} m; capped`);
          nb = Math.floor(L / p.bays.width);
        }
        const asked = items.length;
        if (nb * p.bays.width + widthSum(items) > L + EPS) {
          while (items.length && nb * p.bays.width + widthSum(items) > L + EPS) items.pop();
          warnings.push(`${fl.label} ${face}: ${nb} bays + ${asked} balconies don't fit in ${n2(L)} m; balconies capped at ${items.length}`);
        }
        const nk = items.length;
        const N = nb + nk;
        if (items.some((x) => x.type === 'recessed')) {
          const across = face === 'street' || face === 'rear' ? fl.rect.y1 - fl.rect.y0 : fl.rect.x1 - fl.rect.x0;
          const opposite = { street: 'rear', rear: 'street', left: 'right', right: 'left' }[face];
          const most = groups[opposite].some((g) => g.type === 'recessed' && g.n > 0) ? across / 2 : across;
          const said = new Set();
          for (const x of items) {
            if (x.type !== 'recessed' || x.d <= most + EPS) continue;
            if (!said.has(x.d)) { warnings.push(`${fl.label} ${face}: ${n2(x.d)} m deep balconies don't fit in a ${n2(across)} m floor; capped at ${n2(most)} m`); said.add(x.d); }
            x.d = most;
          }
        }
        const er = e.r, coord = n2(e.coord);
        const push = (it, center) => {
          if (it.type === 'juliette') juliettes++;
          fl.balconies.push({ face, edge: ei, er, center, key: `${face}|${coord}|${n2(center)}`, type: it.type, w: it.w, d: it.d, ...(it.gallery ? { gallery: true } : {}), ...(it.guard ? { guard: it.guard } : {}), box: boxOf(er, face, center, it) });
        };
        const bay = (center, n) => fl.bays.push({ face, edge: ei, er, n, center, key: `${face}|${coord}|${n2(center)}`, box: bayBox(er, face, center, p.bays.width, p.bays.projection) });
        const pe = e.outer ? porchEnd(face) : null;
        const upper = stack[si + 1];
        const kw = nk > 0 ? widthSum(items) : fl.storey === 1 && upper ? widthSum(groupsAt(upper, face)) : 0;
        if (pe && kw > 0 && kw + nb * p.bays.width <= L + EPS) {
          const bx0 = pe === 'left' ? e.a + kw : e.a, bx1 = pe === 'left' ? e.b : e.b - kw;
          let at = 0;
          for (const it of items) { push(it, pe === 'left' ? e.a + at + it.w / 2 : e.b - at - it.w / 2); at += it.w; }
          for (let k = 0; k < nb; k++) bay(bx0 + (k + 0.5) * (bx1 - bx0) / nb, nb);
          return;
        }
        if (exit && exit.given && face === 'rear' && e.outer && !nb && nk && widthSum(items) + exit.width <= L + EPS) {
          let from = 0;
          for (const it of items) { push(it, exit.end === 'right' ? e.a + from + it.w / 2 : e.b - from - it.w / 2); from += it.w; }
          return;
        }
        let next = 0;
        for (let i = 0; i < N; i++) {
          const center = e.a + (i + 0.5) * L / N;
          if (nk && Math.floor((i + 1) * nk / N) > Math.floor(i * nk / N)) push(items[next++], center);
          else bay(center, nb);
        }
      });
    }
    for (const w of cornerNotes) warnings.push(`Balconies on the cut corners: ${w}`);
    for (const r of rows) {
      if (!r.used) warnings.push(`Balcony row ${r.i + 1} (${r.face}, storeys ${r.floors == null ? '' : r.floors}): ` +
        (r.named ? 'none of those storeys has units above the ground floor; not used' : 'names no storey of this building; not used'));
    }
    return { balconyDropped, juliettes, julietteWidth: widthOf('juliette') };
  }

  return { place };
})();

if (typeof module !== 'undefined') module.exports = BFBalconies;
