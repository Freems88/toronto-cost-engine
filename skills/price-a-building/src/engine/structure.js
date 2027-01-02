
const BFStructure = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringArea, ringPerimeter, rArea, inRing, distToRing } = inNode ? require('../plan.js') : BFPlan;
  const { foundations, none: noFoundations } = inNode ? require('../foundations.js') : BFFoundations;
  const { EPS, n2, onPartyLine, systemOf, walledAbove } = inNode ? require('./common.js') : BFCommon;

  function substructure({ p, floors, SL, aboveSite, siteRing, siteFrom, garageRing, shoringOffset, ownWall }) {
    const sysFloor = systemOf(p.structure).floor;
    const inSystem = (f) => p.structure.aboveGrade !== 'concrete' && f.storey >= p.structure.timberFromStorey;
    const kpaOf = (f) => (!inSystem(f) ? p.foundation.floorLoad : sysFloor === 'timber' ? p.foundation.timberFloorLoad
      : sysFloor === 'deck' ? (p.foundation.deckFloorLoad ?? p.foundation.floorLoad) : p.foundation.floorLoad);
    const fndLoad = floors.reduce((a, f) => a + f.area * kpaOf(f), 0);
    const aboveLoad = aboveSite.reduce((a, b) => a + (b.load || 0), 0);
    const fnd = SL.onGarage ? noFoundations('On the shared garage: no foundations or dig of its own (the Site column\'s)', 0)
      : !floors.length ? noFoundations('No garage: no foundations in the Site column', 1)
        : foundations(p, { ...floors[0], ownWall }, floors.find((f) => f.type !== 'basement'), fndLoad + aboveLoad, {
          floorLoads: [...floors.map((f) => ({ rects: f.rects || [f.rect], ...(f.ring ? { ring: f.ring } : {}), kpa: kpaOf(f) })),
            ...aboveSite.map((b) => { const A = b.rects.reduce((a, x) => a + rArea(x), 0); return { rects: b.rects, kpa: A > EPS ? (b.load || 0) / A : 0 }; })],
          tall: floors.filter((f) => f.type !== 'basement').length > (p.rules.tallFromStoreys || Infinity) || aboveSite.some((b) => b.tall),
          levels: floors.filter((f) => f.type === 'basement').map((f) => ({ z0: f.z0, h: f.height, ring: f.ring })),
        });
    if (aboveLoad > 0) fnd.working.push(`Load from the buildings on the garage: ${aboveSite.map((b) => `${b.id} ${n2(b.load || 0)} kN`).join(' + ')} = ${n2(aboveLoad)} kN, each over its own footprint`);
    if (garageRing) fnd.working.unshift(`Garage outline: the site (${siteFrom === 'parcel' ? 'the picked parcel' : siteFrom === 'outline' ? 'outline as entered' : 'the lot'}, ${n2(ringArea(siteRing))} m², ${n2(ringPerimeter(siteRing))} m round) ` +
      (Array.isArray(p.belowGrade.rows) && p.belowGrade.rows.length ? 'with the garage where it is drawn on it' : `less the ${n2(shoringOffset)} m shoring offset, property line to the outside face of the basement wall (typically 0.6 to 0.9 m)` +
      `${['left', 'right'].some((sd) => p.sides[sd] === 'party') ? `, none on the party side${p.sides.left === 'party' && p.sides.right === 'party' ? 's' : ''} (the garage to the property line)` : ''}`) +
      ` = ${n2(ringArea(garageRing))} m², ${n2(ringPerimeter(garageRing))} m round; ${p.belowGrade.wallLength != null ? `${n2(p.belowGrade.wallLength)} m of its wall and shoring is ${p.belowGrade.wallLength > ringPerimeter(garageRing) ? 'drawn, more than the outline entered' : 'this building\'s, the rest opening into its neighbours\' garages or theirs'}` : 'shored all round'}`);
    return { fndLoad, fnd };
  }

  function frame({ p, stack, floors, above, surfaces, SL, aboveSite, tall, posts = [] }) {
    const S = p.structure, sysFloor = systemOf(S).floor, isTimber = sysFloor === 'timber', framed = S.aboveGrade !== 'concrete' && sysFloor !== 'concrete';
    S.encapsulation = S.encapsulation || null;
    S.encapsulationAs = S.encapsulation || (above.length > S.encapsulateAbove ? 'encapsulated' : 'exposed');
    const storeyByLabel = Object.fromEntries(floors.map((f) => [f.label, f.storey]));
    const typeByLabel = Object.fromEntries(floors.map((f) => [f.label, f.type]));
    const gradeFloor = p.floors.basement > 0 ? floors.find((f) => f.type !== 'basement') : null;
    const garageBelow = floors.some((f) => f.type === 'basement' && f.uses.some((u) => u.use === 'parking' && u.area > EPS));
    const woodOverBasement = !!gradeFloor && framed && S.timberFromStorey <= 1 && !garageBelow;
    const podium = framed && S.timberFromStorey > 1 && +S.podiumSlabThickness > 0 ? +S.podiumSlabThickness : null;
    const slabTOf = (label) => typeByLabel[label] === 'basement' ? S.basementSlabThickness
      : gradeFloor && label === gradeFloor.label && !woodOverBasement ? S.gradeSlabThickness
        : podium && storeyByLabel[label] === S.timberFromStorey ? podium : S.slabThickness;
    for (const s of surfaces) {
      if (s.tag === 'floorSlab') s.structure = framed && (storeyByLabel[s.floor] > S.timberFromStorey || (woodOverBasement && s.floor === gradeFloor.label)) ? sysFloor : 'concrete';
      if (s.tag === 'floorSlab') s.thickness = slabTOf(s.floor);
      else if (s.tag === 'roof' || s.tag === 'terrace') s.structure = framed && storeyByLabel[s.floor] >= S.timberFromStorey ? sysFloor : 'concrete';
    }
    const csSlabT = S.slabThickness, csGrid = p.foundation.columnGrid, csCol = S.aboveColumnSize;
    const csStack = [...stack].sort((a, b) => a.z0 - b.z0);
    const csOutline = (fl) => fl.edges.filter((e) => e.meets !== 'open').reduce((a, e) => a + e.len, 0) + fl.bays.length * 2 * p.bays.projection;
    const csSlab = Object.fromEntries(surfaces.filter((s) => s.tag === 'floorSlab').map((s) => [s.floor, s.structure]));
    const homesOn = new Set(floors.filter((f) => f.uses.some((u) => u.use === 'residential' && u.area > EPS)).map((f) => f.label));
    const innerPoints = (fl) => {
      const rs = fl.rects && fl.rects.length ? fl.rects : [fl.rect], g = csGrid, e = 1e-4, half = g / 2 - 1e-6;
      const lines = (a, b) => { const n = Math.max(1, Math.ceil((b - a) / g - 1e-9)); return Array.from({ length: n - 1 }, (_, i) => a + (i + 1) * (b - a) / n); };
      const xs = lines(Math.min(...rs.map((r) => r.x0)), Math.max(...rs.map((r) => r.x1))), ys = lines(Math.min(...rs.map((r) => r.y0)), Math.max(...rs.map((r) => r.y1)));
      const on = (x, y) => rs.some((r) => x > r.x0 - e && x < r.x1 + e && y > r.y0 - e && y < r.y1 + e);
      const clear = fl.ring ? (x, y) => inRing(fl.ring, x, y) && distToRing(fl.ring, x, y) >= half
        : (x, y) => [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => on(x + i * half, y + j * half)));
      return xs.reduce((a, x) => a + ys.filter((y) => clear(x, y)).length, 0);
    };
    const floorOf = Object.fromEntries(floors.map((f) => [f.label, f]));
    const useShare = (fl, use) => (fl.area > EPS ? Math.min(1, fl.uses.reduce((a, u) => a + (u.use === use ? u.area : 0), 0) / fl.area) : 0);
    const concreteWork = { edges: [], columns: [] };
    csStack.forEach((fl, i) => {
      const up = csStack[i + 1];
      const concrete = up ? csSlab[up.label] === 'concrete' : !(framed && fl.storey >= S.timberFromStorey);
      if (concrete) {
        const len = up ? Math.max(csOutline(fl), csOutline(up)) : csOutline(fl), t = up ? slabTOf(up.label) : csSlabT;
        concreteWork.edges.push({ level: up ? `${up.label} floor` : `${fl.label} roof`, kind: up ? 'floor' : 'roof', aboveGrade: !!up && up.storey >= 2,
          length: len, area: len * t, formula: `${n2(len)} m × ${n2(t)} m` });
      }
      const proj = fl.balconies.filter((b) => b.type === 'projecting');
      if (proj.length && csSlab[fl.label] === 'concrete') {
        const len = proj.reduce((a, b) => a + (b.edgeLen ?? b.w + 2 * b.d), 0);
        concreteWork.edges.push({ level: `${fl.label} balconies`, kind: 'balcony', length: len, area: len * csSlabT,
          formula: `${[...proj.reduce((m, b) => { const k = b.edgeLen == null ? `${n2(b.w)} + 2 × ${n2(b.d)}` : `${n2(b.edgeLen)} on a corner`; return m.set(k, (m.get(k) || 0) + 1); }, new Map())]
            .map(([wd, n]) => `${n} × (${wd})`).join(' + ')} × ${n2(csSlabT)} m` });
      }
      if (fl.type === 'basement' || (framed && fl.storey >= S.timberFromStorey)) return;
      const h = Math.max(0, fl.h - csSlabT), sized = tall && tall.storeys[fl.label];
      const f = floorOf[fl.label], homes = f ? useShare(f, 'residential') : 1, core = f && f.area > EPS ? Math.min(1, (f.coreArea || 0) / f.area) : 0, points = homes < 1 - EPS ? innerPoints(fl) : 0;
      const inner = Math.round(points * (1 - homes) * (1 - core) * S.innerColumnShare);
      if (inner) { const is = sized ? sized.inner : csCol;
        concreteWork.columns.push({ floor: fl.label, kind: 'inner', count: inner, height: h, length: inner * h, size: is, volume: inner * h * is * is, form: inner * h * 4 * is,
          formula: `${points} grid points inside × ${n2((1 - homes) * 100)}% with no homes × ${n2((1 - core) * 100)}% outside the core${S.innerColumnShare !== 1 ? ` × ${n2(S.innerColumnShare * 100)}%` : ''} = ${inner} × ${n2(h)} m` }); }
      const party = fl.edges.filter((e) => onPartyLine(p, e.face, e.coord));
      const open = fl.edges.filter((e) => !party.includes(e) && e.meets !== 'open');
      if (!open.length) return;
      const grid = open.reduce((a, e) => a + Math.ceil(e.len / csGrid - 1e-9), 0) + party.length;
      const share = homesOn.has(fl.label) ? S.aboveColumnShareAs : 1, n = Math.round(grid * share);
      if (!n) return;
      const cs = sized ? sized.size : csCol;
      concreteWork.columns.push({ floor: fl.label, count: n, height: h, length: n * h, size: cs, volume: n * h * cs * cs, form: n * h * 4 * cs,
        formula: `(${open.map((e) => `⌈${n2(e.len)} ÷ ${n2(csGrid)}⌉`).join(' + ')}${party.length ? ` + ${party.length} at the party walls` : ''})${share < 1 ? ` × ${n2(share * 100)}% on a floor of homes, the walls between them doing the rest` : ''} = ${n} × ${n2(h)} m` });
    });
    const postRows = new Map();
    for (const c of posts) {
      const h = c.z1 - c.z0, key = `${c.floor}|${n2(h)}|${n2(c.size)}`, r = postRows.get(key) || { floor: c.floor, count: 0, height: h, size: c.size };
      r.count++; postRows.set(key, r);
    }
    for (const r of postRows.values()) concreteWork.columns.push({ ...r, kind: 'post', length: r.count * r.height, volume: r.count * r.height * r.size * r.size, form: r.count * r.height * 4 * r.size,
      formula: `${r.count} under the overhang × ${n2(r.height)} m` });
    const ground = csStack.find((fl) => fl.type !== 'basement');
    for (const r of S.openColumns || []) {
      const n = +r.count, h = +r.height, d = +r.round, w = +r.width, t = +r.depth, length = n * h;
      concreteWork.columns.push({ floor: csStack.some((fl) => fl.label === r.floor) ? r.floor : ground ? ground.label : 'L1', kind: 'drawn', count: n, height: h, length,
        volume: length * (d ? Math.PI / 4 * d * d : w * t), form: length * (d ? Math.PI * d : 2 * (w + t)),
        formula: `${n} standing outside, ${d ? `${n2(d)} m across` : `${n2(w)} × ${n2(t)} m`}, × ${n2(h)} m` });
    }
    const csSum = (rows, k, f = () => true) => rows.filter(f).reduce((a, r) => a + r[k], 0);
    const csGroup = (rows, label, f) => {
      const out = [];
      for (const r of rows) { const last = out[out.length - 1]; if (last && last.f === r.formula && last.kind === r.kind) { last.n++; last.to = label(r); last.sum += f(r); } else out.push({ f: r.formula, kind: r.kind, n: 1, from: label(r), to: label(r), sum: f(r) }); }
      return out.map((g) => `${g.from}${g.n > 1 ? ` to ${g.to}` : ''}: ${g.n > 1 ? `${g.n} × ` : ''}${g.f} = ${n2(g.sum)}`);
    };
    const colLength = csSum(concreteWork.columns, 'length');
    concreteWork.totals = {
      floorSlabEdgeArea: csSum(concreteWork.edges, 'area', (r) => r.kind === 'floor'),
      floorSlabEdgeLength: csSum(concreteWork.edges, 'length', (r) => r.kind === 'floor' && r.aboveGrade),
      roofSlabEdgeArea: csSum(concreteWork.edges, 'area', (r) => r.kind === 'roof'),
      balconyEdgeArea: csSum(concreteWork.edges, 'area', (r) => r.kind === 'balcony'),
      innerColumnCount: csSum(concreteWork.columns, 'count', (r) => r.kind === 'inner'),
      aboveColumnCount: csSum(concreteWork.columns, 'count'), aboveColumnLength: colLength,
      aboveColumnConcrete: csSum(concreteWork.columns, 'volume'), aboveColumnFormwork: csSum(concreteWork.columns, 'form'),
    };
    for (const s of surfaces) if (s.tag === 'floorSlab') s.volume = s.area * s.thickness;
    const gradeSlab = gradeFloor ? surfaces.filter((s) => s.tag === 'floorSlab' && s.floor === gradeFloor.label && s.structure === 'concrete').reduce((a, s) => a + s.area, 0) : 0;
    const parkingBelow = floors.some((f) => f.type === 'basement' && f.uses.some((u) => u.use === 'parking'));
    const transfer = { area: SL.column ? (parkingBelow ? aboveSite.reduce((a, b) => a + (b.transferArea || 0), 0) : 0)
      : gradeSlab > EPS && parkingBelow && walledAbove(S) ? gradeSlab * S.transferShare : 0 };
    const wallTransfer = wallTransfers({ S, stack: csStack, floorOf, homesOn, slabTOf });
    concreteWork.working = [
      ...csGroup(concreteWork.edges.filter((r) => r.kind !== 'balcony'), (r) => r.level, (r) => r.area).map((w) => `Slab edge, ${w} m²`),
      ...csGroup(concreteWork.edges.filter((r) => r.kind === 'balcony'), (r) => r.level, (r) => r.area).map((w) => `Balcony edge, ${w} m²`),
      ...csGroup(concreteWork.columns, (r) => r.floor, (r) => r.length).map((w) => `Columns, ${w} m`),
      ...[...new Set(concreteWork.columns.map((r) => n2(r.size)))].map((k) => { const L = csSum(concreteWork.columns, 'length', (r) => n2(r.size) === k), v = csSum(concreteWork.columns, 'volume', (r) => n2(r.size) === k);
        return `Columns above grade: ${n2(L)} m × ${k}² = ${n2(v)} m³; formwork ${n2(L)} × 4 × ${k} = ${n2(csSum(concreteWork.columns, 'form', (r) => n2(r.size) === k))} m²`; }),
      ...(gradeFloor ? [woodOverBasement
        ? `The ${gradeFloor.label} floor over the basement is ${isTimber ? 'wood-framed (wood' : `${systemOf(S).name} (the system`} from the ground floor up, no parking below: no suspended slab); slab inside the basement ${n2(S.basementSlabThickness)} m`
        : `Slab thickness by level: inside the basement ${n2(S.basementSlabThickness)} m, at grade (${gradeFloor.label} floor and any deck outside) ${n2(S.gradeSlabThickness)} m, above ${n2(S.slabThickness)} m`] : []),
      ...(podium ? [`The concrete floor under the ${systemOf(S).name} storeys: ${n2(podium)} m`] : []),
      ...(transfer.area > EPS ? [`Transfer zone: ${n2(S.transferShare * 100)}% of the ${n2(gradeSlab)} m² slab at grade = ${n2(transfer.area)} m² at ${n2(S.transferThickness)} m (walls that carry the floors above, parking below): ${n2(transfer.area)} × (${n2(S.transferThickness)} − ${n2(S.gradeSlabThickness)}) = ${n2(transfer.area * (S.transferThickness - S.gradeSlabThickness))} m³ more than the slab at grade`] : []),
      ...wallTransfer.working,
      `Every formwork quantity in the estimate carries ${Math.round((S.formworkExtras || 0) * 100)}% on top of what is measured here, for curbs, upstands, small beams, bulkheads and separation strips`,
    ];
    const systemFace = p.glazing.system === 'windowWall' || p.glazing.system === 'curtainWall';
    const piers = Math.min(1, Math.max(0, +p.glazing.claddedShare || 0));
    for (const s of surfaces) if (s.tag === 'wall') {
      s.spandrel = systemFace && s.floorType === 'residential' && !!(s.openings && s.openings.length);
      s.cladded = s.spandrel ? piers : 1;
    }
    return { S, isTimber, concreteWork, transfer, wallTransfer };
  }

  const PLAIN_USES = ['residential', 'circulation', 'stairs', 'elevators', 'risers'];
  function wallTransfers({ S, stack, floorOf, homesOn, slabTOf }) {
    const out = { concrete: 0, forms: 0, working: [] };
    if (!S.wallTransfers || !systemOf(S).bearing || !(S.bearingDemisingShareAs > 0)) return out;
    const up = stack.filter((f) => f.type !== 'basement');
    up.forEach((fl, i) => {
      const below = up[i - 1];
      if (!below || fl.storey < S.timberFromStorey) return;
      const b = floorOf[below.label];
      if (fl.storey === S.timberFromStorey && b && homesOn.has(fl.label)) {
        const rooms = Math.min(b.area, b.uses.reduce((a, u) => a + (PLAIN_USES.includes(u.use) ? 0 : u.area), 0)), deep = Math.max(0, S.transferThickness - slabTOf(fl.label));
        const v = rooms * S.transferShare * deep;
        if (v > EPS) { out.concrete += v;
          out.working.push(`Transfer under the bearing walls, ${fl.label} floor: ${n2(S.transferShare * 100)}% of the ${n2(rooms)} m² of ${below.label} that isn't homes × (${n2(S.transferThickness)} − ${n2(slabTOf(fl.label))}) m = ${n2(v)} m³`); }
      }
      if (fl.storey === S.timberFromStorey) return;
      const length = fl.edges.reduce((a, e) => {
        if (e.a == null || e.coord == null || e.meets === 'open') return a;
        const on = below.edges.filter((o) => o.face === e.face && o.coord != null && Math.abs(o.coord - e.coord) <= S.wallBeamWidth / 2).map((o) => [Math.max(e.a, o.a), Math.min(e.b, o.b)]).filter(([x, y]) => y > x);
        return a + Math.max(0, e.b - e.a - on.reduce((t, [x, y]) => t + y - x, 0));
      }, 0);
      if (length > 1) { const v = length * S.wallBeamWidth * S.transferThickness, f = length * (S.wallBeamWidth + 2 * S.transferThickness);
        out.concrete += v; out.forms += f;
        out.working.push(`Beams under the stepped-in walls of ${fl.label}: ${n2(length)} m × ${n2(S.wallBeamWidth)} × ${n2(S.transferThickness)} m = ${n2(v)} m³; forms ${n2(length)} × (${n2(S.wallBeamWidth)} + 2 × ${n2(S.transferThickness)}) = ${n2(f)} m²`); }
    });
    return out;
  }

  return { substructure, frame };
})();

if (typeof module !== 'undefined') module.exports = BFStructure;
