
const BFRoofs = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringArea, ringBbox, ringClipRect, ringRects, ringAreaIn, slantPart, bbox, diffList, edgeRect, intervalsMinus, bandSplit, rArea, rInter, faceLine, ringInset, ringOf, plateAreaOf, clipConvex, diffConvex, ringsArea, edgeLine, edgeNormal, lineIn, segLine } = inNode ? require('../plan.js') : BFPlan;
  const { mixFor, hasSuites } = inNode ? require('../uses.js') : BFUses;
  const { EPS, n2, overPlate, onPartyLine } = inNode ? require('./common.js') : BFCommon;

  const insideStrip = (e, t = 0.01) => (e.face === 'street' ? { x0: e.a, x1: e.b, y0: e.coord, y1: e.coord + t }
    : e.face === 'rear' ? { x0: e.a, x1: e.b, y0: e.coord - t, y1: e.coord }
      : e.face === 'left' ? { x0: e.coord, x1: e.coord + t, y0: e.a, y1: e.b } : { x0: e.coord - t, x1: e.coord, y0: e.a, y1: e.b });
  const aSlabNames = (list) => (list.length === 1 ? `building ${list[0].id}` : `buildings ${list.map((b) => b.id).join(', ')}`);

  function slab(ctx, fl, idx, base) {
    const { add, bay, shoringOffset, SL } = ctx;
    const plateArea = fl.ring ? ringArea(fl.ring) : fl.rects.reduce((a, x) => a + rArea(x), 0);
    const T = fl.taper ? fl.edges : null;
    const plateF = T ? `(${n2(T[0].len)} + ${n2(T[1].len)}) ÷ 2 × ${n2(T[1].coord - T[0].coord)} (tapered: the street and rear walls, the depth)`
      : fl.cut ? `${n2(fl.rect.x1 - fl.rect.x0)} × ${n2(fl.rect.y1 - fl.rect.y0)} − ${fl.cut.corners.length} cut corners × ${n2(fl.cut.c)}² ÷ 2`
      : fl.ring ? `garage outline ${n2(plateArea)} (${fl.drawn ? 'as drawn' : `the site less the ${n2(shoringOffset)} m shoring offset`})`
      : fl.rects.map((x) => `${n2(x.x1 - x.x0)} × ${n2(x.y1 - x.y0)}`).join(' + ');

    const recessed = fl.balconies.filter((b) => b.type === 'recessed');
    const recSizes = new Map();
    for (const b of recessed) recSizes.set(b.w * b.d, (recSizes.get(b.w * b.d) || 0) + 1);
    const whole = plateArea + fl.bays.length * bay.area - recessed.reduce((a, b) => a + b.w * b.d, 0);
    const asked = idx === 0 ? 0 : Math.max(0, +(ctx.p.structure.openToBelow || {})[fl.label] || 0), open = asked < whole - EPS ? asked : 0;
    if (asked > open) ctx.warnings.push(`${fl.label}: ${n2(asked)} m² open to below is the whole floor (${n2(whole)} m²) or more; left as built`);
    const plate = whole - open;
    const under = fl.drawn && idx > 0 ? ctx.stack[idx - 1] : null, past = under && under.ring !== fl.ring ? plateArea - ringArea(under.ring) : 0;
    if (past > EPS) {
      const a = ringArea(under.ring), line = (ring) => ring.map((q, i) => { const b = ring[(i + 1) % ring.length]; return { x0: q[0], y0: q[1], x1: b[0], y1: b[1] }; });
      add({ ...base, tag: 'floorSlab', area: a - open, formula: `${n2(a)} over ${under.label}${open ? ` − ${n2(open)} open to below` : ''}`, geom: { kind: 'h', z: fl.z0, rects: [], ring: under.ring, outline: line(under.ring) } });
      add({ ...base, tag: 'slabOnGrade', area: past, formula: `${n2(plateArea)} garage outline as drawn − ${n2(a)} over ${under.label}`, geom: { kind: 'h', z: fl.z0, rects: [], ring: fl.ring, holes: [under.ring], outline: line(fl.ring) } });
      return { plateArea, plateF, plate };
    }
    const off = fl.past ? Math.min(fl.past.area, plate) : 0;
    if (off > EPS) add({ ...base, tag: 'slabOnGrade', area: off, formula: `${n2(off)} past the garage (more than ${n2(fl.past.span)} m from its wall)`,
      geom: fl.past.rects ? { kind: 'h', z: fl.z0, rects: fl.past.rects, outline: fl.past.rects.flatMap((x) => ['street', 'rear', 'left', 'right'].map((f) => faceLine(x, f))) } : null });
    add({ ...base, tag: idx === 0 ? 'slabOnGrade' : 'floorSlab', area: plate - off, ...(idx === 0 && SL.onGarage ? { byGarage: true } : {}),
      formula: plateF + (fl.bays.length ? ` + ${fl.bays.length} bays × ${n2(bay.area)}` : '') +
        [...recSizes].map(([a, n]) => ` − ${n} recessed balconies × ${n2(a)}`).join('') + (open ? ` − ${n2(open)} open to below` : '') + (off > EPS ? ` − ${n2(off)} past the garage, on the ground` : '') +
        (idx === 0 && SL.onGarage ? ' (on the shared garage: the slab is the garage\'s slab at grade, priced in the Site column)' : ''),
      geom: fl.ring ? { kind: 'h', z: fl.z0, rects: [], ring: fl.ring, outline: fl.ring.map((a, i) => { const b = fl.ring[(i + 1) % fl.ring.length]; return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; }) }
        : { kind: 'h', z: fl.z0, rects: fl.rects, ...(fl.rects.length > 1 ? { outline: fl.edges.map((e) => faceLine(e.r, e.face)) } : {}) } });
    return { plateArea, plateF, plate };
  }

  function basementDeck(ctx, fl, above, base, plateArea, plateF) {
    const { p, add, bay, aboveSite } = ctx;
    const onTop = !above && aboveSite.length ? aboveSite.flatMap((a) => a.rects) : null;
    if (!onTop && (!above || above.type === 'basement')) return;
    const aRects = onTop || above.rects, aLabel = onTop ? 'the buildings' : above.label, aBays = onTop ? [] : above.bays;
    if (fl.ring && !fl.taper) {
      const cutUp = !onTop && above.cut ? clipConvex(fl.ring, above.ring) : null;
      const under = cutUp ? Math.abs(ringArea(cutUp)) : ringAreaIn(fl.ring, aRects);
      let onDeck = 0;
      for (const b of aBays) onDeck += bay.area * Math.abs(ringArea(ringClipRect(fl.ring, b.box))) / rArea(b.box);
      const dA = plateArea - under - onDeck;
      const holes = (cutUp ? [cutUp] : aRects.map((x) => ringClipRect(fl.ring, x))).filter((h) => h.length >= 3 && Math.abs(ringArea(h)) > EPS);
      if (dA > EPS) add({ ...base, tag: 'deck', sub: 'over basement', area: dA,
        formula: `${n2(plateArea)} garage outline − ${n2(under)} under ${aLabel}` + (onDeck > EPS ? ` − ${n2(onDeck)} under ${aLabel} bays` : ''),
        geom: fl.drawn && !cutUp && ringRects(fl.ring) ? { kind: 'h', z: fl.z1, rects: diffList(ringRects(fl.ring), aRects) } : { kind: 'poly', z: fl.z1, ring: fl.ring, holes } });
      if (onTop && under > EPS) add({ ...base, tag: 'gradeSlab', structure: 'concrete', area: under, thickness: p.structure.gradeSlabThickness,
        volume: under * p.structure.gradeSlabThickness, formula: `${n2(under)} under ${aSlabNames(aboveSite)} × ${n2(p.structure.gradeSlabThickness)} m thick`, geom: null });
      return;
    }
    if (onTop) return;
    if (above.cut) {
      const polys = diffConvex(ringOf(fl), above.ring), on = above.bays.reduce((a, b) => a + bay.area * ringsArea(polys.map((q) => ringClipRect(q, b.box)).filter((q) => q.length >= 3)) / rArea(b.box), 0);
      const dA = ringsArea(polys) - on;
      if (dA > EPS) add({ ...base, tag: 'deck', sub: 'over basement', area: dA,
        formula: `${plateF} − ${n2(plateArea - ringsArea(polys))} under ${above.label}` + (on > EPS ? ` − ${n2(on)} under ${above.label} bays` : ''), geom: { kind: 'h', z: fl.z1, rects: [], polys } });
      return;
    }
    const deckRects = diffList(fl.rects, above.rects);
    const overDeck = (box) => deckRects.reduce((a, x) => a + rArea(rInter(box, x)), 0);
    let onDeck = 0;
    for (const b of above.bays) onDeck += bay.area * overDeck(b.box) / rArea(b.box);
    const dA = deckRects.reduce((a, x) => a + rArea(x), 0) - onDeck;
    if (dA > EPS) add({ ...base, tag: 'deck', sub: 'over basement', area: dA,
      formula: `${plateF} − ${n2(fl.rects.reduce((a, x) => a + above.rects.reduce((c, y) => c + rArea(rInter(x, y)), 0), 0))} under ${above.label}` +
        (onDeck > EPS ? ` − ${n2(onDeck)} under ${above.label} bays` : ''),
      geom: { kind: 'h', z: fl.z1, rects: deckRects } });
    return;
  }

  function roofAndTerraces(ctx, fl, above, base, plateF) {
    const { p, add, bay } = ctx;
    const r = fl.rect;
    const aboveRects = above && above.type !== 'basement' ? above.rects : [];
    if (fl.cut || (above && above.cut)) return cutRoof(ctx, fl, above, base, plateF);
    if (fl.taper) return taperRoof(ctx, fl, above, aboveRects, base, plateF);
    const exposedRects = diffList(fl.rects, aboveRects);
    let exposedArea = exposedRects.reduce((a, x) => a + rArea(x), 0);
    let standing = 0;
    if (above) for (const b of above.bays) {
      if (fl.bays.some((x) => x.key === b.key)) continue;
      standing += bay.area * overPlate(b.box, fl.rects) / rArea(b.box);
    }
    exposedArea -= standing;
    const roofKind = !above ? 'roof' : hasSuites(p, above) ? 'private'
      : mixFor(p, above).some((m) => m.use === 'amenity') ? 'amenity'
        : deckBeside(p, above) ? 'amenity' : 'roof';
    const roofFormula = above
      ? `${plateF} − ${n2(fl.rects.reduce((a, x) => a + overPlate(x, above.rects), 0))} under ${above.label}` + (standing > EPS ? ` − ${n2(standing)} under ${above.label} bays` : '')
      : plateF;
    const dPriv = p.terraces.privateDepth;
    const outside = (e, t) => e.face === 'street' ? { x0: e.a, x1: e.b, y0: e.coord - t, y1: e.coord }
      : e.face === 'rear' ? { x0: e.a, x1: e.b, y0: e.coord, y1: e.coord + t }
        : e.face === 'left' ? { x0: e.coord - t, x1: e.coord, y0: e.a, y1: e.b } : { x0: e.coord, x1: e.coord + t, y0: e.a, y1: e.b };
    const terraceOf = roofKind === 'private' ? { above: above.label,
      faces: above.edges.map((e) => ({ face: e.face, len: overPlate(outside(e, 0.01), fl.rects) / 0.01 })).filter((x) => x.len > 1e-6) } : undefined;
    if (exposedArea > EPS && roofKind === 'private' && dPriv != null) {
      const { near, far } = bandSplit(exposedRects, above.rects, dPriv);
      const nearA = near.reduce((a, x) => a + rArea(x), 0) - standing, farA = far.reduce((a, x) => a + rArea(x), 0);
      if (nearA > EPS) add({ ...base, tag: 'terrace', sub: 'private', area: nearA, terraceOf,
        formula: `within ${n2(dPriv)} m of ${above.label}: ${n2(nearA + standing)}` + (standing > EPS ? ` − ${n2(standing)} under ${above.label} bays` : ''),
        geom: { kind: 'h', z: fl.z1, rects: near } });
      if (farA > EPS) add({ ...base, tag: 'roof', area: farA, formula: `(${roofFormula}) beyond ${n2(dPriv)} m of ${above.label}`,
        geom: { kind: 'h', z: fl.z1, rects: far } });
    } else if (exposedArea > EPS) add({ ...base, tag: roofKind === 'private' ? 'terrace' : 'roof',
      sub: roofKind === 'private' ? 'private' : undefined, terraceOf, area: exposedArea, formula: roofFormula,
      amenityDeck: roofKind === 'amenity' ? { room: above.rects, plate: r, roomFloor: above.label } : undefined,
      geom: { kind: 'h', z: fl.z1, rects: exposedRects } });
  }

  const DECK_BESIDE = new Set(['mechanical', 'storage', 'residentialLobby', 'garbage', 'bikes']);
  const deckBeside = (p, above) => !!(p.amenity && p.amenity.roofDeck) && above.type === 'residential' && above.storey > 1 && mixFor(p, above).every((m) => DECK_BESIDE.has(m.use));
  const kindBeside = (p, above) => (!above ? 'roof' : hasSuites(p, above) ? 'private' : mixFor(p, above).some((m) => m.use === 'amenity') ? 'amenity'
    : deckBeside(p, above) ? 'amenity' : 'roof');
  const grown = (ring, d) => (d > EPS ? ringInset(ring, () => -d) : ring);

  function cutRoof(ctx, fl, above, base, plateF) {
    const { p, add, bay } = ctx, ring = ringOf(fl), kind = kindBeside(p, above);
    if (!above) { add({ ...base, tag: 'roof', area: plateAreaOf(fl), formula: plateF, geom: { kind: 'h', z: fl.z1, rects: [], polys: [ring] } }); return; }
    const up = ringOf(above), polys = diffConvex(ring, up), open = ringsArea(polys);
    if (!(open > 1e-6)) return;
    const inPolys = (ps, box) => ringsArea(ps.map((q) => ringClipRect(q, box)).filter((q) => q.length >= 3)) / rArea(box);
    const standingOn = (ps) => above.bays.filter((b) => !fl.bays.some((x) => x.key === b.key)).reduce((a, b) => a + bay.area * inPolys(ps, b.box), 0);
    const roofF = `${plateF} − ${n2(plateAreaOf(fl) - open)} under ${above.label}`;
    const bayF = (v) => (v > EPS ? ` − ${n2(v)} under ${above.label} bays` : '');
    const terraceOf = kind === 'private' ? { above: above.label, faces: above.edges.map((e) => {
      const on = lineIn(edgeLine(e), edgeNormal(e), 1e-6, ring);
      return { face: e.face, len: on ? (on[1] - on[0]) * e.len : 0 };
    }).filter((x) => x.len > 1e-6) } : undefined;
    const dPriv = p.terraces.privateDepth;
    const piece = (ps, more, formula) => {
      const st = standingOn(ps), area = ringsArea(ps) - st;
      if (area > EPS) add({ ...base, ...more, area, formula: formula + bayF(st), geom: { kind: 'h', z: fl.z1, rects: [], polys: ps } });
    };
    if (kind === 'private' && dPriv != null) {
      const band = grown(up, dPriv), near = diffConvex(clipConvex(ring, band), up);
      piece(near, { tag: 'terrace', sub: 'private', terraceOf }, `within ${n2(dPriv)} m of ${above.label}: ${n2(ringsArea(near))}`);
      piece(diffConvex(ring, band), { tag: 'roof' }, `(${roofF}) beyond ${n2(dPriv)} m of ${above.label}`);
    } else piece(polys, { tag: kind === 'private' ? 'terrace' : 'roof', sub: kind === 'private' ? 'private' : undefined, terraceOf,
      amenityDeck: kind === 'amenity' ? { roomRing: up, plateRing: ring, roomFloor: above.label } : undefined }, roofF);
  }

  function taperRoof(ctx, fl, above, aboveRects, base, plateF) {
    const { p, add } = ctx;
    if (above && above.taper) return taperStrips(ctx, fl, above, base, plateF);
    const under = aboveRects.length ? ringAreaIn(fl.ring, aboveRects) : 0, area = ringArea(fl.ring) - under;
    if (!(area > EPS)) return;
    const amenity = !!above && (mixFor(p, above).some((m) => m.use === 'amenity') || deckBeside(p, above));
    const holes = aboveRects.map((x) => ringClipRect(fl.ring, x)).filter((h) => h.length >= 3 && Math.abs(ringArea(h)) > EPS);
    add({ ...base, tag: 'roof', area, formula: above ? `${plateF} − ${n2(under)} under ${above.label}` : plateF,
      amenityDeck: amenity ? { room: above.rects, plate: fl.rect, roomFloor: above.label } : undefined,
      geom: { kind: 'poly', z: fl.z1, ring: fl.ring, holes, rects: diffList(fl.rects, aboveRects) } });
  }

  function taperStrips(ctx, fl, above, base, plateF) {
    const { p, add } = ctx;
    const ring = fl.ring, xL = (y) => ring[0][0] + (ring[3][0] - ring[0][0]) * (y - ring[0][1]) / (ring[3][1] - ring[0][1]);
    const xR = (y) => ring[1][0] + (ring[2][0] - ring[1][0]) * (y - ring[1][1]) / (ring[2][1] - ring[1][1]);
    const w = (y) => xR(y) - xL(y), stripA = (a, b) => (b - a) * (w(a) + w(b)) / 2;
    const Y0 = fl.rect.y0, Y1 = fl.rect.y1, A0 = above.rect.y0, A1 = above.rect.y1;
    const priv = hasSuites(p, above), dPriv = p.terraces.privateDepth;
    const ae = (face) => above.edges.find((e) => e.face === face);
    const piece = (a, b, tag, sub, face, formula) => {
      if (!(b - a > EPS)) return;
      add({ ...base, tag, ...(sub ? { sub } : {}), area: stripA(a, b), formula,
        ...(sub === 'private' ? { terraceOf: { above: above.label, faces: [{ face, len: ae(face).len }] } } : {}),
        geom: { kind: 'poly', z: fl.z1, ring: [[xL(a), a], [xR(a), a], [xR(b), b], [xL(b), b]], holes: [],
          rects: [{ x0: Math.min(xL(a), xL(b)), x1: Math.max(xR(a), xR(b)), y0: a, y1: b }] } });
    };
    const strip = (a, b, face, nearAt) => {
      const F = `(${n2(w(a))} + ${n2(w(b))}) ÷ 2 × ${n2(b - a)} (the strip ${face === 'street' ? 'in front of' : 'behind'} ${above.label}, tapered)`;
      if (!priv) return piece(a, b, 'roof', null, face, F);
      if (dPriv == null || b - a <= dPriv + EPS) return piece(a, b, 'terrace', 'private', face, F);
      const [n0, n1] = nearAt === 'b' ? [b - dPriv, b] : [a, a + dPriv];
      piece(n0, n1, 'terrace', 'private', face, `within ${n2(dPriv)} m of ${above.label}: ${F}`);
      piece(nearAt === 'b' ? a : n1, nearAt === 'b' ? n0 : b, 'roof', null, face, `${F} beyond ${n2(dPriv)} m of ${above.label}`);
    };
    strip(Y0, A0, 'street', 'b');
    strip(A1, Y1, 'rear', 'a');
  }

  const FASCIA = 0.2;
  function gableRoof(ctx, fl, base, plateF) {
    const { p, add, warnings, shareOf } = ctx;
    const R = p.roof || {};
    if (R.type !== 'gable') return null;
    const r = bbox(fl.rects), S = p.structure;
    if (fl.ring || Math.abs(fl.rects.reduce((a, x) => a + rArea(x), 0) - rArea(r)) > EPS) {
      warnings.push(`Gable roof: only a rectangular top floor takes one for now; ${fl.label} is not a rectangle, so it is priced as a flat roof.`);
      return null;
    }
    if (!(S.aboveGrade === 'woodFrame' && fl.storey >= S.timberFromStorey)) {
      warnings.push(`Gable roof: priced over a wood-framed top storey only; ${fl.label} is not wood frame, so it is priced as a flat roof.`);
      return null;
    }
    const pitch = R.pitch, rise12 = pitch / 12, slope = Math.hypot(1, rise12);
    const axis = R.ridge === 'frontage' || (R.ridge !== 'depth' && r.x1 - r.x0 >= r.y1 - r.y0 - EPS) ? 'x' : 'y';
    const [u0, u1, v0, v1] = axis === 'x' ? [r.x0, r.x1, r.y0, r.y1] : [r.y0, r.y1, r.x0, r.x1];
    const ends = axis === 'x' ? ['left', 'right'] : ['street', 'rear'], sides = axis === 'x' ? ['street', 'rear'] : ['left', 'right'];
    const pt = (u, v, z) => (axis === 'x' ? [u, v, z] : [v, u, z]);
    const onParty = (face) => onPartyLine(p, face, face === 'left' ? r.x0 : face === 'right' ? r.x1 : face === 'rear' ? r.y1 : r.y0);
    const over = (face) => (onParty(face) ? 0 : R.overhang);
    const U0 = u0 - over(ends[0]), U1 = u1 + over(ends[1]);
    const span = v1 - v0, mid = (v0 + v1) / 2, rise = (span / 2) * rise12, zw = fl.z1, zr = zw + rise;
    add({ ...base, tag: 'attic', area: rArea(r), formula: `${plateF}: the flat ceiling under the roof`, geom: { kind: 'h', z: zw, rects: [r] } });
    const eaves = sides.map((face, k) => {
      const out = k ? 1 : -1, o = over(face), v = (k ? v1 : v0) + out * o, z = zw - o * rise12, run = span / 2 + o;
      add({ ...base, face, tag: 'pitchedRoof', area: (U1 - U0) * run * slope,
        formula: `${n2(U1 - U0)} along the ridge × ${n2(run)} across (half of ${n2(span)}${o > EPS ? ` + ${n2(o)} overhang` : ''}) × ${slope.toFixed(4)} for a ${+pitch.toFixed(2)}:12 slope`,
        geom: { kind: 'slope', pts: [pt(U0, v, z), pt(U1, v, z), pt(U1, mid, zr), pt(U0, mid, zr)] } });
      const past = U1 - U0 - (u1 - u0);
      add({ ...base, face, tag: 'eave', length: U1 - U0, area: (U1 - U0) * FASCIA,
        formula: `${n2(u1 - u0)} of wall${past > EPS ? ` + ${n2(past)} past the gable ends` : ''}`,
        geom: { kind: 'slope', pts: [pt(U0, v, z - FASCIA), pt(U1, v, z - FASCIA), pt(U1, v, z), pt(U0, v, z)] } });
      return { v, z, run };
    });
    ends.forEach((face, j) => {
      const U = j ? U1 : U0, u = j ? u1 : u0, party = onParty(face);
      if (!party) for (const e of eaves) add({ ...base, face, tag: 'rake', length: e.run * slope, area: e.run * slope * FASCIA,
        formula: `${n2(e.run)} across × ${slope.toFixed(4)} up the slope`,
        geom: { kind: 'slope', pts: [pt(U, e.v, e.z - FASCIA), pt(U, mid, zr - FASCIA), pt(U, mid, zr), pt(U, e.v, e.z)] } });
      const nh = party ? (p.neighbourHeight[face] == null ? Infinity : p.neighbourHeight[face]) : zw;
      const cover = Math.min(rise, Math.max(0, nh - zw)), t = cover / rise12;
      const full = (span * rise) / 2, open = ((span - 2 * t) * (rise - cover)) / 2, shut = full - open;
      const triF = `${n2(span)} across × ${n2(rise)} rise ÷ 2`;
      if (shut > EPS) {
        const share = shareOf(face);
        add({ ...base, face, tag: 'partyWall', exposure: 'party', sub: 'in the attic', area: shut * share,
          formula: triF + (open > EPS ? ` − ${n2(open)} above the neighbour at ${n2(nh)} m` : '') +
            (share < 1 ? ` × ${n2(share)} (the shared wall of a pair: half in each building)` : ''),
          geom: { kind: 'slope', pts: [pt(u, v0, zw), pt(u, v1, zw), pt(u, v1 - t, zw + cover), pt(u, v0 + t, zw + cover)] } });
      }
      if (open > EPS) add({ ...base, face, tag: 'gable', exposure: party ? 'lot-line' : 'exposed', area: open,
        formula: triF + (shut > EPS ? ` − ${n2(shut)} against the neighbour` : ''),
        geom: { kind: 'slope', pts: [pt(u, v0 + t, zw + cover), pt(u, v1 - t, zw + cover), pt(u, mid, zr)] } });
    });
    return { type: 'gable', floor: fl.label, axis, pitch, overhang: R.overhang, covering: R.covering, walls: r, wallZ: zw, ridgeZ: zr, rise,
      along: { a0: U0, a1: U1 }, across: { a0: eaves[0].v, z0: eaves[0].z, mid, a1: eaves[1].v, z1: eaves[1].z },
      partyEaves: sides.filter(onParty) };
  }

  function parapets(ctx, fl, above, base) {
    const { p, add } = ctx;
    const aboveRects = above && above.type !== 'basement' ? above.rects : [];
    const TT = fl.taper && above && above.taper ? above.rect : null;
    if (fl.cut || (above && above.cut)) {
      const up = above ? ringOf(above) : null;
      for (const e of fl.edges) {
        const l = edgeLine(e), n = edgeNormal(e), on = up && lineIn(l, n, -1e-6, up);
        for (const [t0, t1] of intervalsMinus(0, 1, on ? [on] : [])) {
          const len = (t1 - t0) * e.len;
          if (len < 1e-4) continue;
          add({ ...base, face: e.face, tag: 'parapet', where: above ? 'terrace' : 'roof', length: len, area: len * p.heights.parapet,
            formula: `${n2(len)} × ${n2(p.heights.parapet)}`, geom: { kind: 'wall', ...segLine(l, t0, t1), n, z0: fl.z1, z1: fl.z1 + p.heights.parapet } });
        }
      }
      return;
    }
    for (const e of fl.edges) {
      if (e.meets === 'open') continue;
      const along = e.face === 'street' || e.face === 'rear';
      const carried = TT ? (e.slant ? [[Math.max(e.a, TT.y0), Math.min(e.b, TT.y1)]].filter(([a0, a1]) => a1 - a0 > EPS)
        : Math.abs(e.coord - (e.face === 'street' ? TT.y0 : TT.y1)) < EPS ? [[e.a, e.b]] : [])
        : e.slant ? [] : aboveRects.map((x) => rInter(insideStrip(e), x)).filter((x) => x && rArea(x) > EPS).map((x) => (along ? [x.x0, x.x1] : [x.y0, x.y1]));
      for (const [a0, a1] of intervalsMinus(e.a, e.b, carried)) {
        const len = e.slant ? (a1 - a0) * e.len / (e.b - e.a) : a1 - a0;
        add({ ...base, face: e.face, tag: 'parapet', where: above ? 'terrace' : 'roof', length: len, area: len * p.heights.parapet,
          formula: `${n2(len)} × ${n2(p.heights.parapet)}`,
          geom: { kind: 'wall', ...(e.slant ? slantPart(e.line, a0, a1) : faceLine(edgeRect(e.face, e.coord, a0, a1), e.face)), z0: fl.z1, z1: fl.z1 + p.heights.parapet } });
      }
    }
  }

  function amenityDecks({ p, surfaces, add, suites, warnings }) {
    const Pa = p.amenity;
    if (Pa.roofDeck && warnings && !surfaces.some((x) => x.amenityDeck)) warnings.push('The shared roof deck is not in the price: it needs open roof beside a top floor that holds only mechanical, storage, lobby, garbage or bike rooms.');
    for (const s of surfaces.filter((x) => x.amenityDeck)) {
      if (s.amenityDeck.roomRing) {
        const { roomRing, plateRing, roomFloor } = s.amenityDeck, avail = s.area, need = Math.max(Pa.outdoorMin, Pa.outdoorPerSuite * suites.count), deck = Math.min(avail, need);
        const near = (d) => diffConvex(clipConvex(plateRing, grown(roomRing, d)), roomRing), bb = bbox([ringBbox(plateRing), ringBbox(roomRing)]);
        let lo = 0, hi = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0);
        for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (ringsArea(near(mid)) < deck - 1e-9) lo = mid; else hi = mid; }
        const roofFormula = s.formula;
        delete s.amenityDeck;
        Object.assign(s, { tag: 'terrace', sub: 'amenity', area: deck, geom: { ...s.geom, polys: near(hi) },
          formula: `outdoor amenity beside ${roomFloor} = max(${n2(Pa.outdoorMin)}, ${n2(Pa.outdoorPerSuite)} × ${suites.count} units) = ${n2(need)} m²` +
            (need > avail + EPS ? `, capped at the ${n2(avail)} m² of roof there` : '') });
        if (avail - deck > EPS) add({ floor: s.floor, floorType: s.floorType, tag: 'roof', area: avail - deck, formula: `(${roofFormula}) − ${n2(deck)} outdoor amenity`,
          geom: { ...s.geom, polys: diffConvex(plateRing, grown(roomRing, hi)) } });
        continue;
      }
      const { room, plate, roomFloor } = s.amenityDeck, avail = s.area, rects = s.geom.rects;
      const need = Math.max(Pa.outdoorMin, Pa.outdoorPerSuite * suites.count);
      const deck = Math.min(avail, need);
      const bandArea = (d) => bandSplit(rects, room, d).near.reduce((a, x) => a + rArea(x), 0);
      const rb = bbox(room);
      let lo = 0, hi = Math.max(rb.x0 - plate.x0, plate.x1 - rb.x1, rb.y0 - plate.y0, plate.y1 - rb.y1);
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (bandArea(mid) < deck) lo = mid; else hi = mid; }
      const { near, far } = bandSplit(rects, room, hi);
      const roofFormula = s.formula;
      delete s.amenityDeck;
      const kind = s.geom.kind === 'poly' ? { kind: 'h', ring: undefined, holes: undefined } : {};
      Object.assign(s, { tag: 'terrace', sub: 'amenity', area: deck, geom: { ...s.geom, ...kind, rects: near },
        formula: `outdoor amenity beside ${roomFloor} = max(${n2(Pa.outdoorMin)}, ${n2(Pa.outdoorPerSuite)} × ${suites.count} units) = ${n2(need)} m²` +
          (need > avail + EPS ? `, capped at the ${n2(avail)} m² of roof there` : '') });
      if (avail - deck > EPS) add({ floor: s.floor, floorType: s.floorType, tag: 'roof', area: avail - deck,
        formula: `(${roofFormula}) − ${n2(deck)} outdoor amenity`, geom: { ...s.geom, ...kind, rects: far } });
    }
  }

  function terraceGuards({ p, surfaces }) {
    const B = p.balconies;
    for (const s of surfaces) {
      if (s.tag !== 'parapet' || s.where !== 'terrace') continue;
      const g = s.geom, horiz = Math.abs(g.y0 - g.y1) < EPS;
      if (onPartyLine(p, s.face, s.face === 'rear' ? g.y0 : g.x0)) {
        const nh = (p.neighbourHeight || {})[s.face] == null ? Infinity : p.neighbourHeight[s.face];
        if (nh >= g.z0 + B.guardHeight - EPS) continue;
      }
      const [a0, a1] = horiz ? [Math.min(g.x0, g.x1), Math.max(g.x0, g.x1)] : [Math.min(g.y0, g.y1), Math.max(g.y0, g.y1)];
      const at = horiz ? g.y0 : g.x0;
      let reach = 0;
      for (const t of surfaces) {
        if (t.tag !== 'terrace' || t.floor !== s.floor) continue;
        for (const q of t.geom.polys || []) { const on = lineIn(g, g.n || [0, 0], -1e-6, q); if (on) reach += (on[1] - on[0]) * s.length; }
        for (const r of t.geom.rects) {
          const touches = horiz ? (Math.abs(r.y0 - at) < EPS || Math.abs(r.y1 - at) < EPS) : (Math.abs(r.x0 - at) < EPS || Math.abs(r.x1 - at) < EPS);
          if (!touches) continue;
          const [b0, b1] = horiz ? [r.x0, r.x1] : [r.y0, r.y1];
          reach += Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
        }
      }
      reach = Math.min(reach, s.length);
      if (reach > EPS) Object.assign(s, { guardLength: reach,
        formula: s.formula + `; glass guard on its face along the terrace: ${n2(reach)} m` });
    }
  }

  return { slab, basementDeck, roofAndTerraces, gableRoof, parapets, amenityDecks, terraceGuards, insideStrip };
})();

if (typeof module !== 'undefined') module.exports = BFRoofs;
