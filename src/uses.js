
const BFUses = (() => {
  const EPS = 1e-9;
  const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
  const SUITE_DATA = typeof module !== 'undefined' && typeof require === 'function'
    ? require('../data/assumptions/suite-types.js')
    : (typeof SUITE_TYPES !== 'undefined' ? SUITE_TYPES : { suiteTypes: [], doorRooms: [], suiteEntryDoors: 1, wetRoomFixtures: {} });

  const USES = {
    retail:           { label: 'Retail',             category: 'commercial',  front: 'storefront' },
    office:           { label: 'Office',             category: 'commercial',  front: 'upper' },
    residential:      { label: 'Residential units', category: 'residential', front: 'upper' },
    residentialLobby: { label: 'Residential lobby',  category: 'common',      front: 'storefront' },
    amenity:          { label: 'Amenity',            category: 'common',      front: 'upper' },
    loading:          { label: 'Loading',            category: 'service',     front: 'none' },
    garbage:          { label: 'Garbage',            category: 'service',     front: 'none' },
    bikes:            { label: 'Bike storage',       category: 'service',     front: 'none' },
    storage:          { label: 'Storage / lockers',  category: 'service',     front: 'none' },
    mechanical:       { label: 'Mechanical / elec.', category: 'service',     front: 'none' },
    parking:          { label: 'Parking',            category: 'parking',     front: 'none' },
    unallocated:      { label: 'Unallocated',        category: 'unallocated', front: 'upper' },
  };
  const useInfo = (u) => USES[u] || { label: u, category: 'other', front: 'upper' };
  function useGlazing(p, use) {
    const f = useInfo(use).front;
    return f === 'storefront' ? p.glazing.storefront : f === 'upper' ? p.glazing.street : 0;
  }
  function mixFor(p, fl) {
    const fallback = { basement: 'storage', commercial: 'retail', residential: 'residential' }[fl.type];
    const ground = fl.type === 'residential' && fl.storey === 1 && p.useMix && p.useMix.ground;
    return (p.useMix && (p.useMix[fl.label] || ground || p.useMix[fl.type])) || [{ use: fallback }];
  }
  const hasSuites = (p, fl) => mixFor(p, fl).some((m) => m.use === 'residential');
  const roofEnclosure = (p, fl) => !!fl && fl.type === 'residential' && fl.storey > 1 && mixFor(p, fl).every((m) => m.use === 'mechanical');
  const stairPopup = (p, floors) => {
    if (!p.core || !p.core.popup) return null;
    const above = floors.filter((f) => f.type !== 'basement'), top = above[above.length - 1];
    return above.length > 1 && roofEnclosure(p, top) ? top : null;
  };

  function allocateUses(p, fl, area, frontage, warnings) {
    const mix = mixFor(p, fl);
    const isRest = (m) => m.area == null && m.share == null;
    const restRows = mix.filter(isRest);
    if (restRows.length > 1) warnings.push(`${fl.label}: more than one use takes the remainder; using ${restRows[0].use}`);
    let out = mix.filter((m) => !isRest(m)).map((m) => ({
      use: m.use, area: m.area != null ? m.area : m.share * area, frontage: m.frontage || 0,
      basis: m.area != null ? `${n2(m.area)} m²` : `${Math.round(m.share * 100)}% of ${n2(area)}`,
    }));
    const sum = (k) => out.reduce((a, x) => a + x[k], 0);
    if (sum('area') > area + EPS) {
      warnings.push(`${fl.label}: uses ask for ${n2(sum('area'))} m² of a ${n2(area)} m² floor; scaled down`);
      const f = area / sum('area'); out.forEach((x) => { x.area *= f; });
    }
    if (sum('frontage') > frontage + EPS) {
      warnings.push(`${fl.label}: uses ask for ${n2(sum('frontage'))} m of a ${n2(frontage)} m street face; scaled down`);
      const f = frontage / sum('frontage'); out.forEach((x) => { x.frontage *= f; });
    }
    const restA = area - sum('area'), restF = frontage - sum('frontage');
    const rest = restRows[0] ? restRows[0].use : 'unallocated';
    if (!restRows[0] && restA > EPS) warnings.push(`${fl.label}: ${n2(restA)} m² not allocated to a use`);
    if (restA > EPS || restF > EPS) out.push({ use: rest, area: Math.max(restA, 0), frontage: Math.max(restF, 0), basis: 'remainder' });
    return out;
  }

  function deriveSuites(p, netResi, warnings) {
    const S = p.suites || {};
    const fixed = (S.suiteTypes || []).some((t) => t.count != null && t.count !== '');
    const types = (S.suiteTypes || []).filter((t) => (fixed ? +t.count > 0 : t.mix > 0) && t.area > 0);
    const out = { types: [], count: 0, exact: 0, avgArea: 0, suiteArea: 0, residualNet: netResi, rooms: {}, fixtures: {},
      fixtureCount: 0, kitchenetteLength: 0, kitchenetteCooktops: 0, entryDoors: 0, interiorDoors: 0, partitionArea: 0, wetRooms: 0, working: [] };
    if (!types.length || netResi <= EPS) return out;
    const mixSum = fixed ? types.reduce((a, t) => a + Math.round(+t.count), 0) : types.reduce((a, t) => a + t.mix, 0);
    if (!fixed && Math.abs(mixSum - 1) > 1e-6) warnings.push(`Unit mix adds to ${Math.round(mixSum * 100)}%; treated as shares of 100%`);
    const share = (t) => (fixed ? Math.round(+t.count) : t.mix) / mixSum;
    const avg = types.reduce((a, t) => a + share(t) * t.area, 0);
    const exact = netResi / avg;
    const total = fixed ? mixSum : Math.floor(exact + 1e-9);
    const raw = types.map((t) => total * share(t));
    const counts = raw.map((r) => Math.floor(r + 1e-9));
    const left = total - counts.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - counts[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => { counts[i]++; });
    const scale = fixed && avg * total > EPS ? netResi / (avg * total) : 1;

    const doorRooms = S.doorRooms || [];
    const partH = Math.max(0, p.heights.residential - p.structure.slabThickness);
    out.partitionHeight = partH;
    out.types = types.map((t, i) => {
      const n = counts[i], rooms = t.rooms || {};
      for (const [r, k] of Object.entries(rooms)) out.rooms[r] = (out.rooms[r] || 0) + n * k;
      const kitchenettes = n * (rooms.kitchenette || 0);
      out.kitchenetteLength += kitchenettes * (+t.kitchenetteLength || 0);
      if (t.kitchenetteCooktop) out.kitchenetteCooktops += kitchenettes;
      const doorsEach = doorRooms.reduce((a, r) => a + (rooms[r] || 0), 0);
      out.interiorDoors += n * doorsEach;
      out.partitionArea += n * (t.partitionLength || 0) * partH;
      out.partitionLength = (out.partitionLength || 0) + n * (t.partitionLength || 0);
      out.suiteArea += n * t.area * scale;
      return { id: t.id, name: t.name, area: t.area * scale, areaEntered: t.area, mix: share(t), count: n, totalArea: n * t.area * scale,
        doorsEach, partitionLength: t.partitionLength || 0, partitionRatio: t.area ? (t.partitionLength || 0) * partH / t.area : 0 };
    });
    for (const [room, set] of Object.entries(S.wetRoomFixtures || {})) {
      out.wetRooms += out.rooms[room] || 0;
      for (const f of set) out.fixtures[f] = (out.fixtures[f] || 0) + (out.rooms[room] || 0);
    }
    out.fixtureCount = Object.values(out.fixtures).reduce((a, b) => a + b, 0);
    out.count = total;
    out.exact = exact;
    out.avgArea = avg;
    out.entryDoors = total * (S.suiteEntryDoors ?? 1);
    out.residualNet = netResi - out.suiteArea;
    out.fixed = fixed;
    out.working = fixed ? [
      `Units as drawn: ${out.types.map((t) => `${t.name} ${t.count}`).join(', ')} = ${total} units (counts given, not fitted)`,
      `Saleable residential ${n2(netResi)} m² (Tarion basis) shared by count × nominal area (${out.types.map((t) => `${t.count} × ${n2(t.area / scale)}`).join(' + ')} = ${n2(avg * total)}), × ${n2(scale)}: ${out.types.map((t) => `${t.name} ${n2(t.area)} m² each`).join(', ')}`,
    ] : [
      `Average unit = Σ mix × area = ${n2(avg)} m²`,
      `Units = saleable residential ${n2(netResi)} (Tarion basis) ÷ ${n2(avg)} = ${n2(exact)} → ${total} whole units`,
      `Split by mix (largest remainder): ${out.types.map((t) => `${t.name} ${t.count}`).join(', ')}`,
      `Unit area ${n2(out.suiteArea)} m²; saleable residential left over ${n2(out.residualNet)} m²`,
    ];
    out.working.push(
      `Partitions = Σ units × wall length per unit (${out.types.map((t) => `${t.name} ${n2(t.partitionLength)} m`).join(', ')}) = ${n2(out.partitionLength || 0)} m × ${n2(partH)} m high (floor-to-floor ${n2(p.heights.residential)} − slab ${n2(p.structure.slabThickness)}) = ${n2(out.partitionArea)} m²`,
      `Doors = ${out.entryDoors} entry + Σ units × rooms with doors (${doorRooms.join(', ')}) = ${out.interiorDoors} in-unit`,
    );
    return out;
  }

  return { USES, useInfo, useGlazing, mixFor, hasSuites, roofEnclosure, stairPopup, allocateUses, deriveSuites };
})();

if (typeof module !== 'undefined') module.exports = BFUses;
