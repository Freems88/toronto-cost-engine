
const BFInteriors = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { useInfo, stairPopup } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2, total, stairsPerimeter, lowerStairs, scissorPairs } = inNode ? require('./common.js') : BFCommon;

  function finishes({ p, areasByUse, suites, floors }) {
    const netOf = (u) => (areasByUse[u] ? areasByUse[u].net : 0);
    const wetFloor = (p.suites && p.suites.wetRoomFloorArea) || {};
    const Fin = p.finishes || {};
    const kitchenTile = Fin.kitchenTile ? (suites.rooms.kitchen || 0) * (+(p.suites && p.suites.kitchenFloorArea) || 0) : 0;
    const tileWanted = Object.entries(wetFloor).reduce((a, [room, m2]) => a + (suites.rooms[room] || 0) * m2, 0) + kitchenTile;
    const suiteFloor_ = netOf('residential');
    const suiteTile = Math.min(tileWanted, suiteFloor_);
    const WT = (p.suites && p.suites.wallTile) || {};
    const nFull = suites.rooms.fullBath || 0, nPowder = suites.rooms.powder || 0;
    const wallLevel = Fin.suiteWallTile || 'tub';
    const suiteWallTile = wallLevel === 'none' ? 0
      : wallLevel === 'throughout' ? nFull * ((WT.throughout || {}).fullBath || 0) + nPowder * ((WT.throughout || {}).powder || 0)
      : nFull * (WT.tubSurround || 0) + (wallLevel === 'vanity' ? (nFull + nPowder) * (WT.vanityWall || 0) : 0);
    const floorFinishes = {
      suiteFloorArea: suiteFloor_,
      suiteTileArea: suiteTile,
      suiteResilientArea: suiteFloor_ - suiteTile,
      suiteWallTileArea: suiteWallTile,
      commonCarpetArea: floors.reduce((s, f) => s + f.parts.circulation, 0),
      commonTileArea: netOf('residentialLobby'),
      amenityFloorArea: netOf('amenity'),
    };
    return { floorFinishes, wetFloor };
  }

  function partitions({ p, floors, areasByCategory, suites, saleableResidential, egress, TH, depthOf }) {
    const Pt = p.partitions || {};
    const sw = Pt.stairWidth || 0;
    const stairRule = stairsPerimeter(p.core, egress, sw);
    const shaftRule = p.core.elevatorArea > 0 ? 4 * Math.sqrt(p.core.elevatorArea) : 0;
    const coreRule = stairRule + egress.elevators * shaftRule;
    const asMeasured = +Pt.coreWallLength > 0 && coreRule > EPS ? +Pt.coreWallLength / coreRule : 1;
    const stairPerim = stairRule * asMeasured, shaftPerim = shaftRule * asMeasured;
    const measuredNote = asMeasured === 1 ? '' : ` × ${n2(Pt.coreWallLength)} m of core wall a floor as measured ÷ ${n2(coreRule)} m by the rule`;
    const allHeight = total(floors, 'height');
    const pop = stairPopup(p, floors), shaftHeight = allHeight - (pop ? pop.height : 0);
    const corridorRun = floors.reduce((a, f) => a + f.corridorLength * f.height, 0);
    const geaAll = total(floors, 'area');
    const low = lowerStairs(p, floors);
    const pw = {
      overallRatio: Pt.overallRatio ?? null,
      suite: suites.partitionArea,
      stair: stairPerim * shaftHeight + total(low, 'wallArea'),
      shaft: egress.elevators * shaftPerim * shaftHeight,
      corridor: 2 * corridorRun,
    };
    const resiOf = (f) => f.uses.filter((u) => u.use === 'residential').reduce((a, u) => a + u.saleable, 0);
    const across = Math.round(+Pt.homesAcross || 0), acrossFrom = +Pt.homesAcrossFrom || 0;
    const plateDepth = (f) => Math.max(...f.rects.map((r) => r.y1)) - Math.min(...f.rects.map((r) => r.y0));
    pw.demisingFloors = TH && suites.count > 0 ? floors.filter((f) => f.type !== 'basement').map((f) => {
      const n = suites.count, depth = plateDepth(f);
      return { floor: f.label, suites: n, depth, area: Math.max(0, n - 1) * depth * f.height, townhouse: true };
    }) : saleableResidential > EPS ? floors.filter((f) => resiOf(f) > EPS).map((f) => {
      const given = (Pt.demisingLengths || {})[f.label] ?? (Pt.demisingLengths || {})[f.type];
      if (given != null) return { floor: f.label, suites: suites.count * resiOf(f) / saleableResidential, length: +given, area: given * f.height, measured: true };
      if (across > 1 && f.type !== 'basement' && f.storey >= acrossFrom) {
        const depth = plateDepth(f);
        return { floor: f.label, suites: across, depth, area: (across - 1) * depth * f.height, sideBySide: true };
      }
      const n = suites.count * resiOf(f) / saleableResidential, depth = depthOf(f);
      const ends = f.joined ? 1 : 2;
      return { floor: f.label, suites: n, depth, area: Math.max(0, n - ends) * depth * f.height, ...(f.joined ? { joined: true } : {}) };
    }) : [];
    pw.demising = pw.demisingFloors.reduce((a, x) => a + x.area, 0);
    const beside = pw.demisingFloors.filter((x) => x.sideBySide), rows = pw.demisingFloors.filter((x) => !x.sideBySide && !x.measured), taped = pw.demisingFloors.filter((x) => x.measured);
    const roomWalls = (f, cats) => (f.uses.length > 1 ? f.uses.filter((u) => u.net > EPS && cats.includes(useInfo(u.use).category))
      .reduce((s, u) => s + 4 * Math.sqrt(u.net) * f.height, 0) : 0);
    const closets = (f) => (f.parts.services > EPS ? 4 * Math.sqrt(f.parts.services) * f.height : 0);
    pw.rooms = floors.reduce((a, f) => a + roomWalls(f, ['common', 'service']) + closets(f), 0);
    const block = Pt.serviceWallsAs === 'block', blockTo = Math.max(0, +Pt.blockStoreys || 0);
    pw.block = block ? floors.filter((f) => f.type === 'basement' || f.storey <= blockTo).reduce((a, f) => a + roomWalls(f, ['service']) + closets(f), 0) : 0;
    pw.core = pw.stair + pw.shaft;
    pw.coreBelow = (stairPerim + egress.elevators * shaftPerim) * total(floors.filter((f) => f.type === 'basement'), 'height') + total(low, 'wallBelow');
    pw.measured = pw.suite + pw.core + pw.corridor + pw.demising + pw.rooms;
    pw.measuredRatio = geaAll ? pw.measured / geaAll : 0;
    const ratioFor = (c) => (c === 'parking' ? Pt.parkingRatio : c === 'commercial' ? Pt.commercialRatio : null) ?? pw.overallRatio;
    const catArea = (f, c) => f.uses.reduce((a, u) => a + (useInfo(u.use).category === c ? u.area : 0), 0);
    const garage = floors.filter((f) => f.type === 'basement' && catArea(f, 'parking') > EPS), garageService = garage.reduce((a, f) => a + catArea(f, 'service'), 0);
    pw.garageConcrete = Math.max(0, +Pt.garageConcreteWalls || 0) * total(garage, 'area');
    pw.byCategory = pw.overallRatio == null ? [] : Object.entries(areasByCategory)
      .flatMap(([c, a]) => (c === 'service' ? [[c, a.gross - garageService, ratioFor(c)], ['service rooms on garage levels', garageService, ratioFor('parking')]] : [[c, a.gross, ratioFor(c)]]))
      .filter(([, area]) => area > EPS).map(([category, area, ratio]) => ({ category, area, ratio, walls: area * ratio }));
    pw.target = pw.overallRatio == null ? null : pw.byCategory.reduce((s, x) => s + x.walls, 0);
    pw.other = pw.target == null ? 0 : Math.max(0, pw.target - pw.measured);
    pw.working = [
      `In-unit partitions = Σ units × wall length per unit type × ${n2(suites.partitionHeight || 0)} m high = ${n2(pw.suite)} m²`,
      `Stair walls = ${scissorPairs(p.core, egress) ? `${scissorPairs(p.core, egress)} scissor shaft${scissorPairs(p.core, egress) === 1 ? '' : 's'} × (perimeter 2 × (${n2(sw)} + ${n2(p.core.scissorArea)} ÷ ${n2(sw)}) + the wall between its two stairs ${n2(p.core.scissorArea)} ÷ ${n2(sw)}) + ${egress.stairs - 2 * scissorPairs(p.core, egress)} plain stair${egress.stairs - 2 * scissorPairs(p.core, egress) === 1 ? '' : 's'} × perimeter 2 × (${n2(sw)} + ${n2(p.core.stairArea)} ÷ ${n2(sw)})` : `${egress.stairs} stair${egress.stairs === 1 ? '' : 's'} × perimeter 2 × (${n2(sw)} + ${n2(p.core.stairArea)} ÷ ${n2(sw)})`}${measuredNote} = ${n2(stairPerim)} m × ${n2(shaftHeight)} m of floor heights${pop ? ' (not the stair pop-up: its own walls)' : ''}${low.length ? ` + ${low.length} in the lower floors only: ${low.map((s) => `${n2(s.perimeter)} m × ${n2(total(s.floors, 'height'))} m`).join(' + ')}` : ''} = ${n2(pw.stair)} m²`,
      `Elevator shaft walls = ${egress.elevators} shaft${egress.elevators === 1 ? '' : 's'} × perimeter 4 × √${n2(p.core.elevatorArea)}${measuredNote} = ${n2(shaftPerim)} m × ${n2(shaftHeight)} m${pop ? ' (not up the stair pop-up)' : ''} = ${n2(pw.shaft)} m²`,
      `Corridor walls = 2 sides × Σ corridor length × floor height (${n2(corridorRun)} m²) = ${n2(pw.corridor)} m²`,
      TH && pw.demisingFloors.length
        ? `Walls between townhouses (1 h fire separations, full height) = (${pw.demisingFloors[0].suites} units − 1) × plate depth × floor height on every floor above grade: ` +
          pw.demisingFloors.map((x) => `${x.floor} ${x.suites - 1} × ${n2(x.depth)} × ${n2(floors.find((f) => f.label === x.floor).height)}`).join(' + ') + ` = ${n2(pw.demising)} m²`
        : `Demising walls between units (indicative) = Σ unit floors (units on the floor − ${rows.some((x) => x.joined) ? '2, or 1 where the floor carries on into the building beside it' : '2'}) × unit depth × floor height` +
        (rows.length ? `; e.g. ${rows[0].floor}: (${n2(rows[0].suites)} − ${rows[0].joined ? 1 : 2}) × ${n2(rows[0].depth)} m` : '') +
        (taped.length ? `; as measured: ${taped.map((x) => `${x.floor} ${n2(x.length)} m × ${n2(floors.find((f) => f.label === x.floor).height)}`).join(' + ')}` : '') +
        (beside.length ? `; units side by side: ${beside.map((x) => `${x.floor} (${x.suites} − 1) × ${n2(x.depth)} × ${n2(floors.find((f) => f.label === x.floor).height)}`).join(' + ')}` : '') + ` = ${n2(pw.demising)} m²`,
      `Common and service room walls (indicative) = Σ rooms 4 × √area × floor height = ${n2(pw.rooms)} m²`,
      `Measured so far = ${n2(pw.measured)} m² = ${n2(pw.measuredRatio)} m² per m² of GEA`,
      pw.target == null
        ? 'Overall ratio not set: enter yours (m² of wall, single face, per m² of GEA) to compare it with what is measured'
        : `Building total = ${pw.byCategory.map((x) => `${x.category} ${n2(x.area)} × ${n2(x.ratio)}`).join(' + ')} = ${n2(pw.target)} m² (${n2(geaAll ? pw.target / geaAll : 0)} per m² of GEA); other partitions = total − measured = ${n2(pw.other)} m²`,
      ...(pw.garageConcrete > EPS ? [`Over and above the ratio, poured concrete: ramp walls and walls between stalls = ${n2(Pt.garageConcreteWalls)} m² a m² × ${n2(total(garage, 'area'))} m² of garage levels = ${n2(pw.garageConcrete)} m²`] : []),
      ...(pw.block > EPS ? [`Of the room walls, in concrete block: round service and storage rooms below grade${blockTo > 0 ? ` and up to storey ${blockTo}` : ''} ${n2(pw.block)} m²; the rest are drywall`] : []),
    ];
    return { Pt, pw, geaAll };
  }

  return { finishes, partitions };
})();

if (typeof module !== 'undefined') module.exports = BFInteriors;
