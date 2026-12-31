const BFAsDrawn = (() => {
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const C = node ? require('./engine/common.js') : BFCommon;
  const engine = () => (node ? require('./geometry.js') : BuiltForm);
  const r2 = (v) => Math.round(v * 100) / 100;
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);

  const uses = ({ core, circ }) => (area, { homes = 0, rooms = {}, rest = 'residentialLobby', frontage = {} } = {}) => {
    const share = 1 - core / area - circ, left = area * share - homes - sum(rooms);
    if (left < -0.04 * area) throw new Error(`floor of ${area} m²: its homes, rooms, core and hall are ${r2(-left)} m² more than it has`);
    const row = (use, a) => ({ use, area: r2(a / share), ...(frontage[use] ? { frontage: frontage[use] } : {}) });
    const rows = Object.entries(rooms).map(([use, a]) => row(use, a));
    if (!homes) return [...rows, { use: rest, ...(frontage[rest] ? { frontage: frontage[rest] } : {}) }];
    return [...rows, ...(left > 1 ? [row(rest, left)] : []), { use: 'residential' }];
  };

  function coreRule(params) {
    const { DEFAULTS } = engine();
    const core = { ...DEFAULTS.core, ...params.core }, sw = { ...DEFAULTS.partitions, ...params.partitions }.stairWidth;
    return C.stairsPerimeter(core, { stairs: core.stairs, cores: 1 }, sw) + core.elevators * 4 * Math.sqrt(core.elevatorArea);
  }

  function withCore(params, drawn, rule) {
    if (!drawn) return params;
    const wall = drawn.drawn ? { partitions: { ...params.partitions, coreWallLength: Math.round(drawn.drawn * coreRule(params) / rule * 100) / 100 } } : {};
    const stops = drawn.stops ? { core: { ...params.core, elevatorStops: drawn.stops } } : {};
    return { ...params, ...wall, ...stops };
  }

  const GARAGE_HALL = 35, PARKED = 0.4, ROOM_HALL = 0.095;
  const parkingOf = (r) => r.floors.reduce((a, f) => a + f.uses.filter((u) => u.use === 'parking').reduce((b, u) => b + u.area, 0), 0);
  function garageHalls(params, halls = {}) {
    const BuiltForm = engine(), { DEFAULTS } = BuiltForm;
    const r = BuiltForm.compute(params), next = { ...params, useMix: { ...params.useMix } }, set = {}, seen = {};
    const roomy = (params.egress || {}).regime === 'manual' && !r.floors.some((f) => f.type === 'basement' && f.uses.some((u) => u.use === 'parking'));
    for (const f of r.floors.filter((x) => x.type === 'basement' || halls[x.label] != null)) {
      const has = (use) => f.uses.filter((u) => u.use === use).reduce((a, u) => a + u.area, 0), was = f.parts.circulation;
      const key = (params.useMix || {})[f.label] ? f.label : f.type, rows = (params.useMix || {})[key];
      const others = (rows || []).filter((u) => u.use !== 'residentialLobby'), rooms = roomy && f.type === 'basement' && others.length > 0;
      const entered = ((params.allowances || {}).halls || {})[key] != null;
      if (rooms && halls[f.label] == null && (!was || entered)) continue;
      if (!rows || (!rooms && halls[f.label] == null && (has('parking') < PARKED * f.area || !was || rows.some((u) => u.use === 'residentialLobby' && u.area == null && u.share == null)))) continue;
      const hall = halls[f.label] ?? (rooms ? ROOM_HALL * f.area : has('residentialLobby') ? 0 : Math.min(GARAGE_HALL, was));
      const net = 1 - ['stairs', 'elevators', 'circulation', 'risers', 'services'].reduce((a, k) => a + (f.parts[k] || 0), 0) / f.area, factor = net / (net + (was - hall) / f.area), at = JSON.stringify([factor.toFixed(9), hall]);
      if (seen[key] && seen[key] !== at) throw new Error(`the levels that share the uses of '${key}' differ: give ${f.label} its own row`);
      seen[key] = at;
      const open = others.some((u) => u.area == null), all = others.reduce((a, u) => a + (u.area || 0), 0);
      next.useMix[key] = !rooms || open ? (rooms ? others : rows).map((u) => (u.area != null ? { ...u, area: u.area * factor } : u))
        : others.map((u, i) => { const { area, ...row } = u; return i === others.length - 1 ? row : { ...row, area: area * f.area / all }; });
      set[key] = hall;
    }
    if (!Object.keys(set).length) return params;
    next.allowances = { ...params.allowances, halls: { ...(params.allowances || {}).halls, ...set } };
    const per = (params.parking || {}).areaPerStall ?? DEFAULTS.parking.areaPerStall, was = parkingOf(r);
    return was && per ? { ...next, parking: { ...params.parking, areaPerStall: per * parkingOf(BuiltForm.compute(next)) / was } } : next;
  }

  return { uses, coreRule, withCore, garageHalls, GARAGE_HALL, ROOM_HALL, sum, r2 };
})();

if (typeof module !== 'undefined') module.exports = BFAsDrawn;
