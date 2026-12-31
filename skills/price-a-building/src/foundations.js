
const BFFoundations = (() => {
  const EPS = 1e-9;
  const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);

  function none(why, siteConnections = 0) {
    return { boxes: [], outline: null, working: [why], q: {
      excavationMethod: 'none', shoredSides: [], excavationDepth: 0, foundingDepth: 0, bulkExcavation: 0, trenchExcavation: 0, excavationVolume: 0,
      backfillVolume: 0, disposalVolume: 0, importedFill: 0, subbaseVolume: 0, shoringArea: 0, foundationArea: 0, foundationConcrete: 0, foundationFormwork: 0,
      foundationType: 'none', raftArea: 0, raftConcrete: 0, foundationLoad: 0,
      shaleBulkExcavation: 0, shalePitExcavation: 0, shaleExcavation: 0, shaleHardExcavation: 0, shaleFaceArea: 0, shaleShotcreteArea: 0, shaleProtectionArea: 0, upliftPressure: 0, upliftForce: 0, anchorCount: 0, anchorLength: 0, caissonCount: 0, caissonLength: 0, caissonConcrete: 0, bearingPressure: 0, footingCoverage: 0, raftReason: null,
      padWidth: 0, perimeterPadWidth: 0, padWidthMin: 0, padCount: 0, perimeterPadCount: 0,
      basementColumnCount: 0, basementColumnConcrete: 0, basementColumnFormwork: 0, siteOpenArea: 0, siteConnections } };
  }

  function foundations(p, lowest, ground, load = 0, opts = {}) {
    const F = p.foundation, S = p.structure, nb = p.floors.basement;
    const PL = typeof module !== 'undefined' && typeof require === 'function' ? require('./plan.js') : BFPlan;
    const { plateEdges, inPlate, bbox, rArea } = PL;
    const ring = lowest.ring || null;
    const rects = ring ? [PL.ringBbox(ring)] : lowest.rects || [lowest.rect], edges = ring ? PL.ringEdges(ring) : lowest.edges || plateEdges(rects);
    const r = bbox(rects), W = r.x1 - r.x0, D = r.y1 - r.y0;
    const plate = ring ? PL.ringArea(ring) : rects.reduce((a, x) => a + rArea(x), 0), round = edges.reduce((a, e) => a + e.len, 0);
    const wl = ring && p.belowGrade ? p.belowGrade.wallLength : null, own = wl != null && round > 0 ? Math.min(1, wl / round) : 1, P = round * own;
    const ws = F.workspace, z0 = lowest.z0;
    const fd = Math.max(F.frostDepth, +F.foundingDepth || 0);
    const bearing = nb ? z0 - F.subbase : -fd;
    const lines = (cuts) => {
      const xs = [...new Set(cuts.map((v) => +v.toFixed(9)))].sort((a, b) => a - b), out = [xs[0]];
      for (let k = 1; k < xs.length; k++) {
        const n = Math.max(1, Math.ceil((xs[k] - xs[k - 1]) / F.columnGrid - 1e-9));
        for (let i = 1; i <= n; i++) out.push(xs[k - 1] + (i * (xs[k] - xs[k - 1])) / n);
      }
      return out;
    };
    const gxs = lines(ring ? [r.x0, r.x1] : rects.flatMap((x) => [x.x0, x.x1])), gys = lines(ring ? [r.y0, r.y1] : rects.flatMap((x) => [x.y0, x.y1]));
    const nx = gxs.length - 1, ny = gys.length - 1;
    const dq = 1e-4, Q = [[dq, dq], [-dq, dq], [dq, -dq], [-dq, -dq]];
    const inside = ring ? (x, y) => Q.filter(([dx, dy]) => PL.inRing(ring, x + dx, y + dy)) : (x, y) => Q.filter(([dx, dy]) => inPlate(rects, x + dx, y + dy));
    const interior = [], perimeter = [];
    const half = (v, i) => [i > 0 ? (v[i - 1] + v[i]) / 2 : v[i], i < v.length - 1 ? (v[i] + v[i + 1]) / 2 : v[i]];
    for (let i = 0; i < gxs.length; i++) for (let j = 0; j < gys.length; j++) {
      const x = gxs[i], y = gys[j], n = inside(x, y).length;
      const [bx0, bx1] = half(gxs, i), [by0, by1] = half(gys, j);
      const pt = Object.assign([x, y], { bay: { x0: bx0, x1: bx1, y0: by0, y1: by1 } });
      if (ring) { if (n === 4 && PL.distToRing(ring, x, y) >= F.columnGrid / 2 - 1e-6) interior.push(pt); }
      else if (n === 4) interior.push(pt); else if (n > 0) perimeter.push(pt);
    }
    if (ring) edges.forEach((e, k) => {
      const nb2 = Math.max(1, Math.ceil(e.len / F.columnGrid - 1e-9)), sp = e.len / nb2, prev = edges[(k - 1 + edges.length) % edges.length];
      for (let i = 0; i < nb2; i++) {
        const x = e.a[0] + (e.b[0] - e.a[0]) * i / nb2, y = e.a[1] + (e.b[1] - e.a[1]) * i / nb2;
        const nv = i ? e.n : [e.n[0] + prev.n[0], e.n[1] + prev.n[1]], L = Math.hypot(nv[0], nv[1]) || 1;
        perimeter.push(Object.assign([x, y], { bay: { x0: x - sp / 2, x1: x + sp / 2, y0: y - sp / 2, y1: y + sp / 2 }, n: [nv[0] / L, nv[1] / L] }));
      }
    });
    const over = (b, rs) => rs.reduce((a, x) => a + Math.max(0, Math.min(b.x1, x.x1) - Math.max(b.x0, x.x0)) * Math.max(0, Math.min(b.y1, x.y1) - Math.max(b.y0, x.y0)), 0);
    const pts = [...interior, ...perimeter];
    const FL = opts.floorLoads || [];
    const overF = (b, f) => (f.ring ? Math.abs(PL.ringArea(PL.ringClipRect(f.ring, b))) : over(b, f.rects));
    const raw = pts.map((pt) => FL.reduce((a, f) => a + f.kpa * overF(pt.bay, f), 0));
    const rawSum = raw.reduce((a, b) => a + b, 0);
    if (rawSum > EPS) pts.forEach((pt, k) => { pt.load = load * raw[k] / rawSum; });
    else {
      const sh = interior.length + 0.5 * perimeter.length;
      pts.forEach((pt) => { pt.load = sh ? load * (interior.includes(pt) ? 1 : 0.5) / sh : 0; });
    }
    const boxes = [];
    const box = (kind, x0, x1, y0, y1, zb, zt) => boxes.push({ kind, x0, x1, y0, y1, z0: zb, z1: zt });
    const band = (kind, t, zb, zt) => {
      if (ring) {
        for (const e of edges) {
          const q = [e.a, e.b, [e.b[0] - e.n[0] * t, e.b[1] - e.n[1] * t], [e.a[0] - e.n[0] * t, e.a[1] - e.n[1] * t]];
          boxes.push({ kind, ring: q, ...PL.ringBbox(q), z0: zb, z1: zt });
        }
        return;
      }
      for (const e of edges) {
        if (e.face === 'street') box(kind, e.a, e.b, e.coord, e.coord + t, zb, zt);
        else if (e.face === 'rear') box(kind, e.a, e.b, e.coord - t, e.coord, zb, zt);
        else if (e.face === 'left') box(kind, e.coord, e.coord + t, e.a, e.b, zb, zt);
        else box(kind, e.coord - t, e.coord, e.a, e.b, zb, zt);
      }
    };

    const tall = !!opts.tall && F.tallBearingPressure > 0;
    const given = F.shaleDepth != null && F.shaleDepth !== '', sd = given ? +F.shaleDepth : Infinity, sound = sd + F.shaleWeathered;
    const onShale = -bearing >= sound - EPS, caissons = F.type === 'caissons' && given;
    const bp = caissons ? F.caissonBearing : onShale ? F.shaleBearing : tall ? F.tallBearingPressure : F.bearingPressure;
    const need = bp > 0 ? load / bp : 0, coverage = plate > EPS ? need / plate : 0;
    const digBottom = nb ? -z0 + F.subbase : F.subbase;
    const gw = F.groundwaterDepth;
    const wet = F.type !== 'pads' && !caissons && gw != null && gw < digBottom;
    const heavy = (F.type == null || F.type === '') && F.raftAbove > 0 && coverage > F.raftAbove;
    const tub = F.tub && F.tub.area > 0 ? F.tub : null;
    const raft = !!tub || F.type === 'raft' || wet || heavy;
    const rt = F.raftThickness;
    for (const pt of interior) { pt.w = Math.max(F.padSize, Math.sqrt(bp > 0 ? pt.load / bp : 0)); pt.d = F.padDepth * pt.w / F.padSize; }
    for (const pt of perimeter) { pt.w = Math.max(F.perimeterPadSize, Math.sqrt(bp > 0 ? pt.load / bp : 0)); pt.d = F.padDepth * pt.w / F.perimeterPadSize; }
    if (caissons) for (const [list, least] of [[interior, F.padSize], [perimeter, F.perimeterPadSize]]) for (const pt of list) {
      pt.dia = Math.max(F.caissonMin, Math.sqrt(4 * pt.load / bp / Math.PI)); pt.w = Math.max(least, pt.dia + 0.6); pt.d = F.caissonCapDepth;
      pt.len = Math.max(sound, pt.d - bearing) + F.caissonSocket - (pt.d - bearing);
    }
    const drilled = caissons ? pts : [];
    const under = rt - bearing, head = raft && !tub && gw != null && gw !== '' ? Math.max(0, under - gw) : 0, press = 9.81 * head;
    let pull = 0;
    if (press > 0) {
      const bayOf = pts.map((pt) => (ring ? Math.abs(PL.ringArea(PL.ringClipRect(ring, pt.bay))) : over(pt.bay, rects))), bays = bayOf.reduce((a, b) => a + b, 0);
      pts.forEach((pt, k) => { const A = bays > EPS ? bayOf[k] * plate / bays : 0; pull += Math.max(0, press * F.upliftFactor * A - F.deadShare * pt.load - 24 * rt * A); });
    }
    const anchors = Math.ceil(pull / F.anchorCapacity - EPS), anchorLen = anchors * (given ? Math.max(0, sound - under) + F.anchorBond : F.anchorLength);
    const wMax = (list) => list.reduce((a, pt) => Math.max(a, pt.w), 0), wMin = (list) => list.reduce((a, pt) => Math.min(a, pt.w), Infinity);
    const ps = wMax(interior), pp = wMax(perimeter);
    const strip = raft ? { vol: 0, form: 0 } : { vol: P * F.stripWidth * F.stripDepth, form: 2 * P * F.stripDepth };
    const zf = bearing - F.stripDepth;
    if (!raft) band('strip', F.stripWidth, zf, bearing);
    const bearingWalls = caissons ? false : F.perimeterPads == null || F.perimeterPads === ''
      ? ['woodFrame', 'lightGauge', 'icf'].includes(S.aboveGrade) && (S.timberFromStorey ?? 2) <= 1 : !F.perimeterPads;
    const sum = (list, f) => list.reduce((a, pt) => a + f(pt), 0);
    const perimPads = raft || bearingWalls ? { n: 0, vol: 0, form: 0 } : { n: perimeter.length, vol: sum(perimeter, (pt) => pt.w * pt.w * pt.d - pt.w * F.stripWidth * F.stripDepth), form: sum(perimeter, (pt) => 4 * pt.w * pt.d) };
    const intPads = raft ? { n: 0, vol: 0, form: 0 } : { n: interior.length, vol: sum(interior, (pt) => pt.w * pt.w * pt.d), form: sum(interior, (pt) => 4 * pt.w * pt.d) };
    const raftQ = tub ? { area: tub.area, vol: tub.area * rt, form: tub.edge * rt } : raft ? { area: plate, vol: plate * rt, form: P * rt } : { area: 0, vol: 0, form: 0 };
    if (tub && ground) {
      const gr = ground.rects || [ground.rect], zb = -tub.dig / gr.reduce((a, x) => a + rArea(x), 0);
      for (const x of gr) box('raft', x.x0, x.x1, x.y0, x.y1, zb, zb + rt);
    } else if (raft && ring) boxes.push({ kind: 'raft', ring, ...r, z0: bearing - rt, z1: bearing });
    else if (raft) for (const x of rects) box('raft', x.x0, x.x1, x.y0, x.y1, bearing - rt, bearing);
    for (const pt of raft || bearingWalls ? [] : perimeter) {
      const [x, y] = pt, pp = pt.w, dpP = pt.d;
      if (ring) {
        const cx = x - pt.n[0] * pp / 2, cy = y - pt.n[1] * pp / 2; pt.c = [cx, cy];
        box('pad', cx - pp / 2, cx + pp / 2, cy - pp / 2, cy + pp / 2, bearing - dpP, bearing);
        continue;
      }
      const q = inside(x, y), has = (f) => q.some(f);
      const px = has(([a]) => a > 0), mx = has(([a]) => a < 0), py = has(([, b]) => b > 0), my = has(([, b]) => b < 0);
      let cx = x + (px && !mx ? pp / 2 : mx && !px ? -pp / 2 : 0), cy = y + (py && !my ? pp / 2 : my && !py ? -pp / 2 : 0);
      if (q.length === 3) {
        const [ox, oy] = Q.find(([a, b]) => !q.some(([c, d]) => c === a && d === b));
        cx = x - Math.sign(ox) * pp / 2; cy = y - Math.sign(oy) * pp / 2;
      }
      pt.c = [cx, cy];
      box('pad', cx - pp / 2, cx + pp / 2, cy - pp / 2, cy + pp / 2, bearing - dpP, bearing);
    }
    if (!raft) for (const pt of interior) { const [x, y] = pt, w = pt.w; box('pad', x - w / 2, x + w / 2, y - w / 2, y + w / 2, bearing - pt.d, bearing); }
    for (const pt of drilled) { const h = pt.dia * Math.sqrt(Math.PI) / 4, [cx, cy] = pt.c || pt; box('caisson', cx - h, cx + h, cy - h, cy + h, bearing - pt.d - pt.len, bearing - pt.d); }
    let frost = { vol: 0, form: 0 }, stubs = { vol: 0, form: 0, h: 0 };
    if (!nb) {
      const t = F.frostWallThickness;
      frost = { vol: P * fd * t, form: 2 * P * fd };
      band('wall', t, bearing, 0);
      const h = fd - S.slabOnGradeThickness, ss = F.stubSize;
      stubs = { vol: interior.length * ss * ss * h, form: interior.length * 4 * ss * h, h };
      for (const [x, y] of interior) box('stub', x - ss / 2, x + ss / 2, y - ss / 2, y + ss / 2, bearing, bearing + h);
    }
    const concrete = strip.vol + perimPads.vol + intPads.vol + frost.vol + stubs.vol + raftQ.vol;
    const formwork = strip.form + perimPads.form + intPads.form + frost.form + stubs.form + raftQ.form;

    const cs = S.columnSizeAs || S.columnSize;
    const lv = opts.levels && opts.levels.length === nb ? opts.levels
      : Array.from({ length: nb }, (_, k) => ({ z0: z0 + k * p.heights.basement, h: p.heights.basement }));
    const chs = lv.map((l) => Math.max(0, l.h - S.slabThickness)), chSum = chs.reduce((a, b) => a + b, 0);
    const ch = nb ? chSum / nb : 0;
    const cols = { n: interior.length * nb, vol: interior.length * cs * cs * chSum, form: interior.length * 4 * cs * chSum };
    lv.forEach((l, k) => { for (const [x, y] of interior) box('column', x - cs / 2, x + cs / 2, y - cs / 2, y + cs / 2, l.z0, l.z0 + chs[k]); });

    const depthBulk = nb ? -z0 + F.subbase : F.subbase;
    const sideOf = { street: 'front', rear: 'rear', left: 'left', right: 'right' };
    const room = ws + F.batter * depthBulk;
    const shoredSide = {}, dugSide = {};
    for (const sd of ['front', 'rear', 'left', 'right']) {
      const party = (sd === 'left' || sd === 'right' || sd === 'rear') && p.sides[sd] === 'party';
      dugSide[sd] = nb > 0 && !ring && sd !== 'front' && (F.dugWith || []).includes(sd);
      shoredSide[sd] = nb > 0 && !dugSide[sd] && (!!ring || F.excavation === 'shored' || (F.excavation === 'auto' && (party || (p.setbacks[sd] ?? 0) < room - EPS)));
    }
    const nShored = Object.values(shoredSide).filter(Boolean).length, nDug = Object.values(dugSide).filter(Boolean).length;
    const shored = nShored > 0;
    const shoredLen = nb ? edges.filter((e) => shoredSide[sideOf[e.face]]).reduce((a, e) => a + e.len, 0) * own : 0;
    let bulk, outline, below = () => 0;
    const deep = (d) => Math.max(0, depthBulk - d);
    if (!nb || nShored + nDug === 4) {
      bulk = plate * depthBulk; below = (d) => plate * deep(d);
      outline = { top: r, bottom: r, zTop: 0, zBottom: -depthBulk, ...(ring ? { ring } : rects.length > 1 ? { rects } : {}) };
    } else {
      const e = F.batter * depthBulk, grow = (k) => (sd) => (shoredSide[sd] || dugSide[sd] ? 0 : k);
      const out = (base, f) => ({ x0: base.x0 - f('left'), x1: base.x1 + f('right'), y0: base.y0 - f('front'), y1: base.y1 + f('rear') });
      const b = out(r, grow(ws)), tp = out(b, grow(e)), md = out(b, grow(e / 2));
      const ar = (x) => (x.x1 - x.x0) * (x.y1 - x.y0);
      bulk = (depthBulk / 6) * (ar(b) + 4 * ar(md) + ar(tp));
      below = (d) => { const h = deep(d); return h > 0 ? (h / 6) * (ar(b) + 4 * ar(out(b, grow(F.batter * h / 2))) + ar(out(b, grow(F.batter * h)))) : 0; };
      outline = { top: tp, bottom: b, zTop: 0, zBottom: -depthBulk };
    }
    if (tub) { bulk = tub.dig; below = () => 0; }
    const tw = F.stripWidth + 2 * ws, tdStrip = nb ? F.stripDepth : fd + F.stripDepth - F.subbase;
    const td = (pt) => (nb ? pt.d : fd + pt.d - F.subbase);
    const trench = tub ? 0 : raft ? plate * rt : P * tw * tdStrip + sum(interior, (pt) => (pt.w + 2 * ws) ** 2 * td(pt)) +
      (bearingWalls ? 0 : sum(perimeter, (pt) => Math.max(0, pt.w + 2 * ws - tw) * (pt.w + 2 * ws) * td(pt)));
    const cutIn = (h, d) => Math.max(0, depthBulk + h - Math.max(depthBulk, d));
    const bulkBelow = (d) => below(d) + (raft && !tub ? plate * cutIn(rt, d) : 0);
    const pitsBelow = (d) => (raft ? 0 : P * tw * cutIn(tdStrip, d) + sum(interior, (pt) => (pt.w + 2 * ws) ** 2 * cutIn(td(pt), d)) +
      (bearingWalls ? 0 : sum(perimeter, (pt) => Math.max(0, pt.w + 2 * ws - tw) * (pt.w + 2 * ws) * cutIn(td(pt), d))));
    const shaleBulk = bulkBelow(sd), shalePits = pitsBelow(sd);
    const shaleHard = given ? bulkBelow(sound) + pitsBelow(sound) : 0;
    const faceArea = tub ? 0 : shoredLen * Math.max(0, depthBulk - sound);
    const caissonLen = sum(drilled, (pt) => pt.len), caissonVol = sum(drilled, (pt) => Math.PI / 4 * pt.dia ** 2 * pt.len);
    const voidVol = nb ? plate * -z0 : 0;
    const subbaseVol = tub ? 0 : plate * F.subbase;
    const backfill = tub ? tub.fill : Math.max(0, bulk + trench - concrete - voidVol - subbaseVol);
    const dug = bulk + trench;
    const disposal = dug - backfill * F.backfillReuse;
    const imported = backfill * (1 - F.backfillReuse) + subbaseVol;
    const fp = ground ? (ground.cut ? PL.ringArea(ground.ring) : (ground.rects || [ground.rect]).reduce((a, x) => a + rArea(x), 0)) : 0;
    const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
    return {
      boxes, outline,
      working: [
        ring
          ? `Column grid ${F.columnGrid} m over the ${n2(plate)} m² ${nb ? 'garage' : 'building'} outline (${edges.length} sides, ${n2(P)} m round): ${interior.length} interior pads (grid points at least ${n2(F.columnGrid / 2)} m inside the outline), ${perimeter.length} points on the outline`
          : rects.length > 1
          ? `Column grid ${F.columnGrid} m over the ${rects.length} wings (grid lines through every corner): ${interior.length} interior pads, ${perimeter.length} perimeter pads; strip footing along the ${n2(P)} m outline`
          : `Column grid ${F.columnGrid} m over ${n2(W)} × ${n2(D)} m: ${nx} × ${ny} bays → ${interior.length} interior pads, ${perimeter.length} perimeter ${bearingWalls && !raft ? 'points (no pads: the wood-frame walls bear on the strip footing)' : 'pads'}`,
        `Load ${n2(load)} kN ÷ ${n2(bp)} kPa${caissons ? ' (caissons on sound shale)' : onShale ? ' (footings on sound shale)' : tall ? ' (a tall building: its own bearing)' : ''} = ${n2(need)} m² of footing, ${Math.round(coverage * 100)}% of the ${n2(plate)} m² plate`,
        tub
          ? `Stepped raft (a tub), by takeoff: ${n2(tub.area)} m² along its slopes × ${n2(rt)} m = ${n2(raftQ.vol)} m³, edge formwork ${n2(tub.edge)} m × ${n2(rt)} = ${n2(raftQ.form)} m²; no strip footing or pads`
          : raft
          ? `Raft ${n2(plate)} m² × ${n2(rt)} m = ${n2(raftQ.vol)} m³, edge formwork ${n2(P)} m × ${n2(rt)} = ${n2(raftQ.form)} m² (${F.type === 'raft' ? 'chosen' : wet ? `groundwater ${n2(gw)} m below grade, above the ${n2(digBottom)} m dig: a watertight basement under the Foundation Drainage Policy` : `pads would cover over ${Math.round(F.raftAbove * 100)}% of the plate: a raft`}); no strip footing or pads`
          : `Pads by load, each carrying the floors over its own grid bay: interior ${interior.length ? `${n2(wMin(interior))}–${n2(ps)} m square` : 'none'}, ${bearingWalls ? `the outline's share on the strip footing (${n2(P * F.stripWidth)} m²)` : `perimeter ${perimeter.length ? `${n2(wMin(perimeter))}–${n2(pp)} m` : 'none'}`} (at least ${n2(F.padSize)} / ${n2(F.perimeterPadSize)} m × ${n2(F.padDepth)} m, deeper in proportion to width)`,
        `Strip footing ${n2(P)} m × ${F.stripWidth} × ${F.stripDepth} = ${n2(strip.vol)} m³; pads ${n2(perimPads.vol + intPads.vol)} m³` +
          (nb ? '' : `; ${fd > F.frostDepth ? `foundation wall to the ${n2(fd)} m founding depth (below the ${n2(F.frostDepth)} m frost depth)` : 'frost wall'} ${n2(P)} × ${n2(fd)} × ${F.frostWallThickness} = ${n2(frost.vol)} m³; ${interior.length} stubs ${n2(stubs.vol)} m³`),
        `Foundation concrete ${n2(concrete)} m³, formwork ${n2(formwork)} m²`,
        ...(given ? [`Shale at ${n2(sd)} m, sound from ${n2(sound)} m: ${tub ? 'the dig is entered, so it is not split into soil and shale' : `${n2(shaleBulk)} m³ of the bulk dig${raft ? ' and the raft\'s cut' : ''} and ${n2(shalePits)} m³ of the trenches and pits are in shale, ${n2(shaleHard)} m³ of it in sound shale` +
          (faceArea > 0 ? `; ${n2(faceArea)} m² of the shored face is sound shale, held by bolts, mesh and shotcrete` : '')}`] : []),
        ...(press > 0 ? [`Water at ${n2(gw)} m, ${n2(head)} m above the raft's underside: ${n2(press)} kPa up, × ${F.upliftFactor} against ${Math.round(F.deadShare * 100)}% of the floors' load (the dead part) and the raft's own ${n2(24 * rt)} kPa, bay by bay: ` +
          (pull > 0 ? `${n2(pull)} kN over ÷ ${n2(F.anchorCapacity)} kN = ${anchors} anchors, ${n2(anchorLen / anchors)} m each ${given ? `(${n2(F.anchorBond)} m in sound shale)` : '(depth to shale not given)'}` : 'the building holds itself down, no anchors')] : []),
        ...(caissons ? [`Caissons: ${drilled.length}, one a grid point, ${n2(Math.min(...drilled.map((x) => x.dia)))}–${n2(Math.max(...drilled.map((x) => x.dia)))} m across (load ÷ ${n2(bp)} kPa, at least ${n2(F.caissonMin)} m), ` +
          `from under a ${n2(F.caissonCapDepth)} m cap to ${n2(F.caissonSocket)} m into sound shale: ${n2(caissonLen)} m drilled, ${n2(caissonVol)} m³`] : []),
        nb ? `Basement columns: ${interior.length} interior grid points × ${nb} level${nb > 1 ? 's' : ''} = ${cols.n} columns ${cs} × ${cs} m × ${chs.every((c) => Math.abs(c - chs[0]) < 1e-9) ? `${n2(ch)} m high` : `(${chs.map(n2).join(' + ')} m, lowest level first) ÷ ${nb} = ${n2(ch)} m high on average`} =${n2(cols.vol)} m³, formwork ${n2(cols.form)} m²` : 'No basement: no columns below grade',
        tub ? `Dig, fill and shoring entered with the tub: ${n2(tub.dig)} m³ dug, ${n2(tub.fill)} m³ filled, ${n2(tub.shoring)} m² shored` : `Bulk dig ${!nb ? 'sub-base strip under the footprint' : nShored === 4 ? 'shored all round, vertical at the shoring line'
          : `${nShored ? `shored on the ${Object.keys(shoredSide).filter((k) => shoredSide[k]).join(', ')} (party wall, or under the ${n2(room)} m a slope needs), ` : 'unshored: '}` +
            (nDug ? `dug with the neighbour on the ${Object.keys(dugSide).filter((k) => dugSide[k]).join(', ')} (one hole, vertical at the line), ` : '') +
            (nShored + nDug === 4 ? 'vertical all round' : `sloped on the ${Object.keys(shoredSide).filter((k) => !shoredSide[k] && !dugSide[k]).join(', ')} with ${ws} m workspace + ${F.batter}:1 batter`)} to ${n2(depthBulk)} m = ${n2(bulk)} m³` +
          (shored ? `; shoring ${n2(shoredLen)} m × ${n2(depthBulk)} m = ${n2(shoredLen * depthBulk)} m²` : ''),
        ...(tub ? [] : [`Trenches and pits (with ${ws} m workspace) ${n2(trench)} m³`,
        `Backfill = ${n2(dug)} dug − ${n2(concrete)} concrete − ${n2(voidVol)} basement − ${n2(subbaseVol)} sub-base = ${n2(backfill)} m³; disposal ${n2(disposal)} m³; imported fill ${n2(imported)} m³`]),
      ],
      q: {
        excavationMethod: nb ? (nShored === 4 ? 'shored' : nShored ? 'partly shored' : 'unshored') : 'shallow',
        shoredSides: nb ? Object.keys(shoredSide).filter((k) => shoredSide[k]) : [],
        excavationDepth: depthBulk, foundingDepth: nb ? -bearing : fd,
        bulkExcavation: bulk, trenchExcavation: trench, excavationVolume: dug,
        backfillVolume: backfill, disposalVolume: disposal, importedFill: imported, subbaseVolume: subbaseVol,
        shoringArea: tub ? tub.shoring : shored ? shoredLen * depthBulk : 0,
        foundationArea: plate, foundationConcrete: concrete, foundationFormwork: formwork,
        foundationType: raft ? 'raft' : caissons ? 'caissons' : 'pads', raftArea: raftQ.area, raftConcrete: raftQ.vol, foundationLoad: load,
        bearingPressure: bp, footingCoverage: coverage, raftReason: tub ? 'tub' : raft ? (F.type === 'raft' ? 'chosen' : wet ? 'groundwater' : 'coverage') : null,
        shaleBulkExcavation: shaleBulk, shalePitExcavation: shalePits, shaleExcavation: shaleBulk + shalePits, shaleHardExcavation: shaleHard, shaleFaceArea: faceArea,
        shaleShotcreteArea: faceArea * F.shaleShotcrete, shaleProtectionArea: faceArea * F.shaleProtection,
        upliftPressure: press, upliftForce: pull, anchorCount: anchors, anchorLength: anchorLen,
        caissonCount: drilled.length, caissonLength: caissonLen, caissonConcrete: caissonVol,
        padWidth: raft ? 0 : ps, perimeterPadWidth: raft || bearingWalls ? 0 : pp,
        padWidthMin: raft || !interior.length ? 0 : wMin(interior),
        padCount: intPads.n, perimeterPadCount: perimPads.n,
        basementColumnCount: cols.n, basementColumnConcrete: cols.vol, basementColumnFormwork: cols.form,
        siteOpenArea: Math.max(0, p.site.frontage * p.site.depth - fp),
        siteConnections: 1,
      },
    };
  }

  return { foundations, none };
})();

if (typeof module !== 'undefined') module.exports = BFFoundations;
