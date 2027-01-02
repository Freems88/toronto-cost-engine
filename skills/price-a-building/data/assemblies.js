
const guardShare = (key) => (p, q) => (q.balconyGuardLength > 0 ? (q[key] || 0) / q.balconyGuardLength : 0);
const mxService = (p, q) => (q.obcPart === 9 && !q.firewallParts) || (q.serviceSuites > 0 && q.serviceSuites <= ((p.rules && p.rules.multiplexServiceSuites) ?? 8));
const part3 = (p, q) => (q.obcPart !== 9 && q.suiteCount > 0 ? 1 : 0);
const homeSet = (p, q) => part3(p, q) * (q.suiteCount > 0 ? (q.homeServiceSets ?? q.suiteCount) / q.suiteCount : 0);
const per = (key) => (p, q) => (part3(p, q) ? (q[key] || 0) / q.suiteCount : 0);
const largeService = (p, q) => !mxService(p, q) && q.serviceSuites >= ((p.rules && p.rules.largeServiceSuites) ?? 60);
const stormTank = (kind) => (p, q) => {
  const t = (p.stormwater && p.stormwater.type) || 'auto', V = q.stormTankVolume || 0;
  const is = t === 'auto' ? (mxService(p, q) ? null : p.floors && p.floors.basement > 0 ? 'poured' : 'buried') : t;
  return is !== 'poured' && is !== 'buried' || !(V > 0) ? 0 : kind === 'gear' ? 1 : is === kind ? V : 0;
};
const transformer = (p, q) => !mxService(p, q) && q.serviceLoadKva > ((p.rules && p.rules.transformerOverKva) ?? 300);

const MASS_TIMBER = { 'structure.aboveGrade': 'massTimber' };
const NOT_CIP = ['woodFrame', 'massTimber', 'hollowcore', 'icf', 'steelDeck', 'lightGauge'];
const NOT_WOOD = ['concrete', 'massTimber', 'hollowcore', 'icf', 'steelDeck', 'lightGauge'];
const BRICK_FACES = ['brick', 'brickDark', 'brickLight'];
const CONCRETE_SOFFIT = { 'structure.familyAs': ['castInPlace', 'precast'] };
const MASS_TIMBER_ENC = { ...MASS_TIMBER, 'structure.encapsulationAs': 'encapsulated' };
const MASS_TIMBER_EXP = { ...MASS_TIMBER, 'structure.encapsulationAs': 'exposed' };
const glulamShare = (p) => (p.structure.steelFrameKg > 0 ? 0 : 1);
const glulamFacePerM2 = (p) => {
  const S = p.structure, g = S.timberGrid, h = p.heights.residential;
  return (2 * S.glulamBeamDepth + S.glulamBeamWidth) / g + (4 * S.glulamColumnSize * h) / (g * g);
};

const heritageNewWall = (p) => (p.wall.cladding === 'kept' ? 0 : 1);
const behindCladding = (p) => (p.wall.cladding === 'perforated' ? 0 : 1);
const heritagePer = (key) => (p, q) => (q.heritageWallArea > 0 ? q[key] / q.heritageWallArea : 0);
const heritageWork = (condition, masonry) => ({ 'heritage.method': ['held', 'whole'], 'heritage.condition': condition, 'heritage.masonry': masonry });

const bridgeOver = (key, of) => (p, q) => (q[of] > 0 ? (q[key] || 0) / q[of] : 0);
const bridgeClad = (material) => (p, q) => (q.bridgeCladArea > 0 ? ((q.bridgeCladding || {})[material] || 0) / q.bridgeCladArea : 0);
const bridgeConcrete = (what, of, form, volume) => [
  { id: 'form', name: `${what} formwork`, unit: 'm2', factor: bridgeOver(form, of), trade: 'formwork' },
  ...rebarPair(`${what} reinforcing steel`, (p, q) => rebarFactor(p, q, bridgeOver(volume, of)(p, q))),
  { id: 'supply', name: 'Ready-mix concrete, delivered', unit: 'm3', factor: bridgeOver(volume, of), trade: 'concrete-supply' },
  { id: 'place', name: 'Place concrete', unit: 'm3', factor: bridgeOver(volume, of), trade: 'concrete-place' }];

