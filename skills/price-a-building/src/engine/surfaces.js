
const BFSurfaces = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { allocateUses, stairPopup } = inNode ? require('../uses.js') : BFUses;
  const Walls = inNode ? require('./walls.js') : BFWalls;
  const Roofs = inNode ? require('./roofs.js') : BFRoofs;
  const Projections = inNode ? require('./projections.js') : BFProjections;

  function schedule(ctx) {
    const { p, stack, warnings } = ctx;
    const spatialSep = Walls.spatialSeparation(p);
    const tally = { thermalBreak: 0 };
    let roof = null;
    const popup = stairPopup(p, stack);
    stack.forEach((fl, idx) => {
      const below = stack[idx - 1];
      const above = stack[idx + 1];
      const base = { floor: fl.label, floorType: fl.type };
      const { plateArea, plateF, plate } = Roofs.slab(ctx, fl, idx, base);

      const streetEdges = fl.edges.filter((e) => e.face === 'street' && e.outer);
      fl.uses = allocateUses(p, fl, plate, streetEdges.reduce((a, e) => a + e.len, 0), warnings);
      Walls.floorWalls(ctx, fl, base, spatialSep);

      if (fl.type === 'basement') { Roofs.basementDeck(ctx, fl, above, base, plateArea, plateF); return; }
      const gable = above ? null : Roofs.gableRoof(ctx, fl, base, plateF);
      if (gable) roof = gable;
      else {
        Roofs.roofAndTerraces(ctx, fl, above, base, plateF);
        if (!(fl === popup)) Roofs.parapets(ctx, fl, above, base);
      }
      Projections.bayCovers(ctx, fl, below, above, base);
      Projections.balconies(ctx, fl, below, above, base, tally);
      Projections.overhangs(ctx, fl, above, base);
    });
    const top = stack[stack.length - 1], guards = +(p.roof && p.roof.guardLength) || 0;
    if (guards > 0) ctx.add({ floor: top.label, floorType: top.type, face: 'street', tag: 'roofGuard', exposure: 'exposed', length: guards, guardLength: guards, area: guards * p.balconies.guardHeight,
      formula: `${guards.toFixed(2)} m of glass guard on the roof, as measured`, geom: null });
    const porchCanopyAssumed = Projections.porches(ctx);
    Projections.homeStairs(ctx);
    const windows = Walls.windows(ctx);
    return { roof, spatial: spatialSep.spatial, thermalBreak: tally.thermalBreak, porchCanopyAssumed, ...windows };
  }

  return { schedule };
})();

if (typeof module !== 'undefined') module.exports = BFSurfaces;
