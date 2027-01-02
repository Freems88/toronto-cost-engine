
const BFInputs = (() => {
  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  const round6 = (v) => Math.round(v * 1e6) / 1e6;

  const pos = { positive: true };
  const share = { max: 1 };
  const count = (max) => ({ integer: true, ...(max != null ? { max } : {}) });
  const R = {
    'site.frontage': ['Lot frontage', 'm', { positive: true, max: 2000 }],
    'site.depth': ['Lot depth', 'm', { positive: true, max: 2000 }],
    'setbacks.front': ['Front setback', 'm'], 'setbacks.rear': ['Rear setback', 'm'],
    'setbacks.left': ['Left setback', 'm'], 'setbacks.right': ['Right setback', 'm'],
    'building.width': ['Fixed design width', 'm'], 'building.depth': ['Fixed design depth', 'm'],
    'belowGrade.shoringOffset': ['Shoring offset', 'm'], 'belowGrade.wallLength': ['Garage wall that is this building’s', 'm'],
    'partyShare.left': ['Share of the left party wall', '%', share], 'partyShare.right': ['Share of the right party wall', '%', share],
    'neighbourHeight.left': ['Left neighbour height', 'm'], 'neighbourHeight.right': ['Right neighbour height', 'm'],
    'shape.width': ['Notch width', 'm'], 'shape.depth': ['Notch depth', 'm'],
    'shape.fromStorey': ['Notch from storey', '', { integer: true, min: 1 }],
    'shape.placedAt': ['Notch placed on the plate at storey', '', { integer: true, min: 1 }],
    'shape.throughFrom': ['Courtyard right through from storey', '', { integer: true, min: 1 }],
    'shape.at': ['Rear courtyard from the left end', 'm'],
    'plateCap.area': ['Max tower plate', 'm2'], 'plateCap.podium': ['Podium storeys', '', count(200)],
    'shape.taperLeft': ['Taper, left side in at the rear', 'm', { anySign: true, min: -50, max: 50 }], 'shape.taperRight': ['Taper, right side in at the rear', 'm', { anySign: true, min: -50, max: 50 }],
    'shape.cut': ['Corner cut, along each wall', 'm', { max: 100 }],
    'floors.basement': ['Basement levels', '', count(20)], 'floors.commercial': ['Commercial storeys', '', count(200)],
    'floors.residential': ['Residential storeys', '', count(200)],
    'heights.basement': ['Basement floor height', 'm', pos], 'heights.p1': ['P1 height', 'm', pos],
    'heights.p1Services': ['P1 services zone', 'm'], 'heights.commercial': ['Commercial floor height', 'm', pos],
    'heights.residential': ['Residential floor height', 'm', pos], 'heights.parapet': ['Parapet height', 'm'],
    'heights.groundFloor': ['Ground floor height (residential)', 'm', pos],
    'heights.groundAboveGrade': ['Ground floor above grade', 'm'],
    'roof.pitch': ['Roof pitch (rise in 12)', '', { positive: true, max: 24 }], 'roof.overhang': ['Roof overhang', 'm', { max: 3 }], 'roof.guardLength': ['Glass guards on the roof', 'm'],
    'heights.soffitEdge': ['Soffit edge depth under an overhang', 'm', { positive: true, max: 3 }],
    'heights.mechTransferExtra': ['Mechanical transfer floor, extra height', 'm'],
    'bays.street': ['Street bays per floor', '', count(100)], 'bays.rear': ['Rear bays per floor', '', count(100)],
    'bays.left': ['Left bays per floor', '', count(100)], 'bays.right': ['Right bays per floor', '', count(100)],
    'bays.width': ['Bay width', 'm', { positive: true, min: 0.1 }], 'bays.projection': ['Bay projection', 'm'],
    'bays.glazing': ['Bay glazing', '%', share], 'bays.toStorey': ['Bays up to storey', '', count()],
    'balconies.street': ['Street balconies per floor', '', count(100)], 'balconies.rear': ['Rear balconies per floor', '', count(100)],
    'balconies.left': ['Left balconies per floor', '', count(100)], 'balconies.right': ['Right balconies per floor', '', count(100)],
    'balconies.width': ['Balcony width', 'm', { positive: true, min: 0.1 }], 'balconies.depth': ['Balcony depth', 'm'],
    'balconies.glazing': ['Recess back-wall glazing', '%', share], 'balconies.guardHeight': ['Balcony guard height', 'm'],
    'balconies.toStorey': ['Balconies up to storey', '', count()],
    'balconies.julietteWidth': ['Juliette width', 'm', { positive: true, min: 0.1 }],
    'porches.streetWidth': ['Street porch width', 'm'], 'porches.streetDepth': ['Street porch depth', 'm'],
    'porches.rearWidth': ['Rear porch width', 'm'], 'porches.rearDepth': ['Rear porch depth', 'm'],
    'porches.stairWidth': ['Porch step width', 'm', pos], 'porches.tread': ['Porch step tread', 'm', pos],
    'porches.guardHeight': ['Porch guard height', 'm'],
    'shared.kitchens': ['Shared kitchens', '', count(1000)], 'shared.kitchenLength': ['Shared kitchens: cabinet run', 'm'],
    'shared.kitchenSinks': ['Shared kitchens: sinks', '', count(1000)], 'shared.washers': ['Shared washers', '', count(1000)], 'shared.dryers': ['Shared dryers', '', count(1000)], 'shared.washrooms': ['Shared washrooms', '', count(1000)],
    'waste.chutes': ['Garbage chutes', '', count(100)], 'waste.roomsPerFloor': ['Chute rooms on a floor', '', { integer: true, positive: true, max: 100 }], 'waste.roomArea': ['Chute room area', 'm2'],
    'waste.roomWidth': ['Chute room width', 'm'], 'waste.wainscotHeight': ['Chute room wall tile height', 'm'],
    'glazing.storefront': ['Storefront glazing', '%', share], 'glazing.street': ['Street face glazing', '%', share],
    'glazing.rear': ['Rear face glazing', '%', share], 'glazing.side': ['Side glazing', '%', share], 'glazing.claddedShare': ['Cladding between window wall', '%', share],
    'glazing.windowWidth': ['Window width', 'm', { positive: true, min: 0.3 }],
    'glazing.groupSize': ['Windows per group', '', { integer: true, min: 1, max: 12 }], 'glazing.groupGap': ['Mullion between grouped windows', 'm', { max: 0.5 }], 'glazing.interiorArea': ['Interior glazing', 'm2'],
    'core.stairs': ['Stairs', '', count(100)], 'core.stairArea': ['Area per stair', 'm2'], 'core.scissorArea': ['Area per scissor stair shaft', 'm2'],
    'core.elevators': ['Elevators', '', count(100)], 'core.elevatorArea': ['Area per elevator shaft', 'm2'], 'core.elevatorStops': ['Stops per elevator', '', { max: 200 }],
    'core.lowElevators': ['Elevators to the lower floors only', '', count(100)], 'core.lowElevatorsTo': ['Top storey of those elevators', '', count(200)],
    'core.riserArea': ['Risers and shafts', 'm2'], 'core.serviceArea': ['Extra service room area', 'm2'],
    'core.stairRiser': ['Stair riser height', 'm', { positive: true, min: 0.05 }], 'core.stairGoing': ['Stair going', 'm'],
    'allowances.circulation': ['Circulation allowance', '%', share], 'allowances.walls': ['Walls allowance', '%', share],
    'allowances.services': ['Services allowance', '%', share],
    'partitions.overallRatio': ['Overall partition ratio', ''], 'partitions.parkingRatio': ['Parking partition ratio', ''],
    'partitions.commercialRatio': ['Retail and office partition ratio', ''], 'partitions.stairWidth': ['Stair width', 'm'],
    'partitions.coreWallLength': ['Core wall length per floor', 'm'],
    'partitions.checkTolerance': ['Partition check tolerance', '%'], 'finishes.roughCarpentry': ['Rough carpentry allowance', ''],
    'partitions.homesAcross': ['Units side by side', '', count(100)], 'partitions.homesAcrossFrom': ['Side by side from storey', '', count()], 'partitions.garageConcreteWalls': ['Ramp walls and walls between stalls', ''], 'partitions.blockStoreys': ['Block walls up to storey', '', count()],
    'parking.areaPerStall': ['Area per parking stall', 'm2', pos],
    'parking.ceilingInsulation': ['Share of the garage ceiling under heated rooms that is insulated', '%', share],
    'parking.pitStackers': ['Spaces in pit stackers', '', count()], 'parking.puzzleStackers': ['Spaces in semi-automated stackers', '', count()],
    'parking.carElevators': ['Car elevators', '', count(100)],
    'siteWorks.fenceLength': ['Fence length', 'm'], 'stormwater.volume': ['Stormwater tank', 'm3'], 'rules.stormStorage': ['Stormwater storage per m² of lot (m³)', ''],
    'siteWorks.hardscapeShare': ['Hardscape share', '%', share], 'siteWorks.driveShare': ['Drive and parking share', '%', share],
    'siteWorks.boulevardDepth': ['Boulevard depth', 'm'], 'siteWorks.streetTreeSpacing': ['Street tree spacing', 'm'],
    'demolition.area': ['Floor area to demolish', 'm2'],
    'extras.greenRoof': ['Green roof', 'm2'], 'extras.roofScreens': ['Screens on the roof', 'm2'], 'extras.solarPanels': ['Solar panels', 'm2'],
    'extras.platformLifts': ['Platform lifts', '', count(100)], 'extras.escalators': ['Escalators', '', count(200)], 'extras.elevatorStops': ['Stops of other elevators', '', count()],
    'extras.openFloorBeams': ['Floor on beams over open ground', 'm2'], 'extras.openTerraces': ['Terraces on their own slab over open ground', 'm2'], 'extras.retainingWalls': ['Retaining walls outside', 'm2'], 'extras.waterTreatment': ['Groundwater treatment systems', ''], 'extras.earthBerms': ['Earth berms', 'm3'], 'extras.firewalls': ['Firewalls inside the building', 'm2'], 'extras.basementGlass': ['Basement windows and patio doors', 'm2'],
    'extras.playgrounds': ['Playgrounds', 'm2'], 'extras.sportCourts': ['Outdoor sport courts', 'm2'],
    'extras.underpinning': ['Underpinning of old walls', 'm2'], 'extras.slidingEntrances': ['Automatic sliding entrances', '', count()], 'extras.revolvingDoors': ['Revolving doors', '', count()], 'extras.skylights': ['Skylights', '', count()], 'extras.dormers': ['Dormers', '', count()], 'extras.storageLockers': ['Storage lockers', '', count()], 'extras.balconyDividers': ['Balcony dividers', '', count()], 'extras.blinds': ['Homes with window blinds', '', count()], 'extras.windowWells': ['Window wells', '', count()], 'extras.ramps': ['Ramps outside', 'm2'], 'extras.canopies': ['Canopies over the doors', 'm2'], 'extras.outbuildings': ['Small separate sheds', 'm2'],
    'extras.commercialKitchens': ['Commercial kitchens', '', count(100)], 'extras.pools': ['Pools', ''], 'extras.sloshTank': ['Water tank that steadies a tower', 'm3'], 'extras.massDamper': ['Steel weight that steadies a tower (t)', ''],
    'extras.movedHouse': ['Old house moved aside and back', 'm2'], 'extras.keptHouse': ['Old buildings kept and renewed', 'm2'],
    'bridge.slab': ['Bridge slabs, thickness', 'm', { max: 3 }], 'bridge.floorBeam.width': ['Bridge floor beams, width', 'm', { max: 5 }], 'bridge.floorBeam.depth': ['Bridge floor beams, depth', 'm', { max: 5 }], 'bridge.roofBeam.width': ['Bridge roof beams, width', 'm', { max: 5 }], 'bridge.roofBeam.depth': ['Bridge roof beams, depth', 'm', { max: 5 }],
    'bridge.column': ['Bridge columns, side', 'm', { max: 5 }], 'bridge.wall': ['Bridge walls, thickness', 'm', { max: 3 }],
    'crown.steel': ['Steel behind a crown screen', 'kg/m2'], 'crown.wallThickness': ['Concrete wall behind a crown screen, thickness', 'm', { max: 3 }],
    'structure.beamConcrete': ['Concrete in a beam, by its formed area', 'm3/m2', { max: 5 }],
    'crashWall.length': ['Railway crash wall, length', 'm'], 'crashWall.height': ['Railway crash wall, height', 'm', { max: 100 }], 'crashWall.thickness': ['Railway crash wall, thickness', 'm', { max: 5 }],
    'crashWall.top': ['Railway crash wall, its top above grade', 'm', { max: 100 }], 'crashWall.turn': ['Railway crash wall, length round the corner', 'm'],
    'heritage.length': ['Heritage wall kept, length', 'm'], 'heritage.height': ['Heritage wall kept, height', 'm', { max: 100 }],
    'heritage.openings': ['Heritage wall: windows and doors', '%', share], 'heritage.caissonSpacing': ['Heritage frame: caisson spacing', 'm', { positive: true, min: 0.5 }],
    'heritage.caissonToe': ['Heritage frame: caisson depth past the dig', 'm'], 'heritage.caissonMin': ['Heritage frame: least caisson depth', 'm', pos],
    'geothermal.boreholes': ['Boreholes', '', count(10000)], 'geothermal.depth': ['Borehole depth', 'm', pos],
    'geothermal.spacing': ['Borehole spacing', 'm', { positive: true, min: 1 }], 'geothermal.metresPerM2': ['Borehole length per m² of floor (m)', '', pos],
    'geothermal.setups': ['Drilling setups', ''],
    'geothermal.plantKept': ['Central plant kept beside a full borefield (pumps)', '%', share],
    'tall.wallsFromStoreys': ['Tall building: walls thicken past storey', '', count(200)], 'tall.coreWallPerStorey': ['Tall building: core wall growth a storey', 'm', { max: 0.05 }],
    'tall.shearWallPerStorey': ['Tall building: shear wall growth a storey', 'm', { max: 0.05 }], 'tall.loadFactor': ['Tall building: load factor', '', pos],
    'tall.edgeTributary': ['Tall building: floor depth an outside column carries', 'm', pos], 'tall.columnSteel': ['Tall building: steel in a column', '%', { max: 0.08 }],
    'tall.strengthFrom': ['Tall building: concrete strength steps down from', '%', { max: 1 }], 'tall.strengthTo': ['Tall building: concrete at 35 MPa from', '%', { max: 1 }],
    'tall.elevatorTime': ['Elevator time for the full rise (s)', '', pos], 'tall.elevatorBaseSpeed': ['Elevator speed in the rate per stop (m/s)', ''],
    'tall.waterMax': ['Most water pressure at a fixture (kPa)', '', pos], 'tall.waterMin': ['Least water pressure at the top of a zone (kPa)', ''],
    'tall.loopHeight': ['Height of one water loop', 'm', pos], 'tall.hoseMin': ['Least pressure at a hose valve (kPa)', ''], 'tall.hoseMax': ['Most pressure at a hose valve (kPa)', '', pos],
    'tall.standpipeMax': ['Most pressure in a standpipe (kPa)', '', pos], 'tall.windFrom': ['Wind premium on walls from', 'm'],
    'tall.labourPerFloor': ['Labour lost a floor over the third', '%', { max: 0.1 }], 'tall.labourFromStoreys': ['Storeys whose labour the rates already carry', '', count(200)],
    'tall.outriggers': ['Sets of outrigger walls', '', count(20)], 'tall.outriggerThickness': ['Outrigger wall thickness', 'm', pos], 'tall.tallFrom': ['Very tall tower from', 'm', pos], 'tall.slenderTank': ['Water tank past height over width', '', pos],
    'tall.tankShare': ['Water tank a m² of floor (m³)', ''], 'tall.secondWaterFrom': ['Second water main from', 'm'],
    'tall.backupPumpFrom': ['Backup fire pumps from', 'm'], 'tall.sectionHeight': ['Height of one section of stairs and power', 'm', pos],
    'tall.screensFrom': ['Climbing screens past storey', '', count(300)], 'tall.windFull': ['Wind premium grows from', 'm', { min: 25 }],
    'tall.waterZones': ['Water pressure zones in all', '', count(20)], 'tall.loopBreaks': ['Breaks in the water loop', '', count(20)], 'tall.highFireZones': ['High fire zones', '', count(20)],
    'tall.backupPumps': ['Backup fire pumps', '', count(20)], 'tall.upperRooms': ['Electrical rooms part way up', '', count(20)],
    'tall.access.anchorsFrom': ['Roof anchors from', 'm', pos], 'tall.access.anchorSpacing': ['Roof anchor spacing', 'm', pos], 'tall.access.davitsFrom': ['Davit bases from', 'm', pos],
    'tall.access.davitsTo': ['Davits not allowed for drops over', 'm', pos], 'tall.access.davitSpacing': ['Davit base spacing', 'm', pos], 'tall.access.davitArms': ['Davit arms', '', count(100)], 'tall.bmu': ['BMUs (building maintenance units)', '', count(20)], 'tall.bmuTrack': ['BMU track along the roof', 'm'],
    'tall.pumpedShare': ['Concrete pumped below grade', '%', { max: 1 }], 'tall.pumpedPerStorey': ['More of the concrete pumped, a storey', '%', { max: 1 }],
    'mobility.bikeZone': ['Bicycle zone', '', { integer: true, oneOf: [1, 2] }],
    'mobility.nonResExemptArea': ['Bicycle exemption area', 'm2'], 'mobility.evResidentialShare': ['EV-ready share of stalls', '%', share],
    'mobility.visitorStalls': ['Visitor stalls', '', count()], 'mobility.eBikeShare': ['E-bike outlet share', '%', share],
    'mobility.bikeAreaSingle': ['Floor area per bicycle space, single tier', 'm2'],
    'mobility.bikeAreaStacked': ['Floor area per bicycle space, stacked', 'm2'],
    'terraces.privateDepth': ['Private terrace depth', 'm'],
    'amenity.outdoorPerSuite': ['Outdoor amenity per unit', 'm2'], 'amenity.outdoorMin': ['Outdoor amenity minimum', 'm2'],
    'doors.homeGarages': ['Homes with their own garage', '', count(1000)], 'doors.homeGarageWidth': ['Width of a home\u2019s garage door', 'm'],
    'doors.servicePerFloor': ['Service room doors per floor', '', count(1000)], 'doors.roofAccess': ['Roof access doors', '', count(1000)],
    'doors.retailRear': ['Retail rear doors', '', count(1000)], 'doors.loadingMan': ['Loading man doors', '', count(1000)],
    'doors.amenityDeck': ['Amenity deck doors', '', count(1000)],
    'structure.slabThickness': ['Suspended slab thickness', 'm', pos], 'structure.slabOnGradeThickness': ['Slab on grade thickness', 'm', pos],
    'structure.basementWallThickness': ['Basement wall thickness', 'm', pos], 'structure.rebarDensity': ['Rebar density (kg per m³)', ''],
    'structure.basementSlabThickness': ['Basement slab thickness', 'm', pos], 'structure.gradeSlabThickness': ['Slab at grade thickness', 'm', pos],
    'structure.podiumSlabThickness': ['Podium slab thickness', 'm', { positive: true, def: null }], 'structure.transferThickness': ['Transfer zone thickness', 'm', pos], 'structure.transferShare': ['Transfer zone share', '%', share],
    'structure.wallBeamWidth': ['Width of a beam under a stepped-in bearing wall', 'm', pos],
    'structure.coreWallThickness': ['Core wall thickness', 'm', pos], 'structure.shearDemisingShare': ['Shear wall share of demising walls', '%', share],
    'structure.shearWallThickness': ['Shear wall thickness', 'm', pos], 'structure.shearPieceLength': ['Length of a piece of concrete wall between homes', 'm'],
    'structure.aboveColumnShare': ['Columns above grade, share of the grid on a floor of homes', '%', share], 'structure.columnsPerWall': ['Columns the concrete walls between homes stand in for', '%', share],
    'structure.innerColumnShare': ['Inside columns on floors with no homes, share of the grid', '%', share],
    'structure.partyWallThickness': ['Party wall thickness (concrete)', 'm', pos],
    'structure.timberFromStorey': ['Wood, timber, steel or plank from storey', '', { integer: true, min: 1 }],
    'structure.toppingThickness': ['Topping on CLT floors', 'm'], 'structure.steelFrameKg': ['Steel frame in a wood or steel stud building (kg)', ''], 'structure.encapsulateAbove': ['Encapsulate above (storeys)', '', count()],
    'structure.timberGrid': ['Mass timber grid', 'm', { positive: true, min: 1 }],
    'structure.glulamBeamWidth': ['Glulam beam width', 'm', pos], 'structure.glulamBeamDepth': ['Glulam beam depth', 'm', pos],
    'structure.glulamColumnSize': ['Glulam column size', 'm', pos], 'structure.columnSize': ['Basement column size', 'm', pos],
    'structure.aboveColumnSize': ['Column size above grade', 'm', pos], 'structure.parapetThickness': ['Concrete parapet thickness', 'm', pos],
    'structure.formworkExtras': ['Formwork extras', '%', share],
    'structure.plankThickness': ['Hollowcore plank thickness', 'm', pos], 'structure.plankTopping': ['Topping on hollowcore plank', 'm'],
    'structure.plankSpan': ['Hollowcore plank span', 'm', pos], 'structure.deckConcrete': ['Concrete on a composite deck (m³ per m²)', 'm', pos],
    'structure.steelPerM2': ['Structural steel (kg per m² of floor)', ''],
    ...Object.fromEntries(['concrete', 'hollowcore', 'icf', 'steelDeck', 'lightGauge', 'woodFrame', 'massTimber'].map((k) =>
      [`structure.floorDepth.${k}`, [`Floor structural zone, ${{ concrete: 'concrete', hollowcore: 'block and plank', icf: 'ICF and plank', steelDeck: 'steel and deck', lightGauge: 'light-gauge steel', woodFrame: 'wood frame', massTimber: 'mass timber' }[k]}`, 'm']])),
    'foundation.workspace': ['Workspace round footings', 'm'], 'foundation.batter': ['Batter (h : v)', ''],
    'foundation.columnGrid': ['Column grid', 'm', { positive: true, min: 1 }],
    'foundation.stripWidth': ['Strip footing width', 'm', pos], 'foundation.stripDepth': ['Strip footing depth', 'm', pos],
    'foundation.padSize': ['Interior pad size', 'm', pos], 'foundation.perimeterPadSize': ['Perimeter pad size', 'm', pos],
    'foundation.padDepth': ['Pad depth', 'm', pos], 'foundation.frostDepth': ['Frost depth', 'm'],
    'foundation.frostWallThickness': ['Frost wall thickness', 'm', pos], 'foundation.stubSize': ['Stub column size', 'm', pos],
    'foundation.subbase': ['Granular sub-base', 'm'], 'foundation.spanFromGarage': ['Ground floor slab spans from the garage wall', 'm'], 'foundation.stepSlope': ['Footings beside the garage: rise from its foot (v : h)', ''], 'foundation.backfillReuse': ['Dug material reused as backfill', '%', share],
    'foundation.foundingDepth': ['Founding depth', 'm'], 'foundation.bearingPressure': ['Allowable bearing (kPa)', '', pos],
    'foundation.floorLoad': ['Concrete floor load (kPa)', ''], 'foundation.timberFloorLoad': ['Wood floor load (kPa)', ''],
    'foundation.deckFloorLoad': ['Steel deck floor load (kPa)', ''],
    'foundation.tallBearingPressure': ['Allowable bearing, tall building (kPa)', '', pos], 'foundation.frostBearing': ['Allowable bearing, pads past the garage (kPa)', ''], 'foundation.raftAbove': ['Raft above (share of plate)', ''],
    'foundation.tub.area': ['Stepped raft area', 'm²'], 'foundation.tub.edge': ['Stepped raft edge', 'm'], 'foundation.tub.dig': ['Stepped raft dig (m³)', ''],
    'foundation.tub.fill': ['Stepped raft fill (m³)', ''], 'foundation.tub.shoring': ['Stepped raft shoring', 'm²'],
    'foundation.shaleDepth': ['Depth to shale', 'm'], 'foundation.shaleWeathered': ['Weathered shale', 'm'], 'foundation.shaleShotcrete': ['Shotcrete on the shale face', '%', share], 'foundation.shaleProtection': ['Protection layer on the shale face', '%', share],
    'foundation.deepFrom': ['Depth from which each metre adds', 'm'], 'foundation.deepWallGrowth': ['Wall thicker for each metre deeper', 'm'], 'foundation.waterTaken': ['Water level taken for pumping', 'm'],
    'foundation.rigPlatformWidth': ['Drill rig platform width', 'm'], 'foundation.rigPlatformDepth': ['Drill rig platform depth', 'm'],
    'foundation.rigPlatformFrom': ['Dig that starts to need a drill rig platform', 'm'], 'foundation.rigPlatformFull': ['Dig that needs all of it', 'm'],
    'foundation.rampSlope': ['Truck ramp slope', '%', share], 'foundation.pitLabourLoss': ['Crews’ time lost a level down', '%', share],
    'foundation.shalePileSocket': ['Shoring piles into sound shale', 'm'], 'foundation.shalePileSpacing': ['Shoring piles apart', 'm', pos],
    'foundation.shaleBearing': ['Allowable bearing on shale (kPa)', '', pos],
    'foundation.caissonBearing': ['Caisson bearing on shale (kPa)', '', pos], 'foundation.caissonSocket': ['Caisson socket into shale', 'm'],
    'foundation.caissonMin': ['Caisson diameter, least', 'm', pos], 'foundation.caissonCapDepth': ['Caisson cap depth', 'm', pos],
    'foundation.deadShare': ['Dead share of the floor loads', '%', share], 'foundation.upliftFactor': ['Uplift margin', ''], 'foundation.anchorCapacity': ['Anchor capacity (kN)', '', pos],
    'foundation.anchorBond': ['Anchor length in shale', 'm'], 'foundation.anchorLength': ['Anchor length, no shale depth', 'm'],
    'foundation.raftCaissons': ['Caissons under the raft', '', count(500)], 'foundation.raftCaissonDiameter': ['Their diameter', 'm', pos], 'foundation.raftCaissonLength': ['Their length', 'm', pos],
    'foundation.groundwaterDepth': ['Groundwater depth', 'm'], 'foundation.raftThickness': ['Raft thickness', 'm', pos],
    'wall.claddingZone': ['Cladding and cavity', 'm'], 'wall.exteriorInsulation': ['Exterior insulation', 'm'],
    'wall.structure': ['Wall structure or stud', 'm'], 'wall.interiorFinish': ['Interior finish zone', 'm'],
    'wall.partyThickness': ['Party wall thickness', 'm'], 'wall.frameDepth': ['Window frame depth', 'm'],
    'rules.maxTowerPlate': ['Maximum tower floorplate', 'm2'], 'rules.tallFromStoreys': ['Tall building above (storeys)', '', count()],
    'rules.scissorFromStoreys': ['Scissor stairs from (storeys)', '', count()], 'rules.towerFromStorey': ['Tower floors from storey', '', count()], 'guidelines.streetWidth': ['Street width for the City guidelines', 'm'], 'rules.maxSuiteDepth': ['Maximum unit depth', 'm'],
    'rules.centralPlantSuites': ['Central water loop from (units)', '', count()], 'rules.largeServiceSuites': ['Larger water service from (units)', '', count()],
    'rules.boosterOverStoreys': ['Booster pump over (storeys)', '', count()], 'rules.highBuildingFloor': ['High building floor level', 'm'],
    'rules.standpipeStoreys': ['Standpipe over (storeys)', ''], 'rules.standpipeHeight': ['Standpipe over (top ceiling)', 'm'],
    'rules.voiceOver': ['Voice communication over (top storey)', 'm'], 'rules.generatorKw': ['Emergency generator (kW)', ''],
    'rules.generatorKwPerM': ['Emergency generator per metre of extra height (kW)', ''],
    'rules.transformerOverKva': ['Transformer over (kVA)', ''], 'rules.kvaPerSuite': ['Load per unit (kVA)', ''],
    'rules.commercialKvaPerM2': ['Commercial load per m² (kVA)', ''], 'rules.kvaPerElevator': ['Load per elevator (kVA)', ''],
    'rules.parcelFit': ['Parcel fit tolerance', '%'],
    'rules.retailMinFrontage': ['Retail minimum frontage', 'm'], 'rules.multiplexServiceSuites': ['Multiplex service unit count', '', count()], 'rules.part9Storeys': ['Storeys priced as a house', '', count()], 'rules.firewallParts': ['Parts between firewalls', '', count()], 'rules.treeSoilDepth': ['Tree soil depth in open ground', 'm'],
    'sprinklers.windowSprinklers': ['Window sprinklers', '', count(10000)],
    'rules.wetGroupsPerStack': ['Wet rooms per plumbing stack', '', pos], 'rules.suiteFeederRun': ['Unit feeder horizontal run', 'm'],
    'rules.radiantWattsPerM2': ['Radiant floors: plant size (W per m² of home)', ''], 'rules.radiantDuctShare': ['Radiant floors: ductwork kept', '%', share],
    'rules.smallHomeServices': ['Services in a very small home (share of a full set)', '%', share], 'rules.smallHomeArea': ['Very small home, up to', 'm2'],
    'rules.smallHomeFullArea': ['Full set of services from', 'm2'],
    'rules.alarmDevicesPerSuite': ['Fire alarm devices per unit', ''], 'rules.alarmDevicesPerFloor': ['Fire alarm devices per unit floor', ''],
    'rules.serviceVolts': ['Service voltage (3 phase)', 'V', pos],
    'beyondLotLine.left': ['Street or lane past the left lot line', 'm'], 'beyondLotLine.right': ['Street or lane past the right lot line', 'm'],
    'beyondLotLine.rear': ['Street or lane past the rear lot line', 'm'],
    'egress.corridorWidth': ['Corridor width', 'm'], 'egress.corridorLengthFactor': ['Corridor length share', '%'],
    'egress.corridorStairs': ['Corridor stairs', '', count(100)], 'egress.coreLobbyArea': ['Lobby per core', 'm2'], 'egress.exteriorStairLanding': ['Exterior stair landing per floor', 'm2'],
    'egress.maxPlatePerCore': ['Maximum floor area per core', 'm2', pos],
  };
  const BIKE = { unitLong: 'long-term per unit', unitShort: 'short-term per unit', retailLong: 'retail long-term', retailShort: 'retail short-term', officeLong: 'office long-term', officeShort: 'office short-term' };
  const BLANK = new Set(['siteWorks.fenceLength', 'stormwater.volume', 'belowGrade.wallLength', 'geothermal.boreholes', 'crashWall.top', 'crashWall.turn', 'neighbourHeight.left', 'neighbourHeight.right', 'heights.p1', 'heights.groundFloor', 'shape.at', 'shape.placedAt', 'shape.throughFrom', 'bays.toStorey', 'balconies.toStorey', 'waste.chutes', 'terraces.privateDepth',
    'structure.rebarDensity', 'structure.shearDemisingShare', 'structure.aboveColumnShare', 'foundation.foundingDepth', 'foundation.groundwaterDepth', 'foundation.shaleDepth',
    'partitions.overallRatio', 'partitions.parkingRatio', 'partitions.commercialRatio']);
  const SKIP = new Set(['suites', 'useMix', 'stepbacks', 'bylaw', 'spatialSeparation', 'siteLayer', 'townhouse', 'guidelines.rules']);

  const unitText = (v, unit) => (unit === '%' ? `${round6(v * 100)}%` : unit === 'm' ? `${round6(v)} m` : unit === 'm2' ? `${round6(v)} m²` : String(round6(v)));
  const quote = (v) => (typeof v === 'string' ? `“${v.slice(0, 30)}”` : v === null ? 'blank' : Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'a group' : String(v));
  const toNumber = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);

  function checkNumber(v, { unit = '', positive = false, min = null, max = null, integer = false, oneOf = null, anySign = false, def = null, blank = false } = {}) {
    if (v === null || v === undefined || v === '') {
      if (blank) return { value: v };
      return { value: def, kind: 'blank', problem: 'is blank' };
    }
    let n = toNumber(v);
    if (!Number.isFinite(n)) return { value: def, kind: 'notNumber', problem: `${quote(v)} is not a number` };
    if (oneOf && !oneOf.includes(n)) return { value: def, kind: 'notAllowed', problem: `${unitText(n, unit)} is not one of ${oneOf.join(' or ')}` };
    if (positive && n <= 0) return { value: def, kind: 'notPositive', problem: `${unitText(n, unit)} must be more than 0` };
    if (!anySign && n < 0) return { value: def === null ? null : Math.max(0, min || 0), kind: 'negative', problem: `${unitText(n, unit)} can’t be negative` };
    if (min != null && n < min) return { value: min, kind: 'low', problem: `${unitText(n, unit)} is under the least possible, ${unitText(min, unit)}` };
    if (max != null && n > max) return { value: max, kind: 'high', problem: `${unitText(n, unit)} is over ${unitText(max, unit)}` };
    if (integer && !Number.isInteger(n)) return { value: Math.round(n), kind: 'notWhole', problem: `${unitText(n, unit)} must be a whole number` };
    return { value: n };
  }

  function editor(root) {
    const issues = [], copied = new Set();
    let out = root;
    const own = (o) => (Array.isArray(o) ? o.slice() : { ...o });
    function set(path, value) {
      if (!copied.has(out)) { out = own(out); copied.add(out); }
      let node = out;
      for (let i = 0; i < path.length - 1; i++) {
        let next = node[path[i]];
        if (!copied.has(next)) { next = own(next); copied.add(next); node[path[i]] = next; }
        node = next;
      }
      const k = path[path.length - 1];
      if (value === undefined) delete node[k]; else node[k] = value;
    }
    function report(path, entered, label, unit, r, action) {
      const used = r.value;
      const act = action || (used === undefined ? 'It is ignored.' : used === null ? 'It is left blank.'
        : r.kind === 'notNumber' || r.kind === 'blank' || r.kind === 'notPositive' || r.kind === 'notAllowed' ? `The default, ${unitText(used, unit)}, is used.`
          : `Counted as ${unitText(used, unit)}.`);
      issues.push({ path: path.join('.'), label, entered, used: used === undefined ? null : used, kind: r.kind,
        message: `${label}: ${r.problem}. ${act}` });
    }
    function field(path, v, label, opts, drop = false) {
      const r = checkNumber(v, opts);
      if (r.value !== v) {
        const value = r.kind && drop && (r.kind === 'notNumber' || r.kind === 'blank') ? undefined : r.value;
        if (r.kind) report(path, v, label, opts.unit || '', { ...r, value });
        set(path, value);
        return value;
      }
      return v;
    }
    return { issues, set, report, field, get out() { return out; } };
  }

  const ring = (v) => Array.isArray(v) && v.every((pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(toNumber(pt[0])) && Number.isFinite(toNumber(pt[1])));

  function check(p, D) {
    const E = editor(p);
    const SL = (p && p.siteLayer) || {};
    const free = (key) => (!!SL.placed && key.startsWith('setbacks.')) || (!!SL.limitsSet && key.startsWith('beyondLotLine.'));
    (function walk(def, val, path) {
      for (const [k, d] of Object.entries(def)) {
        const at = [...path, k], key = at.join('.'), v = val[k];
        if ((!path.length && SKIP.has(k)) || SKIP.has(key)) continue;
        if (isObj(d)) {
          if (!isObj(v)) { E.report(at, v, key, '', { value: null, kind: 'notGroup', problem: `${quote(v)} is not a set of inputs` }, 'The defaults are used.'); E.set(at, d); continue; }
          walk(d, v, at);
          continue;
        }
        const bike = key.startsWith('mobility.bikeRates.');
        const rule = R[key] || (bike ? [`Bicycle rate, zone ${at[2]}, ${BIKE[k] || k}`, ''] : null);
        if (!rule && typeof d !== 'number' && !BLANK.has(key)) continue;
        const [label, unit, more] = rule || [key, ''];
        E.field(at, v, label, { ...(more || {}), unit, def: d, blank: BLANK.has(key), anySign: free(key) || !!(more && more.anySign) });
      }
    })(D, p, []);

    const q = () => E.out;
    if (p.stepbacks != null) {
      if (!Array.isArray(p.stepbacks)) { E.report(['stepbacks'], p.stepbacks, 'Stepbacks', '', { value: undefined, kind: 'notGroup', problem: `${quote(p.stepbacks)} is not a list of stepbacks` }); E.set(['stepbacks'], []); }
      else {
        const keep = p.stepbacks.filter((row, i) => {
          if (isObj(row) && Number.isFinite(toNumber(row.fromStorey))) return true;
          E.report(['stepbacks', i], row, `Stepback row ${i + 1}`, '', { value: undefined, kind: 'notNumber', problem: 'has no storey it starts at' });
          return false;
        });
        if (keep.length !== p.stepbacks.length) E.set(['stepbacks'], keep);
        keep.forEach((row, i) => {
          E.field(['stepbacks', i, 'fromStorey'], row.fromStorey, `Stepback row ${i + 1}, from storey`, { integer: true, min: 1, def: 1 });
          for (const side of ['front', 'rear', 'left', 'right']) {
            if (row[side] == null) continue;
            E.field(['stepbacks', i, side], row[side], `Stepback row ${i + 1}, ${side}`, { unit: 'm', anySign: true, def: 0 }, true);
          }
          if (row.cut != null) E.field(['stepbacks', i, 'cut'], row.cut, `Stepback row ${i + 1}, corner cut`, { unit: 'm', def: 0 }, true);
        });
      }
    }
    const BR = p.balconies && p.balconies.rows;
    if (BR != null) {
      if (!Array.isArray(BR)) { E.report(['balconies', 'rows'], BR, 'Balcony rows', '', { value: undefined, kind: 'notGroup', problem: `${quote(BR)} is not a list of balcony rows` }); E.set(['balconies', 'rows'], []); }
      else {
        const FACES = ['street', 'rear', 'left', 'right', 'corner'], TYPES = ['recessed', 'projecting', 'juliette'];
        const keep = BR.filter((row, i) => {
          const why = !isObj(row) ? 'is not a row' : !FACES.includes(row.face) ? `has no face (${FACES.join(', ')})`
            : !TYPES.includes(row.type) ? `has no type (${TYPES.join(', ')})` : !/\d/.test(String(row.floors == null ? '' : row.floors)) ? 'names no storeys' : null;
          if (!why) return true;
          E.report(['balconies', 'rows', i], row, `Balcony row ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: why });
          return false;
        });
        if (keep.length !== BR.length) E.set(['balconies', 'rows'], keep);
        keep.forEach((row, i) => {
          const no = BR.indexOf(row) + 1;
          E.field(['balconies', 'rows', i, 'count'], row.count, `Balcony row ${no}, count`, { integer: true, max: 100, def: 0 });
          for (const f of ['width', 'depth', 'guard']) {
            if (row[f] == null || row[f] === '') continue;
            E.field(['balconies', 'rows', i, f], row[f], `Balcony row ${no}, ${f}`, { unit: 'm', positive: true, def: null }, true);
          }
        });
      }
    }
    const LS = p.core && p.core.lowerStairs;
    if (LS != null) {
      const okRow = (r) => r && typeof r === 'object' && Number.isInteger(toNumber(r.from)) && Number.isInteger(toNumber(r.to)) && toNumber(r.to) > toNumber(r.from);
      if (!Array.isArray(LS)) { E.report(['core', 'lowerStairs'], LS, 'Stairs in the lower floors', '', { value: undefined, kind: 'notGroup', problem: `${quote(LS)} is not a list of stairs` }); E.set(['core', 'lowerStairs'], []); }
      else if (!LS.every(okRow)) {
        LS.forEach((r, i) => { if (!okRow(r)) E.report(['core', 'lowerStairs', i], r, `Stair ${i + 1} in the lower floors`, '', { value: undefined, kind: 'notGroup', problem: 'needs a whole storey to start at and a higher one to end at' }); });
        E.set(['core', 'lowerStairs'], LS.filter(okRow));
      }
    }
    const OC = p.structure && p.structure.openColumns;
    if (OC != null) {
      const more = (v) => toNumber(v) > 0;
      const okCol = (r) => isObj(r) && Number.isInteger(toNumber(r.count)) && more(r.count) && more(r.height) && (r.round != null ? more(r.round) : more(r.width) && more(r.depth)) &&
        (r.at == null || (Array.isArray(r.at) && r.at.length === toNumber(r.count) && r.at.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => Number.isFinite(toNumber(v))))));
      if (!Array.isArray(OC)) { E.report(['structure', 'openColumns'], OC, 'Columns standing outside', '', { value: undefined, kind: 'notGroup', problem: `${quote(OC)} is not a list of columns` }); E.set(['structure', 'openColumns'], []); }
      else if (!OC.every(okCol)) {
        OC.forEach((r, i) => { if (!okCol(r)) E.report(['structure', 'openColumns', i], r, `Columns standing outside, row ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: 'needs a whole count, a height and a size, and a place for each one if places are given' }); });
        E.set(['structure', 'openColumns'], OC.filter(okCol));
      }
    }
    const CN = p.structure && p.structure.canopies;
    if (CN != null) {
      const okRoof = (r) => isObj(r) && ['x', 'y'].every((k) => Number.isFinite(toNumber(r[k]))) && ['width', 'depth', 'top'].every((k) => toNumber(r[k]) > 0) && (r.thick == null || toNumber(r.thick) > 0);
      if (!Array.isArray(CN) || !CN.every(okRoof)) { E.report(['structure', 'canopies'], CN, 'Canopies drawn', '', { value: undefined, kind: 'notGroup', problem: 'each needs x, y, width, depth and top' }); E.set(['structure', 'canopies'], Array.isArray(CN) ? CN.filter(okRoof) : []); }
    }
    const rowsOf = (path, what, good, why) => {
      const R = path.reduce((o, k) => (o ? o[k] : o), p);
      if (R == null) return;
      if (!Array.isArray(R)) { E.report(path, R, what, '', { value: undefined, kind: 'notGroup', problem: `${quote(R)} is not a list` }); E.set(path, []); return; }
      const fine = (r) => isObj(r) && good(r);
      if (R.every(fine)) return;
      R.forEach((r, i) => { if (!fine(r)) E.report([...path, i], r, `${what}, row ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: why }); });
      E.set(path, R.filter(fine));
    };
    const some = (v) => v != null && v !== '' && toNumber(v) > 0, okNum = (r, keys) => keys.every((k) => r[k] == null || r[k] === '' || toNumber(r[k]) >= 0);
    const points = (list, n) => Array.isArray(list) && list.every((q) => Array.isArray(q) && q.length === n && q.every((v) => Number.isFinite(toNumber(v))));
    rowsOf(['crown', 'screens'], 'Crown screens', (r) => okNum(r, ['area', 'length', 'height', 'steel', 'backupArea', 'thickness']) && (r.path == null || points(r.path, 2)) && (r.panels == null || (Array.isArray(r.panels) && r.panels.every((q) => points(q, 3))))
      && (some(r.area) || some(r.backupArea) || (r.panels || []).length > 0 || (some(r.height) && (some(r.length) || (r.path || []).length > 1))), 'needs an area, or a length and a height');
    rowsOf(['wall', 'fins'], 'Metal fins', (r) => okNum(r, ['length', 'count', 'height', 'spacing', 'depth']) && (!r.face || ['street', 'rear', 'left', 'right'].includes(r.face)) && (!r.run || ['up', 'across'].includes(r.run))
      && (some(r.length) || (some(r.count) && some(r.height)) || some(r.spacing) || r.run === 'across'), 'needs a length, a count and a height, or a spacing');
    rowsOf(['wall', 'frames'], 'Frames before the balconies', (r) => okNum(r, ['spacing', 'width', 'bands', 'band', 'off']) && (!r.face || ['street', 'rear', 'left', 'right'].includes(r.face)) && ((some(r.spacing) && some(r.width)) || (some(r.bands) && some(r.band))), 'needs piers (a spacing and a width) or bands (a count and a height)');
    const BRCLAD = ['brick', 'stone', 'porcelain', 'precast', 'metalPanel', 'metalSiding', 'fibreCement'];
    rowsOf(['bridge', 'rows'], 'Bridges', (r) => okNum(r, ['height', 'glass', 'spandrel', 'band', 'parapet', 'columns', 'columnClear', 'columnFace', 'doors', 'joints', 'share']) && [r.at, r.to].every((q) => q == null || points([q], 2)) && (r.columnsAt == null || (Array.isArray(r.columnsAt) && r.columnsAt.every((v) => Number.isFinite(toNumber(v))))) && some(r.length) && some(r.width) && BRCLAD.includes(r.cladding) && (!r.bandCladding || BRCLAD.includes(r.bandCladding)),
      `needs a length, a width and a cladding (${BRCLAD.join(', ')})`);
    rowsOf(['structure', 'beams'], 'Concrete beams', (r) => okNum(r, ['form', 'concrete', 'count', 'length', 'width', 'depth']) && (some(r.form) || (some(r.length) && some(r.width) && some(r.depth))), 'needs its formed area, or a length, a width and a depth');
    const WF = p.wall && p.wall.faces;
    if (WF != null) {
      if (!Array.isArray(WF)) { E.report(['wall', 'faces'], WF, 'Wall rows', '', { value: undefined, kind: 'notGroup', problem: `${quote(WF)} is not a list of wall rows` }); E.set(['wall', 'faces'], []); }
      else {
        const FACES = ['street', 'rear', 'left', 'right'], CLADS = ['mixed', 'fibreCement', 'metalPanel', 'metalSiding', 'brick', 'stone', 'porcelain', 'precast', 'stucco', 'perforated', 'none', 'kept'], BACKS = ['steelStud', 'block', 'woodStud', 'clt', 'none'];
        const keep = WF.filter((row, i) => {
          const blank = (v) => v == null || v === '';
          const why = !isObj(row) ? 'is not a row' : !CLADS.includes(row.cladding) ? `has no cladding (${CLADS.join(', ')})`
            : !blank(row.face) && !FACES.includes(row.face) ? `has a face that is not one of ${FACES.join(', ')}`
              : !blank(row.backup) && !BACKS.includes(row.backup) ? `has a backup that is not one of ${BACKS.join(', ')}`
                : !blank(row.floors) && !/\d/.test(String(row.floors)) ? 'names no storeys' : null;
          if (!why) return true;
          E.report(['wall', 'faces', i], row, `Wall row ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: why });
          return false;
        });
        if (keep.length !== WF.length) E.set(['wall', 'faces'], keep);
        keep.forEach((row, i) => { if (row.share != null) E.field(['wall', 'faces', i, 'share'], row.share, `Wall row ${WF.indexOf(row) + 1}, share`, { max: 1, def: 1 });
          if (row.between != null) E.field(['wall', 'faces', i, 'between'], row.between, `Wall row ${WF.indexOf(row) + 1}, cladding between window wall`, { max: 1, def: 1 }); });
      }
    }
    const HP = p.heritage && p.heritage.pieces;
    if (HP != null) {
      if (!Array.isArray(HP) || !HP.every(isObj)) { E.report(['heritage', 'pieces'], HP, 'Heritage wall pieces', '', { value: null, kind: 'notGroup', problem: 'is not a list of lengths and heights' }); E.set(['heritage', 'pieces'], null); }
      else HP.forEach((r, i) => {
        for (const [k, what] of [['length', 'length'], ['from', 'bottom'], ['to', 'top']]) E.field(['heritage', 'pieces', i, k], r[k] == null && k === 'from' ? 0 : r[k], `Heritage wall piece ${i + 1}, ${what}`, { unit: 'm', def: 0 });
      });
    }
    const HR = p.heritage && p.heritage.roofs;
    if (HR != null) {
      if (!Array.isArray(HR) || !HR.every((r) => isObj(r) && /^[LB]\d+$/.test(r.floor))) { E.report(['heritage', 'roofs'], HR, 'Old roofs kept', '', { value: null, kind: 'notGroup', problem: 'is not a list of floors (L4) and areas' }); E.set(['heritage', 'roofs'], null); }
      else HR.forEach((r, i) => {
        E.field(['heritage', 'roofs', i, 'area'], r.area, `Old roof ${i + 1}, area on plan`, { unit: 'm2', def: 0 });
        if (r.parapet != null) E.field(['heritage', 'roofs', i, 'parapet'], r.parapet, `Old roof ${i + 1}, parapet`, { unit: 'm', def: 0 });
        if (r.slope != null) E.field(['heritage', 'roofs', i, 'slope'], r.slope, `Old roof ${i + 1}, slope over plan`, { min: 1, max: 3, def: 1.2 });
      });
    }
    const CP = p.contracts && p.contracts.prices;
    if (CP != null) {
      const okRow = (r) => isObj(r) && toNumber(r.amount) > 0 && /^\d{4}-(0[1-9]|1[0-2])/.test(String(r.date)) && Array.isArray(r.items) && r.items.length > 0 && (r.includes == null || Array.isArray(r.includes))
        && (r.divisions == null || (isObj(r.divisions) && Object.values(r.divisions).every((v) => toNumber(v) >= 0)));
      if (!Array.isArray(CP)) { E.report(['contracts', 'prices'], CP, 'Contract prices', '', { value: undefined, kind: 'notGroup', problem: 'is not a list of contracts' }); E.set(['contracts', 'prices'], []); }
      else if (!CP.every(okRow)) {
        CP.forEach((r, i) => { if (!okRow(r)) E.report(['contracts', 'prices', i], r, `Contract price ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: 'needs an amount, its month and the cost lines it covers' }); });
        E.set(['contracts', 'prices'], CP.filter(okRow));
      }
    }
    const WX = p.wall && p.wall.extra;
    if (WX != null) {
      if (!Array.isArray(WX) || !WX.every((r) => isObj(r) && /\d/.test(String(r.floors == null ? '' : r.floors)))) { E.report(['wall', 'extra'], WX, 'Wall beyond the outline', '', { value: undefined, kind: 'notGroup', problem: 'is not a list of storeys and lengths' }); E.set(['wall', 'extra'], []); }
      else WX.forEach((r, i) => E.field(['wall', 'extra', i, 'length'], r.length, `Wall beyond the outline, row ${i + 1}`, { unit: 'm', def: 0 }));
    }
    const num = (v) => v == null || v === '' || Number.isFinite(+v);
    rowsOf(['belowGrade', 'rows'], 'Garage levels as drawn', (r) => okNum(r, ['left', 'right', 'front', 'rear']) && num(r.level) && (!r.outline || (Array.isArray(r.outline) && r.outline.length >= 3 && r.outline.every((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)))),
      'needs distances from the lot lines, or an outline of at least three points');
    const WM = p.wall && p.wall.meets;
    if (WM != null) {
      const okRow = (r) => isObj(r) && /\d/.test(String(r.floors == null ? '' : r.floors)) && ['street', 'rear', 'left', 'right'].includes(r.face) && ['open', 'theirs', 'own'].includes(r.as);
      if (!Array.isArray(WM) || !WM.every(okRow)) { E.report(['wall', 'meets'], WM, 'Walls against another building', '', { value: undefined, kind: 'notGroup', problem: 'is not a list of storeys, a face and open, theirs or own' }); E.set(['wall', 'meets'], []); }
      else WM.forEach((r, i) => ['at', 'length'].forEach((k) => { if (r[k] != null) E.field(['wall', 'meets', i, k], r[k], `Wall against another building, row ${i + 1}, ${k === 'at' ? 'start' : 'length'}`, { unit: 'm', def: 0 }); }));
    }
    const HS = p.egress && p.egress.homeStairs;
    if (HS != null) {
      if (!Array.isArray(HS) || !HS.every(isObj)) { E.report(['egress', 'homeStairs'], HS, 'Home stairs', '', { value: undefined, kind: 'notGroup', problem: 'is not a list of stairs' }); E.set(['egress', 'homeStairs'], []); }
      else HS.forEach((row, i) => {
        const at = (f) => ['egress', 'homeStairs', i, f], name = `Home stairs row ${i + 1}`;
        if (row.count != null) E.field(at('count'), row.count, `${name}, count`, { integer: true, max: 200, def: 1 });
        if (row.risers != null) E.field(at('risers'), row.risers, `${name}, risers`, { integer: true, positive: true, max: 200, def: null }, true);
        if (row.landing != null) E.field(at('landing'), row.landing, `${name}, landing`, { unit: 'm', positive: true, def: null }, true);
        if (row.width != null) E.field(at('width'), row.width, `${name}, width`, { unit: 'm', positive: true, def: null }, true);
        for (const f of ['x', 'y']) if (row[f] != null) E.field(at(f), row[f], `${name}, ${f}`, { unit: 'm', anySign: true, def: null }, true);
      });
    }
    for (const [k, label] of [['useMix', 'Uses on each floor'], ['suites', 'Unit mix']]) {
      if (p[k] === D[k] || isObj(p[k])) continue;
      E.report([k], p[k], label, '', { value: undefined, kind: 'notGroup', problem: `${quote(p[k])} is not a set of inputs` }, 'The defaults are used.');
      E.set([k], D[k]);
    }
    if (p.allowances && isObj(p.allowances.halls)) for (const [band, v] of Object.entries(p.allowances.halls)) {
      if (v != null) E.field(['allowances', 'halls', band], v, `Hall, ${band}`, { unit: 'm2', def: null }, true);
    }
    if (p.partitions && isObj(p.partitions.demisingLengths)) for (const [band, v] of Object.entries(p.partitions.demisingLengths)) {
      if (v != null) E.field(['partitions', 'demisingLengths', band], v, `Walls between homes, ${band}`, { unit: 'm', def: null }, true);
    }
    if (p.finishes && isObj(p.finishes) && p.finishes.kitchens != null && !['basic', 'standard', 'high'].includes(p.finishes.kitchens)) {
      E.report(['finishes', 'kitchens'], p.finishes.kitchens, 'Kitchen finish level', '', { value: 'standard', kind: 'notAllowed', problem: `${quote(p.finishes.kitchens)} is not one of basic, standard or high` });
      E.set(['finishes', 'kitchens'], 'standard');
    }
    if (p.doors && isObj(p.doors) && p.doors.balconyGrade != null && !['home', 'heavy'].includes(p.doors.balconyGrade)) {
      E.report(['doors', 'balconyGrade'], p.doors.balconyGrade, 'Balcony door grade', '', { value: 'home', kind: 'notAllowed', problem: `${quote(p.doors.balconyGrade)} is not one of home or heavy` });
      E.set(['doors', 'balconyGrade'], 'home');
    }
    if (p.heights && isObj(p.heights.byFloor)) for (const [fl, v] of Object.entries(p.heights.byFloor)) {
      if (!/^[LB]\d+$/.test(fl)) { E.report(['heights', 'byFloor', fl], v, `Height, ${fl}`, '', { value: undefined, kind: 'notGroup', problem: `${quote(fl)} is not a floor such as L8 or B1` }); continue; }
      if (v != null) E.field(['heights', 'byFloor', fl], v, `Height, ${fl}`, { unit: 'm', positive: true, def: null }, true);
    }
    if (p.structure && isObj(p.structure.openToBelow)) for (const [fl, v] of Object.entries(p.structure.openToBelow)) {
      if (!/^[LB]\d+$/.test(fl)) { E.report(['structure', 'openToBelow', fl], v, `Open to below, ${fl}`, '', { value: undefined, kind: 'notGroup', problem: `${quote(fl)} is not a floor such as L2 or B1` }); continue; }
      if (v != null) E.field(['structure', 'openToBelow', fl], v, `Open to below, ${fl}`, { unit: 'm2', def: 0 }, true);
    }
    const GF = p.glazing && p.glazing.faces;
    const SN = p.shape && p.shape.notches;
    if (SN != null) {
      const okNotch = (r) => isObj(r) && ['street', 'rear', 'left', 'right'].includes(r.side) && /\d/.test(String(r.floors)) && toNumber(r.width) > 0 && toNumber(r.depth) > 0;
      if (!Array.isArray(SN)) { E.report(['shape', 'notches'], SN, 'Notches by storey', '', { value: undefined, kind: 'notGroup', problem: `${quote(SN)} is not a list of rows` }); E.set(['shape', 'notches'], []); }
      else {
        const keep = SN.filter((r, i) => okNotch(r) || (E.report(['shape', 'notches', i], r, `Notches by storey, row ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: 'needs its storeys, a side of street, rear, left or right, a width and a depth' }), false));
        if (keep.length !== SN.length) E.set(['shape', 'notches'], keep);
        keep.forEach((r, i) => { for (const f of ['width', 'depth']) E.field(['shape', 'notches', i, f], r[f], `Notches by storey, row ${SN.indexOf(r) + 1}, ${f}`, { unit: 'm', def: 0 });
          if (r.at != null) E.field(['shape', 'notches', i, 'at'], r.at, `Notches by storey, row ${SN.indexOf(r) + 1}, start`, { unit: 'm', def: 0 }); });
      }
    }
    if (GF != null) {
      const okRow = (r) => isObj(r) && toNumber(r.share) >= 0 && (r.drawn == null || typeof r.drawn === 'boolean') && (r.face == null || r.face === '' || ['street', 'rear', 'left', 'right', 'court'].includes(r.face)) && (r.floors == null || r.floors === '' || /\d/.test(String(r.floors)));
      if (!Array.isArray(GF)) { E.report(['glazing', 'faces'], GF, 'Glass by face', '', { value: undefined, kind: 'notGroup', problem: `${quote(GF)} is not a list of rows` }); E.set(['glazing', 'faces'], []); }
      else {
        const keep = GF.filter((r, i) => okRow(r) || (E.report(['glazing', 'faces', i], r, `Glass by face, row ${i + 1}`, '', { value: undefined, kind: 'notGroup', problem: 'needs a share, and a face of street, rear, left, right or court (or none)' }), false));
        if (keep.length !== GF.length) E.set(['glazing', 'faces'], keep);
        keep.forEach((r, i) => E.field(['glazing', 'faces', i, 'share'], r.share, `Glass by face, row ${GF.indexOf(r) + 1}, share`, { max: 1, def: 0 }));
      }
    }
    if (isObj(p.useMix)) for (const [band, rows] of Object.entries(p.useMix)) {
      if (rows == null) continue;
      if (!Array.isArray(rows) || !rows.every(isObj)) { E.report(['useMix', band], rows, `Uses, ${band}`, '', { value: undefined, kind: 'notGroup', problem: 'is not a list of uses' }); E.set(['useMix', band], D.useMix[band]); continue; }
      rows.forEach((row, i) => {
        const name = `Uses, ${band}, ${row.use}`;
        for (const [f, label, opts] of [['area', 'area', { unit: 'm2', def: 0 }], ['share', 'share', { unit: '%', max: 1, def: 0 }], ['frontage', 'frontage', { unit: 'm', def: 0 }]]) {
          if (row[f] == null) continue;
          E.field(['useMix', band, i, f], row[f], `${name}: ${label}`, opts, true);
        }
      });
    }
    if (isObj(p.suites) && p.suites.suiteTypes != null) {
      const list = p.suites.suiteTypes;
      if (!Array.isArray(list) || !list.every(isObj)) { E.report(['suites', 'suiteTypes'], list, 'Unit types', '', { value: undefined, kind: 'notGroup', problem: 'is not a list of unit types' }, 'The default unit types are used.'); E.set(['suites'], D.suites); }
      else list.forEach((t, i) => {
        const name = `Unit type ${t.name || t.id || i + 1}`, at = ['suites', 'suiteTypes', i];
        const std = ((D.suites && D.suites.suiteTypes) || []).find((x) => x.id === t.id) || {};
        const counted = t.count != null && t.count !== '';
        if (t.mix != null) E.field([...at, 'mix'], t.mix, `${name}: share of the mix`, { unit: '%', def: 0 });
        const inUse = counted ? toNumber(t.count) > 0 : toNumber(t.mix) > 0;
        if (t.area != null || inUse) E.field([...at, 'area'], t.area, `${name}: area`, { unit: 'm2', positive: inUse, def: std.area || 0 });
        if (t.partitionLength != null) E.field([...at, 'partitionLength'], t.partitionLength, `${name}: partitions per unit`, { unit: 'm', def: std.partitionLength || 0 });
        if (t.kitchenetteLength != null) E.field([...at, 'kitchenetteLength'], t.kitchenetteLength, `${name}: kitchenette run`, { unit: 'm', def: 0 });
        if (counted) E.field([...at, 'count'], t.count, `${name}: count`, { integer: true, max: 100000, def: 0 });
        if (isObj(t.rooms)) for (const [room, n] of Object.entries(t.rooms)) E.field([...at, 'rooms', room], n, `${name}: ${room} rooms`, { integer: room !== 'fullBath', max: 100, def: (std.rooms || {})[room] || 0 });
      });
    }
    const TH = p.townhouse;
    if (TH != null && TH !== false) {
      if (!isObj(TH)) { E.report(['townhouse'], TH, 'Townhouse row', '', { value: undefined, kind: 'notGroup', problem: `${quote(TH)} is not a townhouse row’s inputs` }); E.set(['townhouse'], null); }
      else if (isObj(TH.garage)) {
        if (TH.garage.spaces != null) E.field(['townhouse', 'garage', 'spaces'], TH.garage.spaces, 'Townhouse garage spaces', { integer: true, max: 20, def: 1 });
        if (TH.garage.doorWidth != null) E.field(['townhouse', 'garage', 'doorWidth'], TH.garage.doorWidth, 'Townhouse garage door width', { unit: 'm', def: 0 });
      }
    }
    if (q().site.outline != null && !ring(q().site.outline)) {
      E.report(['site', 'outline'], q().site.outline, 'Site outline', '', { value: undefined, kind: 'notNumber', problem: 'is not a list of points' });
      E.set(['site', 'outline'], undefined);
    }
    if (q().site.parcel != null && !(isObj(q().site.parcel) && (q().site.parcel.outline == null || ring(q().site.parcel.outline)))) {
      E.report(['site', 'parcel'], q().site.parcel, 'Picked parcel', '', { value: undefined, kind: 'notNumber', problem: 'has an outline that is not a list of points' });
      E.set(['site', 'parcel'], undefined);
    }
    const SW = q().siteWorks;
    if (SW.hardscapeShare + SW.driveShare > 1 + 1e-9) {
      const used = round6(1 - SW.hardscapeShare);
      E.report(['siteWorks', 'driveShare'], SW.driveShare, 'Hardscape and drive shares', '%',
        { value: used, kind: 'high', problem: `${round6(SW.hardscapeShare * 100)}% and ${round6(SW.driveShare * 100)}% add to more than the open site` }, `Drive counted as ${round6(used * 100)}%.`);
      E.set(['siteWorks', 'driveShare'], used);
    }
    const F = q().floors, H = q().heights;
    const deepest = F.basement * H.basement;
    if (F.basement > 0 && H.groundAboveGrade > deepest + 1e-9) {
      E.report(['heights', 'groundAboveGrade'], H.groundAboveGrade, 'Ground floor above grade', 'm',
        { value: round6(deepest), kind: 'high', problem: `${round6(H.groundAboveGrade)} m is more than the whole basement (${round6(deepest)} m)` });
      E.set(['heights', 'groundAboveGrade'], round6(deepest));
    }
    return { params: E.out, issues: E.issues };
  }

  function checkSite(site) {
    const E = editor(site);
    const opt = (path, v, label, opts, drop) => { if (v != null && v !== '') E.field(path, v, label, opts, drop); };
    opt(['frontage'], site.frontage, 'Site frontage', { unit: 'm', max: 2000, def: 0 });
    opt(['depth'], site.depth, 'Site depth', { unit: 'm', max: 2000, def: 0 });
    if (site.outline != null && !ring(site.outline)) { E.report(['outline'], site.outline, 'Site outline', '', { value: undefined, kind: 'notNumber', problem: 'is not a list of points' }); E.set(['outline'], null); }
    const BG = site.belowGrade || {};
    opt(['belowGrade', 'shoringOffset'], BG.shoringOffset, 'Shoring offset', { unit: 'm', def: 0.6 });
    opt(['belowGrade', 'levels'], BG.levels, 'Shared garage levels', { integer: true, max: 20, def: null }, true);
    for (const [pair, v] of Object.entries(site.separation || {})) opt(['separation', pair], v, `Separation ${pair.replace('|', ' to ')}`, { unit: 'm', def: null }, true);
    if (site.demolition) opt(['demolition', 'area'], site.demolition.area, 'Floor area to demolish on the site', { unit: 'm2', def: 0 });
    if (site.courtyard) opt(['courtyard', 'area'], site.courtyard.area, 'Courtyard area', { unit: 'm2', def: 0 });
    if (site.coveredLane) opt(['coveredLane', 'z'], site.coveredLane.z, 'Covered lane deck height', { unit: 'm', positive: true, def: null }, true);
    (site.buildings || []).forEach((b, i) => {
      const name = (b && (b.name || b.id)) || `Building ${i + 1}`;
      for (const k of ['x', 'y']) {
        opt(['buildings', i, k], b[k], `${name}: ${k} on the site`, { unit: 'm', anySign: true, def: 0 });
        if (b.placement) opt(['buildings', i, 'placement', k], b.placement[k], `${name}: ${k} on the site`, { unit: 'm', anySign: true, def: 0 });
      }
    });
    return { site: E.out, issues: E.issues };
  }

  const ESCALATION = 'escalation.annual';
  const rateName = (key) => (key === ESCALATION ? 'Escalation' : key.startsWith('oncost.') ? `Add-on “${key.slice(7)}”`
    : key === 'schedule.duration' ? 'Your construction months' : key === 'schedule.monthsToStart' ? 'Your months to the start' : `Own rate “${key}”`);
  const LEFT_OUT = 'It is left out, so the standard figure applies.';
  const SERVICES = 'services and connections are priced by the unit and by each central item now';
  const MODEL = 'plumbing, HVAC and electrical are priced from their causes now: fixtures, stacks, unit area, feeders, the service size';
  const RETIRED = new Map([...['D20.item', 'D20.small', 'D30.item', 'D30.small', 'D50.item', 'D50.small', 'G30.item', 'G30.small', 'G40.item', 'G40.small'].map((k) => [k, SERVICES]),
    ...['D20.suite', 'D20.central', 'D30.suite', 'D30.insuite', 'D50.suite', 'D50.high'].map((k) => [k, MODEL]),
    ['C1020.item', 'in-unit doors are priced as supply and install now']]);
  function checkRate(key, v) {
    if (v === null || v === undefined || v === '') return { value: undefined };
    if (RETIRED.has(key)) return { value: undefined, message: `${rateName(key)}: no longer used (${RETIRED.get(key)}). ${LEFT_OUT}` };
    const n = toNumber(v), name = rateName(key);
    if (!Number.isFinite(n)) return { value: undefined, message: `${name}: ${quote(v)} is not a number. ${LEFT_OUT}` };
    if (key === ESCALATION) return n < -1 ? { value: -1, message: `${name}: ${round6(n * 100)}% a year is a fall of more than the whole price. Counted as -100%.` } : { value: n };
    if (n < 0) return { value: undefined, message: `${name}: ${round6(key.startsWith('oncost.') ? n * 100 : n)}${key.startsWith('oncost.') ? '%' : ''} can’t be negative. ${LEFT_OUT}` };
    return { value: n };
  }
  function checkRates(rates) {
    const out = {}, issues = [];
    for (const [key, v] of Object.entries(isObj(rates) ? rates : {})) {
      const r = checkRate(key, v);
      if (r.value !== undefined) out[key] = r.value;
      if (r.message) issues.push({ path: key, entered: v, used: r.value === undefined ? null : r.value, message: r.message });
    }
    return { rates: out, issues };
  }
  const FIGURE_POSITIVE = new Set(['take.amort', 'take.dscr']);
  function checkFigure(key, v, { unit = '', name = null } = {}) {
    if (v === null || v === undefined || v === '') return { value: undefined };
    const n = toNumber(v), what = `Pro forma, ${name || key}`, shown = () => (unit === 'pct' ? `${round6(n * 100)}%` : String(round6(n)));
    if (!Number.isFinite(n)) return { value: undefined, message: `${what}: ${quote(v)} is not a number. ${LEFT_OUT}` };
    if (n < 0) return { value: undefined, message: `${what}: ${shown()} can’t be negative. ${LEFT_OUT}` };
    if (FIGURE_POSITIVE.has(key) && n === 0) return { value: undefined, message: `${what}: 0 must be more than 0. ${LEFT_OUT}` };
    if (unit === 'pct' && n > 1) return { value: 1, message: `${what}: ${shown()} is over 100%. Counted as 100%.` };
    return { value: n };
  }

  function checkProject({ rates = {}, proforma = {} } = {}) {
    const own = checkRates(rates), notes = own.issues.map((x) => x.message);
    const figures = (o, isFigure) => {
      const out = {};
      for (const [k, v] of Object.entries(isObj(o) ? o : {})) {
        if (!isFigure(k)) { out[k] = v; continue; }
        const r = checkFigure(k, v);
        if (r.value !== undefined) out[k] = r.value;
        if (r.message) notes.push(r.message);
      }
      return out;
    };
    const pf = figures(proforma, (k) => k === 'landPrice' || k.includes('.'));
    if (pf.landParts != null) pf.landParts = figures(pf.landParts, () => true);
    return { rates: own.rates, proforma: pf, notes };
  }

  return { check, checkSite, checkNumber, checkRate, checkRates, checkFigure, checkProject, RULES: R, BLANK };
})();

if (typeof module !== 'undefined') module.exports = BFInputs;
