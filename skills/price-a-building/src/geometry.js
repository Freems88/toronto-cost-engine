
const BuiltForm = (() => {
  const SUITE_DATA = typeof module !== 'undefined' && typeof require === 'function'
    ? require('../data/assumptions/suite-types.js')
    : (typeof SUITE_TYPES !== 'undefined' ? SUITE_TYPES : { suiteTypes: [], doorRooms: [], suiteEntryDoors: 1, wetRoomFixtures: {} });
  const SETBACK_DATA = typeof module !== 'undefined' && typeof require === 'function'
    ? require('../data/regions/toronto-setbacks.js')
    : (typeof SETBACKS_TORONTO !== 'undefined' ? SETBACKS_TORONTO : null);
  const GUIDE_DATA = typeof module !== 'undefined' && typeof require === 'function'
    ? require('../data/regions/toronto-guidelines.js')
    : (typeof GUIDELINES_TORONTO !== 'undefined' ? GUIDELINES_TORONTO : null);
  const OPENINGS_DATA = typeof module !== 'undefined' && typeof require === 'function'
    ? require('../data/regions/ontario-spatial-separation.js')
    : (typeof OBC_OPENINGS !== 'undefined' ? OBC_OPENINGS : null);

  const DEFAULTS = {
    suites: SUITE_DATA,
    site: { frontage: 10.06, depth: 37.2 },
    setbacks: { front: 0, rear: 3.0, left: 0, right: 0 },
    building: { width: 0, depth: 0, side: 'left' },
    belowGrade: { extent: 'building', shoringOffset: 0.6, wallLength: null, rows: [] },
    siteLayer: { shared: false, onGarage: false, ownService: false, column: false, above: [], serviceClass: null },
    sides: { left: 'party', right: 'party' },
    partyShare: { left: 1, right: 1 },
    neighbourHeight: { left: null, right: null },
    shape: { type: 'rect', corner: 'rearRight', side: 'rear', width: 0, depth: 0, fromStorey: 1, placedAt: null, throughFrom: null, at: null, notches: [], taperLeft: 0, taperRight: 0, cut: 0, cutAt: 'all' },
    stepbacks: [],
    plateCap: { area: 0, podium: 0 },
    floors: { basement: 0, commercial: 0, residential: 5 },
    useMix: {
      basement: [{ use: 'parking', share: 0.8 }, { use: 'mechanical' }],
      commercial: [
        { use: 'residentialLobby', area: 30, frontage: 3 },
        { use: 'loading', area: 20, frontage: 0 },
        { use: 'retail' },
      ],
      residential: [{ use: 'residential' }],
      ground: [{ use: 'residentialLobby', area: 30, frontage: 3 }, { use: 'residential' }],
    },
    heights: { basement: 3.0, p1: null, p1Services: 0.6, commercial: 4.5, residential: 3.0, groundFloor: null, byFloor: {}, parapet: 1.0, groundAboveGrade: 0, soffitEdge: 0.3,
      mechTransferExtra: 0.45, mechTransferAt: '' },
    bays: {
      street: 2, rear: 0, left: 0, right: 0,
      width: 2.4, projection: 0.6, shape: 'canted',
      onCommercial: false, onGround: false, glazing: 0.6,
      toStorey: null,
    },
    balconies: {
      street: 0, rear: 0, left: 0, right: 0,
      width: 3.0, depth: 1.8, type: 'recessed', glazing: 0.7, guardHeight: 1.07,
      toStorey: null,
      julietteWidth: 1.8,
      rows: [],
    },
    porches: { streetWidth: 0, streetDepth: 0, streetAlign: 'centre', rearWidth: 0, rearDepth: 0, rearAlign: 'centre',
      stairWidth: 0.914, tread: 0.28, guardHeight: 0.9, canopy: false },
    finishes: { suiteFloor: 'resilient', kitchenTile: false, suiteWallTile: 'tub', kitchens: 'standard', roughCarpentry: 1 },
    waste: { chutes: null, roomsPerFloor: 1, roomArea: 3, roomWidth: 1.5, wainscotHeight: 1.2 },
    shared: { kitchens: 0, kitchenLength: 0, kitchenSinks: 0, washers: 0, dryers: 0, washrooms: 0 },
    glazing: { storefront: 0.8, street: 0.4, rear: 0.3, side: 0.2, windowWidth: 1.4, pattern: 'stacked', groupSize: 2, groupGap: 0.1, system: 'punched', panes: 'double', interiorArea: 0, claddedShare: 0 },
    core: { lowerStairs: [], stairs: 2, stairArea: 16, scissor: false, scissorArea: 24, elevators: 1, elevatorArea: 7, elevatorStops: 0, lowElevators: 0, lowElevatorsTo: 0, riserArea: 2, serviceArea: 0, stairRiser: 0.185, stairGoing: 0.28, popup: false },
    allowances: { circulation: 0.08, walls: 0.03, services: 0.01, halls: {} },
    partitions: { overallRatio: 1.5, parkingRatio: 0.25, garageConcreteWalls: 0.03, commercialRatio: 1.0, stairWidth: 2.6, coreWallLength: 0, checkTolerance: 0.2, homesAcross: 0, homesAcrossFrom: 2, demisingLengths: {}, serviceWalls: null, blockStoreys: 2 },
    parking: { areaPerStall: 32, ceilingInsulation: 1, pitStackers: 0, puzzleStackers: 0, carElevators: 0 },
    siteWorks: { fenceLength: null, hardscapeShare: 0.35, driveShare: 0, boulevardDepth: 3.0, boulevardMeasured: true, streetTreeSpacing: 8 },
    demolition: { area: 0 },
    extras: { greenRoof: 0, roofScreens: 0, solarPanels: 0, platformLifts: 0, escalators: 0, elevatorStops: 0, openFloorBeams: 0, openTerraces: 0, retainingWalls: 0, earthBerms: 0, waterTreatment: 0, firewalls: 0, basementGlass: 0, underpinning: 0, slidingEntrances: 0, revolvingDoors: 0, skylights: 0, dormers: 0, storageLockers: 0, balconyDividers: 0, blinds: 0, windowWells: 0,
      ramps: 0, playgrounds: 0, sportCourts: 0, canopies: 0, outbuildings: 0, commercialKitchens: 0, pools: 0, sloshTank: 0, massDamper: 0, movedHouse: 0, keptHouse: 0 },
    crashWall: { length: 0, height: 0, thickness: 0.76, side: 'rear', top: null, turn: null, apart: false },
    crown: { screens: [], steel: 40, wallThickness: 0.3, lean: null },
    bridge: { rows: [], slab: 0.2, floorBeam: { width: 0.4, depth: 0.8 }, roofBeam: { width: 0.3, depth: 0.5 }, column: 0.5, wall: 0.2 },
    heritage: { length: 0, height: 0, pieces: null, openings: 0.25, method: 'held', support: 'ballast', caissonSpacing: 4, caissonToe: 3, caissonMin: 6,
      masonry: 'brick', condition: 'typical', windows: 'replica', roofs: null },
    services: { hydroUpgrade: false, heating: 'auto', delivery: 'air', ventilation: 'erv', firePump: 'auto' },
    stormwater: { type: 'auto', volume: null },
    contracts: { prices: [] },
    geothermal: { boreholes: null, depth: 259, spacing: 5.5, metresPerM2: 0.71, plantKept: 0.1, setups: 1, utilityOwned: false },
    tgs: { birdGlass: false, treeSoil: false, coolRoof: false, lowFlow: false, wallInsulation: false, roofInsulation: false, airSealing: false },
    mobility: {
      bikeZone: 1,
      bikeRates: {
        1: { unitLong: 0.9, unitShort: 0.2, retailLong: 0.2, retailShort: 0.3, officeLong: 0.4, officeShort: 0.2 },
        2: { unitLong: 0.68, unitShort: 0.07, retailLong: 0.13, retailShort: 0.25, officeLong: 0.2, officeShort: 0.15 },
      },
      bikeRequired: true,
      nonResExemptArea: 2000, evResidentialShare: 1.0, visitorStalls: 0, eBikeShare: 0.15,
      bikeAreaSingle: 1.62, bikeAreaStacked: 0.915,
    },
    roof: { type: 'flat', pitch: 6, overhang: 0.4, ridge: 'auto', covering: 'metal', guardLength: 0 },
    terraces: { privateDepth: null },
    amenity: { outdoorPerSuite: 2.0, outdoorMin: 40, roofDeck: false },
    doors: { homeGarages: 0, homeGarageWidth: 2.7, servicePerFloor: 2, roofAccess: 1, retailRear: 1, loadingMan: 1, amenityDeck: 1,
      balconyGrade: 'home' },
    structure: {
      slabThickness: 0.20, slabOnGradeThickness: 0.15, basementWallThickness: 0.30, rebarDensity: 110, rebarByHeight: true,
      podiumSlabThickness: null,
      basementSlabThickness: 0.25, gradeSlabThickness: 0.35, transferThickness: 0.9, transferShare: 0.7,
      wallTransfers: false, wallBeamWidth: 0.6,
      formworkByElement: false,
      stairWalls: null,
      steelFrameKg: 0,
      openColumns: [],
      canopies: [],
      beams: [], beamConcrete: 0.3,
      openToBelow: {},
      coreWalls: null, coreWallThickness: 0.25, shearDemisingShare: null, shearWallThickness: 0.225,
      partyWalls: null, partyWallThickness: 0.25,
      aboveGrade: 'concrete', timberFromStorey: 2, toppingThickness: 0.075,
      plankThickness: 0.203, plankTopping: 0.05, plankSpan: 9.0, deckConcrete: 0.127, steelPerM2: 40,
      floorDepth: { concrete: 0.2, hollowcore: 0.26, icf: 0.26, steelDeck: 0.55, lightGauge: 0.3, woodFrame: 0.4, massTimber: 0.27 },
      encapsulation: null, encapsulateAbove: 6,
      timberGrid: 6.0, glulamBeamWidth: 0.265, glulamBeamDepth: 0.6, glulamColumnSize: 0.4,
      columnSize: 0.6,
      aboveColumnSize: 0.45,
      aboveColumnShare: null, columnsPerWall: 0.87,
      innerColumnShare: 1,
      shearPieceLength: 5,
      parapets: null, parapetThickness: 0.2,
      formworkExtras: 0.06,
    },
    foundation: {
      excavation: 'auto', workspace: 0.6, batter: 1.0, columnGrid: 7.5,
      stripWidth: 0.9, stripDepth: 0.4, padSize: 2.0, perimeterPadSize: 2.4, padDepth: 0.6,
      frostDepth: 1.2, frostWallThickness: 0.25, stubSize: 0.4, subbase: 0.3, backfillReuse: 0,
      spanFromGarage: 1.5,
      stepSlope: 0.7,
      foundingDepth: null,
      dugWith: [],
      bearingPressure: 300, floorLoad: 12, timberFloorLoad: 7, deckFloorLoad: 9,
      tallBearingPressure: 600, frostBearing: 150, raftAbove: 0.5,
      type: null, groundwaterDepth: null, raftThickness: 0.9,
      raftCaissons: 0, raftCaissonDiameter: 1.3, raftCaissonLength: 20,
      shaleDepth: null, shaleWeathered: 1.0, shaleBearing: 3500,
      deepFrom: 7, deepWallGrowth: 0.01, waterTaken: 5,
      rigPlatformWidth: 12, rigPlatformDepth: 0.7, rigPlatformFrom: 3, rigPlatformFull: 6,
      shalePileSocket: 2, shalePileSpacing: 3,
      rampSlope: 0.15, pitLabourLoss: 0.02,
      shaleShotcrete: 0.5, shaleProtection: 1,
      caissonBearing: 8000, caissonSocket: 1.5, caissonMin: 0.9, caissonCapDepth: 1.2,
      deadShare: 0.75, upliftFactor: 1.1, anchorCapacity: 1000, anchorBond: 6, anchorLength: 15,
      tub: { area: 0, edge: 0, dig: 0, fill: 0, shoring: 0 },
      perimeterPads: null,
    },
    wall: {
      claddingZone: 0.05, exteriorInsulation: 0.15, structure: 0.15, interiorFinish: 0.05,
      partyThickness: 0.25, windowPosition: 'inline', frameDepth: 0.10,
      cladding: 'mixed', backup: 'steelStud',
      precastFace: 'plain',
      faces: [],
      fins: [],
      frames: [],
      extra: [],
      meets: [],
    },
    tall: { steady: true, systems: true, lobbyDoors: true, site: true, outriggers: null, tallFrom: 200, slenderTank: 9, tankShare: 0.0075, outriggerThickness: 0.8,
      access: { on: true, anchorsFrom: 12, anchorSpacing: 3, davitsFrom: 20, davitSpacing: 6, davitsTo: 150, davitArms: 2 },
      bmu: null,
      waterZones: null, loopBreaks: null, highFireZones: null, backupPumps: null, upperRooms: null,
      bmuTrack: 0,
      secondWaterFrom: 84, backupPumpFrom: 128, sectionHeight: 200, screensFrom: 60, windFull: 100,
      structure: true, elevators: true, mechanical: true, facade: true, labour: true, pumping: true,
      wallsFromStoreys: 15, coreWallPerStorey: 0.1 / 61, shearWallPerStorey: 0.133 / 61, loadFactor: 1.3, edgeTributary: 3.5, columnSteel: 0.02, strengthFrom: 0.27, strengthTo: 0.61,
      elevatorTime: 35, elevatorBaseSpeed: 1.75, elevatorSpeeds: [1, 1.75, 2.5, 3.5, 4, 5, 6, 7, 8],
      waterMax: 550, waterMin: 250, loopHeight: 100, hoseMin: 690, hoseMax: 1207, standpipeMax: 2070,
      windFrom: 45, labourPerFloor: 0.01, labourFromStoreys: 15,
      pumpedShare: 0.2, pumpedPerStorey: 0.018 },
    rules: { stormStorage: 0.035, treeSoilDepth: 1, part9Storeys: 3, firewallParts: 1, maxTowerPlate: 750, tallFromStoreys: 12, scissorFromStoreys: 6, towerFromStorey: 0, maxSuiteDepth: 12, centralPlantSuites: 100, boosterOverStoreys: 6, highBuildingFloor: 18, voiceOver: 36, standpipeStoreys: 3, standpipeHeight: 14, generatorKw: 100, generatorKwPerM: 6.5, largeServiceSuites: 60, transformerOverKva: 300, kvaPerSuite: 5, commercialKvaPerM2: 0.05, kvaPerElevator: 20, parcelFit: 0.05, retailMinFrontage: 20, multiplexServiceSuites: 8,
      wetGroupsPerStack: 2, suiteFeederRun: 20, alarmDevicesPerSuite: 2, alarmDevicesPerFloor: 4, serviceVolts: 208,
      smallHomeServices: 0.5, smallHomeArea: 20, smallHomeFullArea: 30,
      radiantWattsPerM2: 45, radiantDuctShare: 0.5 },
    bylaw: { type: 'auto', setbacks: SETBACK_DATA },
    guidelines: { use: 'auto', streetWidth: 0, rules: GUIDE_DATA },
    spatialSeparation: { openings: OPENINGS_DATA },
    sprinklers: { system: true, windowSprinklers: 0 },
    beyondLotLine: { left: 0, right: 0, rear: 0 },
    egress: {
      regime: 'corridor', corridorWidth: 1.8, corridorLengthFactor: 0.8, corridorStairs: 2, exteriorStair: false, exteriorStairLanding: 5.0, exteriorStairAt: 'auto',
      coreLobbyArea: 10, maxPlatePerCore: 450,
      homeStairs: [],
    },
    townhouse: null,
  };

  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringArea, ringPerimeter, bayGeom, bayPoly, planSegments, windowQuantities } = inNode ? require('./plan.js') : BFPlan;
  const { USES, deriveSuites } = inNode ? require('./uses.js') : BFUses;
  const Inputs = inNode ? require('./inputs.js') : BFInputs;
  const { total } = inNode ? require('./engine/common.js') : BFCommon;
  const Setup = inNode ? require('./engine/setup.js') : BFSetup;
  const Stack = inNode ? require('./engine/stack.js') : BFStack;
  const ExitStair = inNode ? require('./engine/exit-stair.js') : BFExitStair;
  const CrashWall = inNode ? require('./engine/crash-wall.js') : BFCrashWall;
  const Crown = inNode ? require('./engine/crown.js') : BFCrown;
  const Bridge = inNode ? require('./engine/bridge.js') : BFBridge;
  const Fins = inNode ? require('./engine/fins.js') : BFFins;
  const Balconies = inNode ? require('./engine/balconies.js') : BFBalconies;
  const Surfaces = inNode ? require('./engine/surfaces.js') : BFSurfaces;
  const Roofs = inNode ? require('./engine/roofs.js') : BFRoofs;
  const Projections = inNode ? require('./engine/projections.js') : BFProjections;
  const Egress = inNode ? require('./engine/egress.js') : BFEgress;
  const Areas = inNode ? require('./engine/areas.js') : BFAreas;
  const Doors = inNode ? require('./engine/doors.js') : BFDoors;
  const Mobility = inNode ? require('./engine/mobility.js') : BFMobility;
  const Interiors = inNode ? require('./engine/interiors.js') : BFInteriors;
  const Structure = inNode ? require('./engine/structure.js') : BFStructure;
  const Tall = inNode ? require('./engine/tall.js') : BFTall;
  const SiteWorks = inNode ? require('./engine/siteworks.js') : BFSiteWorks;
  const Heritage = inNode ? require('./engine/heritage.js') : BFHeritage;
  const Walls = inNode ? require('./engine/walls.js') : BFWalls;
  const Quantities = inNode ? require('./engine/quantities.js') : BFQuantities;
  const Flags = inNode ? require('./engine/flags.js') : BFFlags;
  const Assumptions = inNode ? require('./engine/assumptions.js') : BFAssumptions;
  const check = (input) => Inputs.check(merge(DEFAULTS, input || {}), DEFAULTS);

  function compute(input) {
    const checked = check(input);
    const p = { ...checked.params };
    const warnings = checked.issues.map((i) => i.message);
    const { fixedOut, shareOf } = Setup.resolve(p, checked, warnings);
    const surfaces = [];
    const add = (s) => { s.id = surfaces.length; surfaces.push(s); return s; };
    const bay = bayGeom(p.bays);
    const sumS = (pred, k = 'area') => { let a = 0; for (const s of surfaces) if (pred(s)) a += s[k]; return a; };
    const T = (tag) => sumS((s) => s.tag === tag);

    const { BG, SL, aboveSite, siteRing, siteFrom, garageRing, shoringOffset, ownWall, notch, P1, MT, stack } = Stack.floorStack(p, warnings);
    const { balconyDropped } = Balconies.place({ p, stack, warnings });
    const { roof, spatial, thermalBreak, porchCanopyAssumed, storeyOf, wallT, extDepth, intDepth } =
      Surfaces.schedule({ p, stack, surfaces, add, bay, warnings, shareOf, aboveSite, shoringOffset, SL });

    const { E, TH, suiteFloor, egress, partyAt, wingDepth, depthOf, circulationFor } = Egress.layout({ p, stack, surfaces });
    const { floors, areasByUse, areasByCategory, cat, breakdown } = Areas.summarize({ p, stack, bay, warnings, shareOf, wallT, egress, circulationFor, sumS });
    const { allocs, doors, chute, xd } = Doors.schedule({ p, floors, egress, areasByUse, surfaces, TH, roof });
    const tall = Tall.structure({ p, floors, DEFAULTS });
    const posts = (p.structure.openColumns || []).length ? [] : Projections.posts({ p, stack, tall });
    const { fndLoad, fnd } = Structure.substructure({ p, floors, SL, aboveSite, siteRing, siteFrom, garageRing, shoringOffset, ownWall });

    const saleableResidential = areasByUse.residential ? areasByUse.residential.saleable : 0;
    const suites = deriveSuites(p, saleableResidential, warnings);
    Doors.garageDoors({ p, doors, xd, TH, areasByUse, suites });
    const mob = Mobility.count({ p, suites, areasByUse, TH });
    const stacked = (+p.parking.pitStackers || 0) + (+p.parking.puzzleStackers || 0);
    if (mob.stalls > 0 && stacked > mob.stalls) warnings.push(`Parking: ${stacked} spaces in stackers, but the parking area gives ${mob.stalls} stalls. Lower the area per stall, or the number in stackers.`);
    Roofs.amenityDecks({ p, surfaces, add, suites, warnings });
    Roofs.terraceGuards({ p, surfaces });
    const keptRoof = Heritage.keepRoofs({ p, surfaces, warnings });

    const above = floors.filter((f) => f.type !== 'basement');
    if (!above.length && !SL.column) warnings.push('No storeys above grade: there is no building to price. Set at least one commercial or residential storey.');

    const { floorFinishes, wetFloor } = Interiors.finishes({ p, areasByUse, suites, floors });
    const { Pt, pw, geaAll } = Interiors.partitions({ p, floors, areasByCategory, suites, saleableResidential, egress, TH, depthOf });
    Doors.terraceAndBalconyDoors({ doors, surfaces, floors, suites, saleableResidential, depthOf, E, SL });
    const { S, isTimber, concreteWork, transfer, wallTransfer } = Structure.frame({ p, stack, floors, above, surfaces, SL, aboveSite, tall, posts });
    const gea = total(floors, 'area');
    const exposedWall = T('wall') + T('glazing');
    const lowest = floors[0];
    const ground = above[0];

    const works = SiteWorks.measure({ p, ground, aboveSite, siteRing, siteFrom, SL });
    const { siteLot, groundRects, fpInSite, siteArea, siteOpen, sitePaved, sitePlanted, siteRings, siteWorking, streets, measuredBlvd } = works;
    const heritage = Heritage.measure({ p, dig: fnd.q.excavationDepth });
    const bridge = Bridge.measure(p), crown = Crown.measure(p, stack), fins = Fins.measure(p, surfaces), frames = Fins.frames(p, surfaces);
    const { quantities, services } = Quantities.measure({ p, tall, aboveSite, bridge, crown, fins, frames, heritage, keptRoof, floors, above, ground, lowest, surfaces, sumS, T, gea, exposedWall, cat, areasByUse, areasByCategory,
      saleableResidential, egress, E, SL, suites, doors, chute, allocs, mob, fnd, fndLoad, pw, floorFinishes, concreteWork, transfer, wallTransfer, S, isTimber, thermalBreak,
      wallT, extDepth, intDepth, siteRing, garageRing, works, roof, wallMix: Walls.claddingMix(p, floors, surfaces) });
    const { flags, fixes, parcelOut, bylawOut, bylawNote, daylit, spatialOut, guideOut } = Flags.check({ p, warnings, stack, floors, above, ground, groundRects, surfaces,
      suites, quantities, services, mob, doors, areasByUse, egress, E, TH, S, Pt, pw, geaAll, SL, notch, siteLot, streets, siteRing, siteFrom, garageRing,
      fpInSite, shoringOffset, suiteFloor, partyAt, wingDepth, depthOf, spatial, storeyOf, roof, posts });
    const assumptions = Assumptions.list({ p, columns: concreteWork.columns, bridge, crown, fins, frames, DEFAULTS, stack, surfaces, above, suites, quantities, services, mob, chute, egress, T, wetFloor, porchCanopyAssumed, posts,
      balconyDropped, measuredBlvd, bylawNote, parcelOut, SL, MT, P1, roof });
    Flags.p1Columns({ p, flags, P1 });
    return { params: p, floors, daylight: daylit, p1: { height: P1.h, driven: !!P1.driven, entered: !!P1.entered, transfer: !!P1.transfer, parts: P1.parts }, mechTransfers: { storeys: MT.storeys, auto: MT.auto, entered: MT.entered, extra: MT.extra }, surfaces, quantities, areasByUse, areasByCategory, breakdown, suites, doors, chute, egress, partitions: pw, concreteWork,
      foundations: { boxes: fnd.boxes, outline: fnd.outline, working: fnd.working }, mobility: { working: mob.working },
      services: { working: services.model.working }, height: { working: services.height.working },
      heritage: { working: [...heritage.working, ...keptRoof.working] },
      site: { lot: siteLot, open: siteOpen, paved: sitePaved, planted: sitePlanted, working: siteWorking, parcel: parcelOut, ...(siteRings ? { rings: siteRings } : {}) },
      belowGrade: { extent: BG.extent === 'site' ? 'site' : 'building', shoringOffset, siteFrom, site: siteRing, garage: garageRing,
        siteArea, garageArea: garageRing ? ringArea(garageRing) : null, garagePerimeter: garageRing ? ringPerimeter(garageRing) : null },
      building: fixedOut,
      roof,
      posts: posts.concat(Projections.drawnColumns({ p, stack })),
      canopies: p.structure.canopies || [],
      outsideStairs: ExitStair.outside(p, stack, surfaces),
      crashWall: CrashWall.draw(p, stack),
      crown: (Crown.lean(p, stack, surfaces), Crown.draw(crown.screens)),
      bridges: Bridge.draw(p),
      fins: Fins.draw(fins.rows), frames: frames.drawn,
      bylaw: bylawOut, guidelines: guideOut, spatialSeparation: spatialOut, fixes, inputIssues: checked.issues,
      assumptions, warnings, flags };
  }

  const EXPLAIN = {
    gea: (s) => s.tag === 'slabOnGrade' || s.tag === 'floorSlab',
    groundSlabArea: (s) => s.tag === 'slabOnGrade' && !s.byGarage,
    suspendedSlabArea: (s) => s.tag === 'floorSlab',
    concreteFloorArea: (s) => (s.tag === 'floorSlab' || s.tag === 'gradeSlab') && s.structure === 'concrete',
    timberFloorArea: (s) => s.tag === 'floorSlab' && s.structure === 'timber',
    hollowcoreFloorArea: (s) => s.tag === 'floorSlab' && s.structure === 'hollowcore',
    deckFloorArea: (s) => s.tag === 'floorSlab' && s.structure === 'deck',
    concreteRoofArea: (s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'concrete',
    timberRoofArea: (s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'timber',
    hollowcoreRoofArea: (s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'hollowcore',
    deckRoofArea: (s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'deck',
    roofArea: (s) => s.tag === 'roof',
    atticArea: (s) => s.tag === 'attic',
    pitchedRoofArea: (s) => s.tag === 'pitchedRoof',
    gableWallArea: (s) => s.tag === 'gable',
    eaveLength: (s) => s.tag === 'eave',
    rakeLength: (s) => s.tag === 'rake',
    terraceArea: (s) => s.tag === 'terrace',
    basementDeckArea: (s) => s.tag === 'deck',
    soffitArea: (s) => s.tag === 'soffit',
    soffitEdgeLength: (s) => s.tag === 'soffitEdge',
    soffitEdgeArea: (s) => s.tag === 'soffitEdge',
    parapetLength: (s) => s.tag === 'parapet',
    parapetArea: (s) => s.tag === 'parapet',
    exposedWallArea: (s) => s.tag === 'wall' || s.tag === 'glazing',
    glazedArea: (s) => s.tag === 'glazing',
    opaqueWallArea: (s) => s.tag === 'wall',
    spandrelArea: (s) => s.tag === 'wall' && s.cladded < 1,
    claddedWallArea: (s) => s.tag === 'wall' && s.cladded > 0,
    ratedWall45Area: (s) => s.tag === 'wall' && s.rated === 45,
    ratedWall60Area: (s) => s.tag === 'wall' && s.rated === 60,
    ratedWall120Area: (s) => s.tag === 'wall' && s.rated === 120,
    ncCladdingArea: (s) => s.tag === 'wall' && s.ncClad && s.cladded > 0,
    storefrontGlazedArea: (s) => s.tag === 'glazing' && s.storefront,
    partyWallArea: (s) => s.tag === 'partyWall',
    partyWallFoundationArea: (s) => s.tag === 'partyWall' && !!s.foundation,
    partyWallPairedArea: (s) => s.tag === 'partyWall' && s.paired,
    belowGradeWallArea: (s) => s.tag === 'belowGradeWall',
    basementWallArea: (s) => s.tag === 'belowGradeWall' || !!s.foundation,
    balconyArea: (s) => s.tag === 'balcony',
    balconySoffitArea: (s) => s.tag === 'balconySoffit',
    balconyOverInteriorArea: (s) => s.tag === 'balcony' && s.over === 'interior',
    balconyGuardLength: (s) => s.tag === 'balconyGuard',
    balconyGuardSlabLength: (s) => s.tag === 'balconyGuard' && s.sub === 'recessed',
    balconyGuardEdgeLength: (s) => s.tag === 'balconyGuard' && s.sub === 'projecting',
    julietteGuardLength: (s) => s.tag === 'balconyGuard' && s.sub === 'juliette',
    porchArea: (s) => s.tag === 'porch',
    porchGuardLength: (s) => s.tag === 'porchGuard',
    porchStairRisers: (s) => s.tag === 'porchStair',
    homeStairRisers: (s) => s.tag === 'homeStair',
    canopyArea: (s) => s.tag === 'canopy',
    terraceGuardLength: (s) => (s.tag === 'parapet' || s.tag === 'roofGuard') && s.guardLength > 0,
  };
  function explain(result, key) {
    const pred = EXPLAIN[key];
    return pred ? result.surfaces.filter(pred) : null;
  }
  const MEASURE = { eaveLength: 'length', rakeLength: 'length', soffitEdgeLength: 'length', parapetLength: 'length', balconyGuardLength: 'length', balconyGuardSlabLength: 'length', balconyGuardEdgeLength: 'length', julietteGuardLength: 'length', terraceGuardLength: 'guardLength', porchGuardLength: 'length', porchStairRisers: 'risers', homeStairRisers: 'risers' };
  const PART = { spandrelArea: (s) => 1 - s.cladded, claddedWallArea: (s) => s.cladded, ncCladdingArea: (s) => s.cladded };
  const measure = (key, s) => s[MEASURE[key] || 'area'] * (PART[key] ? PART[key](s) : 1);
  function contributions(result, s) {
    const out = {};
    for (const [k, pred] of Object.entries(EXPLAIN)) {
      if (k === 'gea' || !pred(s)) continue;
      out[k] = measure(k, s);
    }
    if (s.tag === 'glazing' && !s.storefront) out.upperGlazedArea = s.area;
    if (s.tag === 'balcony') { out.balconyCount = 1; if (!s.gallery) out.balconyDoorCount = 1; }
    if (s.tag === 'balconyGuard' && s.sub === 'juliette') { out.julietteCount = 1; out.balconyDoorCount = 1; }
    if (s.tag === 'porch') out.porchCount = 1;
    if (s.tag === 'homeStair') out.homeStairCount = 1;
    if (s.tag === 'glazing' && s.windows) {
      const q = result.quantities;
      const w = windowQuantities(s.windows, q.exteriorSillDepth, q.interiorSillDepth);
      for (const k of ['windowCount', 'windowPaneCount', 'windowPerimeter', 'windowMullionLength', 'exteriorSillLength', 'exteriorRevealArea', 'interiorSillLength', 'interiorReturnArea']) out[k] = w[k];
    }
    return out;
  }

  function merge(base, over) {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    for (const k of Object.keys(over)) {
      const v = over[k];
      out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])
        ? merge(base[k], v) : v;
    }
    return out;
  }

  return { DEFAULTS, USES, compute, check, explain, contributions, measure, MEASURE, merge, bayPoly, planSegments };
})();

if (typeof module !== 'undefined') module.exports = BuiltForm;
