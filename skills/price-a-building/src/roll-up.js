const BFRollUp = (() => {
  const { USES } = typeof module !== 'undefined' && typeof require === 'function' ? require('./uses.js') : BFUses;
  const r0 = Math.round, r1 = (v) => Math.round(v * 10) / 10;
  const FLOOR = [
    ['homes', 'Homes', true], ['let', 'Leased and community space', true], ['support', 'Shared dining and support rooms (supportive housing)', true],
    ['parking', 'Car and bike parking', true],
    ['amenity', 'Amenity rooms'], ['halls', 'Halls and lobbies'], ['stairs', 'Stairs'], ['elevators', 'Elevators'],
    ['service', 'Shafts, service rooms, mechanical, storage'],
  ];
  const PRIMARY = FLOOR.filter((g) => g[2]).map((g) => g[0]);
  const floorGroup = (key) => ({ residential: 'homes', parking: 'parking', bikes: 'parking', amenity: 'amenity',
    circulation: 'halls', residentialLobby: 'halls', stairs: 'stairs', elevators: 'elevators' }[key]
    || ((USES[key] || {}).category === 'commercial' ? 'let' : 'service'));
  function floorOf(results) {
    const floor = Object.fromEntries(FLOOR.map(([k]) => [k, 0]));
    for (const r of results) for (const b of r.breakdown) floor[floorGroup(b.key)] += b.area;
    return floor;
  }
  const PART = { stairs: 'stairs', elevators: 'elevators', circulation: 'halls', risers: 'service', services: 'service' };
  function floorAboveOf(results) {
    const floor = Object.fromEntries(FLOOR.map(([k]) => [k, 0]));
    for (const f of results.flatMap((r) => r.floors)) {
      if (f.type === 'basement') continue;
      for (const u of f.uses) floor[floorGroup(u.use)] += u.saleable;
      for (const [k, g] of Object.entries(PART)) floor[g] += f.parts[k];
    }
    return floor;
  }
  const COST = [
    ['below', 'Foundations, basement and site'], ['structure', 'Structure'], ['envelope', 'Walls, windows and roof'],
    ['stairs', 'Stairs'], ['interiors', 'Interiors, fittings and appliances'], ['services', 'Services (elevator, plumbing, HVAC, fire, electrical)'],
    ['gc', 'General conditions, and labour lost to height on towers'],
  ];
  function costGroup(code) {
    if (code === 'B1015p') return 'stairs';
    if (/^([AG]|F104s)/.test(code)) return 'below';
    if (/^B10/.test(code)) return 'structure';
    if (/^(B[23]0|F10h)/.test(code)) return 'envelope';
    if (/^C20/.test(code)) return 'stairs';
    if (/^[CEF]/.test(code)) return 'interiors';
    if (/^D/.test(code)) return 'services';
    return 'gc';
  }
  function costOf(costed) {
    const cost = Object.fromEntries(COST.map(([k]) => [k, 0]));
    for (const e of costed.elements) cost[costGroup(e.code)] += e.cost;
    return cost;
  }
  const footprintOf = (q, floors = []) => {
    const above = floors.slice(-q.storeysAbove), next = above[1] ? above[1].area : 0;
    return q.footprint < next / 2 ? next : q.footprint;
  };
  function aboveGradeOf(rs) {
    let area = 0, parking = 0;
    const below = {};
    for (const f of rs.flatMap((x) => x.floors)) {
      if (f.type !== 'basement') { area += f.area; for (const u of f.uses) if (u.use === 'parking') parking += u.saleable; continue; }
      for (const u of f.uses) { const k = u.use === 'parking' ? 'cars' : u.use === 'bikes' ? 'service' : floorGroup(u.use); below[k] = (below[k] || 0) + u.area; }
    }
    return { area: area - parking, parking, below };
  }
  const LEVEL2 = [
    ['A10', 'Foundations and slab on grade', 'm² of building footprint', footprintOf],
    ['A20', 'Basement construction', 'm² of basement floor', (q) => q.gea - q.geaAbove],
    ['B10', 'Superstructure', 'm² of suspended floor', (q) => q.suspendedSlabArea],
    ['B20', 'Exterior enclosure', 'm² of exterior and party wall', (q) => q.exposedWallArea + q.partyWallArea],
    ['B30', 'Roofing', 'm² of roof and terrace', (q) => q.roofArea + q.terraceArea],
    ['C10', 'Interior construction', 'm² of partition', (q) => q.partitionArea],
    ['C20', 'Stairs', 'risers', (q) => q.stairRisers + q.exteriorStairRisers + (q.homeStairRisers || 0)],
    ['C30', 'Interior finishes', 'm² of net floor', (q) => q.netArea],
    ['D10', 'Conveying', 'elevator stops', (q) => q.elevatorStops + (q.otherElevatorStops || 0)],
    ['D109s', 'Parking stackers', 'stacker spaces', (q) => q.pitStackerSpaces + q.puzzleStackerSpaces],
    ['D109c', 'Car elevators', 'car elevators', (q) => q.carElevators],
    ['D20', 'Plumbing', 'homes', (q) => q.suiteCount],
    ['D30', 'HVAC', 'homes', (q) => q.suiteCount],
    ['D40', 'Fire protection', 'm² sprinklered', (q) => q.sprinkleredArea],
    ['D50', 'Electrical', 'homes', (q) => q.suiteCount],
    ['E10', 'Kitchens, vanities and appliances', 'homes', (q) => q.suiteCount],
    ['E20', 'Furnishings (bike racks)', 'bike spaces', (q) => q.bikeSpaces],
    ['F10', 'Kept heritage wall', 'm² of kept wall', (q) => q.heritageWallArea || 0],
    ['F104', 'Pools and small separate sheds', '', null],
    ['G10', 'Site preparation', 'm² demolished', (q) => q.demolitionArea],
    ['G20', 'Site improvements', 'm² of open site', (q) => q.siteOpenArea],
    ['G30', 'Site mechanical', 'connections', (q) => q.siteConnections],
    ['G40', 'Site electrical', 'services', (q) => q.siteHydroServices],
    ['Z20', 'Labour lost to height', '', null],
    ['Z10', 'General conditions', '', null],
  ];
  const level2 = (code) => (code === 'A40' ? 'A10' : code === 'B1015p' ? 'C20' : code === 'G35' ? 'G30' : /^F104/.test(code) ? 'F104' : /^D1090[sp]$/.test(code) ? 'D109s' : code === 'D1090c' ? 'D109c' : code.slice(0, 3));
  const LEVEL1 = { A: 'Substructure', B: 'Shell', C: 'Interiors', D: 'Services', E: 'Equipment & furnishings', F: 'Special construction & demolition', G: 'Building sitework', Z: 'General' };
  const LEVEL3 = {
    A1010: 'Standard foundations', A1020: 'Special foundations', A1030: 'Slab on grade', A2010: 'Basement excavation', A2020: 'Basement walls',
    B1010: 'Floor construction', B1020: 'Roof construction', B2010: 'Exterior walls', B2020: 'Exterior windows', B2030: 'Exterior doors', B3010: 'Roof coverings', B3020: 'Roof openings',
    C1010: 'Partitions', C1020: 'Interior doors', C1030: 'Fittings', C3010: 'Wall finishes', C3020: 'Floor finishes', C3030: 'Ceiling finishes',
    D1090: 'Other conveying systems', E1010: 'Commercial equipment', E1090: 'Other equipment', E2010: 'Fixed furnishings', F1040: 'Special facilities',
  };
  const level3 = (code) => (code === 'A20' ? 'A2020' : /^[A-Z]\d{4}/.test(code) ? `${code.slice(0, 4)}0` : null);
  function treeOf(elements, q, floors) {
    const cost = (list) => list.reduce((a, e) => a + (e.cost || 0), 0), leaf = (element) => ({ element });
    const groups = LEVEL2.map(([key, name, unit, qtyOf]) => {
      const list = elements.filter((e) => level2(e.code) === key);
      if (!list.length) return null;
      if (list.length === 1 && list[0].code === key) return { letter: key[0], cost: cost(list), elements: list, node: leaf(list[0]) };
      const parent = (e) => (key.length === 3 && e.code[0] === key[0] ? level3(e.code) : null), done = new Set(), children = [];
      for (const e of list) {
        const p = parent(e), mates = p ? list.filter((x) => parent(x) === p) : [e];
        if (mates.length === 1 || mates.length === list.length) { children.push(leaf(e)); continue; }
        if (done.has(p)) continue;
        done.add(p); children.push({ id: `${key}/${p}`, code: p, name: LEVEL3[p], level: 3, cost: cost(mates), elements: mates, children: mates.map(leaf) });
      }
      const mixed = key === 'E20' && list.some((e) => e.code !== 'E2010b'), qty = qtyOf && !mixed ? qtyOf(q, floors) : null;
      return { letter: key[0], cost: cost(list), elements: list, node: { id: key, code: { D109s: 'D1090', D109c: 'D1090', F104: 'F1040' }[key] || key, name: mixed ? 'Furnishings' : name, level: 2, cost: cost(list), elements: list, children, qty: qty > 0 ? qty : null, unit } };
    }).filter(Boolean);
    return Object.entries(LEVEL1).map(([code, name]) => {
      const mine = groups.filter((g) => g.letter === code), list = mine.flatMap((g) => g.elements);
      return { id: code, code, name, level: 1, cost: cost(list), elements: list, children: mine.map((g) => g.node) };
    }).filter((g) => g.children.length);
  }
  const PACKAGE_MEASURE = {
    forming: ['m² of formwork', () => true], placing: ['m³ of concrete placed', (c) => c.key !== 'B1010pm.pumping'], finishing: ['m² of concrete finished', () => true], breaks: ['m of thermal break', () => true],
    readymix: ['m³ of concrete', (c) => c.unit === 'm3' && !/^B1010hs\./.test(c.key)],
    rebar: ['kg of rebar', (c) => c.item === 'rebar'], roofing: ['m² of roof and terrace membrane', (c) => /^B3010t?\.membrane$/.test(c.key)],
    masstimber: ['m² of CLT', (c) => /\.clt$/.test(c.key)], plank: ['m² of plank', (c) => /\.plank$/.test(c.key)],
    precast: ['m² of precast', (c) => c.key === 'B2010.cladprecast'], elevators: ['elevator stops', (c) => c.key === 'D10.item'],
  };
  const FORMING = { forming: 'Concrete forming', placing: 'Concrete placing and pumping', finishing: 'Concrete finishing', breaks: 'Balcony thermal breaks' };
  const FORMING_ITEM = { formwork: 'forming', 'concrete-place': 'placing', 'concrete-finish': 'finishing' };
  function sheetPackage(c, code) {
    if (c.package !== 'forming') return c.package;
    const line = FORMING_ITEM[c.item] || (code === 'B1013t' ? 'breaks' : code === 'B1010pm' ? 'placing' : null);
    if (!line) throw new Error(`${code} ${c.key}: in the forming package, but not forming, placing, finishing or a thermal break; give it a line (FORMING)`);
    return line;
  }
  function sheetOf(E) {
    const q = E.result.quantities, cells = {}, packageQty = {}, cellQty = {};
    for (const k of E.cost.columns ? E.cost.columns.map((x) => x.cost) : [E.cost]) for (const e of k.elements) for (const c of e.components || []) {
      if (!c.cost) continue;
      const pack = sheetPackage(c, e.code), id = `${e.code}|${pack}`; cells[id] = (cells[id] || 0) + c.cost;
      const m = PACKAGE_MEASURE[pack]; if (m && m[1](c)) { packageQty[pack] = (packageQty[pack] || 0) + c.qty; cellQty[id] = (cellQty[id] || 0) + c.qty; }
    }
    for (const id of Object.keys(cells)) if (!(cells[id] = r0(cells[id]))) delete cells[id];
    const some = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => [k, v < 1 ? +v.toPrecision(3) : v < 10 ? Math.round(v * 100) / 100 : r1(v)]));
    return { cells,
      elementQty: some(Object.fromEntries(E.cost.elements.filter((e) => e.cost && e.qty != null && e.unit !== '$').map((e) => [e.code, e.qty]))),
      level2Qty: some(Object.fromEntries(LEVEL2.filter((g) => g[3]).map((g) => [g[0], g[3](q, E.result.floors)]))), packageQty: some(packageQty),
      cellQty: some(Object.fromEntries(Object.entries(cellQty).filter(([id]) => cells[id]))) };
  }
  const modelOf = ({ contracts, bylaw, ...p }) => JSON.parse(JSON.stringify(p));
  function detailOf(E, ownRates = 0) {
    const r = E.result, p = r.params, above = aboveGradeOf([r]), round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r1(v)]));
    const room = (k) => ((r.suites && r.suites.rooms) || {})[k] || 0;
    return { floor: round(floorOf([r])), floorAbove: round(floorAboveOf([r])), cost: Object.fromEntries(Object.entries(costOf(E.cost)).map(([k, v]) => [k, r0(v)])), ...sheetOf(E),
      below: round(above.below), parkingAbove: r1(above.parking),
      counts: { baths: room('fullBath') + room('powder'), kitchens: room('kitchen') + room('kitchenette') + ((p.shared || {}).kitchens || 0), stairsInside: r.egress.stairs, stairsOutside: p.egress.exteriorStair ? 1 : 0, elevators: p.core.elevators || 0 },
      lotArea: r1(p.site.frontage * p.site.depth), ownRates, model: modelOf(p) };
  }
  return { FLOOR, PRIMARY, floorGroup, floorOf, floorAboveOf, COST, costGroup, costOf, footprintOf, aboveGradeOf, LEVEL2, level2, LEVEL1, LEVEL3, level3, treeOf, PACKAGE_MEASURE, FORMING, sheetPackage, sheetOf, modelOf, detailOf };
})();
if (typeof module !== 'undefined') module.exports = BFRollUp;
