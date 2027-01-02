
const BFFlags = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringAreaIn, rArea, rInter, plateAreaOf, clipConvex, ringsArea } = inNode ? require('../plan.js') : BFPlan;
  const { mixFor, roofEnclosure, stairPopup } = inNode ? require('../uses.js') : BFUses;
  const Parcel = inNode ? require('../parcel.js') : (typeof BFParcel !== 'undefined' ? BFParcel : null);
  const { EPS, n2, r3, fmt0, REACH, stairsArea, scissorPairs, scissorDoubts, towerFromStorey, systemOf } = inNode ? require('./common.js') : BFCommon;
  const { stepbackAt } = inNode ? require('./stack.js') : BFStack;

  function garageOnSite({ p, flags, warnings, ground, groundRects, siteFrom, garageRing, fpInSite, shoringOffset }) {
    const cut = ground && ground.cut ? ground.ring : null;
    const fp = cut ? plateAreaOf(ground) : groundRects.reduce((a, r) => a + rArea(r), 0);
    const outA = fp - fpInSite;
    if (outA > 0.01 && siteFrom === 'parcel') flags.push(`The ground floor overhangs the parcel outline by ${n2(outA)} m² (the lot is a rectangle fitted to the parcel): check the setbacks on that side.`);
    else if (outA > 0.01) warnings.push(`The ground floor stands ${n2(outA)} m² outside the site outline: move it in (setbacks) or check the outline.`);
    const onG = !garageRing ? fp : cut ? ringsArea([clipConvex(garageRing, cut)]) : ringAreaIn(garageRing, groundRects);
    if (garageRing && fp - onG > 0.01) flags.push(`Garage on the site: ${n2(fp - onG)} m² of the ground floor is outside the garage outline (${(p.belowGrade.rows || []).length ? 'the garage is smaller than it, as drawn' : `the building stands within the ${n2(shoringOffset)} m shoring offset of the property line`}). ` +
      (ground && ground.past ? `${n2(ground.past.area)} m² of it is priced on the ground, with footings and frost walls of its own ⚑. The garage wall is inside the building there; any transfer of the walls above is not priced.` : 'The slab spans that strip to the garage wall ⚑, and any transfer of the walls above is not priced. Check the offset or the setbacks.'));
    if (garageRing && p.foundation.excavation === 'unshored') flags.push('Garage on the site: the dig is at the property line less the shoring offset, so it is priced shored all round (the excavation input "unshored" does not apply).');
  }

  function parcelFit({ p, flags, notch, siteLot, streets, siteFrom, garageRing }) {
    let parcelOut = null;
    const PC = p.site.parcel;
    if (PC && Parcel && Array.isArray(PC.outline) && PC.outline.length >= 3) {
      let lotNotch = null;
      if (notch && p.shape.type === 'L' && Math.max(1, p.shape.fromStorey || 1) === 1) {
        const right = /Right$/.test(p.shape.corner || 'rearRight'), rear = /^rear/.test(p.shape.corner || 'rearRight');
        const w = notch.x1 - notch.x0, d = notch.y1 - notch.y0, F = p.site.frontage, Dp = p.site.depth;
        lotNotch = { x0: right ? F - w : 0, x1: right ? F : w, y0: rear ? Dp - d : 0, y1: rear ? Dp : d };
      }
      const cov = Parcel.lotCoverage([PC.outline], siteLot, lotNotch);
      const tol = (p.rules || {}).parcelFit ?? 0.05;
      const hasCx = (Array.isArray(PC.context) && PC.context.length) || (Array.isArray(PC.buildings) && PC.buildings.length);
      const context = hasCx
        ? Parcel.siteContext(PC.context, { x0: -REACH, x1: p.site.frontage + REACH, y0: -REACH, y1: p.site.depth + REACH }, PC.buildings, siteLot)
        : null;
      if (context && streets) context.streets = streets;
      parcelOut = { outline: PC.outline, parts: PC.parts || [], label: PC.label || '', ids: PC.ids || [], source: PC.source || '', geo: PC.geo || null,
        area: cov.area, lotArea: cov.region, inside: cov.inside, miss: cov.miss, over: cov.over, missPct: cov.missPct, overPct: cov.overPct,
        notch: lotNotch, poor: cov.missPct > tol || cov.overPct > tol, working: cov.working, context,
        street: streets && streets.front ? { width: streets.front.row, status: 'placeholder',
          source: 'Measured from the City’s parcels, front lot line to the lots across the street (⚑ an estimate: Official Plan Map 3 gives the planned right-of-way)' } : null };
      if (parcelOut.poor) flags.push(`Lot vs parcel${PC.label ? ` (${PC.label})` : ''}: the ${n2(p.site.frontage)} × ${n2(p.site.depth)} m lot${lotNotch ? ' less its L notch' : ''} misses ${(cov.missPct * 100).toFixed(1)}% of the parcel and overhangs it by ${(cov.overPct * 100).toFixed(1)}% (over ${Math.round(tol * 100)}% either way). ` +
        'The parcel is not close to a rectangle: the building and its areas follow the rectangle; the site works follow the parcel.');
      if (parcelOut.poor && siteFrom === 'parcel') flags[flags.length - 1] += ` The site works${garageRing ? ' and the garage' : ''} follow the parcel outline; the building and its setbacks are still measured from the lot rectangle.`;
      if (lotNotch && p.floors.basement > 0 && !garageRing) flags.push(`L lot: the basement still takes the whole ${n2(p.site.frontage)} × ${n2(p.site.depth)} m rectangle, the ${n2(lotNotch.x1 - lotNotch.x0)} × ${n2(lotNotch.y1 - lotNotch.y0)} m notch included (the engine's basement is a rectangle under the building). Check it against the parcel, or set the basement to follow the site.`);
    }
    return parcelOut;
  }

  function limits({ p, flags, floors, above, suites, quantities, services, SL }) {
    const R = p.rules || {};
    const mxService = (quantities.obcPart === 9 && !quantities.firewallParts) || (quantities.serviceSuites > 0 && quantities.serviceSuites <= (R.multiplexServiceSuites ?? 8));
    if (services.chosen === 'central' && suites.count > 0 && quantities.obcPart === 9) flags.push('Central water loop chosen, but a Part 9 building is priced with in-unit equipment (its own per-unit rates): the choice changes nothing here.');
    if (services.chosen === 'geothermal' && suites.count > 0 && quantities.obcPart === 9) flags.push('Geothermal chosen, but a Part 9 building is priced with in-unit equipment (its own per-unit rates): the choice changes nothing here.');
    if (services.wantsRadiant && !services.radiant && suites.count > 0) flags.push(quantities.obcPart === 9
      ? 'Radiant floors chosen, but a Part 9 building is priced with in-unit equipment (its own per-unit rates): the choice changes nothing here.'
      : 'Radiant floors chosen, but heating is set to in-unit equipment: priced without them. Choose a central water loop or geothermal.');
    if (services.radiant) flags.push('Radiant floors: a dehumidifier in each home is priced, because a cooled floor can sweat. Whether apartments usually have one isn\'t confirmed: some buildings dry the fresh air centrally instead. Check with a mechanical engineer.');
    const F = p.foundation, sd = F.shaleDepth;
    if (quantities.shaleExcavation > EPS && quantities.shoringArea > EPS) flags.push(`Shale in the dig: ${n2(quantities.shaleExcavation)} m³ of it costs more to dig, ${n2(quantities.shaleHardExcavation)} m³ of that is sound shale, taken to dig half as fast, and its face is bolted and covered. Against that, the shoring stops at sound shale and footings on it are smaller, so the total can come out lower than in soil. All of it is at draft rates; ask a shoring contractor.`);
    if (sd != null && sd !== '' && quantities.foundationConcrete > 0) {
      const under = quantities.excavationDepth + (quantities.foundationType === 'raft' ? F.raftThickness : 0), gap = sd + F.shaleWeathered - under;
      if (quantities.foundationType === 'raft' && above.length > (R.tallFromStoreys || Infinity) && gap < 10) flags.push(`Shale at ${n2(sd)} m: sound shale is ${gap > EPS ? `${n2(gap)} m below the raft` : 'at the raft'}. ` +
        (quantities.upliftPressure > 0 ? 'The raft holds the basement against groundwater, so footings or caissons on the shale are not a straight swap.'
          : 'Footings or caissons on it can cost less, but only if the basement can be drained. With groundwater above the dig the raft stays, and may need anchors: enter the groundwater depth to check.'));
      if (gap > EPS && sd - under < 2.5 && sd - under > EPS) flags.push(`Shale at ${n2(sd)} m is within ${n2(sd - under)} m of the bottom of the dig: a depth read off a map can be out by 2 m or more, and deeper pits may reach it. Check it with a borehole.`);
    }
    if (quantities.storeysBelow > 0 && F.groundwaterDepth != null && F.groundwaterDepth !== '' && F.groundwaterDepth < quantities.excavationDepth - EPS && ['pads', 'caissons'].includes(quantities.foundationType))
      flags.push(`Groundwater at ${n2(F.groundwaterDepth)} m is above the dig, and the foundation is ${quantities.foundationType}, not a raft: the basement has to be drained for good, which needs a City exemption, or its slab made to hold the water. Neither is priced.`);
    if (F.type === 'caissons' && quantities.foundationType !== 'caissons' && quantities.foundationConcrete > 0) flags.push('Caissons chosen, but the depth to shale is not given: priced on ordinary footings. Enter the depth to shale.');
    if (services.geo) {
      const g = services.geo, G = p.geothermal, pct = Math.round(g.covered * 100);
      if (g.fits != null && g.holes > g.fits) flags.push(`Geothermal: ${g.holes} boreholes entered, but about ${g.fits} fit the site at ${n2(G.spacing)} m apart. Check the spacing, or drill fewer and deeper.`);
      if (g.covered < 1 - EPS) flags.push(`Geothermal: ${g.holes} boreholes of ${n2(G.depth)} m cover about ${pct}% of what this floor area usually needs (${g.needed} boreholes${g.fits != null && g.needed > g.fits ? `; about ${g.fits} fit the site` : ''}) ⚑. The rest is left to the central plant: deeper boreholes or a second heat source.`);
      if (G.depth > 350 + EPS) flags.push(`Geothermal: ${n2(G.depth)} m is past the 350 m that a large Ontario driller's provincial approval allows. Use more boreholes, or a second heat source.`);
      else if (G.depth > 259.1 + EPS) flags.push(`Geothermal: ${n2(G.depth)} m is deeper than the 259 m (850 ft) of the deepest Toronto projects found. Check it with a driller.`);
      if (g.utility) flags.push('Geothermal: the borefield belongs to a utility, so it is not in the construction cost. Its charge to the building is not in the pro forma, which reads better than it should.');
    }
    if (mxService && !SL.shared && !(p.services && p.services.hydroUpgrade)) flags.push('Hydro service: priced as a standard 400 A underground service. ' +
      'Where the street needs a Toronto Hydro upgrade (a transformer or a line extension), it can cost several times more: tick "Hydro upgrade needed" under Site services.');
    if (p.structure.encapsulation === 'exposed' && quantities.storeysAbove > p.structure.encapsulateAbove) flags.push(`Mass timber exposed on a ${quantities.storeysAbove}-storey building: over ${p.structure.encapsulateAbove} storeys it is encapsulated mass timber construction, where the code wants the timber covered (with limited exposure inside units). Check the Ontario Building Code in force.`);
    if (quantities.timberStoreys > 12) flags.push(`Mass timber: ${quantities.timberStoreys} timber storeys, above the 12 allowed for encapsulated mass timber in the 2020 National Building Code. Check the Ontario Building Code in force; an alternative solution may be needed.`);
    if (R.maxTowerPlate && above.length > (R.tallFromStoreys || Infinity)) {
      const from = towerFromStorey(floors, R);
      const over = floors.filter((f) => f.type !== 'basement' && f.storey >= from && f.area > R.maxTowerPlate + EPS);
      if (over.length) flags.push(`Tower floorplate over ${fmt0(R.maxTowerPlate)} m² on ${over.length} floor${over.length > 1 ? 's' : ''} (${over[0].label}${over.length > 1 ? `–${over[over.length - 1].label}` : ''}: ${fmt0(over[0].area)} m²). Step the tower back or reduce the plate.`);
    }
  }

  const GTOL = 0.01;
  function guideSet({ p, above, streets }) {
    const G = p.guidelines || {}, D = G.rules;
    if (!D || G.use === 'none' || !above.length) return null;
    const entered = +G.streetWidth > 0;
    const W = entered ? +G.streetWidth : streets && streets.front ? streets.front.row : null;
    if (!(W > 0)) return null;
    const up = above.slice().sort((a, b) => a.storey - b.storey);
    const H = up[up.length - 1].z0 + up[up.length - 1].height;
    const use = G.use || 'auto';
    const set = use === 'midRise' || use === 'midRiseTaller' ? 'midRise' : use === 'tall' ? 'tall'
      : up.length <= (D.lowRiseStoreys || 0) ? null : H <= W + GTOL ? 'midRise' : 'tall';
    return { D, W, from: entered ? 'entered' : 'measured', H, up, use, set };
  }
  function guidelines({ p, flags, above, streets }) {
    const g = guideSet({ p, above, streets });
    if (!g) return null;
    const { D, W, H, up, use, set } = g;
    const out = { set, streetWidth: W, from: g.from, height: H, use, checks: [] };
    if (!set) return out;
    const S = D[set], F = p.site.frontage, Dp = p.site.depth, sides = p.sides || {};
    Object.assign(out, { name: S.name, adopted: S.adopted, note: S.note });
    const tag = set === 'midRise' ? ' ⚑ (not adopted by City Council)' : '';
    const faces = (f) => {
      const rs = f.rects && f.rects.length ? f.rects : [f.rect];
      return { front: Math.min(...rs.map((r) => r.y0)), rear: Math.min(...rs.map((r) => Dp - r.y1)), left: Math.min(...rs.map((r) => r.x0)), right: Math.min(...rs.map((r) => F - r.x1)) };
    };
    const top = (f) => f.z0 + f.height;
    const lab = (fs) => (fs.length ? `${fs[0].label}${fs.length > 1 ? `–${fs[fs.length - 1].label}` : ''}` : '');
    const check = (rule, ok, value, limit, msg) => {
      out.checks.push({ section: rule.section, doc: rule.doc, value: r3(value), limit: r3(limit), ok, source: rule.source });
      if (!ok) flags.push(`${S.name} ${rule.section}: ${msg}${tag}. A guideline, not the zoning: check the site's own rules.`);
    };
    const wTxt = `${n2(W)} m street (${g.from === 'entered' ? 'as entered' : 'measured between lot lines ⚑'})`;
    const fy = faces(up[0]).front;
    if (set === 'midRise') {
      let k = 0;
      while (k < up.length && faces(up[k]).front <= fy + 0.5) k++;
      const wall = up.slice(0, k), upper = up.slice(k), SW = wall.length ? top(wall[wall.length - 1]) : 0;
      out.streetwall = SW;
      if (H > W * S.heightToStreet.value + GTOL) {
        const extra = H - W, over = up.filter((f) => top(f) > W + GTOL);
        const back = over.length ? Math.min(...over.map((f) => faces(f).front)) - fy : 0;
        if (use === 'midRiseTaller') check(S.deepLot, back >= extra - GTOL, back, extra,
          `${n2(H)} m high on a ${wTxt}: taller than the street is wide, considered only on deep lots, with step-backs at least the added ${n2(extra)} m (here ${n2(back)} m at the front above ${n2(W)} m)`);
        else check(S.heightToStreet, false, H, W, `${n2(H)} m high on a ${wTxt}: a mid-rise is generally no taller than the street is wide (more only on deep lots, 3.1c)`);
      } else out.checks.push({ section: S.heightToStreet.section, doc: S.heightToStreet.doc, value: r3(H), limit: r3(W), ok: true, source: S.heightToStreet.source });
      if (H > S.maxHeight.value + GTOL) check(S.maxHeight, false, H, S.maxHeight.value, `${n2(H)} m is over the mid-rise maximum of ${n2(S.maxHeight.value)} m`);
      const cap = Math.min(S.streetwallShare.value * W, S.streetwallMax.value);
      const limit = W < S.narrowStreet.value ? Math.max(cap, S.streetwallNarrow.value) : cap;
      check(W < S.narrowStreet.value && limit > cap ? S.streetwallNarrow : S.streetwallShare, SW <= limit + GTOL, SW, limit,
        `streetwall ${n2(SW)} m (${lab(wall)}${upper.length ? '' : ', the whole building with no step-back'}) over ${n2(limit)} m on a ${wTxt}`);
      if (upper.length && SW < S.streetwallMin.value - GTOL) check(S.streetwallMin, false, SW, S.streetwallMin.value, `streetwall ${n2(SW)} m, under the 3-storey ${n2(S.streetwallMin.value)} m minimum`);
      if (upper.length) {
        const back = Math.min(...upper.map((f) => faces(f).front)) - fy;
        check(S.frontStepback, back >= S.frontStepback.value - GTOL, back, S.frontStepback.value, `${lab(upper)} stepped back ${n2(back)} m from the streetwall, under ${n2(S.frontStepback.value)} m`);
      }
      const rear = Math.min(...up.map((f) => faces(f).rear));
      check(S.rearSetback, rear >= S.rearSetback.value - GTOL, rear, S.rearSetback.value, `rear ${n2(rear)} m from the rear lot line, under ${n2(S.rearSetback.value)} m`);
      const from = S.rearStepbackFrom.value, hi = up.filter((f) => f.storey >= from), lo = up.filter((f) => f.storey < from);
      if (H > S.streetwallNarrow.value + GTOL && hi.length && lo.length) {
        const step = Math.min(...hi.map((f) => faces(f).rear)) - Math.min(...lo.map((f) => faces(f).rear));
        check(S.rearStepback, step >= S.rearStepback.value - GTOL, step, S.rearStepback.value, `${lab(hi)} stepped back ${n2(step)} m at the rear, under ${n2(S.rearStepback.value)} m`);
      }
      if (upper.length) for (const side of ['left', 'right']) {
        if (sides[side] === 'street') continue;
        const d = Math.min(...upper.map((f) => faces(f)[side]));
        check(S.sideAbove, d >= S.sideAbove.value - GTOL, d, S.sideAbove.value, `${lab(upper)} ${n2(d)} m from the ${side} side lot line above the streetwall, under ${n2(S.sideAbove.value)} m`);
      }
    } else {
      const from = towerFromStorey(up, p.rules), base = up.filter((f) => f.storey < from), tower = up.filter((f) => f.storey >= from);
      const BH = base.length ? top(base[base.length - 1]) : 0;
      out.base = BH; out.towerFrom = from;
      if (base.length) {
        const lim = Math.min(W * S.baseStepped.value, S.baseMax.value);
        if (BH > lim + GTOL) check(BH > S.baseMax.value + GTOL ? S.baseMax : S.baseStepped, false, BH, lim, `base ${n2(BH)} m (${lab(base)}) over ${n2(lim)} m on a ${wTxt}`);
        else {
          const hiBase = base.filter((f) => top(f) > S.baseShare.value * W + GTOL);
          if (hiBase.length) {
            const back = Math.min(...hiBase.map((f) => faces(f).front)) - fy;
            check(S.baseStep, back >= S.baseStep.value - GTOL, back, S.baseStep.value,
              `base ${n2(BH)} m, over 80% of the ${wTxt} (${n2(S.baseShare.value * W)} m): ${lab(hiBase)} stepped back ${n2(back)} m, under ${n2(S.baseStep.value)} m`);
          } else out.checks.push({ section: S.baseShare.section, doc: S.baseShare.doc, value: r3(BH), limit: r3(S.baseShare.value * W), ok: true, source: S.baseShare.source });
        }
        if (BH < S.baseMin.value - GTOL) check(S.baseMin, false, BH, S.baseMin.value, `base ${n2(BH)} m, under ${n2(S.baseMin.value)} m`);
        const face = faces(base[base.length - 1]).front, back = Math.min(...tower.map((f) => faces(f).front)) - face;
        check(S.towerStepback, back >= S.towerStepback.value - GTOL, back, S.towerStepback.value, `tower (${lab(tower)}) ${n2(back)} m back from the base's street face, under ${n2(S.towerStepback.value)} m`);
      }
      for (const side of ['left', 'right', 'rear']) {
        if (side !== 'rear' && sides[side] === 'street') continue;
        const d = Math.min(...tower.map((f) => faces(f)[side]));
        check(S.towerFromLotLines, d >= S.towerFromLotLines.value - GTOL, d, S.towerFromLotLines.value,
          `tower (${lab(tower)}) ${n2(d)} m from the ${side === 'rear' ? 'rear' : side + ' side'} lot line, under ${n2(S.towerFromLotLines.value)} m (towers on neighbouring lots 25 m apart)`);
      }
    }
    return out;
  }

  function setbacks({ p, flags, stack, above, streets }) {
    const R = p.rules || {};
    let bylawOut = null;
    const BL = p.bylaw || {}, SB = BL.setbacks;
    if (SB && SB.types && BL.type !== 'none') {
      const tall = above.length > (R.tallFromStoreys || Infinity);
      const type = BL.type && BL.type !== 'auto' ? BL.type
        : tall ? 'tower' : (p.sides.left === 'party' || p.sides.right === 'party') ? 'mainStreet' : 'freestanding';
      const T = SB.types[type];
      if (T) {
        const lines = { front: T.front, rear: T.rear, left: T.side, right: T.side };
        const mark = (v) => (v.status === 'placeholder' ? ' ⚑' : '');
        const exempt = new Set(Array.isArray(BL.exempt) ? BL.exempt : []);
        const yard = Object.fromEntries(Object.keys(lines).map((k) => [k, p.setbacks[k] + Math.min(0, ...above.map((f) => stepbackAt(p, f.storey)[k]))]));
        const under = Object.entries(lines).filter(([k, v]) => v && !exempt.has(k) && yard[k] < v.value - 0.005)
          .map(([k, v]) => ({ side: k, value: yard[k], typical: v.value, status: v.status, ...(yard[k] < p.setbacks[k] - 0.005 ? { cantilever: true } : {}) }));
        const names = { front: 'front', rear: 'rear', left: 'left side', right: 'right side' };
        if (under.length) flags.push(`Setbacks under the typical by-law for a ${T.name}: ` +
          under.map((u) => `${names[u.side]} ${n2(u.value)} m${u.cantilever ? ' at a cantilevered floor' : ''} (typical ${n2(u.typical)} m${mark(lines[u.side])})`).join(', ') +
          '. Likely needs a minor variance or a rezoning; check the zoning for the site.');
        let tower = null;
        const TS = SB.towerFromLotLines;
        if (tall && TS && TS.value > 0) {
          const W = p.site.frontage, D = p.site.depth;
          const from = towerFromStorey(above, R);
          const tf = stack.filter((fl) => fl.type !== 'basement' && fl.storey >= from);
          if (tf.length) {
            const d = { left: Math.min(...tf.map((fl) => fl.rect.x0)), right: Math.min(...tf.map((fl) => W - fl.rect.x1)), rear: Math.min(...tf.map((fl) => D - fl.rect.y1)) };
            const short = Object.entries(d).filter(([, v]) => v < TS.value - 0.005);
            tower = { left: d.left, right: d.right, rear: d.rear, typical: TS.value, status: TS.status };
            const byGuide = (guideSet({ p, above, streets }) || {}).set === 'tall';
            if (short.length && !byGuide) flags.push(`Tower from the lot lines: ${short.map(([k, v]) => `${names[k]} ${n2(v)} m`).join(', ')}, under the typical ${n2(TS.value)} m${mark(TS)} ` +
              `(towers on neighbouring lots ${n2(2 * TS.value)} m apart). Likely needs relief; check the site's zoning and the tall building guidelines.`);
          }
        }
        bylawOut = { type, name: T.name, typical: { front: T.front.value, rear: T.rear.value, left: T.side.value, right: T.side.value },
          status: { front: T.front.status, rear: T.rear.status, side: T.side.status }, under, tower, exempt: [...exempt], source: SB.id || '' };
      }
    }
    let bylawNote = null;
    if (bylawOut && Object.values(bylawOut.status).some((s) => s === 'placeholder')) {
      const t = bylawOut.typical;
      bylawNote = (`Typical by-law setbacks for a ${bylawOut.name} (front ${n2(t.front)}, rear ${n2(t.rear)}, sides ${n2(t.left)} m${bylawOut.tower ? `; tower ${n2(bylawOut.tower.typical)} m from the side and rear lot lines` : ''}): placeholders ⚑ from By-law 569-2013 and the City's guidelines, to confirm. Not the site's own zoning.`);
    }
    return { bylawOut, bylawNote };
  }

  function daylight({ p, flags, stack, floors, suiteFloor, partyAt, wingDepth, egress, E }) {
    const R = p.rules || {};
    let worst = null;
    const daylit = [];
    for (const fl of stack) {
      if (!suiteFloor(fl)) continue;
      const M = R.maxSuiteDepth;
      if (M && fl.rects.length === 1 && (!fl.ring || fl.taper || fl.cut)) {
        const r = fl.rects[0], W = r.x1 - r.x0, Dp = r.y1 - r.y0, open = 2 - (partyAt(r, 'left') ? 1 : 0) - (partyAt(r, 'right') ? 1 : 0);
        const land = Math.max(0, W - open * M) * Math.max(0, Dp - 2 * M);
        if (land > EPS && wingDepth(r) > M + EPS) {
          const F = floors.find((x) => x.label === fl.label), plate = F ? F.area : W * Dp;
          const core = F ? F.parts.stairs + F.parts.elevators + F.parts.risers : 0, corr = F && plate > EPS ? F.parts.circulation * land / plate : 0;
          const other = fl.uses.filter((u) => u.use !== 'residential').reduce((a, u) => a + u.area, 0);
          const left = land - core - corr - other;
          daylit.push({ label: fl.label, landlocked: land, core, corridor: corr, otherUses: other, leftForSuites: Math.max(0, left), depth: wingDepth(r) });
          if (left <= EPS) continue;
        }
      }
      for (const r of fl.rects) {
        const depth = wingDepth(r), closed = partyAt(r, 'left') && partyAt(r, 'right');
        if (!worst || depth > worst.depth + EPS) worst = { depth, label: fl.label, closed, d: daylit.find((x) => x.label === fl.label) };
      }
    }
    if (egress.regime === 'corridor' && E.corridorLengthFactor > 1 + EPS && stack.some(suiteFloor)) {
      const widest = Math.max(...stack.filter(suiteFloor).flatMap((f) => f.rects.map((x) => Math.min(x.x1 - x.x0, x.y1 - x.y0))));
      const guide = E.corridorWidth + 2 * (p.rules.maxSuiteDepth || 0), share = `${Math.round(E.corridorLengthFactor * 1000) / 10}%`;
      flags.push(widest > guide + EPS
        ? `Corridor ${share} of the plate's long side: over 100% takes a branched corridor (unit floors up to ${n2(widest)} m across). Check the layout.`
        : `Corridor ${share} of the plate's long side, on unit floors at most ${n2(widest)} m across: one straight corridor serves the whole width, so a branch is unlikely ` +
          `(guide ⚑: wider than ${n2(guide)} m, the corridor ${n2(E.corridorWidth)} + 2 × ${p.rules.maxSuiteDepth} m unit depth). Used as entered.`);
    }
    if (worst && R.maxSuiteDepth && worst.depth > R.maxSuiteDepth + EPS) {
      const d = worst.d;
      flags.push(`Daylight: units up to ${n2(worst.depth)} m from a window wall (${worst.label}; guide ≤ ${R.maxSuiteDepth} m). ` +
        (d ? `${fmt0(d.landlocked)} m² of the plate is over ${R.maxSuiteDepth} m from a window; the core, corridor and other uses fill ${fmt0(d.core + d.corridor + d.otherUses)} m², leaving ${fmt0(d.leftForSuites)} m² of units landlocked: put bikes, amenity or storage there. ` : '') +
        (worst.closed ? 'Party walls both sides mean light only from the front and rear: consider a light court or a shallower building.' : 'Consider a narrower plate.'));
    }
    return daylit;
  }

  function bikes({ p, flags, fixLast, useMixAdd, floors, areasByUse, mob }) {
    {
      const Mo = p.mobility || {}, room = areasByUse.bikes ? areasByUse.bikes.net : 0;
      const single = mob.resLong * (Mo.bikeAreaSingle ?? 1.62), stacked = mob.resLong * (Mo.bikeAreaStacked ?? 0.915);
      if (mob.resLong > 0 && room < stacked - EPS) flags.push(`Bike parking: ${mob.resLong} long-term spaces for the units (By-law 569-2013) need about ${fmt0(single)} m² single tier or ${fmt0(stacked)} m² stacked; ` +
        (room > EPS ? `the bike room is ${fmt0(room)} m² net.` : 'there is no bike room.') +
        (areasByUse.parking ? ' They can also go in the parking garage.' : ' Add bike storage (a Bike storage use row).'));
      const fl = floors.find((f) => f.label === 'B1') || floors.find((f) => f.storey === 1);
      if (mob.resLong > 0 && room < stacked - EPS && fl && fl.netArea > EPS) {
        const extra = (stacked - room) * fl.area / fl.netArea, patch = useMixAdd(fl, 'bikes', extra);
        const to = Object.values(patch.useMix)[0].find((m) => m.use === 'bikes').area;
        fixLast(fl.uses.some((u) => u.use === 'bikes') ? `Enlarge the bike room on ${fl.label} to ${fmt0(to)} m²` : `Add a ${fmt0(to)} m² bike room on ${fl.label}`, patch);
      }
    }
  }

  function program({ p, flags, above, ground, suites, areasByUse, egress, E, Pt, pw, geaAll }) {
    const R = p.rules || {};
    const tol = Pt.checkTolerance ?? 0.2;
    pw.checkDiff = pw.target ? pw.measured / pw.target - 1 : null;
    if (pw.checkDiff != null && Math.abs(pw.checkDiff) > tol + EPS) {
      flags.push(`Partitions check: measured walls are ${n2(pw.measuredRatio)} m² per m² of GEA, ${Math.round(Math.abs(pw.checkDiff) * 100)}% ${pw.checkDiff > 0 ? 'over' : 'under'} the ${n2(geaAll ? pw.target / geaAll : 0)} your ratios give. ${pw.checkDiff > 0 ? 'Small plates carry more core and corridor wall per m²; or the unit partition lengths are high.' : 'The gap is carried as other partitions.'}`);
    }
    if (above.length > 1 && (egress.regime === 'pointAccess' || (egress.regime === 'manual' && egress.stairs === 1))) {
      if (E.exteriorStair) flags.push(`One interior exit stair${egress.cores > 1 ? ' per core' : ''} with an exterior stair as the second exit (a common small-infill arrangement): check the exterior stair's protection and spatial separation with the code consultant.`);
      else if (above.length > 2) flags.push(`Single exit stair${egress.cores > 1 ? ` (${egress.cores} cores)` : ''} above 2 storeys: the Building Code wants two exits; Toronto accepts a single stair only as an alternative solution, case by case (its study covers 4 storeys). Show it as a scenario, or add an exterior second stair.`);
    }
    const doubts = scissorPairs(p.core, egress) ? scissorDoubts(p, above.length) : [];
    if (doubts.length) flags.push(`Scissor stair: ${doubts.join('; ')}. Scissor stairs usually go in a concrete core with precast flights, on taller buildings. Check that two separate stairs were ruled out.`);
    if (suites.count > 0 && above.length > 3 && !(egress.elevators > 0) && egress.regime !== 'private') flags.push(`No elevator in a ${above.length}-storey building: the Building Code asks most apartment buildings over 3 storeys for a barrier-free way to their upper floors, which usually means an elevator. None is priced. Enter the elevators, or confirm it is a walk-up.`);
    {
      const low = above.filter((f) => f.height < 2.5 - EPS && f.uses.some((u) => u.use === 'residential' && u.area > EPS));
      if (low.length) flags.push(`Floors of homes only ${n2(Math.min(...low.map((f) => f.height)))} m from floor to floor (${low.length > 3 ? `${low.length} floors` : low.map((f) => f.label).join(', ')}): with the slab taken off, too low for a home. Usual is 2.8 to 3.2 m. Check the height.`);
      const shop = ground ? ground.uses.filter((u) => u.use === 'retail') : [], sum = (k) => shop.reduce((a, u) => a + u[k], 0);
      if (sum('area') > EPS && sum('frontage') <= EPS) flags.push(`Retail on the ground floor (${fmt0(sum('area'))} m²) has no street frontage entered, so no shop entrance and no storefront is priced for it. Enter its metres of street face under Uses on each floor.`);
    }
    {
      const rt = areasByUse.retail ? areasByUse.retail.gross : 0;
      if (R.retailMinFrontage && rt > EPS && p.site.frontage < R.retailMinFrontage - EPS) flags.push(`Retail on a ${n2(p.site.frontage)} m frontage: mixed use usually wants a lot of ${fmt0(R.retailMinFrontage)} m or more, to carry a usable shop front beside the residential lobby and services. The ${fmt0(rt)} m² of retail could be units, with the lobby at grade.`);
    }
    {
      const ld = areasByUse.loading ? areasByUse.loading.gross : 0;
      if (suites.count > 0 && suites.count <= 30 && ld > EPS) flags.push(`Loading: ${suites.count} units need no loading space (By-law 569-2013, 220.5.10.1(2): none up to 30 units); the ${fmt0(ld)} m² loading area could go (garbage in bins outside, as small infill does).`);
      if (suites.count > 30 && ld <= EPS) flags.push(`Loading: ${suites.count} units need one Type G loading space, 13 × 4 m with 6.1 m clear (By-law 569-2013, 220.5.10.1(2)); none is modelled.`);
    }
    {
      const ind = areasByUse.amenity ? areasByUse.amenity.gross : 0;
      if (suites.count >= 20 && ind < 2.0 * suites.count - EPS) flags.push(`Amenity: ${suites.count} units need ${fmt0(2.0 * suites.count)} m² of indoor amenity (2.0 per unit, By-law 569-2013 15.10.40.50(1), from 20 units); ${ind > EPS ? `${fmt0(ind)} m² is modelled` : 'none is modelled'}. Site-specific by-laws often set their own figure.`);
    }
    {
      const fp = (ground ? plateAreaOf(ground) : 0) / Math.max(1, Math.round((p.rules || {}).firewallParts || 1)), st = above.length - (above.length > 1 && roofEnclosure(p, above[above.length - 1]) ? 1 : 0);
      if ((st === 4 && fp <= 600 + EPS) || (st <= 3 && fp > 600 + EPS && fp <= 750)) flags.push(`Part 3 of the Building Code by a small margin: ${st} storeys above grade and a ${fmt0(fp)} m² footprint (Part 9 is 3 storeys or less and 600 m² or less). Small buildings stay in Part 9 where they can; ${st === 4 ? 'dropping a storey' : 'trimming the footprint to 600 m²'} would do it.`);
    }
  }

  function spatialSeparation({ p, flags, fixLast, spatial, S, storeyOf }) {
    const OB = (p.spatialSeparation || {}).openings;
    const spatialOut = OB ? { source: OB.source, faces: spatial } : null;
    {
      const capped = spatial.filter((x) => x.factor < 1), groups = new Map();
      for (const x of capped) {
        const key = `${x.face}|${n2(x.ld)}|${x.allowed}|${r3(x.asked)}`;
        (groups.get(key) || groups.set(key, { ...x, floors: [] }).get(key)).floors.push(x.floor);
      }
      const names = { left: 'left side', right: 'right side', rear: 'rear', street: 'street face' };
      const pc = (v) => `${Math.round(v * 1000) / 10}%`;
      if (groups.size) flags.push(`Spatial separation (OBC 3.2.3.1, sprinklered): glazing cut to the code's limit on ${capped.length} wall${capped.length > 1 ? 's' : ''} facing a lot line: ` +
        [...groups.values()].map((g) => `${names[g.face]} at ${n2(g.ld)} m, ${pc(g.allowed)} allowed vs ${pc(g.asked)} asked (${g.floors.join(', ')})`).join('; ') +
        `. The rest is opaque wall. A wall facing a lane or flanking street measures to its centre line (Lot & neighbours: past the lot line).`);
      const kept = spatial.filter((x) => x.asDrawn);
      if (kept.length) flags.push(`Windows kept as drawn on ${kept.length} wall${kept.length > 1 ? 's' : ''} (${[...new Set(kept.map((x) => names[x.face]))].join(', ')}) where the code's usual limit near a lot line allows less glass (OBC 3.2.3.1). The drawings may rest on an agreement with the neighbour or another approved solution: worth checking.`);
      const woodAt = (fl) => (S.aboveGrade === 'woodFrame' || S.aboveGrade === 'massTimber') && storeyOf[fl] >= S.timberFromStorey;
      const nc = spatial.filter((x) => x.ncConstruction && (p.wall.backup === 'woodStud' || woodAt(x.floor)));
      if (nc.length) flags.push(`Noncombustible construction (OBC 3.2.3.7): walls allowed 10% openings or less must be built noncombustible, but ${p.wall.backup === 'woodStud' ? 'the backup is wood stud' : `the structure is ${S.aboveGrade === 'woodFrame' ? 'wood frame' : 'mass timber'}`} on ${[...new Set(nc.map((x) => `${names[x.face]} ${x.floor}`))].join(', ')}. ` +
        `Use a steel stud or block backup and a noncombustible structure there, or move the wall back from the lot line.`);
      if (nc.length && p.wall.backup === 'woodStud' && !nc.some((x) => woodAt(x.floor))) fixLast('Use a steel stud backup', { wall: { backup: 'steelStud' } });
    }
    if (p.sprinklers && p.sprinklers.system === false && OB && spatial.length) flags.push(`No sprinkler system: the glazing limits on walls facing a lot line are from the sprinklered tables (OBC 3.2.3.1, Tables D and E). An unsprinklered building is allowed less (Part 9: 9.10.15), which is not modelled yet.`);
    return spatialOut;
  }

  function structureSystem({ p, flags, fixLast, above, suites, depthOf, S }) {
    const sys = systemOf(S);
    if (S.aboveGrade === 'concrete' || sys.floor === 'timber') return;
    const inSys = above.filter((f) => f.storey >= S.timberFromStorey);
    if (sys.bearing) {
      const stepped = inSys.filter((f, i) => { const below = above.find((g) => g.storey === f.storey - 1); return below && below.storey >= S.timberFromStorey && Math.abs(below.area - f.area) > 0.01 * below.area; });
      const shops = inSys.filter((f) => f.uses.some((u) => (u.use === 'retail' || u.use === 'office') && u.area > EPS));
      if (stepped.length || shops.length) flags.push(`Bearing walls (${sys.name}): the demising walls carry the floors, so they have to stack from storey to storey. ` +
        [stepped.length ? `${stepped.map((f) => f.label).join(', ')} ${stepped.length > 1 ? 'have' : 'has'} a different plate from the storey below` : null,
          shops.length ? `${shops.map((f) => f.label).join(', ')} ${shops.length > 1 ? 'hold' : 'holds'} shops or offices under homes` : null].filter(Boolean).join('; ') +
        `. Walls that don't land on walls need a transfer (beams or a thicker slab), which is ${S.wallTransfers ? 'priced at a draft allowance ⚑' : 'not priced'}. Starting the system higher (Wood, timber, steel or plank from storey) keeps those storeys concrete.`);
    }
    if (sys.floor === 'hollowcore' && suites.count > 0 && inSys.length) {
      const typ = inSys[Math.floor(inSys.length / 2)], d = depthOf(typ), big = Math.max(...suites.types.filter((t) => t.count > 0).map((t) => t.area));
      const span = d > EPS ? Math.min(big / d, d) : 0;
      if (span > S.plankSpan + EPS) flags.push(`Hollowcore span: the largest unit (${n2(big)} m², ${n2(d)} m deep) asks the plank to span about ${n2(span)} m between bearing walls, past the ${n2(S.plankSpan)} m taken for ${Math.round(S.plankThickness * 1000)} mm plank ⚑. A deeper plank, or a bearing wall inside the unit, which fixes its layout.`);
    }
    if (sys.noncombustible && p.wall.backup === 'woodStud') {
      flags.push(`Wood stud backup on a noncombustible structure (${sys.name}): the exterior walls are combustible, so the building is not noncombustible construction. Use a steel stud or block backup.`);
      fixLast('Use a steel stud backup', { wall: { backup: 'steelStud' } });
    }
  }

  function construction({ p, flags, floors, above, surfaces, suites, mob, doors, egress, E, TH, S, posts }) {
    const baseSuites = floors.filter((f) => f.type === 'basement' && f.uses.some((u) => u.use === 'residential' && u.area > EPS));
    const raised = above.length ? above[0].z0 : 0;
    if (baseSuites.length) flags.push(`Units in the basement (${baseSuites.map((f) => f.label).join(', ')}): ` +
      (raised > EPS ? `the ground floor is ${n2(raised)} m above grade, so the basement walls stand that much out of the ground (exterior wall, no windows modelled); below that they are foundation walls.`
        : 'its walls are taken as foundation walls below grade all round, with no windows.') +
      ` A walkout and window wells are not modelled: check the windows against the drawings.`);
    if (TH && suites.count > 0) flags.push(`Townhouse row: ${suites.count} through-units side by side, no unit above another; the walls between them are full-height 1 h fire separations (OBC 9.10.11.2)` +
      `${doors.garage ? `, each unit with its own garage at grade (${mob.stalls} space${mob.stalls === 1 ? '' : 's'}) and a garage door` : ''}. Not priced on their own yet: each unit's private stair and the rated door from the garage into the house.`);
    const overhung = surfaces.filter((s) => s.overhang && s.area > 0.01);
    if (overhung.length) flags.push(`Overhang: ${n2(overhung.reduce((a, s) => a + s.area, 0))} m² of floor reaches past the floor below (under ${[...new Set(overhung.map((s) => s.floor))].join(', ')}). ${posts.length ? `It stands on ${posts.length} column${posts.length === 1 ? '' : 's'} ⚑, priced and drawn on a grid of our own, not read off a drawing. The beams or thicker slab over ${posts.length === 1 ? 'it' : 'them'} are not priced` : (p.structure.openColumns || []).length ? 'The columns entered under it are priced ⚑. The beams or thicker slab over them are not priced' : 'The structure that carries it (cantilevered beams, a thicker slab or a transfer) is not priced'}; the soffit and its edge are (placeholder rates ⚑).`);
    if (egress.regime === 'private') flags.push(`No common stair, corridor or lobby: units are entered from outside or up private stairs inside the units${E.exteriorStair ? ', with the exterior stair as the shared exit' : ''}. Private stairs are part of the units' area${surfaces.some((s) => s.tag === 'homeStair') ? ', priced per riser ⚑' : ' and are not priced until entered (Egress approach, stairs inside homes)'}.`);
    if (S.aboveGrade === 'woodFrame') {
      const top = above[above.length - 1];
      const wood = above.filter((f) => f.storey >= S.timberFromStorey && !(f === top && roofEnclosure(p, f))).length;
      if (wood > 6) flags.push(`Wood frame on ${wood} storeys: the Ontario Building Code allows combustible (wood frame) construction up to 6 storeys, sprinklered. Above that, concrete or encapsulated mass timber.`);
    }
  }

  function p1Columns({ p, flags, P1 }) {
    if (p.floors.basement > 0 && P1.h > 4.5 + EPS) flags.push(`P1 is ${n2(P1.h)} m floor to floor: over 4.5 m the columns get tall (5 m only in extreme cases); check the structure`);
  }

  function roomFor(rects, w) {
    const cuts = (a, b) => [...new Set(rects.flatMap((r) => [r[a], r[b]]))].sort((m, n) => m - n);
    const xs = cuts('x0', 'x1'), ys = cuts('y0', 'y1');
    const inside = xs.slice(1).map((x1, i) => ys.slice(1).map((y1, j) => {
      const x = (xs[i] + x1) / 2, y = (ys[j] + y1) / 2;
      return rects.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1);
    }));
    const used = new Set();
    for (let i0 = 0; i0 < xs.length - 1; i0++) for (let i1 = i0; i1 < xs.length - 1; i1++) {
      if (xs[i1 + 1] - xs[i0] < w - EPS) continue;
      for (let j0 = 0; j0 < ys.length - 1; j0++) for (let j1 = j0; j1 < ys.length - 1; j1++) {
        if (ys[j1 + 1] - ys[j0] < w - EPS) continue;
        const cells = [];
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cells.push([i, j]);
        if (cells.every(([i, j]) => inside[i][j])) for (const [i, j] of cells) used.add(`${i},${j}`);
      }
    }
    return [...used].reduce((a, k) => { const [i, j] = k.split(',').map(Number); return a + (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]); }, 0);
  }

  function straightCore({ p, flags, stack, egress }) {
    const A = p.core, need = stairsArea(A, egress) + egress.elevators * A.elevatorArea, w = +p.partitions.stairWidth || 0;
    const pop = stairPopup(p, stack), plates = stack.filter((f) => (!f.ring || f.taper || f.cut) && f !== pop);
    if (!(need > EPS) || plates.length < 2) return;
    let shared = plates[0].rects, lost = null, room = roomFor(shared, w);
    for (const fl of plates.slice(1)) {
      shared = shared.flatMap((a) => fl.rects.map((b) => rInter(a, b)).filter(Boolean));
      room = roomFor(shared, w);
      if (room < need - EPS) { lost = lost || fl.label; if (!shared.length) break; }
    }
    if (room >= need - EPS) return;
    const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
    const sp = scissorPairs(A, egress), plain = egress.stairs - 2 * sp;
    const parts = [sp ? `${many(sp, 'scissor stair shaft')} × ${n2(A.scissorArea)}` : '', plain ? `${many(plain, 'stair')} × ${n2(A.stairArea)}` : '', egress.elevators ? `${many(egress.elevators, 'elevator shaft')} × ${n2(A.elevatorArea)}` : ''].filter(Boolean);
    flags.push(`No straight stair and elevator core: ${room > EPS ? `the floors share only ${n2(room)} m² at least ${n2(w)} m wide` : `the floors share no space at least ${n2(w)} m wide`}, ` +
      `under the ${n2(need)} m² the core takes (${parts.join(' + ')}); the room runs out going up at ${lost}. The core would have to jog between floors, or the plates move. ` +
      'Neither is priced, and the quantities assume it runs straight (the stair width is a placeholder ⚑).');
  }

  function check(ctx) {
    const { p, floors, siteRing, ground } = ctx;
    const flags = [];
    const fixes = [];
    const fixLast = (label, patch) => fixes.push({ flag: flags.length - 1, label, patch });
    function useMixAdd(fl, use, extra) {
      const M = p.useMix || {};
      const keyOf = (f) => (M[f.label] ? f.label : f.type === 'residential' && f.storey === 1 && M.ground ? 'ground' : f.type);
      const key = floors.filter((f) => keyOf(f) === keyOf(fl)).length > 1 ? fl.label : keyOf(fl);
      const now = fl.uses.filter((u) => u.use === use).reduce((a, u) => a + u.area, 0);
      const rows = mixFor(p, fl).filter((m) => m.use !== use).map((m) => ({ ...m }));
      const rest = rows.findIndex((m) => m.area == null && m.share == null);
      rows.splice(rest < 0 ? rows.length : rest, 0, { use, area: Math.ceil(now + extra - EPS) });
      return { useMix: { [key]: rows } };
    }
    const c = { ...ctx, flags, fixLast, useMixAdd };
    if (siteRing && ground) {
      garageOnSite(c);
    }
    const parcelOut = parcelFit(c);
    limits(c);
    const { bylawOut, bylawNote } = setbacks(c);
    const guideOut = guidelines(c);
    const daylit = daylight(c);
    bikes(c);
    program(c);
    const spatialOut = spatialSeparation(c);
    construction(c);
    structureSystem(c);
    straightCore(c);
    if (ctx.roof && ctx.roof.partyEaves.length) {
      flags.push(`Gable roof: the ${ctx.roof.partyEaves.join(' and ')} eave${ctx.roof.partyEaves.length > 1 ? 's are' : ' is'} on a party line, so the roof would drain onto the neighbour. Turn the ridge so the eaves face the street and rear.`);
      fixLast('Turn the ridge', { roof: { ridge: ctx.roof.axis === 'x' ? 'depth' : 'frontage' } });
    }
    return { flags, fixes, parcelOut, bylawOut, bylawNote, daylit, spatialOut, guideOut };
  }

  return { check, p1Columns };
})();

if (typeof module !== 'undefined') module.exports = BFFlags;