const ASSEMBLIES = {
  F10hs: {
    name: 'Temporary support: steel frame, what it stands on, and the setup',
    components: [
      { id: 'frame',    name: 'Temporary steel frame, put up and taken down', unit: 'kg', factor: heritagePer('heritageFrameKg'), trade: 'heritage-support' },
      { id: 'ballast',  name: 'Concrete ballast blocks under the frame',      unit: 'm3', factor: heritagePer('heritageBallast'), trade: 'heritage-support' },
      { id: 'caissons', name: 'Caissons under the frame (one a frame)',       unit: 'm',  factor: heritagePer('heritageCaissonLength'), trade: 'heritage-support' },
      { id: 'setup',    name: 'Engineering, monitoring and protection (once a building)', unit: 'no.', factor: (p, q) => (q.heritageWallArea > 0 ? 1 / q.heritageWallArea : 0), trade: 'heritage-support' },
    ],
  },
  F10hr: {
    name: 'Restoration of the solid wall, windows in its openings, ties to the new structure',
    components: [
      { id: 'ties',         name: 'Permanent ties to the new structure', unit: 'm2', factor: heritagePer('heritageTiedArea'), when: { 'heritage.method': ['held', 'rebuilt'] }, trade: 'heritage-restoration' },
      { id: 'bricklight',   name: 'Brick restoration, light (clean, part repointed)', unit: 'm2', factor: heritagePer('heritageSolidArea'), when: heritageWork('light', 'brick'), trade: 'heritage-restoration' },
      { id: 'brick',        name: 'Brick restoration, typical (clean, repoint, some brick replaced)', unit: 'm2', factor: heritagePer('heritageSolidArea'), when: heritageWork('typical', 'brick'), trade: 'heritage-restoration' },
      { id: 'brickheavy',   name: 'Brick restoration, heavy (much brick, lintels and sills replaced)', unit: 'm2', factor: heritagePer('heritageSolidArea'), when: heritageWork('heavy', 'brick'), trade: 'heritage-restoration' },
      { id: 'stonelight',   name: 'Stone restoration, light',   unit: 'm2', factor: heritagePer('heritageSolidArea'), when: heritageWork('light', 'stone'), trade: 'heritage-restoration' },
      { id: 'stone',        name: 'Stone restoration, typical', unit: 'm2', factor: heritagePer('heritageSolidArea'), when: heritageWork('typical', 'stone'), trade: 'heritage-restoration' },
      { id: 'stoneheavy',   name: 'Stone restoration, heavy',   unit: 'm2', factor: heritagePer('heritageSolidArea'), when: heritageWork('heavy', 'stone'), trade: 'heritage-restoration' },
      { id: 'rebuiltbrick', name: 'Brick wall taken down, stored and rebuilt', unit: 'm2', factor: heritagePer('heritageSolidArea'), when: { 'heritage.method': 'rebuilt', 'heritage.masonry': 'brick' }, trade: 'heritage-restoration' },
      { id: 'rebuiltstone', name: 'Stone wall taken down, stored and rebuilt', unit: 'm2', factor: heritagePer('heritageSolidArea'), when: { 'heritage.method': 'rebuilt', 'heritage.masonry': 'stone' }, trade: 'heritage-restoration' },
      { id: 'replica',      name: 'Replica windows in the old openings', unit: 'm2', factor: heritagePer('heritageOpeningArea'), when: { 'heritage.windows': 'replica' }, trade: 'heritage-restoration' },
      { id: 'modern',       name: 'Modern windows in the old openings',  unit: 'm2', factor: heritagePer('heritageOpeningArea'), when: { 'heritage.windows': 'modern' }, trade: 'heritage-restoration' },
    ],
  },
  B2010: {
    name: 'Exterior wall: backup, air barrier, exterior insulation, cladding, interior finish',
    components: [
      { id: 'studs',     name: 'Exterior steel stud framing',        unit: 'm2', factor: 1, when: { 'wall.backup': 'steelStud' }, trade: 'framing-exterior' },
      { id: 'woodstuds', name: 'Exterior wood stud framing',         unit: 'm2', factor: 1, when: { 'wall.backup': 'woodStud' }, trade: 'framing-wood' },
      { id: 'block',     name: 'Concrete block backup wall',         unit: 'm2', factor: 1, when: { 'wall.backup': 'block' }, trade: 'masonry' },
      { id: 'cltwall',   name: 'CLT exterior wall panel',            unit: 'm2', factor: 1, when: { 'wall.backup': 'clt' }, trade: 'mass-timber' },
      { id: 'icf',       name: 'ICF exterior wall: forms (EPS both faces), concrete, reinforcing, bracing', unit: 'm2', factor: 1, when: { 'wall.backup': 'icf' }, trade: 'icf' },
      { id: 'lgsbearing', name: 'Load-bearing steel studs: premium over the wind-bearing studs', unit: 'm2', factor: 1, when: { 'wall.backup': 'steelStud', 'structure.aboveGrade': 'lightGauge' }, trade: 'framing-lgs' },
      { id: 'sheathing', name: 'Exterior sheathing board (gypsum)',  unit: 'm2', factor: 1, when: { 'wall.backup': ['steelStud', 'woodStud'], 'structure.aboveGrade': NOT_WOOD }, trade: 'framing-exterior' },
      { id: 'sheathingwood', name: 'Exterior sheathing (plywood / OSB), wood frame', unit: 'm2', factor: 1, when: { 'wall.backup': ['steelStud', 'woodStud'], 'structure.aboveGrade': 'woodFrame' }, trade: 'framing-wood' },
      { id: 'avb',       name: 'Air / vapour barrier membrane',      unit: 'm2', factor: behindCladding, trade: 'air-barrier' },
      { id: 'extins',    name: 'Exterior insulation, 75 mm mineral wool', unit: 'm2', factor: behindCladding, when: { 'wall.backup': ['steelStud', 'block', 'none'] }, trade: 'insulation-exterior' },
      { id: 'extinswood', name: 'Exterior insulation, 50 mm mineral wool (wood stud, with cavity batts)', unit: 'm2', factor: 1, when: { 'wall.backup': 'woodStud' }, trade: 'insulation-exterior' },
      { id: 'extinsclt', name: 'Exterior insulation, 150 mm mineral wool (CLT wall, nothing in a cavity)', unit: 'm2', factor: 1, when: { 'wall.backup': 'clt' }, trade: 'insulation-exterior' },
      { id: 'cladding',  name: 'Cladding and sub-framing (mixed / not chosen)', unit: 'm2', factor: 1, when: { 'wall.cladding': 'mixed', 'structure.aboveGrade': 'concrete' }, trade: 'cladding' },
      { id: 'claddingwood', name: 'Cladding and sub-framing (mixed / not chosen; wood, timber, steel or precast structure)', unit: 'm2', factor: 1, when: { 'wall.cladding': 'mixed', 'structure.aboveGrade': NOT_CIP }, trade: 'cladding' },
      { id: 'cladfc',    name: 'Fibre cement panel and sub-framing',  unit: 'm2', factor: 1, when: { 'wall.cladding': 'fibreCement' }, trade: 'cladding' },
      { id: 'cladmetal', name: 'Metal panel and sub-framing',         unit: 'm2', factor: 1, when: { 'wall.cladding': 'metalPanel' }, trade: 'cladding' },
      { id: 'cladsiding', name: 'Metal siding and sub-framing',       unit: 'm2', factor: 1, when: { 'wall.cladding': 'metalSiding' }, trade: 'cladding' },
      { id: 'cladbrick', name: 'Brick veneer and ties',               unit: 'm2', factor: 1, when: { 'wall.cladding': 'brick' }, trade: 'masonry' },
      { id: 'cladstone', name: 'Stone veneer and ties',               unit: 'm2', factor: 1, when: { 'wall.cladding': 'stone' }, trade: 'masonry' },
      { id: 'cladperf', name: 'Perforated metal screen and its frame', unit: 'm2', factor: 1, when: { 'wall.cladding': 'perforated' }, trade: 'cladding' },
      { id: 'cladporc', name: 'Porcelain panel and sub-framing',               unit: 'm2', factor: 1, when: { 'wall.cladding': 'porcelain' }, trade: 'cladding' },
      { id: 'angles',    name: 'Relieving angles for brick or stone (one per floor)', unit: 'm', factor: (p) => 1 / p.heights.residential, when: { 'wall.cladding': ['brick', 'stone'] }, trade: 'misc-metals' },
      { id: 'cladprecast', name: 'Architectural precast panels',      unit: 'm2', factor: 1, when: { 'wall.cladding': 'precast' }, trade: 'precast' },
      { id: 'brickpattern', name: 'Brick pattern, stained, on precast panels', unit: 'm2', factor: 1, when: { 'wall.cladding': 'precast', 'wall.precastFace': 'brickPattern' }, trade: 'precast' },
      { id: 'relief', name: 'Shaped moulds and inlaid tile on precast panels', unit: 'm2', factor: 1, when: { 'wall.cladding': 'precast', 'wall.precastFace': 'relief' }, trade: 'precast' },
      { id: 'brickface', name: 'Inlaid brick on precast panels',     unit: 'm2', factor: 1, when: { 'wall.cladding': 'precast', 'wall.precastFace': BRICK_FACES }, trade: 'precast' },
      { id: 'cladstucco', name: 'Stucco / EIFS',                      unit: 'm2', factor: 1, when: { 'wall.cladding': 'stucco' }, trade: 'cladding' },
      { id: 'batt',      name: 'Stud cavity insulation',             unit: 'm2', factor: 1, when: { 'wall.backup': ['steelStud', 'woodStud'] }, trade: 'insulation-interior' },
      { id: 'gwb',       name: 'Interior drywall to exterior walls', unit: 'm2', factor: behindCladding, trade: 'drywall' },
      { id: 'paint',     name: 'Paint (interior face)',              unit: 'm2', factor: behindCladding, trade: 'painting' },
    ],
  },
  B2010s: {
    name: 'Spandrel: panel in the glazing system, stud backup, insulation, interior finish',
    components: [
      { id: 'panelww', name: 'Spandrel panel (window wall)',  unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'windowWall' },  trade: 'windows' },
      { id: 'panelcw', name: 'Spandrel panel (curtain wall)', unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'curtainWall' }, trade: 'curtain-wall' },
      { id: 'studs',   name: 'Spandrel backup: steel studs',  unit: 'm2', factor: 1, trade: 'framing-exterior' },
      { id: 'insul',   name: 'Spandrel insulation',           unit: 'm2', factor: 1, trade: 'insulation-spandrel' },
      { id: 'gwb',     name: 'Interior drywall',              unit: 'm2', factor: 1, trade: 'drywall' },
      { id: 'paint',   name: 'Paint (interior face)',         unit: 'm2', factor: 1, trade: 'painting' },
    ],
  },
  B2010r45: {
    name: 'Fire-rated exposing wall, 45 min: premium over the unrated wall',
    components: [
      { id: 'rated', name: 'Rating premium, 45 min: type X drywall, gypsum sheathing, firestopping', unit: 'm2', factor: 1, when: { 'wall.backup': ['steelStud', 'woodStud'] }, trade: 'drywall' },
    ],
  },
  B2010r1: {
    name: 'Fire-rated exposing wall, 1 h: premium over the unrated wall',
    components: [
      { id: 'rated', name: 'Rating premium, 1 h: type X drywall, gypsum sheathing, firestopping', unit: 'm2', factor: 1, when: { 'wall.backup': ['steelStud', 'woodStud'] }, trade: 'drywall' },
    ],
  },
  B2010r2: {
    name: 'Fire-rated exposing wall, 2 h: premium over the unrated wall',
    components: [
      { id: 'rated', name: 'Rating premium, 2 h: two layers of type X each face, firestopping', unit: 'm2', factor: 1, when: { 'wall.backup': ['steelStud', 'woodStud'] }, trade: 'drywall' },
    ],
  },
  B2010n: {
    name: 'Noncombustible cladding where the code requires it: premium over the chosen cladding',
    components: [
      { id: 'clad', name: 'Fibre cement swapped for noncombustible metal siding', unit: 'm2', factor: 1, when: { 'wall.cladding': 'fibreCement' }, trade: 'cladding' },
    ],
  },
  B2010p: {
    name: 'Rated party wall at the lot line',
    components: [
      { id: 'wall',      name: 'Concrete block fire wall',           unit: 'm2', factor: (p, q) => (q && q.partyWallArea > 0 ? 1 - (q.partyWallFoundationArea || 0) / q.partyWallArea : 1), when: { 'structure.partyWallsAs': 'block' }, trade: 'masonry' },
      { id: 'form',      name: 'Party wall formwork, one side (single-sided against the neighbour)', unit: 'm2', factor: bothFaces, when: { 'structure.partyWallsAs': 'concrete' }, trade: 'formwork' },
      ...rebarPair('Party wall reinforcing steel', (p, q) => rebarFactor(p, q, p.structure.partyWallThickness), { when: { 'structure.partyWallsAs': 'concrete' } }),
      { id: 'supply',    name: 'Ready-mix concrete, delivered',      unit: 'm3', factor: (p) => p.structure.partyWallThickness, when: { 'structure.partyWallsAs': 'concrete' }, trade: 'concrete-supply' },
      { id: 'place',     name: 'Place concrete',                     unit: 'm3', factor: (p) => p.structure.partyWallThickness, when: { 'structure.partyWallsAs': 'concrete' }, trade: 'concrete-place' },
      { id: 'gwb',       name: 'Interior drywall and furring',       unit: 'm2', factor: bothFaces, trade: 'drywall' },
      { id: 'paint',     name: 'Paint (interior face)',              unit: 'm2', factor: bothFaces, trade: 'painting' },
    ],
  },
  B2016: {
    name: 'Insulated soffit under living space',
    components: [
      { id: 'framing',   name: 'Soffit framing and sheathing',       unit: 'm2', factor: 1, trade: 'framing-exterior' },
      { id: 'ins',       name: 'Soffit insulation',                  unit: 'm2', factor: 1, trade: 'insulation-exterior' },
      { id: 'finish',    name: 'Soffit finish panel',                unit: 'm2', factor: 1, trade: 'cladding' },
    ],
  },
  B2016g: {
    name: 'Insulated garage ceiling',
    components: [
      { id: 'ins', name: 'Insulation on the underside of the slab, fire-rated, no finish under it', unit: 'm2', factor: 1, trade: 'insulation-exterior' },
    ],
  },
  B2016e: {
    name: 'Soffit edge face under an overhang',
    components: [
      { id: 'steel',     name: 'Light steel support frame (wind loading)', unit: 'm', factor: 1, trade: 'misc-metals' },
      { id: 'framing',   name: 'Edge framing and sheathing',         unit: 'm2', factor: (p) => p.heights.soffitEdge, trade: 'framing-exterior' },
      { id: 'ins',       name: 'Edge insulation',                    unit: 'm2', factor: (p) => p.heights.soffitEdge, trade: 'insulation-exterior' },
      { id: 'cladding',  name: 'Edge cladding',                      unit: 'm2', factor: (p) => p.heights.soffitEdge, when: { 'structure.aboveGrade': 'concrete' }, trade: 'cladding' },
      { id: 'claddingwood', name: 'Edge cladding (wood, timber, steel or precast structure)', unit: 'm2', factor: (p) => p.heights.soffitEdge, when: { 'structure.aboveGrade': NOT_CIP }, trade: 'cladding' },
    ],
  },
  B2016b: {
    name: 'Balcony soffit finish (optional)',
    components: [
      { id: 'finish',    name: 'Soffit finish (paint or panel)',     unit: 'm2', factor: 1, trade: 'cladding' },
    ],
  },
  B2020bf: { name: 'Bird-friendly glass treatment', components: [
    { id: 'treat', name: 'Frit, etch or film on the glass, first 16 m', unit: 'm2', factor: 1, when: { 'tgs.birdGlass': true }, trade: 'windows' }] },
  B1010pf: { name: 'Slab-edge firestop and seal', components: [
    { id: 'seal', name: 'Firestop and smoke seal at the slab edge, behind punched windows or window wall', unit: 'm', factor: 1, when: { 'glazing.system': ['punched', 'windowWall'] }, trade: 'firestopping' },
    { id: 'cw', name: 'Perimeter fire containment behind a hung curtain wall: safing, firestop, smoke seal, support', unit: 'm', factor: 1, when: { 'glazing.system': 'curtainWall' }, trade: 'firestopping' }] },
  B2010ei: { name: 'Exterior wall insulation, 50 mm more', components: [
    { id: 'more', name: 'Mineral wool 50 mm more, longer fasteners or clips, deeper cladding support', unit: 'm2', factor: 1, when: { 'tgs.wallInsulation': true }, trade: 'insulation-exterior' }] },
  B3010ei: { name: 'Roof insulation, 50 mm more', components: [
    { id: 'more', name: 'Roof insulation 50 mm more', unit: 'm2', factor: 1, when: { 'tgs.roofInsulation': true }, trade: 'roofing' }] },
  B2020p: { name: 'Window perimeter air seal and tape', components: [
    { id: 'item', name: 'Air seal and tape round the window', unit: 'm', factor: 1, trade: 'air-barrier' },
    { id: 'tier', name: 'Air sealing to 2 L/s/m² at 75 Pa: more detailing at openings, slabs and penetrations, an extra pass, a mock-up and checks', unit: 'm', factor: 1, when: { 'tgs.airSealing': true }, trade: 'air-barrier' }] },
  B3010cr: { name: 'Cool roof membrane', components: [
    { id: 'cool', name: 'Reflective cap sheet in place of the standard one', unit: 'm2', factor: 1, when: { 'tgs.coolRoof': true }, trade: 'roofing' }] },
  D20lf: { name: 'Low-flow fixtures', components: [
    { id: 'lowflow', name: 'Water closets, faucets and showerheads 40% under the baseline flows', unit: 'suite', factor: 1, when: { 'tgs.lowFlow': true }, trade: 'plumbing' }] },
  G20sv: { name: 'Tree soil volume', components: [
    { id: 'soil', name: 'Tree soil fill in open ground, in place', unit: 'm3', factor: 1, when: { 'tgs.treeSoil': true }, trade: 'landscape' }] },
  G20sc: { name: 'Tree soil in soil cells', components: [
    { id: 'cells', name: 'Soil cells with their soil, in place', unit: 'm3', factor: 1, when: { 'tgs.treeSoil': true }, trade: 'landscape' }] },
  B3010: {
    name: 'Conventional membrane roof',
    components: [
      { id: 'vb',        name: 'Vapour retarder',                    unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'ins',       name: 'Roof insulation (incl. tapered)',    unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'membrane',  name: 'Roof membrane',                      unit: 'm2', factor: 1, trade: 'roofing' },
    ],
  },
  B1020g: {
    name: 'Wood trusses with the ceiling under them',
    components: [
      { id: 'trusses', name: 'Prefabricated roof trusses, bracing and hangers (per m² of ceiling)', unit: 'm2', factor: 1, trade: 'framing-wood' },
      { id: 'ceiling', name: 'Type X drywall ceiling under the trusses',  unit: 'm2', factor: 1, trade: 'drywall' },
    ],
  },
  B2010g: {
    name: 'Gable end wall: framing, sheathing, weather barrier, cladding',
    components: [
      { id: 'framing',   name: 'Gable end framing',                  unit: 'm2', factor: 1, trade: 'framing-wood' },
      { id: 'sheathing', name: 'Exterior sheathing',                 unit: 'm2', factor: 1, trade: 'framing-exterior' },
      { id: 'avb',       name: 'Weather barrier membrane',           unit: 'm2', factor: 1, trade: 'air-barrier' },
      { id: 'claddingwood', name: 'Cladding and sub-framing (mixed / not chosen)', unit: 'm2', factor: 1, when: { 'wall.cladding': 'mixed' }, trade: 'cladding' },
      { id: 'cladfc',    name: 'Fibre cement panel and sub-framing',  unit: 'm2', factor: 1, when: { 'wall.cladding': 'fibreCement' }, trade: 'cladding' },
      { id: 'cladmetal', name: 'Metal panel and sub-framing',         unit: 'm2', factor: 1, when: { 'wall.cladding': 'metalPanel' }, trade: 'cladding' },
      { id: 'cladsiding', name: 'Metal siding and sub-framing',       unit: 'm2', factor: 1, when: { 'wall.cladding': 'metalSiding' }, trade: 'cladding' },
      { id: 'cladbrick', name: 'Brick veneer and ties',               unit: 'm2', factor: 1, when: { 'wall.cladding': 'brick' }, trade: 'masonry' },
      { id: 'cladstone', name: 'Stone veneer and ties',               unit: 'm2', factor: 1, when: { 'wall.cladding': 'stone' }, trade: 'masonry' },
      { id: 'cladporc', name: 'Porcelain panel and sub-framing',               unit: 'm2', factor: 1, when: { 'wall.cladding': 'porcelain' }, trade: 'cladding' },
      { id: 'cladprecast', name: 'Architectural precast panels',      unit: 'm2', factor: 1, when: { 'wall.cladding': 'precast' }, trade: 'precast' },
      { id: 'cladstucco', name: 'Stucco / EIFS',                      unit: 'm2', factor: 1, when: { 'wall.cladding': 'stucco' }, trade: 'cladding' },
    ],
  },
  B3010a: {
    name: 'Attic insulation on the flat ceiling',
    components: [
      { id: 'vb',        name: 'Vapour barrier',                     unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'ins',       name: 'Blown insulation in the attic',      unit: 'm2', factor: 1, trade: 'roofing' },
    ],
  },
  B3010p: {
    name: 'Pitched roof covering, by material',
    components: [
      { id: 'sheathing', name: 'Roof sheathing (plywood / OSB)',     unit: 'm2', factor: 1, trade: 'framing-wood' },
      { id: 'underlay',  name: 'Underlayment, ice and water protection', unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'metal',     name: 'Standing seam metal roofing',        unit: 'm2', factor: 1, when: { 'roof.covering': 'metal' }, trade: 'roofing' },
      { id: 'shingle',   name: 'Asphalt shingles (architectural)',   unit: 'm2', factor: 1, when: { 'roof.covering': 'shingle' }, trade: 'roofing' },
    ],
  },
  B3010t: {
    name: 'Terrace over interior: inverted membrane with pavers',
    components: [
      { id: 'membrane',  name: 'Waterproofing membrane',             unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'ins',       name: 'Insulation (inverted)',              unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'pavers',    name: 'Pavers on pedestals',                unit: 'm2', factor: 1, trade: 'pavers' },
    ],
  },
  B1013w: {
    name: 'Balcony deck over interior',
    components: [
      { id: 'membrane',  name: 'Waterproofing membrane',             unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'ins',       name: 'Insulation (inverted)',              unit: 'm2', factor: 1, trade: 'roofing' },
      { id: 'topping',   name: 'Deck topping / pavers',              unit: 'm2', factor: 1, trade: 'pavers' },
    ],
  },
  B2012: {
    name: 'Parapet or terrace guard wall',
    components: [
      { id: 'framing',   name: 'Parapet framing and sheathing',      unit: 'm2', factor: (p) => p.heights.parapet, when: { 'structure.parapetsAs': 'framed' }, trade: 'framing-exterior' },
      { id: 'form',      name: 'Parapet formwork (both faces)',      unit: 'm2', factor: (p) => 2 * p.heights.parapet, when: { 'structure.parapetsAs': 'concrete' }, trade: 'formwork' },
      ...rebarPair('Parapet reinforcing steel', (p, q) => rebarFactor(p, q, p.structure.parapetThickness * p.heights.parapet), { when: { 'structure.parapetsAs': 'concrete' } }),
      { id: 'supply',    name: 'Ready-mix concrete, delivered',      unit: 'm3', factor: (p) => p.structure.parapetThickness * p.heights.parapet, when: { 'structure.parapetsAs': 'concrete' }, trade: 'concrete-supply' },
      { id: 'place',     name: 'Place concrete',                     unit: 'm3', factor: (p) => p.structure.parapetThickness * p.heights.parapet, when: { 'structure.parapetsAs': 'concrete' }, trade: 'concrete-place' },
      { id: 'upstand',   name: 'Membrane upstand and cap flashing',  unit: 'm',  factor: 1, trade: 'roofing' },
      { id: 'cladding',  name: 'Cladding to outer face (mixed / not chosen)', unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'mixed', 'structure.aboveGrade': 'concrete' }, trade: 'cladding' },
      { id: 'claddingwood', name: 'Cladding to outer face (mixed / not chosen; wood, timber, steel or precast structure)', unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'mixed', 'structure.aboveGrade': NOT_CIP }, trade: 'cladding' },
      { id: 'cladfc',    name: 'Outer face: fibre cement panel',      unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'fibreCement' }, trade: 'cladding' },
      { id: 'cladmetal', name: 'Outer face: metal panel',             unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'metalPanel' }, trade: 'cladding' },
      { id: 'cladsiding', name: 'Outer face: metal siding',             unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'metalSiding' }, trade: 'cladding' },
      { id: 'cladbrick', name: 'Outer face: brick veneer',            unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'brick' }, trade: 'masonry' },
      { id: 'cladstone', name: 'Outer face: stone veneer',            unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'stone' }, trade: 'masonry' },
      { id: 'cladporc', name: 'Outer face: porcelain panel',            unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'porcelain' }, trade: 'cladding' },
      { id: 'cladprecast', name: 'Outer face: architectural precast', unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'precast' }, trade: 'precast' },
      { id: 'brickpattern', name: 'Outer face: brick pattern, stained, on precast panels', unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'precast', 'wall.precastFace': 'brickPattern' }, trade: 'precast' },
      { id: 'relief', name: 'Outer face: shaped moulds and inlaid tile on precast panels', unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'precast', 'wall.precastFace': 'relief' }, trade: 'precast' },
      { id: 'brickface', name: 'Outer face: inlaid brick on precast panels', unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'precast', 'wall.precastFace': BRICK_FACES }, trade: 'precast' },
      { id: 'cladstucco', name: 'Outer face: stucco / EIFS',          unit: 'm2', factor: (p) => p.heights.parapet, when: { 'wall.cladding': 'stucco' }, trade: 'cladding' },
    ],
  },
  B2020: {
    name: 'Upper-floor glazing, by system',
    components: [
      { id: 'punched',     name: 'Punched windows (aluminium)',             unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'punched', 'glazing.panes': 'double' },     trade: 'windows' },
      { id: 'windowwall',  name: 'Window wall (aluminium, floor to floor)', unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'windowWall', 'glazing.panes': 'double' },  trade: 'windows' },
      { id: 'curtainwall', name: 'Curtain wall',                            unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'curtainWall', 'glazing.panes': 'double' }, trade: 'curtain-wall' },
      { id: 'punchedtriple',     name: 'Punched windows, triple glazed',             unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'punched', 'glazing.panes': 'triple' },     trade: 'windows' },
      { id: 'windowwalltriple',  name: 'Window wall, triple glazed',                 unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'windowWall', 'glazing.panes': 'triple' },  trade: 'windows' },
      { id: 'curtainwalltriple', name: 'Curtain wall, triple glazed',                unit: 'm2', factor: heritageNewWall, when: { 'glazing.system': 'curtainWall', 'glazing.panes': 'triple' }, trade: 'curtain-wall' },
    ],
  },
  B2020s: {
    name: 'Storefront glazing',
    components: [{ id: 'item', name: 'Storefront glazing', unit: 'm2', factor: heritageNewWall, trade: 'storefront' }],
  },
  C1010c: {
    name: 'Core walls (stairs, elevator shafts), by material',
    components: [
      { id: 'block',  name: 'Rated concrete block core wall, complete', unit: 'm2', factor: (p, q) => 1 - studStairShare(p, q), when: { 'structure.coreWallsAs': 'block' }, trade: 'core-walls' },
      { id: 'stud',   name: 'Rated wood stud stair shaft walls, complete', unit: 'm2', factor: (p, q) => studStairShare(p, q), when: { 'structure.coreWallsAs': 'block' }, trade: 'core-walls' },
      { id: 'form',   name: 'Core wall formwork (both faces)',  unit: 'm2', factor: 2, when: { 'structure.coreWallsAs': 'concrete' }, trade: 'formwork' },
      ...rebarPair('Core wall reinforcing steel', (p, q) => rebarFactor(p, q, (p.structure.coreWallThicknessAs || p.structure.coreWallThickness)), { when: { 'structure.coreWallsAs': 'concrete' } }),
      { id: 'supply', name: 'Ready-mix concrete, delivered',    unit: 'm3', factor: (p) => (p.structure.coreWallThicknessAs || p.structure.coreWallThickness), when: { 'structure.coreWallsAs': 'concrete' }, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete',                   unit: 'm3', factor: (p) => (p.structure.coreWallThicknessAs || p.structure.coreWallThickness), when: { 'structure.coreWallsAs': 'concrete' }, trade: 'concrete-place' },
      { id: 'clt',    name: 'CLT core wall panels',             unit: 'm2', factor: 1, when: { 'structure.coreWallsAs': 'clt' }, trade: 'mass-timber' },
      { id: 'encaps', name: 'Encapsulation: drywall to both faces of the CLT core', unit: 'm2', factor: 2, when: { 'structure.coreWallsAs': 'clt', 'structure.encapsulationAs': 'encapsulated' }, trade: 'drywall' },
      { id: 'paint',  name: 'Paint, stairwell side of the stair walls', unit: 'm2', factor: (p, q) => (q.coreWallArea ? q.stairWallArea / q.coreWallArea : 0), trade: 'painting' },
    ],
  },
  C1010w: {
    name: 'Concrete shear walls at demising lines',
    components: [
      { id: 'form',   name: 'Shear wall formwork (both faces and ends)', unit: 'm2', factor: (p) => 2 * (1 + (p.structure.shearPieceLength > 0 ? (p.structure.shearWallThicknessAs || p.structure.shearWallThickness) / p.structure.shearPieceLength : 0)), trade: 'formwork' },
      ...rebarPair('Shear wall reinforcing steel', (p, q) => rebarFactor(p, q, (p.structure.shearWallThicknessAs || p.structure.shearWallThickness))),
      { id: 'supply', name: 'Ready-mix concrete, delivered',    unit: 'm3', factor: (p) => (p.structure.shearWallThicknessAs || p.structure.shearWallThickness), trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete',                   unit: 'm3', factor: (p) => (p.structure.shearWallThicknessAs || p.structure.shearWallThickness), trade: 'concrete-place' },
      { id: 'lam',    name: 'Laminated drywall, both unit sides', unit: 'm2', factor: 2, trade: 'drywall' },
    ],
  },
  B1010t: {
    name: 'Wood floor: mass timber (CLT, glulam, topping, encapsulated) or wood frame (joists, subfloor, gypsum topping, rated ceiling)',
    nameBy: (p) => (p.structure.aboveGrade === 'woodFrame' ? 'Wood frame floor: joists, subfloor, gypsum topping, rated ceiling'
      : 'Mass timber floor: CLT, glulam, topping, encapsulated where the code needs it'),
    components: [
      { id: 'clt',     name: 'CLT floor panels',                              unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'mass-timber' },
      { id: 'glulam',  name: 'Glulam beams and columns (allowance per m² of floor)', unit: 'm2', factor: glulamShare, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'mass-timber' },
      { id: 'mat',     name: 'Acoustic mat under the topping',                unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'acoustic-mat' },
      { id: 'supply',  name: 'Topping concrete, delivered',                   unit: 'm3', factor: (p) => p.structure.toppingThickness, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'concrete-supply' },
      { id: 'place',   name: 'Place topping concrete',                        unit: 'm3', factor: (p) => p.structure.toppingThickness, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'concrete-place' },
      { id: 'finish',  name: 'Finish topping',                                unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'concrete-finish' },
      { id: 'encaps',  name: 'Encapsulation: drywall to the CLT soffit',      unit: 'm2', factor: 1, when: MASS_TIMBER_ENC, trade: 'drywall' },
      { id: 'encapsgl', name: 'Encapsulation: drywall boxed around the beams and columns', unit: 'm2', factor: glulamFacePerM2, when: MASS_TIMBER_ENC, trade: 'drywall' },
      { id: 'moisture', name: 'Moisture protection while building (temporary membrane, tarping, monitoring)', unit: 'm2', factor: 1, when: MASS_TIMBER, trade: 'mass-timber' },
      { id: 'firestop', name: 'Firestopping at penetrations through the CLT (tested systems)', unit: 'm2', factor: 1, when: MASS_TIMBER, trade: 'drywall' },
      { id: 'mechexp', name: 'Mechanical premium, exposed timber (exposed runs, bulkheads, no ceiling cavity)', unit: 'm2', factor: 1, when: MASS_TIMBER_EXP, trade: 'hvac' },
      { id: 'elecexp', name: 'Electrical premium, exposed timber (conduit in the topping, surface boxes)', unit: 'm2', factor: 1, when: MASS_TIMBER_EXP, trade: 'electrical' },
      { id: 'joists',  name: 'Floor joists (dimensional lumber or I-joists), rim, blocking, hangers', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'framing-wood' },
      { id: 'beams',   name: 'Beams, headers and posts (LVL / steel allowance per m² of floor)', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'framing-wood' },
      { id: 'steelframe', name: 'Structural steel frame in the wood building (posts and beams, by takeoff)', unit: 'kg',
        factor: (p, q) => (q.timberFloorArea > 0 ? (p.structure.steelFrameKg || 0) / q.timberFloorArea : 0), when: { 'structure.aboveGrade': ['woodFrame', 'massTimber'] }, trade: 'structural-steel' },
      { id: 'subfloor',name: 'Subfloor (plywood / OSB, glued and screwed)',   unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'framing-wood' },
      { id: 'gypcrete',name: 'Gypsum concrete topping (acoustic)',            unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'gypcrete' },
      { id: 'ceiling', name: 'Rated ceiling: resilient channel and 2 layers type X drywall', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'drywall' },
    ],
  },
  B1020t: {
    name: 'Wood roof: mass timber (CLT, glulam, encapsulated) or wood frame (joists or trusses, sheathing, rated ceiling)',
    nameBy: (p) => (p.structure.aboveGrade === 'woodFrame' ? 'Wood frame roof: joists or trusses, sheathing, rated ceiling'
      : 'Mass timber roof: CLT, glulam, encapsulated where the code needs it'),
    components: [
      { id: 'clt',     name: 'CLT roof panels',                               unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'mass-timber' },
      { id: 'glulam',  name: 'Glulam beams and columns (allowance per m² of roof)', unit: 'm2', factor: glulamShare, when: { 'structure.aboveGrade': 'massTimber' }, trade: 'mass-timber' },
      { id: 'encaps',  name: 'Encapsulation: drywall to the CLT soffit',      unit: 'm2', factor: 1, when: MASS_TIMBER_ENC, trade: 'drywall' },
      { id: 'encapsgl', name: 'Encapsulation: drywall boxed around the beams and columns', unit: 'm2', factor: glulamFacePerM2, when: MASS_TIMBER_ENC, trade: 'drywall' },
      { id: 'moisture', name: 'Moisture protection while building (temporary membrane, tarping, monitoring)', unit: 'm2', factor: 1, when: MASS_TIMBER, trade: 'mass-timber' },
      { id: 'mechexp', name: 'Mechanical premium, exposed timber (exposed runs, bulkheads, no ceiling cavity)', unit: 'm2', factor: 1, when: MASS_TIMBER_EXP, trade: 'hvac' },
      { id: 'elecexp', name: 'Electrical premium, exposed timber (conduit in the topping, surface boxes)', unit: 'm2', factor: 1, when: MASS_TIMBER_EXP, trade: 'electrical' },
      { id: 'framing', name: 'Roof joists or trusses with sheathing',         unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'framing-wood' },
      { id: 'ceiling', name: 'Rated ceiling: type X drywall under the roof',  unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'woodFrame' }, trade: 'drywall' },
    ],
  },
  B1010h: {
    name: 'Hollowcore plank floor: plank, grouted keys, topping with mesh',
    components: [
      { id: 'plank',  name: 'Hollowcore plank, 203 mm, supplied and erected (bearing pads, grouted keys)', unit: 'm2', factor: 1, trade: 'precast-structural' },
      ...rebarPair('Welded wire mesh in the topping', () => 2.5),
      { id: 'supply', name: 'Topping concrete, delivered', unit: 'm3', factor: (p) => p.structure.plankTopping, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place topping concrete',      unit: 'm3', factor: (p) => p.structure.plankTopping, trade: 'concrete-place' },
      { id: 'finish', name: 'Finish topping',              unit: 'm2', factor: 1, trade: 'concrete-finish' },
    ],
  },
  B1020h: {
    name: 'Hollowcore plank roof: plank, grouted keys (no topping: the roofing levels it)',
    components: [
      { id: 'plank',  name: 'Hollowcore plank, 203 mm, supplied and erected (bearing pads, grouted keys)', unit: 'm2', factor: 1, trade: 'precast-structural' },
    ],
  },
  B1010s: {
    name: 'Composite steel deck floor: steel frame or load-bearing light-gauge steel, deck, concrete, ceiling',
    components: [
      { id: 'steel',    name: 'Structural steel: beams, columns, braced frames, connections', unit: 'kg', factor: (p) => p.structure.steelPerM2, when: { 'structure.aboveGrade': 'steelDeck' }, trade: 'structural-steel' },
      { id: 'steelframe', name: 'Structural steel under the bearing stud walls (transfer beams and posts, by takeoff)', unit: 'kg',
        factor: (p, q) => (q.deckFloorArea > 0 ? (p.structure.steelFrameKg || 0) / q.deckFloorArea : 0), when: { 'structure.aboveGrade': 'lightGauge' }, trade: 'structural-steel' },
      { id: 'deck',     name: 'Composite steel deck, 76 mm, with shear studs', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'steelDeck' }, trade: 'steel-deck' },
      { id: 'deepdeck', name: 'Composite deep deck (ComSlab-type), supplied and installed', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'lightGauge' }, trade: 'steel-deck' },
      ...rebarPair('Welded wire mesh in the deck concrete', () => 2.5),
      { id: 'supply',   name: 'Deck concrete, delivered', unit: 'm3', factor: (p) => p.structure.deckConcrete, trade: 'concrete-supply' },
      { id: 'place',    name: 'Place deck concrete',      unit: 'm3', factor: (p) => p.structure.deckConcrete, trade: 'concrete-place' },
      { id: 'finish',   name: 'Finish deck concrete',     unit: 'm2', factor: 1, trade: 'concrete-finish' },
      { id: 'fireproof', name: 'Spray fireproofing to the beams and columns (per m² of floor)', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'steelDeck' }, trade: 'fireproofing' },
      { id: 'lateral',  name: 'Lateral bracing: steel straps or sheathed shear walls (allowance per m² of floor)', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'lightGauge' }, trade: 'framing-lgs' },
      { id: 'ceiling',  name: 'Ceiling: drywall hung or furred under the deck, taped', unit: 'm2', factor: 1, trade: 'drywall' },
    ],
  },
  B1020s: {
    name: 'Steel deck roof: steel frame and roof deck, or a deep deck on load-bearing studs; ceiling',
    components: [
      { id: 'steel',    name: 'Structural steel: beams, columns, braced frames, connections', unit: 'kg', factor: (p) => p.structure.steelPerM2, when: { 'structure.aboveGrade': 'steelDeck' }, trade: 'structural-steel' },
      { id: 'roofdeck', name: 'Steel roof deck, 38 mm',                   unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'steelDeck' }, trade: 'steel-deck' },
      { id: 'deepdeck', name: 'Composite deep deck (ComSlab-type) with concrete, as the floors', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'lightGauge' }, trade: 'steel-deck' },
      { id: 'supply',   name: 'Deck concrete, delivered', unit: 'm3', factor: (p) => p.structure.deckConcrete, when: { 'structure.aboveGrade': 'lightGauge' }, trade: 'concrete-supply' },
      { id: 'place',    name: 'Place deck concrete',      unit: 'm3', factor: (p) => p.structure.deckConcrete, when: { 'structure.aboveGrade': 'lightGauge' }, trade: 'concrete-place' },
      { id: 'fireproof', name: 'Spray fireproofing to the beams and columns (per m² of roof)', unit: 'm2', factor: 1, when: { 'structure.aboveGrade': 'steelDeck' }, trade: 'fireproofing' },
      { id: 'ceiling',  name: 'Ceiling: drywall hung or furred under the deck, taped', unit: 'm2', factor: 1, trade: 'drywall' },
    ],
  },
  C1010b: {
    name: 'Demising walls as bearing walls: block, ICF or load-bearing steel stud',
    components: [
      { id: 'block', name: 'Load-bearing block demising wall, 190 mm, reinforced and grouted, rated', unit: 'm2', factor: 1, when: { 'structure.bearingAs': 'block' }, trade: 'masonry' },
      { id: 'icf',   name: 'ICF demising wall: forms, concrete, reinforcing, bracing', unit: 'm2', factor: 1, when: { 'structure.bearingAs': 'icf' }, trade: 'icf' },
      { id: 'lgs',   name: 'Load-bearing double steel stud demising wall, insulated, two layers type X each side, complete', unit: 'm2', factor: 1, when: { 'structure.bearingAs': 'lgs' }, trade: 'framing-lgs' },
      { id: 'lam',   name: 'Drywall to both unit sides (strapped or laminated)', unit: 'm2', factor: 2, when: { 'structure.bearingAs': ['block', 'icf'] }, trade: 'drywall' },
    ],
  },
  D20: {
    name: 'Plumbing, residential (per unit)',
    components: [
      { id: 'wc',      name: 'Water closets (supply, rough-in, branch piping, trim)', unit: 'no.', factor: per('fixtureWc'), trade: 'plumbing' },
      { id: 'lav',     name: 'Lavatories (supply, rough-in, branch piping, trim)', unit: 'no.', factor: per('fixtureLavatory'), trade: 'plumbing' },
      { id: 'tub',     name: 'Tubs and showers (supply, rough-in, branch piping, trim)', unit: 'no.', factor: per('fixtureTub'), trade: 'plumbing' },
      { id: 'sink',    name: 'Kitchen sinks (supply, rough-in, branch piping, trim)', unit: 'no.', factor: per('fixtureKitchenSink'), trade: 'plumbing' },
      { id: 'dw',      name: 'Dishwasher connections', unit: 'no.', factor: per('fixtureDishwasher'), trade: 'plumbing' },
      { id: 'washer',  name: 'Washer boxes (supply, drain, hammer arrestors)', unit: 'no.', factor: per('fixtureWasher'), trade: 'plumbing' },
      { id: 'dist',    name: 'Unit water distribution, shut-off and meter', unit: 'suite', factor: homeSet, trade: 'plumbing' },
      { id: 'stack',   name: 'Stacks and risers: drain, vent, cold and hot water, insulated and fire-stopped (lowest floor to the top unit floor)', unit: 'm', factor: per('stackLength'), trade: 'plumbing' },
      { id: 'stackbase', name: 'Stack connections to the building drain and water main (one a stack)', unit: 'no.', factor: per('plumbingStacks'), trade: 'plumbing' },
      { id: 'entry',   name: 'Building water entry: meter, backflow preventer, pressure reducing valve, main drain (once a building)', unit: 'no.', factor: per('servicedBuildings'), trade: 'plumbing' },
      { id: 'heater',  name: 'In-unit water heater (no central plant)', unit: 'suite', factor: (p, q) => (q.centralPlant ? 0 : homeSet(p, q)), trade: 'plumbing' },
      { id: 'dhwplant', name: 'Central domestic hot water plant and storage (central loop, once a building)', unit: 'no.', factor: (p, q) => (q.centralPlant ? per('servicedBuildings')(p, q) : 0), trade: 'plumbing' },
      { id: 'recirc',  name: 'Hot water recirculation per unit (central plant)', unit: 'suite', factor: (p, q) => (q.centralPlant ? homeSet(p, q) : 0), trade: 'plumbing' },
      { id: 'loopplant', name: 'Central water loop plant: boilers, fluid cooler, pumps (once a building; the part left beside a borefield)', unit: 'no.', factor: (p, q) => (q.centralPlant ? per('servicedBuildings')(p, q) * (q.loopPlantShare ?? 1) : 0), trade: 'plumbing' },
      { id: 'borefield', name: 'Geothermal boreholes: drilling, ground loops, grout, header piping (by metre drilled; $0 when a utility owns them)', unit: 'm', factor: (p, q) => (p.geothermal && p.geothermal.utilityOwned ? 0 : per('boreholeLength')(p, q)), trade: 'plumbing' },
      { id: 'boresetup', name: 'Geothermal drilling setup: rig there and back, manifold, flushing, cuttings hauled off (once a job)', unit: 'no.', factor: (p, q) => (p.geothermal && p.geothermal.utilityOwned ? 0 : per('boreholeSetups')(p, q)), trade: 'plumbing' },
      { id: 'looppipe', name: 'Water loop risers and branches per unit', unit: 'suite', factor: (p, q) => (q.centralPlant ? homeSet(p, q) : 0), trade: 'plumbing' },
      { id: 'heatpump', name: 'Water-source heat pump per unit (central loop)', unit: 'suite', factor: (p, q) => (q.centralPlant && !q.radiantFloors ? homeSet(p, q) : 0), trade: 'plumbing' },
      { id: 'radtube', name: 'Radiant floor tubing: tubing, fastening, manifolds, filling and testing (by floor area of the homes)', unit: 'm2', factor: per('radiantFloorArea'), trade: 'plumbing' },
      { id: 'radzone', name: 'Radiant zone per unit: valves, mixing, pump share, dew point control', unit: 'suite', factor: (p, q) => (q.radiantFloors ? homeSet(p, q) : 0), trade: 'plumbing' },
      { id: 'radplant', name: 'Central heat pumps making hot and chilled water for the radiant floors, by size', unit: 'kW', factor: per('radiantPlantKw'), trade: 'plumbing' },
      { id: 'part9',   name: 'Plumbing per unit, Part 9 multiplex (residential plumbing, fixtures, in-unit water heater)', unit: 'suite', factor: (p, q) => (q.obcPart === 9 ? 1 : 0), trade: 'plumbing' },
    ],
  },
  D30: {
    name: 'HVAC, residential (per unit)',
    components: [
      { id: 'duct',    name: 'Unit ductwork, grilles and diffusers (by unit area)', unit: 'm2', factor: (p, q) => per('suiteArea')(p, q) * (q.radiantFloors ? (p.rules || {}).radiantDuctShare ?? 0.5 : 1), trade: 'hvac' },
      { id: 'erv',     name: 'Energy recovery ventilator per unit, with its ducts and wall hoods', unit: 'suite', factor: homeSet, when: { 'services.ventilation': 'erv' }, trade: 'hvac' },
      { id: 'exhaust', name: 'Exhaust fans: one a washroom and one a kitchen, ducted outside (make-up air from the corridor)', unit: 'no.',
        factor: (p, q) => (part3(p, q) ? ((q.fixtureWc || 0) + (q.fixtureKitchenSink || 0)) / q.suiteCount : 0), when: { 'services.ventilation': 'exhaust' }, trade: 'hvac' },
      { id: 'hpunit',  name: 'In-unit ducted heat pump: indoor and outdoor units, line sets (no central loop)', unit: 'suite', factor: (p, q) => (q.centralPlant ? 0 : homeSet(p, q)), trade: 'hvac' },
      { id: 'hpsize',  name: 'In-unit heat pump, sized by unit area (no central loop)', unit: 'm2', factor: (p, q) => (q.centralPlant ? 0 : per('suiteArea')(p, q)), trade: 'hvac' },
      { id: 'hookup',  name: 'Heat pump hook-up: supply and return ducts, condensate (central loop)', unit: 'suite', factor: (p, q) => (q.centralPlant && !q.radiantFloors ? part3(p, q) : 0), trade: 'hvac' },
      { id: 'raddry',  name: 'Dehumidifier per unit, so cooled floors stay dry (radiant floors)', unit: 'suite', factor: (p, q) => (q.radiantFloors ? homeSet(p, q) : 0), trade: 'hvac' },
      { id: 'mua',     name: 'Corridor make-up air and pressurisation (by corridor area)', unit: 'm2', factor: per('corridorArea'), trade: 'hvac' },
      { id: 'common',  name: 'Heating and cooling of common areas: lobby, amenity, service rooms, stairs (by the area that is not a unit)', unit: 'm2', factor: per('nonSuiteArea'), trade: 'hvac' },
      { id: 'controls', name: 'Unit thermostats and controls, testing and balancing', unit: 'suite', factor: part3, trade: 'hvac' },
      { id: 'part9',   name: 'HVAC per unit, Part 9 multiplex (in-unit heating and cooling, ventilation)', unit: 'suite', factor: (p, q) => (q.obcPart === 9 ? 1 : 0), trade: 'hvac' },
    ],
  },
  D50h: {
    name: 'Emergency power, control room and voice communication (high building)',
    components: [
      { id: 'genbase',    name: 'Emergency generator: transfer switches, fuel, enclosure, commissioning (once a building)', unit: 'no.', factor: 1, trade: 'electrical' },
      { id: 'genkw',      name: 'Emergency generator, by size',                                unit: 'kW', factor: (p, q) => q.generatorKw || 0, trade: 'electrical' },
      { id: 'control',    name: 'Central alarm and control room equipment',                    unit: 'no.', factor: 1, trade: 'electrical' },
      { id: 'voicebase',  name: 'Voice communication head end (top storey over 36 m)',         unit: 'no.', factor: (p, q) => q.voiceSystems || 0, trade: 'electrical' },
      { id: 'voicefloor', name: 'Voice communication speakers and emergency telephones, per unit floor', unit: 'floor', factor: (p, q) => (q.voiceSystems ? q.suiteFloors || 0 : 0), trade: 'electrical' },
      { id: 'wiring',     name: 'Fire-rated feeders for the emergency equipment, by height to the top unit floor', unit: 'm', factor: (p, q) => q.topResidentialFloorLevel || 0, trade: 'electrical' },
    ],
  },
  D30h: {
    name: 'Smoke control (high building)',
    components: [
      { id: 'control', name: 'Fan shut-off and stair vents (once a building)', unit: 'no.', factor: 1, trade: 'hvac' },
      { id: 'stair',   name: 'Air supply for a stair that runs below grade',   unit: 'stair', factor: (p, q) => q.smokeStairs || 0, trade: 'hvac' },
    ],
  },
  D40: {
    name: 'Sprinklers (heads and piping)',
    components: [
      { id: 'heads', name: 'Sprinkler heads and branch piping', unit: 'm2', factor: (p, q) => (q.obcPart === 9 ? 0 : 1), trade: 'fire-protection' },
      { id: 'dry',   name: 'Dry system premium, garage area',   unit: 'm2', factor: (p, q) => (q.obcPart === 9 || !q.sprinkleredArea ? 0 : (q.geaParking || 0) / q.sprinkleredArea), trade: 'fire-protection' },
      { id: 'part9', name: 'Sprinkler system, Part 9 building (all in)', unit: 'm2', factor: (p, q) => (q.obcPart === 9 ? 1 : 0), trade: 'fire-protection' },
    ],
  },
  D40p: {
    name: 'Standpipes',
    components: [
      { id: 'riser', name: 'Standpipe riser, the part any height needs', unit: 'stair', factor: 1, trade: 'fire-protection' },
      { id: 'floor', name: 'Standpipe riser and hose valve, per floor a stair', unit: 'floor', factor: (p, q) => (q.standpipeStairs ? q.standpipeFloors / q.standpipeStairs : 0), trade: 'fire-protection' },
    ],
  },
  D40h: {
    name: 'Fire pump',
    components: [
      { id: 'base',   name: 'Fire pump, controller, transfer switch and connections', unit: 'no.', factor: 1, trade: 'fire-protection' },
      { id: 'height', name: 'Fire pump, by the height it lifts to',                   unit: 'm', factor: (p, q) => q.firePumpLift || 0, trade: 'fire-protection' },
    ],
  },
  B1010pm: {
    name: 'Concrete pumping, over placing by crane',
    components: [{ id: 'pumping', name: 'Pump concrete, over placing', unit: 'm3', factor: 1, trade: 'concrete' }],
  },
  B1010hs: {
    name: 'Stronger concrete in the columns and walls of a tall building (premium over the usual mix)',
    components: [40, 45, 50, 55, 60].map((g) => ({ id: `mpa${g}`, name: `${g} MPa concrete, over the usual mix`, unit: 'm3',
      factor: (p, q) => (q.highStrengthConcrete ? q[`concrete${g}`] / q.highStrengthConcrete : 0), trade: 'concrete-supply' })),
  },
  D10v: {
    name: 'Faster elevators for the height (premium)',
    components: [{ id: 'speed', name: 'Elevator speed over the usual, per m/s an elevator', unit: 'm/s', factor: 1, trade: 'elevators' }],
  },
  D20z: {
    name: 'Water pressure zones past the usual two (tall building)',
    components: [
      { id: 'station', name: 'Zone station: pressure-reducing valves, isolation, controls', unit: 'zone', factor: 1, trade: 'plumbing' },
      { id: 'riser',   name: 'Express risers to the upper zones, insulated', unit: 'm', factor: (p, q) => (q.extraWaterZones ? q.expressRiserLength / q.extraWaterZones : 0), trade: 'plumbing' },
      { id: 'pump',    name: 'Larger booster pumps, per m of lift over two zones', unit: 'm', factor: (p, q) => (q.extraWaterZones ? q.boosterExtraLift / q.extraWaterZones : 0), trade: 'plumbing' },
    ],
  },
  D20x: {
    name: 'Water loop pressure break: heat exchanger and pumps part way up',
    components: [
      { id: 'item', name: 'Pressure break: its connections, controls and room', unit: 'no.', factor: 1, trade: 'plumbing' },
      { id: 'area', name: 'Plate heat exchangers and pumps, by the floor served above the break', unit: 'm2', factor: (p, q) => (q.loopBreaks ? q.loopBreakArea / q.loopBreaks : 0), trade: 'plumbing' },
    ],
  },
  D40x: {
    name: 'Pressure-reducing hose valves on the lower floors (tall building)',
    components: [{ id: 'item', name: 'Pressure-reducing hose valve, over a plain one', unit: 'no.', factor: 1, trade: 'fire-protection' }],
  },
  D40y: {
    name: 'High fire zone: its own pump and express riser',
    components: [
      { id: 'item',  name: 'Second-stage fire pump, controller and tank', unit: 'no.', factor: 1, trade: 'fire-protection' },
      { id: 'riser', name: 'Express riser in each stair, past the floors below', unit: 'm', factor: (p, q) => (q.highFireZones ? q.fireExpressLength / q.highFireZones : 0), trade: 'fire-protection' },
    ],
  },
  B2010w: {
    name: 'Exterior wall and windows high up, for the wind (premium)',
    components: [{ id: 'item', name: 'Heavier framing, anchors and glass over 45 m', unit: 'm2', factor: 1, trade: 'windows' }],
  },
  Z20h: {
    name: 'Labour lost to hoisting and crew travel (tall building)',
    components: [{ id: 'item', name: 'Labour lost, per m² of floor above grade for each 1%', unit: 'm2·%', factor: 1, trade: 'height-labour' }],
  },
  A10kr: { name: 'Caissons under a raft',
    components: [{ id: 'item', name: 'Caisson, complete', unit: 'm3', factor: 1, trade: 'caissons' }] },
  B1010or: {
    name: 'Outrigger walls of a very tall tower',
    components: [
      { id: 'form',   name: 'Outrigger wall formwork (both faces)', unit: 'm2', factor: (p, q) => (q.outriggerConcrete ? q.outriggerForms / q.outriggerConcrete : 0), trade: 'formwork' },
      ...rebarPair('Outrigger reinforcing steel, 300 kg a m³ ⚑', 300),
      { id: 'supply', name: 'Ready-mix concrete, delivered', unit: 'm3', factor: 1, trade: 'concrete-supply' },
      { id: 'mpa60',  name: '60 MPa concrete, over the usual mix', unit: 'm3', factor: 1, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete', unit: 'm3', factor: 1, trade: 'concrete-place' },
    ],
  },
  B1010td: { name: 'Steel weight that steadies the tower',
    components: [{ id: 'item', name: 'Steel weight, its hangers, dampers and controls, installed', unit: 't', factor: 1, trade: 'misc-metals' }] },
  B2010t: { name: 'Wall and window test',
    components: [{ id: 'item', name: 'Full-size wall sample built and tested at a laboratory', unit: 'no.', factor: 1, trade: 'windows' }] },
  C1020l: { name: 'Doors closing off the elevator lobbies',
    components: [{ id: 'item', name: 'Rated door, frame and hardware', unit: 'no.', factor: 1, trade: 'doors' }, { id: 'holdopen', name: 'Magnetic hold-open on the fire alarm, and smoke seals', unit: 'no.', factor: 1, trade: 'doors' }] },
  D30s: { name: 'Stair fans part way up',
    components: [{ id: 'item', name: 'Fan, duct, controls and a door across the stair', unit: 'no.', factor: 1, trade: 'hvac' }] },
  D40b: {
    name: 'Backup fire pumps',
    components: [
      { id: 'base',   name: 'Fire pump, controller, transfer switch and connections', unit: 'no.', factor: 1, trade: 'fire-protection' },
      { id: 'height', name: 'Fire pump, by the height it lifts to (shared between the zones)', unit: 'm', factor: (p, q) => (q.backupFirePumps ? (q.firePumpLift || 0) / q.backupFirePumps : 0), trade: 'fire-protection' },
    ],
  },
  D50x: {
    name: 'Electrical room part way up a very tall tower',
    components: [
      { id: 'room',  name: 'High-voltage switchgear, distribution panel and controls', unit: 'no.', factor: 1, trade: 'electrical' },
      { id: 'kva',   name: 'Dry transformers, by the load they carry', unit: 'kVA', factor: (p, q) => (q.ownLoadKva || 0) / ((q.upperElectricalRooms || 0) + 1), trade: 'electrical' },
      { id: 'cable', name: 'High-voltage cable up the building, two runs, fire-rated', unit: 'm', factor: (p, q) => (q.upperElectricalRooms ? q.upperCableLength / q.upperElectricalRooms : 0), trade: 'electrical' },
    ],
  },
  D50a9: { name: 'Aircraft warning lights',
    components: [{ id: 'item', name: 'Red obstruction light, wired and monitored', unit: 'no.', factor: 1, trade: 'electrical' }] },
  Z20c: { name: 'Crane of a very tall tower',
    components: [{ id: 'item', name: 'Mast, wall ties and climbs, per m over 200 m', unit: 'm', factor: 1, trade: 'height-access' }] },
  Z20s: { name: 'Climbing screens',
    components: [{ id: 'item', name: 'Screens round the top floors, rented and climbed, per m² of exterior wall they pass', unit: 'm2', factor: 1, trade: 'height-access' }] },
  G30w: { name: 'Second water main connection',
    components: [{ id: 'item', name: 'Fire-size connection to a second main, valves and street work', unit: 'no.', factor: 1, trade: 'site-services' }] },
  E1099r: { name: 'Roof anchors',
    components: [{ id: 'item', name: 'Anchor, set in the slab, flashed and tested', unit: 'no.', factor: 1, trade: 'special' }] },
  E1099d: { name: 'Davit bases and arms',
    components: [
      { id: 'base', name: 'Davit base, bolted through the slab, flashed and tested', unit: 'no.', factor: 1, trade: 'special' },
      { id: 'arm',  name: 'Davit arm, moved from base to base', unit: 'no.', factor: (p, q) => (q.davitBases ? q.davitArms / q.davitBases : 0), trade: 'special' },
    ] },
  E1099f: { name: 'BMU (building maintenance unit)',
    components: [
      { id: 'item',   name: 'BMU: telescopic arm, cradle, base and power', unit: 'no.', factor: 1, trade: 'special' },
      { id: 'travel', name: 'BMU ropes, hoists and guides, per m it reaches down', unit: 'm', factor: (p, q) => (q.facadeMachines ? q.bmuTravel / q.facadeMachines : 0), trade: 'special' },
      { id: 'track',  name: 'BMU track along the roof, where it runs on one', unit: 'm', factor: (p, q) => (q.facadeMachines ? q.bmuTrack / q.facadeMachines : 0), trade: 'special' },
    ] },
  D10h: {
    name: 'Firefighters’ elevator (premium, high building)',
    components: [
      { id: 'item', name: 'Firefighters’ elevator: rated door interlocks and controls, on one elevator', unit: 'no.', factor: 1, trade: 'elevators' },
    ],
  },
  G30: {
    name: 'Site servicing connections (water, sanitary, storm), by the scale they serve',
    components: [
      { id: 'base',  name: 'Water, sanitary and storm connections', unit: 'no.', factor: (p, q) => (!mxService(p, q) ? 1 : 0), trade: 'site-services' },
      { id: 'large', name: 'Larger water and sewer services (many units)', unit: 'no.', factor: (p, q) => (largeService(p, q) ? 1 : 0), trade: 'site-services' },
      { id: 'tankpoured', name: 'Stormwater tank poured in the building, per m³ it holds', unit: 'm3', factor: stormTank('poured'), trade: 'site-services' },
      { id: 'tankburied', name: 'Stormwater tank buried on the site (precast or chambers), per m³ it holds', unit: 'm3', factor: stormTank('buried'), trade: 'site-services' },
      { id: 'tankgear', name: 'Stormwater tank controls, pump, hatches and pipes', unit: 'no.', factor: stormTank('gear'), trade: 'site-services' },
      { id: 'part9', name: 'Water and sewer connections, multiplex (City fees and private side)', unit: 'no.', factor: (p, q) => (mxService(p, q) ? 1 : 0), trade: 'site-services' },
      { id: 'fire', name: 'Fire line for a sprinkler system, multiplex (a larger water service)', unit: 'no.', factor: (p, q) => (mxService(p, q) && q.serviceSprinklered ? 1 : 0), trade: 'site-services' },
    ],
  },
  G40: {
    name: 'Incoming electrical service and transformer, by the scale it serves (site services)',
    components: [
      { id: 'base',  name: 'Electrical service and metering', unit: 'no.', factor: (p, q) => (!mxService(p, q) ? 1 : 0), trade: 'site-services' },
      { id: 'transformer', name: 'Transformer or vault (by estimated load)', unit: 'no.', factor: (p, q) => (transformer(p, q) ? 1 : 0), trade: 'site-services' },
      { id: 'part9', name: 'Electrical service, multiplex (standard 400 A underground, Toronto Hydro and private side)', unit: 'no.',
        factor: (p, q) => (mxService(p, q) && !(p.services && p.services.hydroUpgrade) ? 1 : 0), trade: 'site-services' },
      { id: 'part9up', name: 'Electrical service, multiplex, with a Toronto Hydro upgrade (transformer or line extension)', unit: 'no.',
        factor: (p, q) => (mxService(p, q) && p.services && p.services.hydroUpgrade ? 1 : 0), trade: 'site-services' },
    ],
  },
  D50: {
    name: 'Electrical, residential (per unit)',
    components: [
      { id: 'panel',   name: 'Unit panel, meter base, intercom and data rough-in', unit: 'suite', factor: homeSet, trade: 'electrical' },
      { id: 'wiring',  name: 'Unit wiring and devices (by unit area)', unit: 'm2', factor: per('suiteArea'), trade: 'electrical' },
      { id: 'feeder',  name: 'Unit feeders from the electrical room (each floor’s units × its height + a horizontal run)', unit: 'm', factor: per('suiteFeederLength'), trade: 'electrical' },
      { id: 'switchboard', name: 'Main switchboard and meter centres (by the service size in amps)', unit: 'A', factor: (p, q) => (q.servicedBuildings ? per('ownServiceAmps')(p, q) : 0), trade: 'electrical' },
      { id: 'alarmpanel', name: 'Fire alarm panel and annunciator (once a building)', unit: 'no.', factor: per('servicedBuildings'), trade: 'electrical' },
      { id: 'alarm',   name: 'Fire alarm devices: in units, corridors, and a pull station at each stair', unit: 'no.', factor: per('alarmDevices'), trade: 'electrical' },
      { id: 'common',  name: 'Common area power, lighting, emergency lighting and exit signs (by the area that is not a unit)', unit: 'm2', factor: per('nonSuiteArea'), trade: 'electrical' },
      { id: 'emergency', name: 'Emergency power distribution per unit floor (high building)', unit: 'floor', factor: (p, q) => (q.highBuildings ? per('suiteFloors')(p, q) : 0), trade: 'electrical' },
      { id: 'part9', name: 'Electrical per unit, Part 9 multiplex (unit panel, wiring, devices, share of the service)', unit: 'suite', factor: (p, q) => (q.obcPart === 9 ? 1 : 0), trade: 'electrical' },
    ],
  },
  C3020w: {
    name: 'Unit flooring outside the tiled rooms, by finish',
    components: [
      { id: 'resilient',  name: 'Vinyl plank or laminate, with underlay', unit: 'm2', factor: 1, when: { 'finishes.suiteFloor': 'resilient' },  trade: 'flooring-resilient' },
      { id: 'engineered', name: 'Engineered hardwood',                    unit: 'm2', factor: 1, when: { 'finishes.suiteFloor': 'engineered' }, trade: 'flooring-wood' },
      { id: 'hardwood',   name: 'Solid hardwood',                         unit: 'm2', factor: 1, when: { 'finishes.suiteFloor': 'hardwood' },   trade: 'flooring-wood' },
    ],
  },
  C30f: {
    name: 'Unit finish carpentry, per unit',
    components: [
      { id: 'base', name: 'Baseboards (allowance per unit)',                 unit: 'suite', factor: 1, trade: 'finish-carpentry' },
      { id: 'trim', name: 'Trim and finish carpentry (allowance per unit)', unit: 'suite', factor: 1, trade: 'finish-carpentry' },
      { id: 'bulkheads', name: 'Bulkheads in units (allowance per unit)', unit: 'suite', factor: 1, when: CONCRETE_SOFFIT, trade: 'drywall' },
    ],
  },
  C3030p: {
    name: 'Ceilings: unit ceiling finish (concrete soffits) and paint',
    components: [
      { id: 'suites', name: 'Unit ceilings: smooth finish and suspended drywall, painted', unit: 'm2',
        factor: (p, q) => (q && q.ceilingPaintArea > 0 ? Math.min(1, q.suiteFloorArea / q.ceilingPaintArea) : 0),
        when: CONCRETE_SOFFIT, trade: 'drywall' },
      { id: 'paint', name: 'Ceiling paint (where not otherwise finished)', unit: 'm2',
        factor: (p, q) => (!CONCRETE_SOFFIT['structure.familyAs'].includes(p.structure.familyAs) ? 1
          : q && q.ceilingPaintArea > 0 ? 1 - Math.min(1, q.suiteFloorArea / q.ceilingPaintArea) : 1),
        trade: 'painting' },
    ],
  },
  C30a: {
    name: 'Washroom accessories and mirror, per washroom',
    components: [
      { id: 'accessories', name: 'Washroom accessories (towel bars, paper holder, hooks)', unit: 'no.', factor: 1, trade: 'accessories' },
      { id: 'mirror',      name: 'Vanity mirror',                                         unit: 'no.', factor: 1, trade: 'accessories' },
    ],
  },
  D1090s: { name: 'Parking stackers, platforms that rise and drop, per space',
    components: [{ id: 'item', name: 'Stacker platforms, posts, hydraulics and controls, installed', unit: 'space', factor: 1, trade: 'parking-equipment' }] },
  D1090p: { name: 'Parking stackers, semi-automated, per space',
    components: [{ id: 'item', name: 'Lift-and-slide platforms, frame, gates, drives and controls, installed', unit: 'space', factor: 1, trade: 'parking-equipment' }] },
  D1090c: { name: 'Car elevator',
    components: [{ id: 'item', name: 'Car elevator, two levels, installed', unit: 'no.', factor: 1, trade: 'parking-equipment' }] },
  B3010gr: { name: 'Green roof, over the roof',
    components: [{ id: 'item', name: 'Root barrier, drainage mat, soil and planting, with the first upkeep', unit: 'm2', factor: 1, trade: 'roofing' }] },
  B3010sc: { name: 'Screens on the roof',
    components: [{ id: 'item', name: 'Steel posts, curbs and panels', unit: 'm2', factor: 1, trade: 'misc-metals' }] },
  B1010ob: { name: 'Beams over open ground, per m² held',
    components: [{ id: 'item', name: 'Steel beams and connections, fire-rated', unit: 'm2', factor: 1, trade: 'structural-steel' }] },
  B2020cr: { name: 'Crown, curtain wall', components: [{ id: 'item', name: 'Curtain wall carried past the roof', unit: 'm2', factor: 1, trade: 'curtain-wall' }] },
  B2010fr: { name: 'Masonry frames before the balconies', components: [{ id: 'item', name: 'Brick piers and bands on a steel frame, clad all round', unit: 'm2', factor: 1, trade: 'masonry' }] },
  B2010fn: { name: 'Metal fins', components: [{ id: 'item', name: 'Aluminium fins and their brackets', unit: 'm', factor: 1, trade: 'cladding' }] },
  B3010cv: { name: 'Crown, louvres', components: [{ id: 'item', name: 'Louvres or panels and their rails', unit: 'm2', factor: 1, trade: 'misc-metals' }] },
  B1010cs: { name: 'Crown, steel frame', components: [{ id: 'item', name: 'Steel posts, rails, braces and base plates', unit: 'kg', factor: 1, trade: 'structural-steel' }] },
  B1010cc: {
    name: 'Crown, concrete walls',
    components: [
      { id: 'form',    name: 'Crown wall formwork (both faces)', unit: 'm2', factor: 2, trade: 'formwork' },
      ...rebarPair('Crown wall reinforcing steel', (p, q) => rebarFactor(p, q, q.crownWallArea ? q.crownWallConcrete / q.crownWallArea : 0)),
      { id: 'supply',  name: 'Ready-mix concrete, delivered', unit: 'm3', factor: (p, q) => (q.crownWallArea ? q.crownWallConcrete / q.crownWallArea : 0), trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                unit: 'm3', factor: (p, q) => (q.crownWallArea ? q.crownWallConcrete / q.crownWallArea : 0), trade: 'concrete-place' },
    ],
  },
  B1010bp: { name: 'Bridge, columns', components: bridgeConcrete('Column', 'bridgeColumnForm', 'bridgeColumnForm', 'bridgeColumnConcrete') },
  B1010br: { name: 'Bridge, floor', components: [...bridgeConcrete('Floor and beam', 'bridgeArea', 'bridgeFloorForm', 'bridgeFloorConcrete'), { id: 'finish', name: 'Finish slab', unit: 'm2', factor: 1, trade: 'concrete-finish' }] },
  B1020br: { name: 'Bridge, roof slab', components: [...bridgeConcrete('Roof and beam', 'bridgeArea', 'bridgeRoofForm', 'bridgeRoofConcrete'), { id: 'finish', name: 'Finish slab', unit: 'm2', factor: 1, trade: 'concrete-finish' }] },
  B2010br: { name: 'Bridge, solid walls', components: [
    { id: 'studs', name: 'Exterior steel stud framing', unit: 'm2', factor: 1, trade: 'framing-exterior' }, { id: 'sheathing', name: 'Exterior sheathing board (gypsum)', unit: 'm2', factor: 1, trade: 'framing-exterior' },
    { id: 'avb', name: 'Air / vapour barrier membrane', unit: 'm2', factor: 1, trade: 'air-barrier' }, { id: 'extins', name: 'Exterior insulation, 75 mm mineral wool', unit: 'm2', factor: 1, trade: 'insulation-exterior' },
    { id: 'batt', name: 'Stud cavity insulation', unit: 'm2', factor: 1, trade: 'insulation-interior' }, { id: 'gwb', name: 'Interior drywall', unit: 'm2', factor: 1, trade: 'drywall' }, { id: 'paint', name: 'Paint (interior face)', unit: 'm2', factor: 1, trade: 'painting' }] },
  B2010bb: { name: 'Bridge, floor edge', components: [
    { id: 'avb', name: 'Air / vapour barrier membrane', unit: 'm2', factor: 1, trade: 'air-barrier' }, { id: 'extins', name: 'Exterior insulation, 75 mm mineral wool', unit: 'm2', factor: 1, trade: 'insulation-exterior' }] },
  B2010bk: { name: 'Bridge, cladding', components: [
    { id: 'cladbrick', name: 'Brick veneer and ties', unit: 'm2', factor: bridgeClad('brick'), trade: 'masonry' }, { id: 'cladstone', name: 'Stone veneer and ties', unit: 'm2', factor: bridgeClad('stone'), trade: 'masonry' },
    { id: 'angles', name: 'Relieving angles for brick or stone', unit: 'm', factor: bridgeOver('bridgeAngles', 'bridgeCladArea'), trade: 'misc-metals' }, { id: 'cladprecast', name: 'Architectural precast panels', unit: 'm2', factor: bridgeClad('precast'), trade: 'precast' },
    { id: 'cladporc', name: 'Porcelain panel and sub-framing', unit: 'm2', factor: bridgeClad('porcelain'), trade: 'cladding' }, { id: 'cladmetal', name: 'Metal panel and sub-framing', unit: 'm2', factor: bridgeClad('metalPanel'), trade: 'cladding' },
    { id: 'cladsiding', name: 'Metal siding and sub-framing', unit: 'm2', factor: bridgeClad('metalSiding'), trade: 'cladding' }, { id: 'cladfc', name: 'Fibre cement panel and sub-framing', unit: 'm2', factor: bridgeClad('fibreCement'), trade: 'cladding' }] },
  B2010bs: { name: 'Bridge, spandrel', components: [
    { id: 'panelww', name: 'Spandrel panel (window wall)', unit: 'm2', factor: 1, when: { 'glazing.system': ['windowWall', 'punched'] }, trade: 'windows' }, { id: 'panelcw', name: 'Spandrel panel (curtain wall)', unit: 'm2', factor: 1, when: { 'glazing.system': 'curtainWall' }, trade: 'curtain-wall' },
    { id: 'studs', name: 'Spandrel backup: steel studs', unit: 'm2', factor: 1, trade: 'framing-exterior' }, { id: 'insul', name: 'Spandrel insulation', unit: 'm2', factor: 1, trade: 'insulation-spandrel' },
    { id: 'gwb', name: 'Interior drywall', unit: 'm2', factor: 1, trade: 'drywall' }, { id: 'paint', name: 'Paint (interior face)', unit: 'm2', factor: 1, trade: 'painting' }] },
  B2010bj: { name: 'Bridge, movement joints', components: [{ id: 'item', name: 'Movement joint all round one end: floor plate, wall and roof covers, seals', unit: 'no.', factor: 1, trade: 'firestopping' }] },
  B2012br: { name: 'Bridge, parapets', components: [
    { id: 'framing', name: 'Parapet framing and sheathing', unit: 'm2', factor: bridgeOver('bridgeParapetArea', 'bridgeParapetLength'), trade: 'framing-exterior' }, { id: 'upstand', name: 'Membrane upstand and cap flashing', unit: 'm', factor: 1, trade: 'roofing' }] },
  B2016br: { name: 'Bridge, soffit', components: [
    { id: 'framing', name: 'Soffit framing and sheathing', unit: 'm2', factor: 1, trade: 'framing-exterior' }, { id: 'ins', name: 'Soffit insulation', unit: 'm2', factor: 1, trade: 'insulation-exterior' }, { id: 'finish', name: 'Soffit finish panel', unit: 'm2', factor: 1, trade: 'cladding' }] },
  B2020br: { name: 'Bridge, glass', components: [
    { id: 'windowwall', name: 'Window wall (aluminium, floor to floor)', unit: 'm2', factor: 1, when: { 'glazing.system': ['windowWall', 'punched'] }, trade: 'windows' }, { id: 'curtainwall', name: 'Curtain wall', unit: 'm2', factor: 1, when: { 'glazing.system': 'curtainWall' }, trade: 'curtain-wall' }] },
  B3010br: { name: 'Bridge, roofing', components: [
    { id: 'vb', name: 'Vapour retarder', unit: 'm2', factor: 1, trade: 'roofing' }, { id: 'ins', name: 'Roof insulation (incl. tapered)', unit: 'm2', factor: 1, trade: 'roofing' }, { id: 'membrane', name: 'Roof membrane', unit: 'm2', factor: 1, trade: 'roofing' }] },
  C1020br: { name: 'Bridge, doors', components: [
    { id: 'item', name: 'Rated door, frame and hardware', unit: 'no.', factor: 1, trade: 'doors' }, { id: 'holdopen', name: 'Magnetic hold-open on the fire alarm, and smoke seals', unit: 'no.', factor: 0.5, trade: 'doors' }, { id: 'paint', name: 'Paint to doors & frames', unit: 'no.', factor: 1, trade: 'painting' }] },
  C3020br: { name: 'Bridge, carpet', components: [{ id: 'item', name: 'Carpet', unit: 'm2', factor: 1, trade: 'flooring-carpet' }] },
  C3030br: { name: 'Bridge, ceiling', components: [{ id: 'item', name: 'Drywall ceiling, hung', unit: 'm2', factor: 1, trade: 'drywall' }, { id: 'paint', name: 'Paint to the ceiling', unit: 'm2', factor: 1, trade: 'painting' }] },
  D30br: { name: 'Bridge, heating and air', components: [{ id: 'item', name: 'Heating and supply air, as a corridor', unit: 'm2', factor: 1, trade: 'hvac' }] },
  D40br: { name: 'Bridge, sprinklers', components: [{ id: 'item', name: 'Sprinkler heads and branch piping', unit: 'm2', factor: 1, trade: 'fire-protection' }] },
  D50br: { name: 'Bridge, power and lighting', components: [{ id: 'item', name: 'Power, lighting, emergency lighting and exit signs', unit: 'm2', factor: 1, trade: 'electrical' }] },
  B1010bm: {
    name: 'Concrete beams',
    components: [
      { id: 'form',    name: 'Beam formwork', unit: 'm2', factor: 1, trade: 'formwork' },
      ...rebarPair('Beam reinforcing steel', (p, q) => rebarFactor(p, q, q.beamForms ? q.beamConcrete / q.beamForms : 0)),
      { id: 'supply',  name: 'Ready-mix concrete, delivered', unit: 'm3', factor: (p, q) => (q.beamForms ? q.beamConcrete / q.beamForms : 0), trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                unit: 'm3', factor: (p, q) => (q.beamForms ? q.beamConcrete / q.beamForms : 0), trade: 'concrete-place' },
    ],
  },
  B1010cw: {
    name: 'Railway crash wall',
    components: [
      { id: 'form',    name: 'Crash wall formwork (both faces, above the basement)', unit: 'm2', factor: (p, q) => (q.crashWallArea ? q.crashWallForms / q.crashWallArea : 0), trade: 'formwork' },
      ...rebarPair('Crash wall reinforcing steel', (p, q) => rebarFactor(p, q, q.crashWallArea ? q.crashWallConcrete / q.crashWallArea : 0)),
      { id: 'supply',  name: 'Ready-mix concrete, delivered', unit: 'm3', factor: (p, q) => (q.crashWallArea ? q.crashWallConcrete / q.crashWallArea : 0), trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                unit: 'm3', factor: (p, q) => (q.crashWallArea ? q.crashWallConcrete / q.crashWallArea : 0), trade: 'concrete-place' },
    ],
  },
  B1010sd: {
    name: 'Water tank that steadies the tower (sloshing damper)',
    components: [
      { id: 'form',    name: 'Tank formwork (walls, both faces, and the slab between chambers)', unit: 'm2', factor: 1.35, trade: 'formwork' },
      ...rebarPair('Tank reinforcing steel', (p, q) => rebarFactor(p, q, tankConcrete(p, q))),
      { id: 'supply',  name: 'Ready-mix concrete, delivered', unit: 'm3', factor: tankConcrete, trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                unit: 'm3', factor: tankConcrete, trade: 'concrete-place' },
      { id: 'lining',  name: 'Waterproof lining inside',      unit: 'm2', factor: 0.85, trade: 'waterproofing' },
      { id: 'screens', name: 'Steel screens, hatches, fill, drain and level gauge', unit: 'm3', factor: 1, trade: 'misc-metals' },
    ],
  },
  D10x: { name: 'Escalator, per flight',
    components: [{ id: 'item', name: 'Escalator, one flight, supplied and installed', unit: 'no.', factor: 1, trade: 'elevators' }] },
  D10p: { name: 'Platform lift',
    components: [{ id: 'item', name: 'Vertical platform lift, with its pit and enclosure', unit: 'no.', factor: 1, trade: 'elevators' }] },
  D10e: { name: 'Elevators apart from the main ones, per stop',
    components: [{ id: 'item', name: 'Elevator, per stop', unit: 'stop', factor: 1, trade: 'elevators' }] },
  D50pv: { name: 'Solar panels',
    components: [{ id: 'item', name: 'Panels, ballasted racks, inverters and wiring', unit: 'm2', factor: 1, trade: 'electrical' }] },
  E1093: { name: 'Commercial kitchen',
    components: [{ id: 'item', name: 'Cooking line, hood, coolers, dishwasher and stainless tables', unit: 'no.', factor: 1, trade: 'appliances' }] },
  F104p: { name: 'Pool',
    components: [{ id: 'item', name: 'Pool shell, lining, filters, heater and deck', unit: 'no.', factor: 1, trade: 'special' }] },
  F104s: { name: 'Small separate shed',
    components: [{ id: 'item', name: 'Slab, posts, walls or screens, roof', unit: 'm2', factor: 1, trade: 'special' }] },
  F10hm: { name: 'Old brick house moved aside and back',
    components: [{ id: 'item', name: 'Steel beams and jacks, both moves, and setting it down on the new structure', unit: 'm2', factor: 1, trade: 'heritage-support' }] },
  F10hp: { name: 'Old pitched roof that stays, per m² along the slope',
    components: [{ id: 'item', name: 'Shingles, boards and rafters repaired, insulation, drywall ceiling, gutters and access', unit: 'm2', factor: 1, trade: 'heritage-restoration' }] },
  F10hk: { name: 'Old building that stays: renewed inside and on the roof',
    components: [{ id: 'item', name: 'Roof, floors strengthened, rooms and services renewed, ready for a tenant', unit: 'm2', factor: 1, trade: 'heritage-restoration' }] },
  A2010u: { name: 'Underpinning an old wall, per m² of its length × depth',
    components: [{ id: 'item', name: 'Digging by hand in short pieces, forms, concrete, dry pack and shores', unit: 'm2', factor: 1, trade: 'heritage-support' }] },
  C1010m: { name: 'Service and storage room walls in concrete block, per m² of wall',
    components: [{ id: 'item', name: 'Concrete block, 190 mm, with lintels and ties to the slab over it', unit: 'm2', factor: 1, trade: 'masonry' }] },
  C1010fw: { name: 'Firewall inside the building, per m² of wall',
    components: [{ id: 'item', name: 'Concrete block, 190 mm, reinforced and grouted, 2 h rated, carried up through the roof', unit: 'm2', factor: 1, trade: 'masonry' }] },
  B2020bw: { name: 'Basement windows and patio doors, per m²',
    components: [{ id: 'item', name: 'Window or glazed patio door in a basement wall', unit: 'm2', factor: 1, trade: 'windows' }] },
  D20wt: { name: 'Treatment of drained groundwater before the sewer, per system',
    components: [{ id: 'item', name: 'Settling tank, filters, pumps, controls and piping', unit: 'no.', factor: 1, trade: 'plumbing' }] },
  G20eb: { name: 'Earth berm, per m³ of soil in it',
    components: [{ id: 'item', name: 'Clean soil from the dig placed, shaped and packed, topsoil and grass over it', unit: 'm3', factor: 1, trade: 'landscape' }] },
  G20rw: { name: 'Retaining walls outside, per m² of wall',
    components: [{ id: 'item', name: 'Concrete wall with its footing, digging, drainage and backfill', unit: 'm2', factor: 1, trade: 'landscape' }] },
  B3020: { name: 'Skylight, about 1.3 × 1.8 m',
    components: [{ id: 'item', name: 'Roof opening framed, skylight, flashing and finished shaft', unit: 'no.', factor: 1, trade: 'windows' }] },
  B3010dm: { name: 'Small gabled dormer, about 2.3 m wide',
    components: [{ id: 'item', name: 'Roof opened, framing, roofing, cladding, window, insulation and drywall', unit: 'no.', factor: 1, trade: 'framing-wood' }] },
  C1030l: { name: 'Storage locker, about 1.2 × 1.5 m',
    components: [{ id: 'item', name: 'Wire mesh locker with its door and hasp, set in place', unit: 'no.', factor: 1, trade: 'accessories' }] },
  B2030b: { name: 'Balcony door, over the glass it stands in',
    components: [
      { id: 'item', name: 'Balcony door, home grade', unit: 'no.', factor: 1, when: { 'doors.balconyGrade': 'home' }, trade: 'windows' },
      { id: 'heavy', name: 'Balcony door, heavy use', unit: 'no.', factor: 1, when: { 'doors.balconyGrade': 'heavy' }, trade: 'windows' },
    ] },
  B2030t: { name: 'Terrace door of a home, over the glass it stands in',
    components: [
      { id: 'item', name: 'Terrace door, home grade', unit: 'no.', factor: 1, when: { 'doors.balconyGrade': 'home' }, trade: 'windows' },
      { id: 'heavy', name: 'Terrace door, heavy use', unit: 'no.', factor: 1, when: { 'doors.balconyGrade': 'heavy' }, trade: 'windows' },
    ] },
  B2015d: { name: 'Balcony divider, 2 m high',
    components: [{ id: 'item', name: 'Aluminium frame with an opaque glass or metal panel', unit: 'no.', factor: 1, trade: 'railings' }] },
  E2010w: { name: 'Window blinds, a home',
    components: [{ id: 'item', name: 'Roller blinds for a home\'s windows, installed', unit: 'suite', factor: 1, trade: 'finishes' }] },
  C1030m: { name: 'Miscellaneous metals, an allowance by floor area',
    components: [{ id: 'item', name: 'Loose lintels, ladders, hatches, bollards, grilles, corner guards, small supports', unit: 'm2', factor: 1, trade: 'misc-metals' }] },
  C1030rh: { name: 'Rough carpentry, a home',
    components: [{ id: 'item', name: 'Blocking and backing for cabinets, grab bars, shelving, blinds and wall-hung items', unit: 'suite', factor: 1, trade: 'framing-wood' }] },
  C1030rf: { name: 'Rough carpentry, other floors',
    components: [{ id: 'item', name: 'Blocking for doors, handrails, signs and equipment, plywood backboards, small wood framing', unit: 'm2', factor: 1, trade: 'framing-wood' }] },
  B3010rc: { name: 'Rough carpentry, roof edges',
    components: [{ id: 'item', name: 'Treated wood nailers and plywood under the cap flashing', unit: 'm', factor: 1, trade: 'framing-wood' }] },
  C1030b: { name: 'Mailboxes',
    components: [{ id: 'item', name: 'Lobby mailbox and a share of the parcel lockers', unit: 'suite', factor: 1, trade: 'accessories' }] },
  C1030s: { name: 'Permanent signs',
    components: [{ id: 'item', name: 'Door numbers, floor, stair, room and parking signs, the address sign', unit: 'suite', factor: 1, trade: 'accessories' }] },
  C3020p: { name: 'Traffic coating on a suspended parking floor',
    components: [{ id: 'item', name: 'Surface prep, waterproof urethane coating and wearing course', unit: 'm2', factor: 1, trade: 'waterproofing' }] },
  C3020m: { name: 'Parking lines',
    components: [{ id: 'item', name: 'Lines, stall numbers and arrows', unit: 'stall', factor: 1, trade: 'painting' }] },
  G20ww: { name: 'Window well',
    components: [{ id: 'item', name: 'Well, gravel, drain and cover', unit: 'no.', factor: 1, trade: 'landscape' }] },
  G20pg: { name: 'Playground',
    components: [{ id: 'item', name: 'Play equipment, soft surface and edging, over the paving', unit: 'm2', factor: 1, trade: 'landscape' }] },
  G20pc: { name: 'Outdoor sport court',
    components: [{ id: 'item', name: 'Sport surface, lines, hoops and court fence, over the paving', unit: 'm2', factor: 1, trade: 'landscape' }] },
  G20rp: { name: 'Ramp outside',
    components: [{ id: 'item', name: 'Concrete ramp on grade, curbs, drain and handrails', unit: 'm2', factor: 1, trade: 'landscape' }] },
  D1095e: {
    name: 'Chute controls, per chute; compactor, bins and sorter, per garbage room',
    components: [
      { id: 'controls',  name: 'Chute controls and interlocks',  unit: 'no.', factor: 1, trade: 'waste-chute' },
      { id: 'equipment', name: 'Compactor, bins and sorter',     unit: 'no.', factor: (p, q) => (q && q.chutes > 0 ? q.chuteEquipmentSets / q.chutes : 0), trade: 'waste-chute' },
    ],
  },
  C20r: {
    name: 'Exit stair railings: wall rail and balustrade, along the flights',
    components: [
      { id: 'wall',       name: 'Steel wall railing, exit stairs',                  unit: 'm', factor: 1, trade: 'railings' },
      { id: 'balustrade', name: 'Steel floor-mounted balustrade and railing, exit stairs', unit: 'm', factor: 1, trade: 'railings' },
    ],
  },
  B2015: {
    name: 'Balcony guards: aluminium framed, tempered heat-soaked glass',
    components: [
      { id: 'slab', name: 'Slab-mounted aluminium / glass balcony railing',      unit: 'm', factor: guardShare('balconyGuardSlabLength'), trade: 'railings' },
      { id: 'edge', name: 'Slab-edge-mounted aluminium / glass balcony railing', unit: 'm', factor: guardShare('balconyGuardEdgeLength'), trade: 'railings' },
      { id: 'juliette', name: 'Juliette balcony railing, across the door opening', unit: 'm', factor: guardShare('julietteGuardLength'), trade: 'railings' },
    ],
  },
  E1095: {
    name: 'Unit kitchen: cabinets and countertops (appliances are their own line)',
    components: [
      { id: 'cabinets', name: 'Kitchen cabinets',    unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'standard' }, trade: 'cabinets' },
      { id: 'cabinetsbasic', name: 'Kitchen cabinets, basic',    unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'basic' }, trade: 'cabinets' },
      { id: 'cabinetshigh', name: 'Kitchen cabinets, high-end',    unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'high' }, trade: 'cabinets' },
      { id: 'counters', name: 'Kitchen countertops', unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'standard' }, trade: 'countertops' },
      { id: 'countersbasic', name: 'Kitchen countertops, basic', unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'basic' }, trade: 'countertops' },
      { id: 'countershigh', name: 'Kitchen countertops, high-end', unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'high' }, trade: 'countertops' },
    ],
  },
  E1094k: {
    name: 'Kitchen appliances, a set',
    components: [
      { id: 'item', name: 'Fridge, range, hood or microwave, dishwasher', unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'standard' }, trade: 'appliances' },
      { id: 'basic', name: 'Appliance set, basic', unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'basic' }, trade: 'appliances' },
      { id: 'high', name: 'Appliance set, high-end', unit: 'no.', factor: 1, when: { 'finishes.kitchens': 'high' }, trade: 'appliances' },
    ],
  },
  E1095k: {
    name: 'Unit kitchenette: cabinets and countertops, by the metre',
    components: [
      { id: 'cabinets', name: 'Kitchenette cabinets',    unit: 'm', factor: 1, trade: 'cabinets' },
      { id: 'counters', name: 'Kitchenette countertops', unit: 'm', factor: 1, trade: 'countertops' },
    ],
  },
  E1095a: {
    name: 'Shared kitchen: cabinets and countertops, by the metre',
    components: [
      { id: 'cabinets', name: 'Shared kitchen cabinets',    unit: 'm', factor: 1, trade: 'cabinets' },
      { id: 'counters', name: 'Shared kitchen countertops', unit: 'm', factor: 1, trade: 'countertops' },
    ],
  },
  E1094c: {
    name: 'Kitchenette appliances: no dishwasher',
    components: [
      { id: 'cold', name: 'Kitchenette fridge and microwave', unit: 'no.', factor: 1, trade: 'appliances' },
      { id: 'cook', name: 'Two-burner cooktop and hood',      unit: 'no.', factor: (p, q) => (q.kitchenettes ? q.kitchenetteCooktops / q.kitchenettes : 0), trade: 'appliances' },
    ],
  },
  C1020: {
    name: 'In-unit doors: supply and install',
    components: [
      { id: 'supply',  name: 'In-unit door supply: door, frame and hardware', unit: 'no.', factor: 1, trade: 'doors' },
      { id: 'install', name: 'In-unit door install, trim included',           unit: 'no.', factor: 1, trade: 'doors' },
    ],
  },
  E1095v: {
    name: 'Washroom vanity: cabinet and top (fixtures are under plumbing)',
    components: [
      { id: 'cabinet', name: 'Vanity cabinet', unit: 'no.', factor: 1, trade: 'cabinets' },
      { id: 'top',     name: 'Vanity top',     unit: 'no.', factor: 1, trade: 'countertops' },
    ],
  },
  C1010: {
    name: 'Steel stud partition, drywall both faces',
    components: [
      { id: 'studs',     name: 'Interior steel studs',               unit: 'm2', factor: 1, trade: 'framing-interior' },
      { id: 'gwb',       name: 'Drywall (both faces)',               unit: 'm2', factor: 2, trade: 'drywall' },
      { id: 'batt',      name: 'Acoustic batt',                      unit: 'm2', factor: 1, trade: 'insulation-interior' },
      { id: 'paint',     name: 'Paint (both faces)',                 unit: 'm2', factor: 2, trade: 'painting' },
    ],
  },
  C1010o: {
    name: 'Partitions not measured individually',
    components: [
      { id: 'item',      name: 'Other partitions (not measured individually)', unit: 'm2',
        factor: (p) => (p.partitions.overallRatio == null ? null : 1), trade: 'drywall' },
    ],
  },
  B1010: concreteSlab('Suspended concrete slab', (p, q) => (q && q.concreteFloorArea ? q.concreteFloorVolume / q.concreteFloorArea : p.structure.slabThickness), 'floorSlabEdgeArea', 'concreteFloorArea'),
  B1010x: {
    name: 'Transfer zone in the slab at grade (extra depth)',
    components: [
      ...rebarPair('Transfer reinforcing steel', (p, q) => rebarFactor(p, q, p.structure.transferThickness - p.structure.gradeSlabThickness)),
      { id: 'supply', name: 'Ready-mix concrete, delivered', unit: 'm3', factor: (p) => p.structure.transferThickness - p.structure.gradeSlabThickness, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete',                unit: 'm3', factor: (p) => p.structure.transferThickness - p.structure.gradeSlabThickness, trade: 'concrete-place' },
    ],
  },
  B1010xw: {
    name: 'Transfers under bearing walls above grade: deeper floor and beams',
    components: [
      ...rebarPair('Transfer reinforcing steel', (p, q) => rebarFactor(p, q, 1)),
      { id: 'supply', name: 'Ready-mix concrete, delivered', unit: 'm3', factor: 1, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete',                unit: 'm3', factor: 1, trade: 'concrete-place' },
      { id: 'form',   name: 'Beam formwork',                 unit: 'm2', factor: (p, q) => (q.wallTransferConcrete ? q.wallTransferForms / q.wallTransferConcrete : 0), trade: 'formwork' },
    ],
  },
  B1020: concreteSlab('Concrete roof slab', (p) => p.structure.slabThickness, 'roofSlabEdgeArea', 'concreteRoofArea'),
  B1020d: (() => {
    const slab = concreteSlab('', (p) => p.structure.gradeSlabThickness);
    return {
      name: 'Deck over the basement: structural slab, hot-applied waterproofing, drainage',
      components: [
        ...slab.components,
        { id: 'membrane', name: 'Hot-applied rubberized asphalt membrane with protection board', unit: 'm2', factor: 1, trade: 'waterproofing' },
        { id: 'drain',    name: 'Drainage composite to deck drains',  unit: 'm2', factor: 1, trade: 'waterproofing' },
      ],
    };
  })(),
  B1013: concreteSlab('Balcony slab', (p) => p.structure.slabThickness, 'balconyEdgeArea', 'balconyArea'),
  B1013o: { name: 'Terrace on its own slab', components: [...concreteSlab('', (p) => p.structure.slabThickness).components,
    { id: 'membrane', name: 'Waterproofing membrane', unit: 'm2', factor: 1, trade: 'roofing' }, { id: 'pavers', name: 'Pavers on pedestals', unit: 'm2', factor: 1, trade: 'pavers' },
    { id: 'soffit', name: 'Soffit finish (paint or panel)', unit: 'm2', factor: 1, trade: 'cladding' }] },
  A40: {
    name: 'Slab on grade',
    components: [
      ...rebarPair('Reinforcing / mesh', (p, q) => rebarFactor(p, q, p.structure.slabOnGradeThickness)),
      { id: 'supply',  name: 'Ready-mix concrete, delivered',     unit: 'm3', factor: (p) => p.structure.slabOnGradeThickness, trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                    unit: 'm3', factor: (p) => p.structure.slabOnGradeThickness, trade: 'concrete-place' },
      { id: 'finish',  name: 'Finish slab',                       unit: 'm2', factor: 1, trade: 'concrete-finish' },
    ],
  },
  A20: {
    name: 'Cast-in-place basement wall',
    components: [
      { id: 'form',    name: 'Wall formwork (both faces)',        unit: 'm2', factor: 2, trade: 'formwork' },
      ...rebarPair('Reinforcing steel', (p, q) => rebarFactor(p, q, basementWall(p, q))),
      { id: 'supply',  name: 'Ready-mix concrete, delivered',     unit: 'm3', factor: basementWall, trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                    unit: 'm3', factor: basementWall, trade: 'concrete-place' },
    ],
  },
  A20g: {
    name: 'Cast-in-place garage ramp walls and walls between stalls',
    components: [
      { id: 'form',    name: 'Ramp wall formwork (both faces)',   unit: 'm2', factor: 2, trade: 'formwork' },
      ...rebarPair('Ramp wall reinforcing steel', (p, q) => rebarFactor(p, q, (p.structure.shearWallThicknessAs || p.structure.shearWallThickness))),
      { id: 'supply',  name: 'Ready-mix concrete, delivered',     unit: 'm3', factor: (p) => (p.structure.shearWallThicknessAs || p.structure.shearWallThickness), trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                    unit: 'm3', factor: (p) => (p.structure.shearWallThicknessAs || p.structure.shearWallThickness), trade: 'concrete-place' },
    ],
  },
  A20c: {
    name: 'Cast-in-place basement columns',
    components: [
      { id: 'form',   name: 'Column formwork',              unit: 'm2', factor: (p) => 4 / (p.structure.columnSizeAs || p.structure.columnSize), trade: 'formwork' },
      ...rebarPair('Reinforcing steel', (p, q) => rebarFactor(p, q, 1)),
      { id: 'supply', name: 'Ready-mix concrete, delivered', unit: 'm3', factor: 1, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete',               unit: 'm3', factor: 1, trade: 'concrete-place' },
    ],
  },
  B1010k: {
    name: 'Cast-in-place columns above grade',
    components: [
      { id: 'form',   name: 'Column formwork',              unit: 'm2', factor: (p, q) => (q.aboveColumnConcrete ? q.aboveColumnFormwork / q.aboveColumnConcrete : 4 / p.structure.aboveColumnSize), trade: 'formwork' },
      ...rebarPair('Reinforcing steel', (p, q) => rebarFactor(p, q, 1)),
      { id: 'supply', name: 'Ready-mix concrete, delivered', unit: 'm3', factor: 1, trade: 'concrete-supply' },
      { id: 'place',  name: 'Place concrete',               unit: 'm3', factor: 1, trade: 'concrete-place' },
    ],
  },
  A10: {
    name: 'Strip footings, pads, frost walls and stub columns (from the column grid)',
    components: [
      { id: 'form',    name: 'Foundation formwork',               unit: 'm2', factor: (p, q) => (q.foundationConcrete ? q.foundationFormwork / q.foundationConcrete : 0), trade: 'formwork' },
      ...rebarPair('Reinforcing steel', (p, q) => rebarFactor(p, q, 1)),
      { id: 'supply',  name: 'Ready-mix concrete, delivered',     unit: 'm3', factor: 1, trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                    unit: 'm3', factor: 1, trade: 'concrete-place' },
    ],
  },
};

function rebarPair(name, factor, extra = {}) {
  return [
    { id: 'rebar',      name: name + ', supply',  unit: 'kg', factor, trade: 'rebar', per: 'supply', ...extra },
    { id: 'rebarplace', name: name + ', placing', unit: 'kg', factor, trade: 'rebar-place', per: 'supply', ...extra },
  ];
}
const REBAR_HEIGHT = [[10, 1], [15.5, 1.15], [25.5, 1.3], [35.5, 1.4], [45.5, 1.5], [55.5, 1.6], [65.5, 1.7], [75.5, 1.8]];
function rebarByHeight(n) {
  const i = REBAR_HEIGHT.findIndex(([at]) => n <= at);
  if (i < 0) return REBAR_HEIGHT[REBAR_HEIGHT.length - 1][1];
  if (i === 0) return REBAR_HEIGHT[0][1];
  const [a, x] = REBAR_HEIGHT[i - 1], [b, y] = REBAR_HEIGHT[i];
  return x + (y - x) * (n - a) / (b - a);
}
function bothFaces(p, q) { const a = (q && q.partyWallArea) || 0; return a > 0 ? 1 + ((q.partyWallPairedArea || 0) / a) : 1; }
function studStairShare(p, q) {
  return p.structure && p.structure.stairWalls === 'stud' && q.coreWallArea ? q.stairWallArea / q.coreWallArea : 0;
}
function tankConcrete(p, q) { return q && q.sloshTankVolume ? q.sloshTankConcrete / q.sloshTankVolume : 0; }
function basementWall(p, q) { return p.structure.basementWallThickness + (q.basementWallArea > 0 ? (q.deepWallConcrete || 0) / q.basementWallArea : 0); }
function rebarFactor(p, q, thickness) {
  if (p.structure.rebarDensity == null) return null;
  const up = p.structure.rebarByHeight === false ? 1 : rebarByHeight(q.storeysAbove || 0);
  return thickness * p.structure.rebarDensity * up;
}
function concreteSlab(name, thickness, edgeKey, areaKey) {
  return {
    name,
    components: [
      { id: 'form',    name: 'Slab formwork (soffit, installed and stripped)', unit: 'm2', factor: 1, trade: 'formwork' },
      ...(edgeKey ? [{ id: 'edge', name: 'Slab edge formwork (edge length × slab thickness)', unit: 'm2',
        factor: (p, q) => (q[areaKey] ? q[edgeKey] / q[areaKey] : 0), trade: 'formwork' }] : []),
      ...rebarPair('Reinforcing steel', (p, q) => rebarFactor(p, q, thickness(p, q))),
      { id: 'supply',  name: 'Ready-mix concrete, delivered',     unit: 'm3', factor: (p, q) => thickness(p, q), trade: 'concrete-supply' },
      { id: 'place',   name: 'Place concrete',                    unit: 'm3', factor: (p, q) => thickness(p, q), trade: 'concrete-place' },
      { id: 'finish',  name: 'Finish slab',                       unit: 'm2', factor: 1, trade: 'concrete-finish' },
    ],
  };
}

for (const a of Object.values(ASSEMBLIES)) {
  a.components = a.components.map((c) => {
    if (c.trade !== 'formwork') return c;
    const f = c.factor;
    return { ...c, name: c.name + ' + extras', measured: f,
      factor: (p, q) => { const v = typeof f === 'function' ? f(p, q) : f; return v == null ? null : v * (1 + (p.structure.formworkExtras || 0)); } };
  });
}

if (typeof module !== 'undefined') module.exports = ASSEMBLIES;
