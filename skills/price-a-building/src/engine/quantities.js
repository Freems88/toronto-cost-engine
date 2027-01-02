
const BFQuantities = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { rArea, plateAreaOf, windowQuantities } = inNode ? require('../plan.js') : BFPlan;
  const { EPS, total, n2, lowerStairs } = inNode ? require('./common.js') : BFCommon;
  const Tall = inNode ? require('./tall.js') : BFTall;
  const { roofEnclosure, stairPopup } = inNode ? require('../uses.js') : BFUses;

  const SLOSH = { concrete: 0.375 };
  const firewallParts = (p) => Math.max(1, Math.round((p.rules || {}).firewallParts || 1));

  function balconyDepth(surfaces) {
    const b = surfaces.filter((s) => s.tag === 'balcony' && !s.gallery && s.depth > 0), area = b.reduce((a, s) => a + s.area, 0);
    return area > 0 ? b.reduce((a, s) => a + s.area * s.depth, 0) / area : 1.5;
  }

  function measure(ctx) {
    const { p, floors, above, ground, lowest, surfaces, sumS, T, gea, exposedWall, cat, areasByUse, areasByCategory, saleableResidential,
      egress, E, SL, suites, doors, chute, allocs, mob, fnd, fndLoad, pw, floorFinishes, concreteWork, transfer, wallTransfer, S, isTimber, thermalBreak,
      wallT, extDepth, intDepth, aboveSite, siteRing, garageRing, roof, wallMix, heritage, keptRoof, tall, bridge, crown, fins, frames } = ctx;
    const SH = { kitchens: 0, kitchenLength: 0, kitchenSinks: 0, washers: 0, dryers: 0, washrooms: 0, ...(p.shared || {}) };
    const amenityRooms = allocs.filter((u) => u.use === 'amenity' && u.area > EPS).length;
    const { siteArea, openA, hardA, driveA, softA, fenceL, boulevardA, streetTrees, demolitionA, siteShared } = ctx.works;
    const low = floors.some((f) => f.type === 'basement') ? floors.find((f) => f.type !== 'basement') : null;
    const fromBelow = new Set([...floors.filter((f) => f.type === 'basement'), ...(low ? [low] : [])].map((f) => f.label));
    const lowRisers = total(lowerStairs(p, floors), 'risers');
    const crash = (() => {
      const W = p.crashWall || {}, L = +W.length || 0, H = +W.height || 0, t = +W.thickness || 0;
      const low = W.apart ? 0 : Math.min(H, total(floors.filter((f) => f.type === 'basement'), 'height'));
      const below = L * low * Math.max(0, t - p.structure.basementWallThickness), above = L * (H - low) * t;
      return { crashWallArea: L * H, crashWallForms: 2 * L * (H - low), crashWallBelow: below, crashWallConcrete: below + above };
    })();
    const X = (k) => +(p.extras || {})[k] || 0;
    const quantities = {
      obcPart: SL.column && SL.serviceClass ? SL.serviceClass.obcPart : above.length - (above.length > 1 && roofEnclosure(p, above[above.length - 1]) ? 1 : 0) <= ((p.rules || {}).part9Storeys ?? 3) && (ground ? plateAreaOf(ground) : 0) / firewallParts(p) <= 600 + EPS ? 9 : 3,
      ...(firewallParts(p) > 1 ? { firewallParts: firewallParts(p) } : {}),
      serviceSuites: SL.column && SL.serviceClass ? SL.serviceClass.suites || 0 : suites.count,
      serviceSprinklered: (SL.column && SL.serviceClass ? SL.serviceClass.sprinklered : p.sprinklers && p.sprinklers.system) ? 1 : 0,
      stormTankVolume: (p.stormwater || {}).type === 'none' ? 0 : p.stormwater && p.stormwater.volume != null && p.stormwater.volume !== '' ? +p.stormwater.volume || 0 : (siteArea || 0) * ((p.rules || {}).stormStorage ?? 0.035),
      siteHardscapeArea: siteShared ? 0 : hardA, siteDriveArea: siteShared ? 0 : driveA, siteSoftscapeArea: siteShared ? 0 : softA, siteFenceLength: siteShared ? 0 : fenceL,
      boulevardArea: siteShared ? 0 : boulevardA, streetTrees: siteShared ? 0 : streetTrees, demolitionArea: siteShared ? 0 : demolitionA,
      footprint: ground ? plateAreaOf(ground) : 0,
      buildingWidth: ground ? ground.rect.x1 - ground.rect.x0 : 0,
      buildingDepth: ground ? ground.rect.y1 - ground.rect.y0 : 0,
      storeysAbove: above.length,
      roofEnclosure: above.length > 1 && roofEnclosure(p, above[above.length - 1]) ? 1 : 0,
      coreWallsAs: p.structure.coreWallsAs,
      encapsulationAs: p.structure.encapsulationAs,
      storeysBelow: floors.length - above.length,
      gea, geaAbove: total(above, 'area'),
      geaCommercial: cat('commercial'),
      geaResidential: cat('residential'),
      geaCommon: cat('common'),
      geaService: cat('service'),
      geaParking: cat('parking'),
      geaBasement: total(floors.filter((f) => f.type === 'basement'), 'area'),
      netArea: total(floors, 'netArea'),
      netToGross: gea ? total(floors, 'netArea') / gea : 0,
      areaInUses: total(floors, 'useArea'),
      areaInUsesToGea: gea ? total(floors, 'useArea') / gea : 0,
      saleableResidential,
      saleableResidentialToGea: gea ? saleableResidential / gea : 0,
      saleableTerraceFloors: (() => {
        const on = new Set(surfaces.filter((s) => s.tag === 'terrace' && s.sub === 'private' && s.terraceOf).map((s) => s.terraceOf.above));
        return floors.filter((f) => on.has(f.label)).reduce((a, f) => a + f.uses.filter((u) => u.use === 'residential').reduce((b, u) => b + u.saleable, 0), 0);
      })(),
      geaResidentialBuilding: cat('residential') + cat('common') + cat('service'),
      saleableToResidentialGea: (cat('residential') + cat('common') + cat('service')) > 0
        ? saleableResidential / (cat('residential') + cat('common') + cat('service')) : 0,
      parkingArea: areasByUse.parking ? areasByUse.parking.gross : 0,
      parkingStalls: mob.stalls, parkingStallsForSale: mob.forSale,
      bikeSpacesLong: mob.bikeLong, bikeSpacesShort: mob.bikeShort, bikeSpaces: mob.bikeLong + mob.bikeShort,
      evReadyStalls: mob.ev, eBikeOutlets: mob.eBike,
      pitStackerSpaces: +p.parking.pitStackers || 0, puzzleStackerSpaces: +p.parking.puzzleStackers || 0, carElevators: +p.parking.carElevators || 0,
      greenRoofArea: X('greenRoof'), roofScreenArea: X('roofScreens'), solarPanelArea: X('solarPanels'), platformLifts: X('platformLifts'), escalators: X('escalators'), underpinningArea: X('underpinning'), otherElevatorStops: X('elevatorStops'),
      openFloorBeamArea: X('openFloorBeams'), openTerraceArea: X('openTerraces'), retainingWallArea: X('retainingWalls'), earthBermVolume: X('earthBerms'), waterTreatmentSystems: X('waterTreatment'), firewallArea: X('firewalls'), basementGlassArea: X('basementGlass'), windowWells: X('windowWells'), slidingEntrances: X('slidingEntrances'), revolvingDoors: X('revolvingDoors'), skylights: X('skylights'), dormers: X('dormers'), rampArea: X('ramps'), playgroundArea: X('playgrounds'), sportCourtArea: X('sportCourts'), outbuildingArea: X('outbuildings'),
      commercialKitchens: X('commercialKitchens'), pools: X('pools'), massDamperWeight: X('massDamper'), sloshTankVolume: X('sloshTank'), sloshTankConcrete: X('sloshTank') * SLOSH.concrete,
      storageLockers: X('storageLockers'), balconyDividers: X('balconyDividers'),
      balconyDividerLength: X('balconyDividers') * balconyDepth(surfaces), blindHomes: X('blinds'),
      movedHouseArea: X('movedHouse'), keptHouseArea: X('keptHouse'),
      ...crash,
      ...crown.quantities, ...fins.quantities, ...frames.quantities, ...bridge.quantities,
      geaExParking: gea - (areasByUse.parking ? areasByUse.parking.gross : 0),
      ...fnd.q, ...(siteRing || !floors.length ? { siteOpenArea: openA } : {}), ...(siteShared ? { siteOpenArea: 0, siteConnections: SL.ownService ? 1 : 0 } : {}),
      siteHydroServices: siteShared ? 0 : fnd.q.siteConnections, sitePrivateRun: 0,
      onGarage: SL.onGarage ? 1 : 0, siteColumn: SL.column ? 1 : 0, buildingLoad: fndLoad,
      gradeSlabArea: sumS((s) => s.tag === 'gradeSlab'),
      siteArea, garageOnSite: garageRing ? 1 : 0,
      commonDoors: doors.common,
      exteriorManDoors: doors.exteriorMan,
      terraceDoors: doors.terrace, privateTerraceDoors: doors.privateTerrace, amenityDeckDoors: doors.amenityDeck,
      exteriorDoors: doors.exteriorTotal,
      entranceDoors: doors.entrance,
      overheadDoors: doors.overhead, loadingDoors: doors.loadingBays, garageEntryDoors: doors.overhead - doors.loadingBays,
      garageDoors: doors.garage, garageDoorWidth: doors.garageWidth,
      height: total(above, 'height'),
      heightToParapet: roof ? roof.ridgeZ : (above.length ? above[0].z0 : 0) + total(above, 'height') + (above.length ? p.heights.parapet : 0),
      volume: floors.reduce((a, f) => a + f.area * f.height, 0),
      groundSlabArea: sumS((s) => s.tag === 'slabOnGrade' && !s.byGarage),
      suspendedSlabArea: T('floorSlab'),
      concreteFloorArea: sumS((s) => (s.tag === 'floorSlab' || s.tag === 'gradeSlab') && s.structure === 'concrete'),
      concreteFloorBelowArea: sumS((s) => (s.tag === 'floorSlab' || s.tag === 'gradeSlab') && s.structure === 'concrete' && (s.tag === 'gradeSlab' || fromBelow.has(s.floor))),
      timberFloorArea: sumS((s) => s.tag === 'floorSlab' && s.structure === 'timber'),
      hollowcoreFloorArea: sumS((s) => s.tag === 'floorSlab' && s.structure === 'hollowcore'),
      deckFloorArea: sumS((s) => s.tag === 'floorSlab' && s.structure === 'deck'),
      concreteRoofArea: sumS((s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'concrete'),
      timberRoofArea: sumS((s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'timber'),
      hollowcoreRoofArea: sumS((s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'hollowcore'),
      deckRoofArea: sumS((s) => (s.tag === 'roof' || s.tag === 'terrace') && s.structure === 'deck'),
      timberStoreys: isTimber ? floors.filter((f) => f.storey >= S.timberFromStorey).length : 0,
      roofArea: T('roof'),
      atticArea: T('attic'), pitchedRoofArea: T('pitchedRoof'), gableWallArea: T('gable'),
      eaveLength: sumS((s) => s.tag === 'eave', 'length'), rakeLength: sumS((s) => s.tag === 'rake', 'length'),
      terraceArea: T('terrace'),
      basementDeckArea: T('deck'),
      soffitArea: T('soffit'),
      soffitEdgeLength: sumS((s) => s.tag === 'soffitEdge', 'length'), soffitEdgeArea: T('soffitEdge'),
      parapetLength: sumS((s) => s.tag === 'parapet', 'length'),
      ...concreteWork.totals,
      concreteFloorVolume: sumS((s) => (s.tag === 'floorSlab' || s.tag === 'gradeSlab') && s.structure === 'concrete', 'volume'),
      transferSlabArea: transfer.area,
      wallTransferConcrete: wallTransfer.concrete, wallTransferForms: wallTransfer.forms,
      parapetArea: T('parapet'),
      exposedWallArea: exposedWall,
      glazedArea: T('glazing'),
      opaqueWallArea: T('wall'),
      spandrelArea: surfaces.reduce((a, s) => a + (s.tag === 'wall' ? s.area * (1 - s.cladded) : 0), 0),
      claddedWallArea: surfaces.reduce((a, s) => a + (s.tag === 'wall' ? s.area * s.cladded : 0), 0),
      ...(wallMix ? { wallMix } : {}),
      ...heritage.quantities, keptRoofArea: keptRoof.sloped, keptRoofPlan: keptRoof.plan,
      ratedWall45Area: sumS((s) => s.tag === 'wall' && s.rated === 45),
      ratedWall60Area: sumS((s) => s.tag === 'wall' && s.rated === 60),
      ratedWall120Area: sumS((s) => s.tag === 'wall' && s.rated === 120),
      ncCladdingArea: surfaces.reduce((a, s) => a + (s.tag === 'wall' && s.ncClad ? s.area * s.cladded : 0), 0),
      storefrontGlazedArea: sumS((s) => s.tag === 'glazing' && s.storefront),
      upperGlazedArea: sumS((s) => s.tag === 'glazing' && !s.storefront),
      interiorGlazingArea: Math.max(0, +p.glazing.interiorArea || 0),
      tgsBirdGlassArea: 0.85 * surfaces.filter((s) => s.tag === 'glazing').reduce((a, s) => { const g = s.geom || {}, z0 = g.z0 ?? 0, z1 = g.z1 ?? z0;
        return a + (z1 - z0 > EPS ? s.area * Math.max(0, Math.min(1, (16 - z0) / (z1 - z0))) : (z0 < 16 ? s.area : 0)); }, 0),
      tgsTreeSoil: siteShared ? 0 : 0.4 * (siteArea || 0) / 66 * 30,
      tgsTreeSoilFill: siteShared ? 0 : Math.min(0.4 * (siteArea || 0) / 66 * 30, (softA || 0) * ((p.rules || {}).treeSoilDepth ?? 1)),
      tgsTreeSoilCells: siteShared ? 0 : Math.max(0, 0.4 * (siteArea || 0) / 66 * 30 - (softA || 0) * ((p.rules || {}).treeSoilDepth ?? 1)),
      tgsCoolRoofArea: T('roof'),
      partyWallArea: T('partyWall'),
      partyWallFoundationArea: sumS((s) => s.tag === 'partyWall' && s.foundation),
      partyWallPairedArea: sumS((s) => s.tag === 'partyWall' && s.paired),
      belowGradeWallArea: T('belowGradeWall'),
      basementWallArea: sumS((s) => s.tag === 'belowGradeWall' || s.foundation),
      foundationPerimeter: lowest ? lowest.perimeter : 0,
      windowToWall: exposedWall ? T('glazing') / exposedWall : 0,
      wallToFloor: gea ? exposedWall / gea : 0,
      formFactor: gea ? (exposedWall + T('roof') + keptRoof.plan + T('attic') + T('terrace') + T('soffit') + T('slabOnGrade') +
        sumS((s) => s.tag === 'balcony' && s.over === 'interior')) / gea : 0,
      balconyCount: surfaces.filter((s) => s.tag === 'balcony').length,
      balconyArea: T('balcony'),
      balconySoffitArea: T('balconySoffit'),
      balconyOverInteriorArea: sumS((s) => s.tag === 'balcony' && s.over === 'interior'),
      balconyGuardLength: sumS((s) => s.tag === 'balconyGuard', 'length'),
      balconyGuardSlabLength: sumS((s) => s.tag === 'balconyGuard' && s.sub === 'recessed', 'length'),
      balconyGuardEdgeLength: sumS((s) => s.tag === 'balconyGuard' && s.sub === 'projecting', 'length'),
      julietteGuardLength: sumS((s) => s.tag === 'balconyGuard' && s.sub === 'juliette', 'length'),
      julietteCount: surfaces.filter((s) => s.tag === 'balconyGuard' && s.sub === 'juliette').length,
      balconyDoorCount: surfaces.filter((s) => (s.tag === 'balcony' && !s.gallery) || (s.tag === 'balconyGuard' && s.sub === 'juliette')).length,
      porchCount: surfaces.filter((s) => s.tag === 'porch').length,
      porchArea: T('porch'),
      porchGuardLength: sumS((s) => s.tag === 'porchGuard', 'length'),
      porchStairRisers: sumS((s) => s.tag === 'porchStair', 'risers'),
      homeStairCount: surfaces.filter((s) => s.tag === 'homeStair').length,
      homeStairRisers: sumS((s) => s.tag === 'homeStair', 'risers'),
      canopyArea: T('canopy') + X('canopies'),
      terraceGuardLength: sumS((s) => (s.tag === 'parapet' || s.tag === 'roofGuard') && s.guardLength > 0, 'guardLength'),
      balconyThermalBreakLength: thermalBreak,
      elevatorStops: egress.elevators > 0 ? Math.min(+p.core.elevatorStops || Infinity, floors.length - (stairPopup(p, floors) ? 1 : 0)) * egress.elevators : 0,
      stairStoreys: egress.stairs * Math.max(floors.length - 1, 0),
      stairRisers: egress.stairs * (SL.column ? floors : floors.slice(0, -1)).reduce((a, f) => a + Math.ceil(f.height / (p.core.stairRiser || 0.185) - 1e-9), 0) + lowRisers,
      exteriorStairRisers: E.exteriorStair ? above.slice(0, -1).reduce((a, f) => a + Math.ceil(f.height / (p.core.stairRiser || 0.185) - 1e-9), 0)
        + (above.length && above[0].z0 > EPS ? Math.ceil(above[0].z0 / (p.core.stairRiser || 0.185) - 1e-9) : 0) : 0,
      exteriorStairLandingArea: E.exteriorStair ? (Math.max(0, above.length - 1) + (above.length && above[0].z0 > EPS ? 1 : 0))
        * (E.exteriorStairLanding ?? 5.0) : 0,
      stairRailLength: (egress.stairs * floors.slice(0, -1).reduce((a, f) => a + Math.ceil(f.height / (p.core.stairRiser || 0.185) - 1e-9), 0) + lowRisers)
        * Math.hypot(p.core.stairGoing || 0.28, p.core.stairRiser || 0.185),
      stairs: egress.stairs,
      elevators: egress.elevators,
      circulationArea: floors.reduce((s, f) => s + f.parts.circulation, 0),
      wallThickness: wallT,
      exteriorWallFootprint: floors.reduce((s, f) => s + f.parts.extWalls, 0),
      ...windowQuantities(surfaces.filter((s) => s.tag === 'glazing').flatMap((s) => s.windows), extDepth, intDepth),
      sprinkleredArea: p.sprinklers && p.sprinklers.system === false ? 0 : gea,
      windowSprinklers: Math.max(0, Math.round(+(p.sprinklers && p.sprinklers.windowSprinklers) || 0)),
      windowSprinklerSupplies: +(p.sprinklers && p.sprinklers.windowSprinklers) > 0 ? 1 : 0,
      suiteCount: suites.count,
      suiteArea: suites.suiteArea,
      suiteEntryDoors: suites.entryDoors,
      interiorDoors: suites.interiorDoors,
      partitionArea: suites.partitionArea,
      coreWallArea: pw.core,
      coreWallBelowArea: pw.coreBelow,
      stairWallArea: pw.stair,
      corridorWallArea: pw.corridor,
      demisingWallArea: pw.demising,
      demisingShearWallArea: pw.demising * p.structure.shearDemisingShareAs,
      demisingStudWallArea: pw.demising * (1 - p.structure.shearDemisingShareAs - (p.structure.bearingDemisingShareAs || 0)),
      demisingBearingWallArea: pw.demising * (p.structure.bearingDemisingShareAs || 0),
      roomWallArea: pw.rooms,
      otherPartitionArea: pw.other,
      blockPartitionArea: pw.block,
      garageConcreteWallArea: pw.garageConcrete,
      roomDrywallArea: pw.rooms - pw.block,
      partitionsMeasured: pw.measured,
      wetRooms: suites.wetRooms,
      kitchens: suites.rooms.kitchen || 0,
      kitchenettes: suites.rooms.kitchenette || 0,
      kitchenetteLength: suites.kitchenetteLength || 0,
      kitchenetteCooktops: suites.kitchenetteCooktops || 0,
      sharedKitchenLength: SH.kitchenLength,
      sharedLaundryMachines: SH.washers + SH.dryers,
      ...floorFinishes,
      amenityRooms,
      amenityKitchens: SH.kitchens || amenityRooms,
      vanities: (suites.rooms.fullBath || 0) + (suites.rooms.powder || 0),
      laundries: suites.rooms.laundry || 0,
      closets: suites.rooms.closet || 0,
      chutes: chute.count,
      chuteLength: chute.length,
      chuteRooms: chute.rooms,
      chuteIntakes: chute.intakes,
      chuteEquipmentSets: chute.roomsPerFloor,
      chuteRoomTileArea: chute.roomArea,
      chuteRoomWallTileArea: chute.wallTile,
      paintedDoors: suites.entryDoors + suites.interiorDoors + doors.common + doors.exteriorMan,
      ceilingPaintArea: (areasByCategory.residential ? areasByCategory.residential.net : 0) +
        (areasByCategory.common ? areasByCategory.common.net : 0) + floors.reduce((s, f) => s + f.parts.circulation, 0),
      plumbingFixtures: suites.fixtureCount + SH.kitchenSinks + SH.washers + 2 * SH.washrooms,
    };

    {
      const part3 = quantities.obcPart !== 9, bottom = floors.reduce((m, f) => Math.min(m, f.storey), Infinity);
      const offGround = (f) => { const on = sumS((s) => s.floor === f.label && s.tag === 'slabOnGrade'); return on > EPS ? 1 - on / f.area : 1; };
      const rough = p.structure.aboveGrade === 'woodFrame' ? 0 : Math.max(0, +(p.finishes || {}).roughCarpentry || 0);
      quantities.roughCarpentryHomes = rough * suites.count;
      quantities.roughCarpentryArea = rough * Math.max(0, gea - quantities.geaParking - saleableResidential);
      quantities.roughCarpentryEdge = rough * quantities.parapetLength;
      quantities.miscMetalsArea = part3 ? gea : 0;
      quantities.mailboxes = part3 ? suites.count : 0;
      quantities.signedHomes = part3 ? suites.count : 0;
      { const pShare = (f) => (f.area > EPS ? Math.min(1, f.uses.reduce((a, u) => a + (u.use === 'parking' ? u.area : 0), 0) / f.area) : 0), st = [...floors].sort((a, b) => a.z0 - b.z0);
        quantities.garageCeilingArea = (p.parking.ceilingInsulation ?? 1) * st.reduce((a, f, i) => { const up = st[i + 1], s = pShare(f); if (!(s > EPS)) return a;
          const over = up ? up.area * (1 - pShare(up)) : (aboveSite || []).reduce((b, x) => b + x.rects.reduce((c, r) => c + rArea(r), 0), 0); return a + s * Math.min(f.area, over); }, 0); }
      quantities.markedStalls = part3 ? mob.stalls : 0;
      quantities.suspendedParkingArea = part3 ? floors.filter((f) => f.storey > bottom).reduce((a, f) => a + f.uses.reduce((b, u) => b + (u.use === 'parking' ? u.area : 0), 0) * offGround(f), 0) : 0;
    }
    const services = (() => {
      const V = p.rules || {}, n = suites.count, part3 = quantities.obcPart !== 9;
      const chosen = ['inSuite', 'central', 'geothermal'].includes(p.services && p.services.heating) ? p.services.heating : 'auto';
      const wantsRadiant = !!p.services && p.services.delivery === 'radiant';
      const central = n > 0 && part3 && (chosen === 'central' || chosen === 'geothermal' || (chosen === 'auto' && (wantsRadiant || n >= (V.centralPlantSuites ?? 100))));
      const enclosure = above.length > 1 && roofEnclosure(p, above[above.length - 1]) ? above[above.length - 1] : null;
      const top = n > 0 ? above.filter((f) => f.type === 'residential' && f !== enclosure).reduce((a, f) => Math.max(a, f.z0), 0) : 0;
      const high = n > 0 && part3 && top > (V.highBuildingFloor ?? 18) + EPS;
      const topStorey = above.filter((f) => f !== enclosure && !((f.uses || []).length && f.uses.every((u) => u.use === 'mechanical')))
        .reduce((a, f) => (!a || f.z0 > a.z0 ? f : a), null);
      const topFloor = topStorey ? topStorey.z0 : 0, roofLevel = topStorey ? topStorey.z0 + topStorey.height : 0;
      const voiceOver = V.voiceOver ?? 36, voice = high && topFloor > voiceOver + EPS;
      const kw = high ? (V.generatorKw ?? 100) + Math.max(0, top - voiceOver) * (V.generatorKwPerM ?? 6.5) : 0;
      const smokeStairs = high && floors.length > above.length ? egress.stairs : 0;
      const pumpChoice = ['yes', 'no'].includes(p.services && p.services.firePump) ? p.services.firePump : 'auto';
      const pump = n > 0 && part3 && (pumpChoice === 'yes' || (pumpChoice === 'auto' && high));
      const storeysUp = above.length - (enclosure ? 1 : 0);
      const standpipe = part3 && egress.stairs > 0 && (storeysUp > (V.standpipeStoreys ?? 3) || roofLevel > (V.standpipeHeight ?? 14) + EPS);
      const sprinklered = part3 && quantities.sprinkleredArea > EPS;
      const storeys = above.length - (enclosure ? 1 : 0);
      const booster = part3 && storeys > (V.boosterOverStoreys ?? 6);
      const commercial = quantities.geaCommercial || 0, lifts = SL.column ? 0 : quantities.elevators || 0;
      const ownKva = SL.column ? 0 : n * (V.kvaPerSuite ?? 5) + commercial * (V.commercialKvaPerM2 ?? 0.05) + lifts * (V.kvaPerElevator ?? 20);
      const kva = SL.column && SL.serviceClass ? SL.serviceClass.loadKva || 0 : ownKva;
      const volts = V.serviceVolts ?? 208, amps = volts > 0 ? kva * 1000 / (Math.sqrt(3) * volts) : 0;
      const ownAmps = volts > 0 ? ownKva * 1000 / (Math.sqrt(3) * volts) : 0;
      const G = p.geothermal || {};
      let geo = null;
      if (central && chosen === 'geothermal') {
        const area = quantities.geaAbove, need = area * G.metresPerM2, needed = Math.ceil(need / G.depth - EPS);
        const fits = siteShared ? null : Math.floor(siteArea / (G.spacing * G.spacing) + EPS);
        const entered = G.boreholes != null && G.boreholes !== '';
        const holes = entered ? +G.boreholes : fits == null ? needed : Math.min(needed, fits);
        const length = holes * G.depth, covered = need > 0 ? Math.min(1, length / need) : 1;
        geo = { area, need, needed, fits, entered, holes, length, covered, plant: 1 - (1 - G.plantKept) * covered, utility: !!G.utilityOwned, setups: holes > 0 ? G.setups ?? 1 : 0 };
      }
      const radiant = central && wantsRadiant;
      return { radiant, wantsRadiant, standpipe, sprinklered, topFloor, roofLevel, voiceOver, voice, kw, smokeStairs, pumpChoice, pump, geo, chosen, central, top, high, booster, storeys, commercial, lifts, ownKva, kva, volts, amps, ownAmps, part3 };
    })();
    Object.assign(quantities, {
      heatingSystem: services.geo ? 'geothermal' : services.central ? 'central' : 'inSuite', centralPlant: services.central ? 1 : 0,
      radiantFloors: services.radiant ? 1 : 0, radiantFloorArea: services.radiant ? quantities.suiteArea || 0 : 0,
      radiantPlantKw: services.radiant ? (quantities.suiteArea || 0) * ((p.rules || {}).radiantWattsPerM2 ?? 45) / 1000 : 0,
      boreholes: services.geo ? services.geo.holes : 0, boreholeLength: services.geo ? services.geo.length : 0, boreholeSetups: services.geo ? services.geo.setups : 0,
      geothermalCovered: services.geo ? services.geo.covered : 0, loopPlantShare: services.geo ? services.geo.plant : 1,
      topResidentialFloorLevel: services.top, highBuildings: services.high ? 1 : 0, boosterPumps: services.booster ? 1 : 0,
      generatorKw: services.kw, voiceSystems: services.voice ? 1 : 0, smokeStairs: services.smokeStairs,
      firePumps: services.pump ? 1 : 0, firePumpLift: services.pump ? services.roofLevel : 0,
      sprinklerSystems: services.sprinklered ? 1 : 0, sprinklerValveFloors: services.sprinklered ? floors.length : 0,
      standpipeStairs: services.standpipe ? egress.stairs : 0, standpipeFloors: services.standpipe ? egress.stairs * floors.length : 0,
      ownLoadKva: services.ownKva, serviceLoadKva: services.kva, serviceAmps: services.amps, ownServiceAmps: services.ownAmps,
    });

    const outlineOf = (f) => JSON.stringify(f.ring || f.rects || f.rect, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
    const upArea = total(above, 'area');
    quantities.repeatedFloorArea = above.reduce((a, f, i) => a + (i && Math.abs(f.area - above[i - 1].area) < 0.5 && outlineOf(f) === outlineOf(above[i - 1]) ? f.area : 0), 0);
    quantities.repeatedFloorShare = upArea > EPS ? quantities.repeatedFloorArea / upArea : 0;

    const levelOf = Object.fromEntries(above.map((f) => [f.label, f.z0])), wallBy = {};
    for (const x of surfaces) if ((x.tag === 'wall' || x.tag === 'glazing') && levelOf[x.floor] != null) wallBy[x.floor] = (wallBy[x.floor] || 0) + x.area;
    const height = Tall.measure({ p, above, tall, storeys: services.storeys, roofLevel: services.roofLevel, topHome: services.top, part3: services.part3,
      wallAt: Object.entries(wallBy).map(([k, area]) => ({ z: levelOf[k], area })),
      roofEdges: Tall.roofEdges(surfaces),
      columns: concreteWork.columns.reduce((o, r) => ({ ...o, [r.floor]: (o[r.floor] || 0) + r.volume }), {}),
      coreWall: S.coreWallsAs === 'concrete' ? quantities.coreWallArea : 0, shearWall: quantities.demisingShearWallArea,
      elevators: SL.column ? 0 : quantities.elevators || 0, central: services.central, booster: services.booster, standpipeStairs: quantities.standpipeStairs, pump: services.pump,
      lowElevators: +p.core.lowElevators || 0, lowElevatorsTo: +p.core.lowElevatorsTo || 0, stairs: egress.stairs || 0, tank: +(p.extras || {}).sloshTank || 0, damper: +(p.extras || {}).massDamper || 0,
      homeFloors: above.filter((f) => (f.uses || []).some((u) => u.use === 'residential' && u.area > EPS)).length, wallArea: total(Object.values(wallBy).map((area) => ({ area })), 'area') });
    Object.assign(quantities, height.quantities);
    if (quantities.steadyTankAuto > EPS) Object.assign(quantities, { sloshTankVolume: quantities.steadyTankAuto, sloshTankConcrete: quantities.steadyTankAuto * SLOSH.concrete });
    { const F = p.foundation; quantities.raftCaissonConcrete = quantities.foundationType === 'raft' ? (+F.raftCaissons || 0) * Math.PI / 4 * F.raftCaissonDiameter ** 2 * F.raftCaissonLength : 0; }
    services.height = height;
    {
      const Q = quantities, conc = (on, a) => (on === 'concrete' ? a : 0), roofs = Q.concreteRoofArea * S.slabThickness, core = S.coreWallThicknessAs || S.coreWallThickness;
      const slabsBelow = sumS((s) => (s.tag === 'floorSlab' || s.tag === 'gradeSlab') && s.structure === 'concrete' && (s.tag === 'gradeSlab' || fromBelow.has(s.floor)), 'volume');
      const below = Q.foundationConcrete + Q.basementColumnConcrete + Q.basementWallArea * S.basementWallThickness + (Q.basementWallArea > 0 ? Q.deepWallConcrete : 0) + Q.groundSlabArea * S.slabOnGradeThickness + slabsBelow
        + Q.transferSlabArea * (S.transferThickness - S.gradeSlabThickness) + Q.basementDeckArea * S.gradeSlabThickness + conc(S.coreWallsAs, Q.coreWallBelowArea * core) + Q.crashWallBelow + Q.beamConcreteBelow
        + Q.garageConcreteWallArea * (S.shearWallThicknessAs || S.shearWallThickness);
      const aboveVolume = Q.concreteFloorVolume - slabsBelow + roofs + (Q.balconyArea + Q.openTerraceArea) * S.slabThickness + Q.aboveColumnConcrete + conc(S.coreWallsAs, (Q.coreWallArea - Q.coreWallBelowArea) * core)
        + Q.demisingShearWallArea * (S.shearWallThicknessAs || S.shearWallThickness) + conc(S.partyWallsAs, Q.partyWallArea * S.partyWallThickness)
        + conc(S.parapetsAs, Q.parapetLength * p.heights.parapet * S.parapetThickness) + Q.crashWallConcrete - Q.crashWallBelow + Q.sloshTankConcrete + Q.outriggerConcrete
        + Q.beamConcrete - Q.beamConcreteBelow + Q.crownWallConcrete + Q.bridgeColumnConcrete + Q.bridgeFloorConcrete + Q.bridgeRoofConcrete + Q.wallTransferConcrete;
      const pumped = Tall.pumping({ p, above, below, aboveVolume });
      Object.assign(quantities, { concretePlacedBelow: below, concretePlacedAbove: aboveVolume, pumpedConcrete: pumped.volume, pumpedShareAbove: pumped.share });
      height.working.push(...pumped.working);
    }

    const model = (() => {
      const V = p.rules || {}, n = suites.count, F = suites.fixtures || {}, Rm = suites.rooms || {};
      const resNet = (f) => (f.uses || []).filter((u) => u.use === 'residential').reduce((a, u) => a + (u.net || 0), 0);
      const suiteFloors = n > 0 ? above.filter((f) => resNet(f) > EPS) : [];
      const allNet = suiteFloors.reduce((a, f) => a + resNet(f), 0);
      const lowZ = floors.length ? Math.min(...floors.map((f) => f.z0)) : 0;
      const topF = suiteFloors.reduce((a, f) => (!a || f.z0 > a.z0 ? f : a), null);
      const wetGroups = (Rm.fullBath || 0) + (Rm.powder || 0) + (Rm.kitchen || 0) + (Rm.kitchenette || 0);
      const perStack = V.wetGroupsPerStack ?? 2;
      const stacks = suiteFloors.length && perStack > 0 ? Math.ceil(wetGroups / suiteFloors.length / perStack - EPS) : 0;
      const stackRun = topF ? topF.z0 + topF.height - lowZ : 0;
      const run = V.suiteFeederRun ?? 20;
      const feederFloors = suiteFloors.map((f) => ({ label: f.label, suites: n * resNet(f) / allNet, rise: f.z0 - lowZ }));
      const feederLength = feederFloors.reduce((a, x) => a + x.suites * (x.rise + run), 0);
      const lowA = V.smallHomeArea ?? 20, fullA = Math.max(lowA, V.smallHomeFullArea ?? 30), least = V.smallHomeServices ?? 0.5;
      const shareOf = (a) => (a <= lowA + EPS ? least : a >= fullA ? 1 : least + (1 - least) * (a - lowA) / (fullA - lowA));
      const small = suites.types.filter((t) => t.count > 0 && shareOf(t.areaEntered) < 1).map((t) => ({ name: t.name, count: t.count, area: t.areaEntered, share: shareOf(t.areaEntered) }));
      const serviceSets = n - small.reduce((a, t) => a + t.count * (1 - t.share), 0);
      const perSuite = V.alarmDevicesPerSuite ?? 2, perFloor = V.alarmDevicesPerFloor ?? 4, stairs = quantities.stairs || 0;
      const alarmDevices = n > 0 ? n * perSuite + suiteFloors.length * (perFloor + stairs) : 0;
      const corridorArea = n > 0 ? above.reduce((a, f) => a + ((f.parts && f.parts.circulation) || 0), 0) : 0;
      const nonSuiteArea = n > 0 ? Math.max(0, quantities.geaResidentialBuilding - saleableResidential) : 0;
      return { n, F, wetGroups, perStack, stacks, stackRun, suiteFloors: suiteFloors.length, lowZ, top: topF, run, feederFloors, feederLength, small, serviceSets,
        perSuite, perFloor, stairs, alarmDevices, corridorArea, nonSuiteArea };
    })();
    Object.assign(quantities, {
      fixtureWc: (model.F.wc || 0) + SH.washrooms, fixtureLavatory: (model.F.lavatory || 0) + SH.washrooms, fixtureTub: model.F.tubOrShower || 0,
      fixtureKitchenSink: (model.F.kitchenSink || 0) + SH.kitchenSinks, fixtureDishwasher: model.F.dishwasherConnection || 0, fixtureWasher: (model.F.washerBox || 0) + SH.washers,
      suiteFloors: model.suiteFloors, wetGroups: model.wetGroups, plumbingStacks: model.stacks,
      stackLength: model.stacks * model.stackRun, suiteFeederLength: model.feederLength, homeServiceSets: model.serviceSets, alarmDevices: model.alarmDevices,
      corridorArea: model.corridorArea, nonSuiteArea: model.nonSuiteArea,
      servicedBuildings: model.n > 0 && !SL.column ? 1 : 0,
    });
    const M = model, Q = quantities, w = [];
    if (M.n > 0 && M.top) {
      w.push(`Fixtures from the units' rooms${SH.kitchenSinks || SH.washers || SH.washrooms ? ` and the shared ones (${SH.kitchenSinks} kitchen sinks, ${SH.washers} washers${SH.washrooms ? `, ${SH.washrooms} washrooms with a water closet and a lavatory each` : ''})` : ''}: ${Q.fixtureWc} water closets + ${Q.fixtureLavatory} lavatories + ${Q.fixtureTub} tubs or showers + ` +
        `${Q.fixtureKitchenSink} kitchen sinks + ${Q.fixtureDishwasher} dishwashers + ${Q.fixtureWasher} washer boxes = ${Q.plumbingFixtures}`);
      w.push(`Stacks = ⌈${M.wetGroups} wet rooms (full baths, powder rooms, kitchens) ÷ ${M.suiteFloors} unit floors ÷ ${n2(M.perStack)} a stack⌉ = ${M.stacks}; ` +
        `stack length = ${M.stacks} × (top of ${M.top.label} at ${n2(M.top.z0 + M.top.height)} m − lowest floor at ${n2(M.lowZ)} m) = ${n2(Q.stackLength)} m`);
      w.push(`Unit feeders = Σ units on a floor × (its height above the lowest floor + ${n2(M.run)} m run): ` +
        M.feederFloors.map((x) => `${x.label} ${n2(x.suites)} × ${n2(x.rise + M.run)}`).join(' + ') + ` = ${n2(Q.suiteFeederLength)} m`);
      if (M.small.length) {
        w.push(`Home service sets (water heater, ERV, heat pump, panel, pipe runs) = ${M.n} units − ` +
          M.small.map((t) => `${t.count} ${t.name} of ${n2(t.area)} m² × (1 − ${n2(t.share)})`).join(' − ') + ` = ${n2(Q.homeServiceSets)}`);
      }
      w.push(`Fire alarm devices = ${M.n} units × ${n2(M.perSuite)} + ${M.suiteFloors} unit floors × (${n2(M.perFloor)} + ${M.stairs} stairs) = ${n2(Q.alarmDevices)}`);
      w.push(`Service size = ${n2(Q.serviceLoadKva)} kVA × 1000 ÷ (√3 × ${n2(services.volts)} V) = ${n2(Q.serviceAmps)} A`);
      w.push(`Corridors ${n2(Q.corridorArea)} m²; area that is not a unit = residential building ${n2(Q.geaResidentialBuilding)} m² − saleable ${n2(saleableResidential)} m² = ${n2(Q.nonSuiteArea)} m²`);
    }
    if (services.high) {
      const S = services, V = p.rules || {};
      w.push(`Emergency generator = ${n2(V.generatorKw ?? 100)} kW + ${n2(Math.max(0, S.top - S.voiceOver))} m of height over ${n2(S.voiceOver)} m × ${n2(V.generatorKwPerM ?? 6.5)} kW = ${n2(S.kw)} kW ` +
        `(top unit floor ${n2(S.top)} m above grade)`);
    }
    if (services.geo) {
      const g = services.geo, G = p.geothermal;
      w.push(`Borehole length = ${g.holes} boreholes × ${n2(G.depth)} m = ${n2(g.length)} m; the building needs ${n2(g.area)} m² above grade × ${n2(G.metresPerM2)} m a m² = ${n2(g.need)} m, ` +
        `or ⌈${n2(g.need)} ÷ ${n2(G.depth)}⌉ = ${g.needed} boreholes; ${g.fits == null ? 'the site is shared, so what fits is not checked' : `${g.fits} fit the site: ${n2(siteArea)} m² ÷ ${n2(G.spacing)}²`}`);
      w.push(`Central plant left = 1 − (1 − ${n2(G.plantKept)}) × ${n2(g.covered)} of the need covered = ${n2(g.plant)}`);
    }
    model.working = w;
    services.model = model;
    return { quantities, services };
  }

  return { measure };
})();

if (typeof module !== 'undefined') module.exports = BFQuantities;
