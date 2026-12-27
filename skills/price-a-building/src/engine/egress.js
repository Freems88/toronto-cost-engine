
const BFEgress = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { rArea, plateAreaOf } = inNode ? require('../plan.js') : BFPlan;
  const { hasSuites } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2 } = inNode ? require('./common.js') : BFCommon;

  function layout({ p, stack, surfaces }) {
    const E = p.egress || { regime: 'manual' };
    const TH = p.townhouse || null;
    const suiteFloor = (fl) => hasSuites(p, fl);
    const plateOf = (fl) => surfaces.filter((s) => s.floor === fl.label && (s.tag === 'slabOnGrade' || s.tag === 'floorSlab'))
      .reduce((a, s) => a + s.area, 0);
    const maxSuitePlate = Math.max(0, ...stack.filter(suiteFloor).map(plateOf));
    const cores = E.regime === 'pointAccess' ? Math.max(1, Math.ceil(maxSuitePlate / (E.maxPlatePerCore || Infinity))) : 1;
    const egress = E.regime === 'corridor'
      ? { regime: 'corridor', cores: 1, stairs: E.corridorStairs, elevators: p.core.elevators }
      : E.regime === 'pointAccess'
        ? { regime: 'pointAccess', cores, stairs: cores, elevators: p.core.elevators > 0 ? cores : 0 }
        : E.regime === 'private'
          ? { regime: 'private', cores: 0, stairs: 0, elevators: p.core.elevators }
          : { regime: 'manual', cores: 1, stairs: p.core.stairs, elevators: p.core.elevators };
    const partyAt = (r, side) => p.sides[side] === 'party' && Math.abs(r.taper ? (side === 'left' ? p.setbacks.left : p.setbacks.right) : side === 'left' ? r.x0 : p.site.frontage - r.x1) < EPS;
    function wingDepth(r) {
      const W = r.x1 - r.x0, Dp = r.y1 - r.y0, corr = egress.regime === 'corridor' ? E.corridorWidth : 0;
      return partyAt(r, 'left') && partyAt(r, 'right') ? Dp / 2 : partyAt(r, 'left') || partyAt(r, 'right') ? Math.min(Dp / 2, W - corr) : (Math.min(W, Dp) - corr) / 2;
    }
    function circulationFor(fl, area) {
      const halls = p.allowances.halls || {}, own = halls[fl.label] ?? halls[fl.type];
      if (own != null && (!suiteFloor(fl) || egress.regime === 'manual')) return { area: Math.min(own, area), note: 'the hall entered for this floor' };
      if (!suiteFloor(fl) || egress.regime === 'manual') return { area: area * p.allowances.circulation, note: `${Math.round(p.allowances.circulation * 100)}% of GEA` };
      if (egress.regime === 'private') return { area: 0, note: 'no common circulation (units entered from outside or by private stairs)' };
      if (egress.regime === 'pointAccess') return { area: egress.cores * E.coreLobbyArea, note: `${egress.cores} core lobb${egress.cores > 1 ? 'ies' : 'y'} × ${n2(E.coreLobbyArea)}` };
      const longs = fl.rects.map((x) => Math.max(x.x1 - x.x0, x.y1 - x.y0)), long = longs.reduce((a, b) => a + b, 0);
      const len = long * E.corridorLengthFactor;
      return { area: len * E.corridorWidth, length: len,
        note: `corridor ${longs.length > 1 ? `(${longs.map(n2).join(' + ')})` : n2(long)} × ${E.corridorLengthFactor} × ${n2(E.corridorWidth)} wide` };
    }
    const depthOf = (f) => {
      if (f.cut) return wingDepth(f.rect) * plateAreaOf(f) / rArea(f.rect);
      const ws = f.rects.map((r) => ({ a: rArea(r), d: wingDepth(r) }));
      return ws.length === 1 ? ws[0].d : ws.reduce((a, w) => a + w.a * w.d, 0) / ws.reduce((a, w) => a + w.a, 0);
    };
    return { E, TH, suiteFloor, egress, partyAt, wingDepth, depthOf, circulationFor };
  }

  return { layout };
})();

if (typeof module !== 'undefined') module.exports = BFEgress;
