
const BFAreas = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringArea, ringInset, plateCorners } = inNode ? require('../plan.js') : BFPlan;
  const { useInfo, stairPopup } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2, onPartyLine, stairsArea } = inNode ? require('./common.js') : BFCommon;

  function summarize({ p, stack, bay, warnings, shareOf, wallT, egress, circulationFor, sumS }) {
    const Wl = p.wall;
    const coreArea = stairsArea(p.core, egress) + egress.elevators * p.core.elevatorArea + p.core.riserArea;
    const popup = stairPopup(p, stack);
    const floors = stack.map((fl) => {
      const pop = fl === popup;
      const on = (tag) => (s) => s.floor === fl.label && s.tag === tag;
      const area = sumS((s) => s.floor === fl.label && (s.tag === 'slabOnGrade' || s.tag === 'floorSlab'));
      const core = pop ? stairsArea(p.core, egress) : coreArea;
      const exposedWall = sumS(on('wall')) + sumS(on('glazing'));
      const plateFaces = fl.edges.map((e) => e.len);
      const circ = pop ? { area: 0, note: 'the stair’s own landing (a stair pop-up)', length: 0 } : circulationFor(fl, area);
      const r = fl.rect, Wd = r.x1 - r.x0, Dp = r.y1 - r.y0;
      const onParty = (side) => onPartyLine(p, side, side === 'left' ? r.x0 : side === 'right' ? r.x1 : r.y1);
      const tL = onParty('left') ? Wl.partyThickness * shareOf('left') : wallT, tR = onParty('right') ? Wl.partyThickness * shareOf('right') : wallT;
      const tB = onParty('rear') ? Wl.partyThickness * shareOf('rear') : wallT;
      const tOf = (e) => (e.meets ? (e.meets === 'own' ? Wl.partyThickness : 0) : onPartyLine(p, e.face, e.coord) ? Wl.partyThickness * shareOf(e.face) : wallT);
      const inner = fl.cut ? ringInset(fl.ring, (e) => tOf({ face: e.face, coord: e.face === 'left' || e.face === 'right' ? e.a[0] : e.a[1] })) : fl.ring ? ringInset(fl.ring, fl.taper ? (e) => (e.face === 'street' ? wallT
        : e.face === 'rear' ? (onPartyLine(p, 'rear', e.a[1]) ? Wl.partyThickness * shareOf('rear') : wallT)
          : p.sides[e.face] === 'party' && Math.abs(e.face === 'left' ? p.setbacks.left : p.setbacks.right) < EPS ? Wl.partyThickness * shareOf(e.face) : wallT) : wallT) : null;
      const extWalls = fl.ring ? ringArea(fl.ring) - (inner ? ringArea(inner) : 0) : fl.rects.length === 1 && !fl.edges.some((e) => e.meets) ? Wd * Dp - Math.max(0, Wd - tL - tR) * Math.max(0, Dp - wallT - tB)
        : fl.edges.reduce((a, e) => a + e.len * tOf(e), 0) + plateCorners(fl.rects, fl.edges)
          .reduce((a, c) => a + (c.kind === 'outside' ? -1 : 1) * tOf(c.edges[0]) * tOf(c.edges[1]), 0);
      const parts = {
        extWalls,
        stairs: stairsArea(p.core, egress), elevators: pop ? 0 : egress.elevators * p.core.elevatorArea,
        circulation: circ.area, risers: pop ? 0 : p.core.riserArea,
        services: pop ? 0 : area * (p.allowances.services || 0) + (p.core.serviceArea || 0), walls: pop ? 0 : area * p.allowances.walls,
      };
      const nonNet = Object.values(parts).reduce((a, b) => a + b, 0);
      if (nonNet > area + EPS) warnings.push(`${fl.label}: core, service rooms and allowances (${n2(nonNet)} m²) exceed the floor (${n2(area)} m²)`);
      const net = Math.max(area - nonNet, 0);
      const saleable = Math.min(area, net + parts.extWalls + parts.walls);
      return {
        parts, circulationNote: circ.note, corridorLength: circ.length || 0,
        uses: fl.uses.map((u) => ({ ...u, net: area ? net * u.area / area : 0, saleable: area ? saleable * u.area / area : 0 })),
        label: fl.label, type: fl.type, storey: fl.storey, height: fl.h, z0: fl.z0, rect: fl.rect, rects: fl.rects, ...(fl.ring ? { ring: fl.ring } : {}), ...(fl.past ? { past: fl.past } : {}), ...(fl.edges.some((e) => e.meets === 'open') ? { joined: true } : {}), ...(fl.cut ? { cut: fl.cut } : {}),
        corners: fl.cut ? { outside: 4 + fl.cut.corners.length, inside: 0 } : fl.taper ? { outside: 4, inside: 0 } : fl.ring ? fl.edges.reduce((a, e, i) => { const nx = fl.edges.find((q) => q.a[0] === e.b[0] && q.a[1] === e.b[1]) || fl.edges[(i + 1) % fl.edges.length]; a[e.n[0] * nx.n[1] - e.n[1] * nx.n[0] >= 0 ? 'outside' : 'inside']++; return a; }, { outside: 0, inside: 0 })
          : fl.rects.length > 1 ? plateCorners(fl.rects, fl.edges).reduce((a, c) => { a[c.kind]++; return a; }, { outside: 0, inside: 0 }) : { outside: 4, inside: 0 },
        area, bayArea: fl.bays.length * bay.area,
        perimeter: plateFaces.reduce((a, b) => a + b, 0),
        exposedWallArea: exposedWall, glazedArea: sumS(on('glazing')), opaqueWallArea: sumS(on('wall')),
        partyWallArea: sumS(on('partyWall')), coreArea: core, netArea: net, useArea: saleable,
      };
    });

    const areasByUse = {}, areasByCategory = {};
    for (const f of floors) for (const u of f.uses) {
      const a = (areasByUse[u.use] = areasByUse[u.use] || { gross: 0, net: 0, saleable: 0 });
      const c = (areasByCategory[useInfo(u.use).category] = areasByCategory[useInfo(u.use).category] || { gross: 0, net: 0, saleable: 0 });
      a.gross += u.area; a.net += u.net; a.saleable += u.saleable;
      c.gross += u.area; c.net += u.net; c.saleable += u.saleable;
    }
    const cat = (c) => (areasByCategory[c] ? areasByCategory[c].gross : 0);

    const PART_LINES = [
      ['stairs', 'Stairs', 'Vertical circulation'], ['elevators', 'Elevator shafts', 'Vertical circulation'],
      ['circulation', egress.regime === 'pointAccess' ? 'Core lobbies (+ % on floors without units)' : egress.regime === 'corridor' ? 'Corridors (+ % on non-suite floors)' : egress.regime === 'private' ? 'Common circulation (none on unit floors)' : 'Corridors (allowance)', 'Horizontal circulation'],
      ['risers', 'Shafts & risers', 'Services'], ['services', 'Service rooms (elec, telecom, garbage)', 'Services'],
    ];
    const breakdown = [
      ...Object.entries(areasByUse).sort((a, b) => b[1].saleable - a[1].saleable)
        .map(([u, a]) => ({ key: u, label: useInfo(u).label, group: 'Program area by use (walls included)', area: a.saleable })),
      ...PART_LINES.map(([k, label, group]) => ({ key: k, label, group, area: floors.reduce((s, f) => s + f.parts[k], 0) })),
    ];
    return { floors, areasByUse, areasByCategory, cat, breakdown };
  }

  return { summarize };
})();

if (typeof module !== 'undefined') module.exports = BFAreas;
