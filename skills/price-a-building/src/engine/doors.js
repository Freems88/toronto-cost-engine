
const BFDoors = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2, lowerStairs } = inNode ? require('./common.js') : BFCommon;
  const { stairPopup } = inNode ? require('../uses.js') : BFUses;

  function schedule({ p, floors, egress, areasByUse, surfaces, TH, roof }) {
    const Dr = p.doors || {};
    const allocs = floors.flatMap((f) => f.uses);
    const countUses = (pred) => allocs.filter((u) => u.area > EPS && pred(u)).length;
    const pop = stairPopup(p, floors), nFloors = floors.length - (pop ? 1 : 0), popNote = pop ? ` (not the stair pop-up, ${pop.label})` : '';
    const lowDoors = lowerStairs(p, floors).reduce((a, s) => a + s.floors.length, 0);
    const servicePer = p.core.serviceArea > 0 || p.allowances.services > 0 ? Dr.servicePerFloor ?? 2 : 0;
    const ground = floors.find((f) => f.type !== 'basement'), bays = countUses((u) => u.use === 'loading' && (u.frontage > EPS || (ground && ground.uses.includes(u))));
    const doors = {
      stair: egress.stairs * nFloors + lowDoors,
      service: servicePer * nFloors,
      utility: countUses((u) => ['garbage', 'bikes', 'storage', 'mechanical', 'amenity', 'loading'].includes(u.use)),
      entrance: countUses((u) => (u.use === 'residentialLobby' || u.use === 'retail') && u.frontage > EPS),
      loadingBays: bays,
      overhead: bays + (areasByUse.parking && !TH && !(Dr.homeGarages > 0) ? 1 : 0),
    };
    const Ws = p.waste || {};
    const garbageFloor = floors.find((f) => f.uses.some((u) => u.use === 'garbage' && u.area > EPS));
    const suiteFloorsAbove = garbageFloor
      ? floors.filter((f) => f.z0 > garbageFloor.z0 + EPS && f.uses.some((u) => u.use === 'residential' && u.area > EPS)) : [];
    const chuteCount = Ws.chutes == null || Ws.chutes === '' ? (suiteFloorsAbove.length ? 1 : 0) : Math.max(0, Math.round(+Ws.chutes || 0));
    const chute = { count: chuteCount, floors: chuteCount ? suiteFloorsAbove.length : 0, roomsPerFloor: Math.min(chuteCount, Math.max(1, Math.round(+Ws.roomsPerFloor || 1))), rooms: 0, intakes: 0, length: 0, roomArea: 0, wallTile: 0, working: [] };
    if (chuteCount && suiteFloorsAbove.length) {
      const top = Math.max(...suiteFloorsAbove.map((f) => f.z0 + f.height));
      const ra = Math.max(0, +Ws.roomArea || 0), rw = Math.max(0.1, +Ws.roomWidth || 1.5), wh = Math.max(0, +Ws.wainscotHeight || 0);
      const doorW = 0.9;
      const run = Math.max(0, 2 * (rw + ra / rw) - doorW);
      chute.rooms = chute.roomsPerFloor * suiteFloorsAbove.length;
      chute.intakes = chuteCount * suiteFloorsAbove.length;
      chute.length = chuteCount * (top - garbageFloor.z0);
      chute.roomArea = chute.rooms * ra;
      chute.wallTile = chute.rooms * run * wh;
      chute.working = [
        `Chutes: ${chuteCount}${Ws.chutes == null || Ws.chutes === '' ? ' (one where there is a garbage room with units above it; DRAFT rule)' : ''}`,
        `Chute length = ${chuteCount} × (top of ${suiteFloorsAbove[suiteFloorsAbove.length - 1].label} at ${n2(top)} m − garbage room floor ${garbageFloor.label} at ${n2(garbageFloor.z0)} m) = ${n2(chute.length)} m`,
        `Chute rooms = ${chute.roomsPerFloor} × ${suiteFloorsAbove.length} unit floors above the garbage room = ${chute.rooms}`,
        `Intakes = ${chuteCount} × ${suiteFloorsAbove.length} unit floors = ${chute.intakes}; compactor, bins and sorter = one set a garbage room = ${chute.roomsPerFloor}`,
        `Chute room floor tile = ${chute.rooms} × ${n2(ra)} m² = ${n2(chute.roomArea)} m²`,
        `Chute room wall tile = ${chute.rooms} × (2 × (${n2(rw)} + ${n2(ra)} ÷ ${n2(rw)}) − ${doorW} door) × ${n2(wh)} m high = ${n2(chute.wallTile)} m²`,
      ];
    }
    doors.chute = chute.rooms;
    doors.common = doors.stair + doors.service + doors.utility + doors.chute;
    const nLobby = countUses((u) => u.use === 'residentialLobby' && u.frontage > EPS);
    const nRetail = countUses((u) => u.use === 'retail' && u.frontage > EPS);
    const nLoading = bays;
    const nDecks = surfaces.filter((x) => x.amenityDeck).length;
    const xd = (key, label, count, rule, element) => ({ key, label, count, rule, element });
    doors.exterior = [
      xd('egress', 'Egress exits at grade', egress.stairs, `one per stair = ${egress.stairs}`, 'B2030x'),
      xd('roof', 'Roof access', roof ? 0 : Dr.roofAccess ?? 1, roof ? 'none: the top roof is pitched (no door onto it)' : `${Dr.roofAccess ?? 1} per building (DRAFT)`, 'B2030x'),
      xd('lobby', 'Residential entrances', nLobby, `one per lobby with street frontage = ${nLobby}`, 'B2030e'),
      xd('retail', 'Retail entrances', nRetail, `one per retail unit with street frontage = ${nRetail}`, 'B2030e'),
      xd('service', 'Rear and service man doors', nRetail * (Dr.retailRear ?? 1) + nLoading * (Dr.loadingMan ?? 1),
        `${Dr.retailRear ?? 1} rear exit per retail unit × ${nRetail} + ${Dr.loadingMan ?? 1} man door per loading bay × ${nLoading} (DRAFT)`, 'B2030x'),
      xd('amenity', 'Doors onto the amenity deck', nDecks * (Dr.amenityDeck ?? 1), `${Dr.amenityDeck ?? 1} per amenity deck × ${nDecks} (DRAFT)`, 'B2030a'),
      xd('overhead', 'Overhead doors at loading bays', doors.loadingBays, `loading bays at grade = ${doors.loadingBays}`, 'B2030o'),
      xd('ramp', 'Garage entrance doors', doors.overhead - doors.loadingBays, `one at the parking ramp = ${doors.overhead - doors.loadingBays}`, 'B2030p'),
    ];
    doors.working = [
      `Stair doors = ${egress.stairs} stair${egress.stairs > 1 ? 's' : ''} × ${nFloors} floors${popNote}${lowDoors ? ` + ${lowDoors} to the stairs of the lower floors only` : ''} = ${doors.stair} (exits at grade and roof access are exterior doors)`,
      `Service room doors = ${servicePer} per floor × ${nFloors}${popNote} = ${doors.service}`,
      `Utility / amenity room doors = one per room = ${doors.utility}`,
      ...(doors.chute ? [`Chute room doors (hollow metal) = one per chute room = ${doors.chute}`] : []),
    ];
    return { allocs, doors, chute, xd };
  }

  function garageDoors({ p, doors, xd, TH, areasByUse, suites }) {
    const own = !TH && areasByUse.parking ? Math.round((p.doors || {}).homeGarages || 0) : 0;
    doors.garage = TH && areasByUse.parking ? suites.count : own;
    const wide = own ? (p.doors || {}).homeGarageWidth || 0 : (TH && TH.garage && TH.garage.doorWidth) || 0;
    doors.garageWidth = doors.garage * wide;
    if (doors.garage) doors.exterior.push(xd('garage', 'Garage doors (townhouses)', doors.garage,
      `${own ? 'as drawn' : 'one per unit'} = ${doors.garage}, ${n2(wide)} m wide each = ${n2(doors.garageWidth)} m of door (sectional, priced per m)`, 'B2030g'));
  }

  function terraceAndBalconyDoors({ doors, surfaces, floors, suites, saleableResidential, depthOf, E, SL }) {
    const avgSuite = suites.count ? saleableResidential / suites.count : 0;
    const tdRows = surfaces.filter((x) => x.terraceOf).map((x) => {
      const f = floors.find((g) => g.label === x.terraceOf.above), depth = f ? depthOf(f) : 0;
      const frontage = depth > EPS ? avgSuite / depth : 0;
      const n = frontage > EPS ? x.terraceOf.faces.reduce((a, fc) => a + Math.ceil(fc.len / frontage - 1e-9), 0) : 0;
      return { floor: x.terraceOf.above, n, frontage, faces: x.terraceOf.faces };
    });
    const nTerr = tdRows.reduce((a, x) => a + x.n, 0);
    doors.exterior.splice(5, 0, { key: 'terrace', label: 'Doors onto private terraces', count: nTerr, element: 'B2030t',
      rule: tdRows.length ? tdRows.map((x) => `${x.floor}: ${x.faces.map((fc) => `⌈${n2(fc.len)} ÷ ${n2(x.frontage)}⌉`).join(' + ')} = ${x.n}`).join('; ') +
        ` (unit frontage = ${n2(avgSuite)} m² average unit ÷ unit depth; indicative)` : 'no private terraces' });
    doors.exterior.push({ key: 'balcony', label: 'Balcony doors', count: surfaces.filter((x) => (x.tag === 'balcony' && !x.gallery) || (x.tag === 'balconyGuard' && x.sub === 'juliette')).length, element: 'B2030b',
      rule: 'one per balcony and one behind each Juliette (counted from the balconies; priced as an exterior door)' });
    const xCount = (keys) => doors.exterior.filter((x) => keys.includes(x.key)).reduce((a, x) => a + x.count, 0);
    if (E.exteriorStair) doors.exterior.splice(1, 0, { key: 'exstair', label: 'Doors onto the exterior exit stair', element: 'B2030x',
      count: Math.max(0, floors.filter((f) => f.type !== 'basement').length - 1), rule: 'one per floor above grade but the first (it leaves at grade)' });
    doors.exteriorMan = SL.column ? 0 : xCount(['egress', 'exstair', 'roof', 'service']);
    doors.terrace = xCount(['terrace', 'amenity']);
    doors.privateTerrace = xCount(['terrace']); doors.amenityDeck = xCount(['amenity']);
    doors.exteriorTotal = xCount(doors.exterior.map((x) => x.key));
  }

  return { schedule, garageDoors, terraceAndBalconyDoors };
})();

if (typeof module !== 'undefined') module.exports = BFDoors;
