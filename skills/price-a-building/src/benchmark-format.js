const BFBenchmark = (() => {
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const Similar = node ? require('./similar.js') : BFSimilar;
  const FORMAT = 'toronto-building-benchmark', VERSION = 1, URL = 'https://cost.nestforge.ca/benchmark.json';
  const STRUCTURES = ['Concrete', 'Mass timber', 'Wood frame', 'Steel', 'Precast plank', 'ICF', 'Modular', 'Other'];
  const FIELDS = {
    id: ['A short name, unique in the set', 'text', true], name: ['The building, usually its address', 'text', true],
    stage: ['Built, under construction, approved or in review', ['Built', 'Under construction', 'Approved', 'In review'], false],
    storeys: ['Storeys above grade', 'number', true], storeysBelow: ['Storeys below grade', 'number', true], homes: ['Homes', 'number', true],
    structure: ['Main structure above grade', STRUCTURES, true], structureAssumed: ['true where the drawings don\'t name the structure', 'flag', false],
    housing: ['supportive: housing with shared dining and support rooms; else blank', ['supportive'], false],
    floorArea: ['Gross floor area, m²: every floor, basements too, to the outside face of the outside walls', 'number', true],
    floorAreaAbove: ['The same above grade, less any enclosed car parking, m²', 'number', true],
    homesArea: ['Area of the homes, m²: to the outside face of outside walls, the middle of walls between homes and the hall side of hall walls', 'number', true],
    buildCost: ['Trade cost and general conditions, dollars. Leaves out the builder\'s fee, insurance, contingencies, escalation, land, charges, fees and financing', 'number', true],
    perM2: ['buildCost ÷ floorArea', 'number', true], perM2Above: ['buildCost ÷ floorAreaAbove', 'number', true], perHome: ['buildCost ÷ homes', 'number', true],
    costKind: ['estimate: worked out from draft rates. contract: a real price for the same scope', ['estimate', 'contract'], true],
    costDate: ['The date the dollars are of, YYYY-MM-DD', 'text', true],
    draft: ['true while the study is still being checked', 'flag', false], page: ['Where to read more', 'text', false],
  };
  const r0 = Math.round, isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const record = (o) => { const r = { ...o, perM2: r0(o.buildCost / o.floorArea), perM2Above: r0(o.buildCost / o.floorAreaAbove), perHome: o.homes ? r0(o.buildCost / o.homes) : 0 };
    return Object.fromEntries(Object.keys(FIELDS).filter((k) => r[k] != null && r[k] !== '').map((k) => [k, r[k]])); };
  const set = (buildings, more = {}) => ({ format: FORMAT, version: VERSION, ...more, buildings });

  function problems(s) {
    if (!isObj(s) || s.format !== FORMAT) return [`it isn't a benchmark set (its "format" should be "${FORMAT}")`];
    if (s.version !== VERSION) return [`it is version ${JSON.stringify(s.version)} of the format, and this engine reads version ${VERSION}`];
    if (!Array.isArray(s.buildings)) return ['it has no list of buildings'];
    const out = [], ids = new Set();
    s.buildings.forEach((b, i) => {
      const at = `building ${i + 1}`, bad = (m) => out.push(`${at}: ${m}`);
      if (!isObj(b)) { bad('should be an object'); return; }
      for (const [k, [, kind, must]] of Object.entries(FIELDS)) {
        const v = b[k];
        if (v == null) { if (must) bad(`${k} is missing`); continue; }
        if (kind === 'number' ? !(typeof v === 'number' && Number.isFinite(v) && v >= 0) : kind === 'flag' ? typeof v !== 'boolean' : Array.isArray(kind) ? !kind.includes(v) : !(typeof v === 'string' && v.length <= 120 && !/[\u0000-\u001f\u007f-\u009f]/.test(v))) bad(`${k} can't be ${String(JSON.stringify(v)).slice(0, 40)}`);
      }
      for (const k of ['floorArea', 'floorAreaAbove', 'storeys', 'homes', 'buildCost']) if (b[k] === 0) bad(`${k} can't be 0`);
      if (ids.has(b.id)) bad('its id is used twice'); ids.add(b.id);
    });
    return out;
  }

  const like = (b) => ({ slug: b.id, name: b.name, storeys: b.storeys, homes: Math.max(1, b.homes), housing: b.housing || '', group: { structure: b.structure } });
  function compare(s, r, n = 5) {
    const me = { ...like(r), slug: '\u0000me' }, by = new Map(s.buildings.map((b) => [b.id, b]));
    const nearest = Similar.nearest(s.buildings.map(like), me, n).map((id) => by.get(id)), costs = nearest.map((b) => b.perM2);
    return { buildings: nearest, low: Math.min(...costs), high: Math.max(...costs), perM2: r.perM2 };
  }
  return { FORMAT, VERSION, URL, STRUCTURES, FIELDS, record, set, problems, compare };
})();
if (typeof module !== 'undefined') module.exports = BFBenchmark;
