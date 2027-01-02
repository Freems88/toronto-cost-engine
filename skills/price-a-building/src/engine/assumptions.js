
const BFAssumptions = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2, fmt0, onPartyLine, systemOf } = inNode ? require('./common.js') : BFCommon;

  function list({ p, bridge, crown, fins, frames, DEFAULTS, stack, surfaces, above, suites, quantities, services, mob, chute, egress, T, wetFloor,
    porchCanopyAssumed, posts = [], columns = [], balconyDropped, measuredBlvd, bylawNote, parcelOut, SL, MT, P1, roof }) {
    const PC = p.site.parcel, OB = (p.spatialSeparation || {}).openings;
    const S0 = p.structure;
    const assumptions = [
      ['structure.rebarDensity', `Rebar density ${S0.rebarDensity} kg/m³${S0.rebarByHeight === false ? ' at every height' : ' up to 10 storeys, scaled up with height above that (×1.15, 1.30, 1.40, 1.50 at 20, 30, 40, over 40 storeys)'}`, DEFAULTS.structure.rebarDensity],
      ['foundation.columnGrid', `Column grid ${p.foundation.columnGrid} m`, DEFAULTS.foundation.columnGrid],
      ['foundation.padSize', `Pads ${p.foundation.padSize} m (perimeter ${p.foundation.perimeterPadSize} m) × ${p.foundation.padDepth} m deep`, DEFAULTS.foundation.padSize],
      ['foundation.stripWidth', `Strip footing ${p.foundation.stripWidth} × ${p.foundation.stripDepth} m`, DEFAULTS.foundation.stripWidth],
      ['foundation.workspace', `${p.foundation.workspace} m workspace, ${p.foundation.batter}:1 batter when unshored`, DEFAULTS.foundation.workspace],
      ['foundation.backfillReuse', `Backfill imported (no reuse of dug material)`, DEFAULTS.foundation.backfillReuse],
      ['parking.areaPerStall', `${p.parking.areaPerStall} m² per parking stall`, DEFAULTS.parking.areaPerStall],
      ['glazing.system', 'Upper-floor glazing taken as punched windows (no system chosen)', DEFAULTS.glazing.system],
      ['structure.coreWalls', `Core walls taken as ${p.structure.coreWallsAs === 'concrete' ? (p.structure.aboveGrade === 'massTimber' ? 'cast-in-place concrete (mass timber: the core carries the lateral load)' : 'cast-in-place concrete (the structure is concrete)') : `concrete block (${p.structure.aboveGrade === 'woodFrame' ? 'wood frame' : 'the structure is not concrete or mass timber'})`}: material not chosen`, DEFAULTS.structure.coreWalls],
      ['structure.shearDemisingShare', p.structure.shearDemisingShareAs > 0
        ? `${Math.round(p.structure.shearDemisingShareAs * 100)}% of demising walls taken as concrete shear walls (the structure is concrete; the average of 11 towers' plans, which range from 35% to 99%): share not chosen`
        : 'No demising walls taken as concrete shear walls (the structure is not concrete): share not chosen', DEFAULTS.structure.shearDemisingShare],
      ['structure.aboveColumnSize', `Columns above grade along the faces that are not party walls, one per ${p.foundation.columnGrid} m grid bay, ${S0.aboveColumnSize} m square${S0.aboveColumnShare == null && S0.aboveColumnShareAs < 1 ? `; on floors of homes ${Math.round(S0.aboveColumnShareAs * 100)}% of them, the concrete walls between homes doing the rest (15 buildings' plans draw 47% in all, from none to 88%)` : ''}`, DEFAULTS.structure.aboveColumnSize],
      ['structure.parapets', `Parapets taken as ${S0.parapetsAs === 'concrete' ? `cast-in-place concrete, ${S0.parapetThickness} m thick, formed both faces (the structure is concrete)` : 'framed (the structure is not concrete)'}: not chosen`, DEFAULTS.structure.parapets],
      ['structure.formworkExtras', `Formwork raised ${Math.round(S0.formworkExtras * 100)}% for curbs, upstands, small beams, bulkheads and separation strips not measured one by one`, DEFAULTS.structure.formworkExtras],
      ['foundation.bearingPressure', `Pads sized by load: ${p.foundation.floorLoad} kPa per m² of concrete floor (${p.foundation.timberFloorLoad} wood) on ${p.foundation.bearingPressure} kPa allowable bearing (${p.foundation.tallBearingPressure} kPa for a tall building: an educated guess on very dense till, between 150 kPa near the surface and 3,500 kPa on sound shale in GTA reports), each pad carrying the floors over its own grid bay, deeper in proportion to width; a raft when pads would cover over ${Math.round((p.foundation.raftAbove || 0) * 100)}% of the plate (geotechnical report to set)`, DEFAULTS.foundation.bearingPressure],
      ...(p.foundation.frostBearing > 0 && quantities && quantities.pastGaragePads > 0 ? [['foundation.frostBearing', `Pads under the floors past the garage sit at frost depth on ${Math.min(p.foundation.frostBearing, p.foundation.bearingPressure)} kPa at most, unless rock is reached (geotechnical report to set)`, DEFAULTS.foundation.frostBearing]] : []),
      ['foundation.groundwaterDepth', p.foundation.type ? `Foundation type chosen: ${p.foundation.type}` : 'Groundwater level not given: taken below the dig, so pads. A basement below the water table is built watertight on a raft (Toronto Foundation Drainage Policy: no long-term discharge to City sewers without an exemption)', DEFAULTS.foundation.groundwaterDepth],
      ...(quantities && quantities.deepDig + quantities.deepShoring > 0 ? [['foundation.deepFrom', `Below ${p.foundation.deepFrom} m, each metre of depth adds to the shoring and the dig at draft rates, and ${Math.round(p.foundation.deepWallGrowth * 1000)} mm to the basement wall's thickness`, DEFAULTS.foundation.deepFrom]] : []),
      ...(quantities && quantities.rigPlatformVolume > 0 ? [['foundation.rigPlatformDepth', `The shoring's drill rigs work from a platform of fill ${p.foundation.rigPlatformWidth} m wide and ${p.foundation.rigPlatformDepth} m deep along the shored walls (less for a dig under ${p.foundation.rigPlatformFull} m, none under ${p.foundation.rigPlatformFrom} m), placed and taken away at a draft rate (an engineer designs it for the rig and the soil)`, DEFAULTS.foundation.rigPlatformDepth]] : []),
      ...(quantities && quantities.liftedDig > 0 ? [['foundation.rampSlope', `A truck ramp into the hole at ${Math.round(p.foundation.rampSlope * 100)}%, along one side and round one corner; soil below its reach is lifted out by a long-reach machine at a draft rate`, DEFAULTS.foundation.rampSlope]] : []),
      ...(quantities && quantities.pitLabour > 0 ? [['foundation.pitLabourLoss', `Crews lose ${Math.round(p.foundation.pitLabourLoss * 1000) / 10}% of their time for each garage level below the first, with two temporary stairs and no hoist`, DEFAULTS.foundation.pitLabourLoss]] : []),
      ...(quantities && quantities.shalePileLength > 0 ? [['foundation.shalePileSocket', `Shoring stops at sound shale; its piles, ${p.foundation.shalePileSpacing} m apart, taken up to ${p.foundation.shalePileSocket} m into it at a draft rate`, DEFAULTS.foundation.shalePileSocket]] : []),
      ...(quantities && quantities.drawdownVolume > 0 && (p.foundation.groundwaterDepth == null || p.foundation.groundwaterDepth === '') ? [['foundation.waterTaken', `Water taken at ${p.foundation.waterTaken} m below grade for pumping the dig dry while building, at a draft rate (soil report to set)`, DEFAULTS.foundation.waterTaken]] : []),
      ...(p.foundation.shaleDepth != null && p.foundation.shaleDepth !== '' ? [['foundation.shaleDepth', `Shale taken at ${p.foundation.shaleDepth} m below grade, its top ${p.foundation.shaleWeathered} m weathered: digging it, hauling it and holding its face at draft rates (shotcrete on ${Math.round(p.foundation.shaleShotcrete * 100)}% of it, a protection layer for the waterproofing on ${Math.round(p.foundation.shaleProtection * 100)}%); footings on sound shale at ${p.foundation.shaleBearing} kPa` +
        `${p.foundation.type === 'caissons' ? `, caissons at ${p.foundation.caissonBearing} kPa, one a grid point, a core\'s thicker cap not included` : ''} (geotechnical report to set)`, DEFAULTS.foundation.shaleDepth]] : []),
      ...(quantities && quantities.upliftPressure > 0 ? [['foundation.deadShare', `Water uplift under the raft: ${Math.round(p.foundation.deadShare * 100)}% of the floor loads taken as dead weight, a ${p.foundation.upliftFactor} margin, anchors of ${p.foundation.anchorCapacity} kN where the weight falls short (engineer to set)`, DEFAULTS.foundation.deadShare]] : []),
      ['foundation.raftThickness', `Raft ${p.foundation.raftThickness} m thick where there is one, with a pre-applied waterproofing membrane under it`, DEFAULTS.foundation.raftThickness],
      ['structure.basementSlabThickness', `Slabs below grade: ${S0.basementSlabThickness} m inside the basement, ${S0.gradeSlabThickness} m at grade over it; transfer zone ${S0.transferThickness} m over ${Math.round(S0.transferShare * 100)}% of the slab at grade where shear walls sit over parking`, DEFAULTS.structure.basementSlabThickness],
      ['structure.coreWallThickness', `Concrete core walls ${p.structure.coreWallThickness} m thick, shear walls ${p.structure.shearWallThickness} m`, DEFAULTS.structure.coreWallThickness],
      ['structure.partyWalls', `Party walls taken as ${p.structure.partyWallsAs === 'concrete' ? 'cast-in-place concrete (the structure is concrete)' : 'concrete block (the structure is not concrete)'}: material not chosen`, DEFAULTS.structure.partyWalls],
      ['allowances.services', `Distributed services (shafts beyond the risers, electrical / telecom closets, chute rooms) at ${(p.allowances.services * 100).toFixed(1)}% of each floor's GEA, from a reference project; central rooms are uses`, DEFAULTS.allowances.services],
      ...(quantities && quantities.blockPartitionArea > EPS ? [['partitions.blockStoreys', `Service and storage room walls in concrete block below grade${p.partitions.blockStoreys > 0 ? ` and up to storey ${p.partitions.blockStoreys}` : ''}; drywall above`, DEFAULTS.partitions.blockStoreys]] : []),
      ...(quantities && quantities.garageConcreteWallArea > EPS ? [['partitions.garageConcreteWalls', `Concrete ramp walls and walls between stalls at ${p.partitions.garageConcreteWalls} m² a m² of garage level`, DEFAULTS.partitions.garageConcreteWalls]] : []),
      ['partitions.commercialRatio', `Partition ratio ${p.partitions.commercialRatio} for retail and office (between the overall and parking ratios)`, DEFAULTS.partitions.commercialRatio],
      ...(+p.partitions.coreWallLength > 0 ? [] : [['partitions.stairWidth', `Core wall lengths from a ${p.partitions.stairWidth} m wide stair and square elevator shafts`, DEFAULTS.partitions.stairWidth]]),
    ].filter(([k, , def]) => { const [g, f] = k.split('.'); return p[g][f] === def; }).map(([, text]) => text);
    if (posts.length) assumptions.push(`Columns under floors that reach 3.5 m or more past the floor below ⚑: ${posts.length} in concrete, at most ${n2(p.foundation.columnGrid)} m apart, sized as the columns on that storey, priced with the columns above grade`);
    if (quantities.pastGarageArea > EPS) assumptions.push(`Ground floor past the garage ⚑: ${n2(quantities.pastGarageArea)} m² of slab on grade with ${n2(quantities.pastGarageFootings)} m of frost wall and footing and ${quantities.pastGaragePads} pads, at frost depth or stepped down beside the garage (${n2(quantities.pastGarageStepped)} m of the wall) to stay below a line rising ${p.foundation.stepSlope} m a metre from the foot of its wall; within ${n2(p.foundation.spanFromGarage)} m of the garage wall the slab spans to it; a pad goes on to sound shale only where on soil it would fill over ${Math.round(p.foundation.raftAbove * 100)}% of its bay`);
    const drawnCols = (p.structure.openColumns || []).reduce((a, r) => a + +r.count, 0);
    const innerCols = columns.filter((r) => r.kind === 'inner').reduce((a, r) => a + r.count, 0);
    if (innerCols) assumptions.push(`Inside columns on floors above grade with no homes ⚑: ${innerCols} in concrete, one at each inside point of the ${n2(p.foundation.columnGrid)} m grid, each carrying a whole bay; on floors of homes the concrete walls carry the inside`);
    if (quantities.garageCeilingArea > EPS) assumptions.push(`Garage ceiling insulated where heated rooms stand over it ⚑: ${n2(quantities.garageCeilingArea)} m², the garage taken as unheated, at a draft rate`);
    if (drawnCols) assumptions.push(`Columns standing outside, as entered ⚑: ${drawnCols} in concrete, priced with the columns above grade`);
    if (quantities.soffitEdgeLength > EPS) assumptions.push(`Soffit edge faces under overhangs: ${n2(quantities.soffitEdgeLength)} m, ${p.heights.soffitEdge} m deep ⚑, framed, insulated and clad, on a light steel frame for wind loading (placeholder rates ⚑). The structure that carries a cantilever (beams, a thicker slab) is not priced`);
    if (p.glazing.pattern === 'grouped' && quantities.windowMullionLength > EPS) assumptions.push(`Grouped windows: ${quantities.windowPaneCount} panes in ${quantities.windowCount} ganged units (groups of up to ${p.glazing.groupSize}), one frame, sill and reveal round each unit; ${n2(quantities.windowMullionLength)} m of mullion ${p.glazing.groupGap} m wide ⚑ between panes, priced per m (placeholder rate ⚑); the mullion strips stay in the opaque wall area`);
    if (suites.count) assumptions.push(`In-unit partition lengths per unit type (${suites.types.map((t) => `${t.name} ${t.partitionLength} m`).join(', ')})`);
    if (measuredBlvd && !SL.shared) assumptions.push(`Boulevard ${n2(measuredBlvd.boulevard)} m deep, measured in front of the picked lot: right-of-way ${n2(measuredBlvd.row)} m between the parcels, less ${n2(measuredBlvd.pavement)} m of pavement assumed for that width (DRAFT ⚑, data/regions/toronto-streets.js), halved`);
    assumptions.push('Demising and common room walls are indicative: no plans, units in two rows, rooms taken as square');
    if (p.structure.aboveGrade === 'woodFrame') assumptions.push(`Wood frame from L${p.structure.timberFromStorey}: dimensional lumber (or I-joist) floors with subfloor, gypsum topping and a rated drywall ceiling; wood roof framing; party walls stay block or concrete fire walls; floors below L${p.structure.timberFromStorey} stay concrete (DRAFT build-up and rates)`);
    if (p.structure.aboveGrade === 'massTimber') {
      const S1 = p.structure, enc = S1.encapsulationAs === 'encapsulated';
      assumptions.push(`Mass timber from L${S1.timberFromStorey}, post and beam: CLT floors with a ${S1.toppingThickness} m topping and acoustic mat, ${S1.steelFrameKg > 0 ? `on a steel frame of ${n2(S1.steelFrameKg)} kg as entered, in place of glulam` : 'a glulam allowance per m² of floor (connections in the CLT and glulam rates)'}, moisture protection while building and firestopping through the CLT (DRAFT build-up and rates)`);
      assumptions.push(enc
        ? `Mass timber encapsulated${S1.encapsulation ? '' : ` (by code: over ${S1.encapsulateAbove} storeys is encapsulated mass timber construction)`}: two layers of Type X to the CLT soffit and around the ${S1.steelFrameKg > 0 ? 'steel' : 'glulam'} beams (${S1.glulamBeamWidth} × ${S1.glulamBeamDepth} m) and columns (${S1.glulamColumnSize} m) on a ${S1.timberGrid} m grid (DRAFT sizes)`
        : `Mass timber exposed${S1.encapsulation ? '' : ` (by code: ${S1.encapsulateAbove} storeys or fewer is combustible construction, rating from char depth)`}: no encapsulation; a services premium for mechanical and electrical run exposed or in the topping, with no ceiling cavity (DRAFT)`);
    }
    {
      const Q = quantities, bits = [
        Q.highStrengthConcrete > EPS && `${n2(Q.highStrengthConcrete)} m³ of concrete stronger than 35 MPa in the columns and walls`,
        Q.elevatorExtraSpeed > EPS && `elevators at ${n2(Q.elevatorSpeed)} m/s`, Q.extraWaterZones > 0 && `${n2(Q.extraWaterZones)} extra water pressure zones`,
        Q.loopBreaks > 0 && `${n2(Q.loopBreaks)} pressure break${Q.loopBreaks > 1 ? 's' : ''} in the water loop`, Q.highFireZones > 0 && `${n2(Q.highFireZones)} high fire zone${Q.highFireZones > 1 ? 's' : ''}`, Q.reducingValves > 0 && `${Q.reducingValves} pressure-reducing hose valves`,
        Q.highFacadeArea > EPS && `${n2(Q.highFacadeArea)} m² of wall and window over ${p.tall.windFrom} m`, Q.heightLabourPoints > EPS && `${n2(Q.heightLabourPoints)}% of the labour lost to hoisting and travel`,
        Q.outriggerSets > 0 && `${n2(Q.outriggerSets)} sets of outrigger walls`, Q.steadyTankAuto > EPS && `a ${n2(Q.steadyTankAuto)} m³ water tank against sway, sized by floor area`, Q.secondWaterMains > 0 && 'a second water main connection',
        Q.backupFirePumps > 0 && `${n2(Q.backupFirePumps)} backup fire pump${Q.backupFirePumps > 1 ? 's' : ''}`, Q.upperElectricalRooms > 0 && 'an electrical room and stair fans part way up', Q.lobbyDoors > 0 && `${n2(Q.lobbyDoors)} doors closing off the elevator lobbies`,
        Q.facadeMachines > 0 && `${n2(Q.facadeMachines)} BMU (building maintenance unit; davits aren’t allowed for drops over ${p.tall.access.davitsTo} m, CSA Z91)`, Q.facadeTests > 0 && 'a wall test', Q.aircraftLights > 0 && `${n2(Q.aircraftLights)} aircraft lights`, Q.craneExtraHeight > EPS && `a crane ${n2(Q.craneExtraHeight)} m taller`,
        Q.climbingScreenArea > EPS && 'climbing screens round the open floors'].filter(Boolean);
      if (bits.length) assumptions.push(`Height ⚑: ${bits.join('; ')} (draft rules and rates; not in: a thicker raft, columns that shift between floors, the wind study)`);
      if (Q.roofAnchors > EPS || Q.davitBases > EPS) assumptions.push(`Access to the outside walls ⚑: ${n2(Q.roofAnchors)} roof anchors, ${n2(Q.davitBases)} davit bases and ${n2(Q.davitArms)} davit arms, by the length of the roof edges and the wall under them (draft spacing and rates)`);
    }
    {
      const Q = quantities, a = (v) => `${n2(v)} m²`;
      const bits = [[Q.greenRoofArea, `${a(Q.greenRoofArea)} of green roof`], [Q.roofScreenArea, `${a(Q.roofScreenArea)} of roof screens`], [Q.solarPanelArea, `${a(Q.solarPanelArea)} of solar panels`],
        [Q.platformLifts, `${Q.platformLifts} platform lift${Q.platformLifts > 1 ? 's' : ''}`], [Q.escalators, `${Q.escalators} escalator${Q.escalators > 1 ? 's' : ''}`], [Q.otherElevatorStops, `${Q.otherElevatorStops} stops of other elevators`],
        [Q.openFloorBeamArea, `beams under ${a(Q.openFloorBeamArea)} of floor over open ground`], [Q.openTerraceArea, `${a(Q.openTerraceArea)} of terrace on its own slab over open ground`], [Q.retainingWallArea, `${a(Q.retainingWallArea)} of retaining walls outside`], [Q.firewallArea, `${a(Q.firewallArea)} of block firewall`], [Q.basementGlassArea, `${a(Q.basementGlassArea)} of basement windows and patio doors`], [Q.waterTreatmentSystems, `${Math.round(Q.waterTreatmentSystems * 100) / 100} of a groundwater treatment system`], [Q.earthBermVolume, `${Math.round(Q.earthBermVolume)} m³ of earth berm`],
        [Q.underpinningArea, `${a(Q.underpinningArea)} of underpinning`], [Q.slidingEntrances, `${Q.slidingEntrances} automatic sliding entrance${Q.slidingEntrances > 1 ? 's' : ''}`], [Q.revolvingDoors, `${Q.revolvingDoors} revolving door${Q.revolvingDoors > 1 ? 's' : ''}`], [Q.skylights, `${Q.skylights} skylight${Q.skylights > 1 ? 's' : ''}`], [Q.dormers, `${Q.dormers} dormer${Q.dormers > 1 ? 's' : ''}`], [Q.storageLockers, `${Q.storageLockers} storage locker${Q.storageLockers > 1 ? 's' : ''}`], [Q.balconyDividers, `${Q.balconyDividers} balcony divider${Q.balconyDividers > 1 ? 's' : ''}`], [Q.blindHomes, `window blinds in ${Q.blindHomes} home${Q.blindHomes > 1 ? 's' : ''}`], [Q.windowWells, `${Q.windowWells} window well${Q.windowWells > 1 ? 's' : ''}`], [Q.rampArea, `${a(Q.rampArea)} of ramps outside`], [Q.outbuildingArea, `${a(Q.outbuildingArea)} of small sheds`],
        [Q.playgroundArea, `${a(Q.playgroundArea)} of playground`], [Q.sportCourtArea, `${a(Q.sportCourtArea)} of outdoor sport court`], [Q.commercialKitchens, `${Q.commercialKitchens} commercial kitchen${Q.commercialKitchens > 1 ? 's' : ''}`], [Q.pools, `${Q.pools} pool${Q.pools > 1 ? 's' : ''}`],
        [Q.massDamperWeight, `a ${n2(Q.massDamperWeight)} tonne steel weight that steadies the tower in the wind`],
        [Q.steadyTankAuto > 0 ? 0 : Q.sloshTankVolume, `a ${n2(Q.sloshTankVolume)} m³ water tank that steadies the tower in the wind`],
        [Q.movedHouseArea, `an old house of ${a(Q.movedHouseArea)} on the ground moved aside and back`], [Q.keptHouseArea, `${a(Q.keptHouseArea)} of floor renewed in old buildings that stay`]].filter(([v]) => v > 0).map(([, t]) => t);
      if (bits.length) assumptions.push(`Extras as entered, at draft rates ⚑: ${bits.join('; ')}`);
    }
    if (quantities.crashWallConcrete > EPS) assumptions.push(`Railway crash wall ⚑: ${n2(quantities.crashWallArea)} m² of wall ${n2(p.crashWall.thickness)} m thick, ${n2(quantities.crashWallConcrete)} m³ of concrete over the basement wall it replaces; reinforced like the building's other walls (a draft: the real steel is an engineer's)`);
    for (const r of (frames && frames.rows) || []) if (r.area > EPS) assumptions.push(`${r.name} ⚑: ${n2(r.area)} m² of masonry piers and bands standing clear of the wall at the balconies' edge, at a draft rate for a frame clad all round`);
    for (const r of (fins && fins.rows) || []) if (r.area > EPS) assumptions.push(`${r.name} ⚑: ${n2(r.length)} m of metal fins, ${n2(r.depth)} m deep, at a draft rate a metre that rises with the depth`);
    for (const r of (bridge && bridge.rows) || []) assumptions.push(`${r.name} ⚑: an enclosed bridge outside, ${n2(r.length)} × ${n2(r.width)} m on ${n2(r.columns)} columns${r.share < 1 ? `, ${n2(r.share * 100)}% of it this building's` : ''}. Not in the floor area. Its concrete frame, a slab on two edge beams at the floor and the roof, is a draft (the real one is an engineer's), and nothing is added under its columns`);
    for (const r of (crown && crown.screens) || []) if (r.area > EPS || r.concrete > EPS) assumptions.push(`${r.name} ⚑: ${n2(r.area)} m² ${r.skin === 'louvre' ? 'of louvres' : r.skin === 'none' ? 'of wall' : 'of curtain wall'} past the top of ${r.above}${
      r.backup === 'concrete' ? `, on ${n2(r.wallArea)} m² of concrete wall ${n2(r.thickness)} m thick` : r.backup === 'steel' ? `, on ${n2(r.steel / 1000)} tonnes of steel at ${n2(r.steel / (r.area || 1))} kg a m² (a draft: the real frame is an engineer's)` : ''}`);
    if (quantities.beamForms > EPS) assumptions.push(`Concrete beams as entered ⚑: ${n2(quantities.beamForms)} m² of forms and ${n2(quantities.beamConcrete)} m³ of concrete, reinforced like the building's other concrete`);
    if (quantities.pumpedConcrete > EPS) assumptions.push(`Concrete pumping ⚑: ${n2(quantities.pumpedConcrete)} m³ of ${n2(quantities.concretePlacedBelow + quantities.concretePlacedAbove)} m³ placed; ${n2(p.tall.pumpedShare * 100)}% below grade and ${n2(quantities.pumpedShareAbove * 100)}% above, a share that grows with height (a draft; how fast it grows is a guess)`);
    {
      const S1 = p.structure, from = `from L${S1.timberFromStorey}${S1.timberFromStorey > 1 ? `, a concrete podium below` : ''}`;
      const bearing = quantities.demisingBearingWallArea > EPS ? `; the demising walls carry the floors, so they stack floor to floor and a change of plan or of use under them needs a transfer` : '';
      const text = {
        hollowcore: `Block and plank ${from}: ${S1.plankThickness * 1000} mm hollowcore plank spanning between load-bearing block demising walls (to about ${S1.plankSpan} m), a ${S1.plankTopping} m topping with mesh; the soffit painted, with bulkheads, as a concrete building's${bearing}`,
        icf: `ICF ${from}: ICF exterior and demising walls carrying ${S1.plankThickness * 1000} mm hollowcore plank (to about ${S1.plankSpan} m), a ${S1.plankTopping} m topping; the ICF is the exterior wall's backup and insulation${bearing}`,
        steelDeck: `Steel frame ${from}: beams, columns and braced frames at ${S1.steelPerM2} kg per m² of floor, a composite deck with ${S1.deckConcrete} m³ of concrete per m², the steel sprayed for its rating, a drywall ceiling hung under the beams (no bulkheads)`,
        lightGauge: `Load-bearing light-gauge steel ${from}: steel stud exterior and demising walls carrying a composite deep deck (ComSlab-type) with ${S1.deckConcrete} m³ of concrete per m², a lateral allowance (straps or sheathed shear walls), a drywall ceiling on furring${bearing}`,
      }[S1.aboveGrade];
      if (text) assumptions.push(`${text} (DRAFT build-up and rates ⚑)`);
      if (quantities.wallTransferConcrete > EPS) assumptions.push(`Transfers under the bearing walls above grade ⚑: ${n2(quantities.wallTransferConcrete)} m³ of concrete, where the walls don't land on walls below (a draft allowance, not a design)`);
      if (S1.floorDepthAs != null && p.floors.residential > 0) assumptions.push(`Clear height in the homes about ${n2(p.heights.residential - S1.floorDepthAs)} m: ${n2(p.heights.residential)} m floor to floor less a ${n2(S1.floorDepthAs)} m structural zone for ${systemOf(S1).name}${S1.aboveGrade === 'massTimber' ? ' (panel and topping; the beams drop below it)' : ''} (DRAFT ⚑)`);
    }
    if (p.structure.partyWallsAs === 'concrete' && quantities.partyWallArea > EPS) {
      assumptions.push(`Concrete party walls ${p.structure.partyWallThickness} m thick, formed from one side only (the neighbour is on the other), at the basement walls' formwork rate on a concrete building, the ordinary rate on others: a braced single-sided system may cost more per m²; to be confirmed (key B2010p.form)`);
    }
    assumptions.push('Ceilings painted in units, lobbies, amenity and corridors only');
    if (suites.count) assumptions.push(`Unit floor tile: ${Object.entries(wetFloor).map(([r, a]) => `${a} m² per ${{ fullBath: 'full bath', powder: 'powder room', laundry: 'laundry' }[r] || r}`).join(', ')}; resilient flooring elsewhere in units`);
    assumptions.push('Carpet in corridors, tile in lobbies, resilient flooring in amenity rooms; retail and office left as shell');
    if (suites.count) {
      const WTa = (p.suites && p.suites.wallTile) || {};
      const lvl = (p.finishes && p.finishes.suiteWallTile) || 'tub';
      if ((p.finishes || {}).kitchenTile) assumptions.push(`Kitchen floors tiled: ${(p.suites && p.suites.kitchenFloorArea) || 0} m² per kitchen (DRAFT)`);
      assumptions.push(`Unit wall tile (${lvl}): ` + (lvl === 'none' ? 'none'
        : lvl === 'throughout' ? `every washroom wall, ${(WTa.throughout || {}).fullBath} m² per full bath and ${(WTa.throughout || {}).powder} m² per powder room (DRAFT)`
        : `${WTa.tubSurround} m² tub / shower surround per full bath` + (lvl === 'vanity' ? ` + ${WTa.vanityWall} m² vanity wall per washroom` : '') + ' (DRAFT)'));
    }
    if (chute.count) assumptions.push(`Garbage chute: ${chute.count} chute${chute.count > 1 ? 's' : ''}, ${chute.roomsPerFloor > 1 ? `${chute.roomsPerFloor} chute rooms` : 'a chute room'} of ${(p.waste || {}).roomArea} m² on each unit floor above the garbage room (inside the services allowance), tile floor, wall tile to ${(p.waste || {}).wainscotHeight} m and a hollow metal door (DRAFT)`);
    if (suites.count > 0 && quantities.obcPart !== 9) {
      const V = p.rules || {}, vent = (p.services && p.services.ventilation) === 'exhaust' ? 'exhaust fans in washrooms and kitchens' : 'an ERV in each unit';
      assumptions.push(`Services model (placeholder rules and rates ⚑, to set): plumbing by fixture from the units' rooms, stacks at ${V.wetGroupsPerStack ?? 2} wet rooms a stack ` +
        `from the lowest floor to the top unit floor, water heating by system; HVAC by unit area with ${vent}; electrical by unit area, feeders with a ` +
        `${V.suiteFeederRun ?? 20} m run, the switchboard by the service size at ${V.serviceVolts ?? 208} V, fire alarm at ${V.alarmDevicesPerSuite ?? 2} devices a unit ` +
        `and ${V.alarmDevicesPerFloor ?? 4} a unit floor plus one a stair`);
      if (quantities.homeServiceSets < suites.count - 1e-6) assumptions.push(`Very small homes ⚑: the water heater, ERV, heat pump, panel and pipe runs count ${Math.round((V.smallHomeServices ?? 0.5) * 100)}% of a full set ` +
        `up to ${V.smallHomeArea ?? 20} m², rising to a full set at ${V.smallHomeFullArea ?? 30} m²: ${n2(quantities.homeServiceSets)} sets for ${suites.count} units (our estimate, no outside price)`);
    }
    if (suites.count > 0 && quantities.obcPart !== 9) {
      const V = p.rules || {}, S = services, n = suites.count, from = V.centralPlantSuites ?? 100;
      const heat = `${S.geo ? 'a central water loop on geothermal boreholes' : S.central ? 'a central water loop' : 'in-unit equipment'} for heating, cooling and hot water (${S.chosen === 'auto' ? `${n} units; a central loop from ${from}` : 'your choice'})`;
      const parts = [heat,
        `${S.booster ? 'a' : 'no'} water booster pump (${S.storeys ?? above.length} storeys; over ${V.boosterOverStoreys ?? 6})`,
        `${S.high ? 'a high building' : 'not a high building'} (top residential floor ${n2(S.top)} m above grade; over ${V.highBuildingFloor ?? 18} m)`,
        ...(S.high ? [`a ${n2(S.kw)} kW emergency generator`, `${S.voice ? 'voice communication' : 'no voice communication'} (top storey ${n2(S.topFloor)} m above grade; over ${S.voiceOver} m)`] : []),
        ...(S.high || S.pump ? [`${S.pump ? 'a' : 'no'} fire pump (${S.pumpChoice === 'auto' ? 'taken with a high building; street pressure decides it' : 'your choice'})`] : [])];
      const mx = quantities.serviceSuites <= (V.multiplexServiceSuites ?? 8);
      const ST = p.stormwater || {}, tank = quantities.stormTankVolume || 0, kind = (ST.type || 'auto') === 'auto' ? (mx ? 'none' : p.floors.basement > 0 ? 'poured' : 'buried') : ST.type;
      if (!SL.shared && tank > 0 && kind !== 'none') assumptions.push(`Stormwater tank: ${Math.round(tank * 10) / 10} m³, ${kind === 'poured' ? 'poured in the basement' : 'buried on the site'}${(ST.type || 'auto') === 'auto' ? ' (by whether there is a basement ⚑)' : ''}${
        ST.volume != null && ST.volume !== '' ? ', as entered' : `: the lot × ${V.stormStorage ?? 0.035} m³ a m² ⚑, from the City's rule that a 100-year storm leaves no faster than a 2-year one`}. Its rates are placeholders ⚑`);
      if (!SL.shared && !mx) parts.push(
        `${n >= (V.largeServiceSuites ?? 60) ? 'larger' : 'standard'} water and sewer services (larger from ${V.largeServiceSuites ?? 60} units)`,
        `${S.kva > (V.transformerOverKva ?? 300) ? 'a' : 'no'} transformer or vault (estimated load ${n} units × ${V.kvaPerSuite ?? 5} + ${n2(S.commercial)} m² commercial × ${V.commercialKvaPerM2 ?? 0.05} + ${S.lifts} elevators × ${V.kvaPerElevator ?? 20} = ${n2(S.kva)} kVA; over ${V.transformerOverKva ?? 300})`);
      assumptions.push(`Services by cause (placeholder thresholds and central item rates ⚑, to set): ${parts.join('; ')}`);
    }
    if (services.sprinklered || services.standpipe) {
      const V = p.rules || {}, Q = quantities;
      assumptions.push(`Fire protection (placeholder rates ⚑, to set): ${services.sprinklered ? `sprinklers on all floors, with a control valve on each of ${Q.sprinklerValveFloors} floors and one water entry` : 'no sprinkler system'}; ` +
        `${services.standpipe ? `a standpipe in ${Q.standpipeStairs === 1 ? 'the stair' : `each of ${Q.standpipeStairs} stairs`}` : 'no standpipe'} (needed over ${V.standpipeStoreys ?? 3} storeys or ${V.standpipeHeight ?? 14} m to the top ceiling, in a shared stair)`);
    }
    if (services.radiant) {
      const V = p.rules || {}, Q = quantities;
      assumptions.push(`Radiant floors (placeholders ⚑, to set): heating and cooling from tubing in ${n2(Q.radiantFloorArea)} m² of the homes' floors, fed by ${n2(Q.radiantPlantKw)} kW of central heat pumps (${V.radiantWattsPerM2 ?? 45} W a m² of home), in place of a heat pump in each home; ` +
        `${Math.round((V.radiantDuctShare ?? 0.5) * 100)}% of the homes' ductwork stays, for fresh air, and each has a dehumidifier. The tubing sits in the floor's own topping or slab: no extra thickness is priced. Lobbies and other common rooms keep their usual heating`);
    }
    if (services.geo) {
      const g = services.geo, G = p.geothermal;
      assumptions.push(`Geothermal (placeholders ⚑, to set): ${g.holes} boreholes ${g.entered ? 'as entered' : 'from the floor area'}, ${n2(G.depth)} m deep, ${n2(G.spacing)} m apart, ${n2(G.metresPerM2)} m of borehole a m² of floor above grade; ` +
        `they cover ${Math.round(g.covered * 100)}% of the need, and ${Math.round(g.plant * 100)}% of the central loop's plant stays (${Math.round(G.plantKept * 100)}% beside a full borefield, for the loop pumps and water treatment: no backup boiler or cooling tower)` +
        `${g.utility ? '; the borefield is a utility\'s, at $0 here' : ''}. Not in it: a pump room below grade (enter it as mechanical area), drilling time in the schedule, a change to the electrical service or the mechanical penthouse`);
    }
    if (quantities.heritageWallArea > 0) {
      const H = p.heritage, Q = quantities;
      assumptions.push(`Kept heritage wall (placeholders ⚑, to set): ${n2(Q.heritageWallArea)} m², ${Math.round(H.openings * 100)}% of it openings; ` +
        (H.method === 'rebuilt' ? 'taken down, stored and rebuilt, so no frame; ' : H.method === 'whole' ? `the old building stays whole, so no frame; ${H.condition} ${H.masonry} restoration on the solid wall; ` : `held by a free-standing steel frame of ${n2(Q.heritageFrameKg / 1000)} t (steel by the height squared, from one job) on ` +
          `${H.support === 'caissons' ? `${Q.heritageCaissons} caissons, one every ${n2(H.caissonSpacing)} m` : `${n2(Q.heritageBallast)} m³ of concrete ballast`}; ${H.condition} ${H.masonry} restoration on the solid wall; `) +
        `${H.windows === 'modern' ? 'modern' : 'replica'} windows in the openings; one lump for engineering, monitoring and protection. Not in it: closing the sidewalk or lane, cornices and ornament remade, extra time in the schedule` +
        `${Q.wallMix && (p.wall.faces || []).some((r) => r.cladding === 'kept') ? '. Where it stands in for new wall, the new cladding and glass come out and the new inside of the wall stays' : '. No new wall is taken out for it'}`);
    }
    if (quantities.keptRoofArea > 0) assumptions.push(`Old roof kept (placeholder ⚑, to set): ${n2(quantities.keptRoofArea)} m² along the slope, ${n2(quantities.keptRoofPlan)} on plan: new shingles, some boards and rafters replaced, insulation and a drywall ceiling inside; no new roof or parapet there. Slate costs about twice as much; skylights and dormers are extras, a line each`);
    if (roof) {
      assumptions.push(`Gable roof over ${roof.floor}: ${+roof.pitch.toFixed(2)}:12 pitch, ridge ${roof.axis === 'x' ? 'along the frontage' : 'front to back'}, ${n2(roof.overhang)} m overhang (none past a party line), ${p.roof.covering === 'shingle' ? 'asphalt shingles' : 'standing seam metal'} (placeholders ⚑ to confirm); every roof framing, covering, gable wall and edge rate is a placeholder ⚑`);
      assumptions.push('Attic over a flat ceiling (floor areas unchanged): the insulation is on the ceiling; gable end walls are framed, sheathed and clad, with no insulation or rating; a party wall stops under the roof deck, with no parapet; attic fire stops, roof vents, snow guards and an attic hatch are not priced; lower roofs and the bays on the top storey stay flat');
    }
    if (porchCanopyAssumed) assumptions.push('Porch canopies taken as the size of the porch deck (not read from the drawings)');
    if (quantities.homeStairCount) assumptions.push(`Stairs inside homes: ${quantities.homeStairCount} flight${quantities.homeStairCount === 1 ? '' : 's'}, ${quantities.homeStairRisers} risers, at one all-in rate a flight whatever its length (wood, with its railing); each drawn as one straight run`);
    if (balconyDropped.length) assumptions.push(`No balconies on walls that open onto a terrace (the terrace is the outdoor space): ${balconyDropped.join(', ')}`);
    if (suites.count > 0) assumptions.push(`Bicycle parking in Bicycle Zone ${(p.mobility || {}).bikeZone} (By-law 569-2013); set Zone 2 for sites outside Humber River – Lawrence – Victoria Park`);
    if (mob.ev > 0) assumptions.push(`EV-ready outlets at ${Math.round(mob.ev)} stalls (By-law 569-2013, 200.5.1.10(14)) at a draft rate ⚑: an energized outlet on circuits that share their load, no charger. A larger electrical service or transformer for them is not in it`);
    if (mob.stalls > 0 && !((p.mobility || {}).visitorStalls > 0)) assumptions.push('No visitor parking stalls set: every stall is taken as residential and gets an EV-ready outlet (By-law 569-2013, 200.5.1.10(14))');
    if (quantities.miscMetalsArea > EPS) {
      const Q = quantities, bits = [`miscellaneous metals by floor area`, Q.mailboxes > 0 && `mailboxes and signs for ${Q.mailboxes} homes`, Q.suspendedParkingArea > EPS && `traffic coating on ${n2(Q.suspendedParkingArea)} m² of suspended parking floor`, Q.markedStalls > 0 && `lines for ${Q.markedStalls} stalls`].filter(Boolean);
      assumptions.push(`Small items at draft rates ⚑: ${bits.join('; ')}`);
    }
    if (quantities.roughCarpentryHomes + quantities.roughCarpentryArea > EPS) {
      const Q = quantities, x = p.finishes.roughCarpentry;
      assumptions.push(`Rough carpentry allowance at draft rates ⚑${x === 1 ? '' : `, ${n2(x)} times the usual`}: wood blocking and backing for ${n2(Q.roughCarpentryHomes / x)} homes, ${n2(Q.roughCarpentryArea / x)} m² of other floor (parking left out) and nailers on ${n2(Q.roughCarpentryEdge / x)} m of roof edge`);
    }
    if (bylawNote) assumptions.push(bylawNote);
    if (parcelOut) assumptions.push(`Lot fitted to the City parcel fabric${PC.label ? ` (${PC.label})` : ''}: a rectangle square to the street side, placed to miss and overhang as little of the parcel as it can (Property Boundaries, Open Data Toronto, Open Government Licence – Toronto)`);
    if (stack.some((f) => f.rects.length > 1)) assumptions.push(`${p.shape.type}-shaped plate from storey ${Math.max(1, p.shape.fromStorey || 1)}: walls inside the notch glaze at the rear-face ratio; ` +
      `${egress.regime === 'corridor' ? 'a corridor runs along each wing; ' : ''}bays and balconies per face are shared among that face's walls by length; unit depth is worked per wing (DRAFT)`);
    if (stack.some((f) => f.taper)) {
      const tf = stack.find((f) => f.taper), e = tf.edges, sl = e.filter((x) => x.slant && !onPartyLine(p, x.face, x.coord));
      assumptions.push(`Tapered plate: the side walls follow the side lot lines, ${n2(e[0].len)} m along the street, ${n2(e[1].len)} m at the rear; ` +
        `units and the core counted by area as on a rectangle, the core where it would be on one` + (sl.length ? `; the angled ${sl.map((x) => x.face).join(' and ')} end wall blank, on its lot line ⚑` : ''));
    }
    if (stack.some((f) => f.cut)) assumptions.push('Cut corners: 45° walls, glazed at the side ratio and counted with the side they meet for the distance to the lot line; units and the core counted by area as on a rectangle; ' +
      `no premium for the angled corners of the wall ⚑${surfaces.some((x) => x.corner) ? '; the divider between two corner balconies taken at the guard rate ⚑' : ''}` + `${SL.onGarage || SL.shared ? '; the site\'s own deck and works read the building as its square outline' : ''}`);
    if (surfaces.some((x) => x.tag === 'deck')) assumptions.push(`Basement fills the lot below the notch; its roof outside the building is a ${n2(T('deck'))} m² deck: ` +
      `slab at the ${p.structure.gradeSlabThickness} m slab-at-grade thickness, waterproofing and drainage, no insulation; paving or planting on it is the open site's (DRAFT)`);
    if (surfaces.some((x) => x.tag === 'terrace' && x.sub === 'amenity')) assumptions.push(`Outdoor amenity deck at the by-law minimum: ${p.amenity.outdoorPerSuite} m² per unit, at least ${p.amenity.outdoorMin} m² (Toronto, to confirm)`);
    {
      const q = quantities, rated = q.ratedWall45Area + q.ratedWall60Area + q.ratedWall120Area;
      if (rated > EPS) assumptions.push(`Rated exposing walls (OBC 3.2.3.7, by the openings permitted): ${[[45, q.ratedWall45Area], [60, q.ratedWall60Area], [120, q.ratedWall120Area]].filter(([, a]) => a > EPS).map(([m, a]) => `${fmt0(a)} m² at ${m < 60 ? `${m} min` : `${m / 60} h`}`).join(', ')}` +
        `; noncombustible cladding on ${fmt0(q.ncCladdingArea)} m² (faces allowed 10% or less; above that a wall assembly tested to CAN/ULC-S134 is assumed)`);
    }
    {
      const bl = Object.entries(p.beyondLotLine || {}).filter(([, v]) => v > 0);
      if (bl.length && OB) assumptions.push(`Limiting distance runs past the lot line to the centre of the street or lane: ${bl.map(([k, v]) => `${k} ${n2(v)} m`).join(', ')} (check the right-of-way width)`);
    }
    if (p.terraces.privateDepth == null && surfaces.some((x) => x.tag === 'terrace' && x.sub === 'private')) assumptions.push('Private terraces take the whole stepback roof beside units (no depth limit set)');
    if (MT.storeys.length) assumptions.push(`Mechanical transfer floors ${MT.storeys.map((st) => `L${st}`).join(', ')}: ${n2(MT.extra)} m taller than typical (${MT.auto.length ? 'under each change of floor plate' : ''}${MT.auto.length && MT.entered.length ? '; ' : ''}${MT.entered.length ? `entered: ${MT.entered.map((st) => `L${st}`).join(', ')}` : ''}), for the plumbing stacks shifting sideways (DRAFT ⚑ height, from three reference towers)`);
    if (P1.driven) assumptions.push(`P1 ${n2(P1.h)} m floor to floor, from what it carries: ${P1.parts.join(' + ')} (services zone DRAFT ⚑; enter heights.p1 to set it)`);
    return assumptions;
  }

  return { list };
})();

if (typeof module !== 'undefined') module.exports = BFAssumptions;
