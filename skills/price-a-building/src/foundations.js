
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
      deepShoring: 0, liftedDig: 0, pitStairs: 0, pitLabour: 0, shalePileLength: 0, deepDig: 0, deepWallConcrete: 0, drawdownVolume: 0, rigPlatformLength: 0, rigPlatformArea: 0, rigPlatformVolume: 0,
      pastGarageArea: 0, pastGarageFootings: 0, pastGaragePads: 0, pastGarageStepped: 0, basementColumnCount: 0, basementColumnConcrete: 0, basementColumnFormwork: 0, siteOpenArea: 0, siteConnections } };
  }

  function onLine(e, others) {
    const ux = (e.b[0] - e.a[0]) / e.len, uy = (e.b[1] - e.a[1]) / e.len;
    return others.reduce((a, o) => {
      const at = (q) => [(q[0] - e.a[0]) * ux + (q[1] - e.a[1]) * uy, Math.abs((q[0] - e.a[0]) * uy - (q[1] - e.a[1]) * ux)];
      const [s, d0] = at(o.a), [t, d1] = at(o.b);
      return d0 > 0.01 || d1 > 0.01 ? a : a + Math.max(0, Math.min(e.len, Math.max(s, t)) - Math.max(0, Math.min(s, t)));
    }, 0);
  }

  function foundations(p, lowest, ground, load = 0, opts = {}) {
    const F = p.foundation, S = p.structure, nb = p.floors.basement;
    const PL = typeof module !== 'undefined' && typeof require === 'function' ? require('./plan.js') : BFPlan;
    const { plateEdges, inPlate, bbox, rArea } = PL;
    const LV = opts.levels || [], steps = lowest.ring && LV.length > 1 && LV.some((l) => l.ring && l.ring !== lowest.ring)
      ? LV.map((l, k) => { const w = lowest.ownWall ?? 1, E = PL.ringEdges(l.ring), A = PL.ringArea(l.ring), len = E.reduce((a, e) => a + e.len, 0), low = k ? LV[k - 1].ring : null;
        const on = low ? E.reduce((a, e) => a + onLine(e, PL.ringEdges(low)), 0) : 0;
        return { ring: l.ring, edges: E, area: A, only: Math.max(0, A - (low ? PL.ringArea(low) : 0)), round: len * w, strip: (len - on) * w, z: l.z0,
          dig: F.subbase - l.z0, next: k < LV.length - 1 ? F.subbase - LV[k + 1].z0 : 0 }; }) : null;
    const ring = steps ? steps[steps.length - 1].ring : lowest.ring || null;
    const rects = ring ? [PL.ringBbox(ring)] : lowest.rects || [lowest.rect], edges = ring ? PL.ringEdges(ring) : lowest.edges || plateEdges(rects);
    const r = bbox(rects), W = r.x1 - r.x0, D = r.y1 - r.y0;
    const plate = ring ? PL.ringArea(ring) : rects.reduce((a, x) => a + rArea(x), 0), round = edges.reduce((a, e) => a + e.len, 0);
    const own = ring ? lowest.ownWall ?? 1 : 1,
      P = steps ? steps.reduce((a, s) => a + s.strip, 0) : round * own;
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
      const before = edges[(k - 1 + edges.length) % edges.length], prev = before.b === e.a ? before : edges.find((q) => q.b[0] === e.a[0] && q.b[1] === e.a[1]) || before;
      const nb2 = Math.max(1, Math.ceil(e.len / F.columnGrid - 1e-9)), sp = e.len / nb2;
      for (let i = 0; i < nb2; i++) {
        const x = e.a[0] + (e.b[0] - e.a[0]) * i / nb2, y = e.a[1] + (e.b[1] - e.a[1]) * i / nb2;
        const nv = i ? e.n : [e.n[0] + prev.n[0], e.n[1] + prev.n[1]], L = Math.hypot(nv[0], nv[1]) || 1;
        perimeter.push(Object.assign([x, y], { bay: { x0: x - sp / 2, x1: x + sp / 2, y0: y - sp / 2, y1: y + sp / 2 }, n: [nv[0] / L, nv[1] / L] }));
      }
    });
    const past = ring && nb && ground && ground.past ? ground.past : null, pastIn = [], pastOut = [], gRects = past ? ground.rects : [];
    if (past) {
      const xs = lines(gRects.flatMap((x) => [x.x0, x.x1])), ys = lines(gRects.flatMap((x) => [x.y0, x.y1]));
      xs.forEach((x, i) => ys.forEach((y, j) => {
        const at = Q.filter(([dx, dy]) => inPlate(gRects, x + dx, y + dy));
        if (!at.length || past.grown.some((g) => PL.inRing(g, x, y) || PL.distToRing(g, x, y) < 0.01)) return;
        const [x0, x1] = half(xs, i), [y0, y1] = half(ys, j), nv = [-at.reduce((a, q) => a + q[0], 0), -at.reduce((a, q) => a + q[1], 0)], L = Math.hypot(...nv) || 1;
        (at.length === 4 ? pastIn : pastOut).push(Object.assign([x, y], { bay: { x0, x1, y0, y1 }, past: true, n: [nv[0] / L, nv[1] / L] }));
      }));
    }
    const pastPts = [...pastIn, ...pastOut], pastLen = past ? past.edges.reduce((a, e) => a + e.len, 0) : 0;
    const over = (b, rs) => rs.reduce((a, x) => a + Math.max(0, Math.min(b.x1, x.x1) - Math.max(b.x0, x.x0)) * Math.max(0, Math.min(b.y1, x.y1) - Math.max(b.y0, x.y0)), 0);
    const pts = [...interior, ...perimeter];
    if (steps) for (const pt of pts) { pt.step = steps.findIndex((s) => PL.inRing(s.ring, pt[0], pt[1]) || PL.distToRing(s.ring, pt[0], pt[1]) < 0.01); pt.up = steps[0].dig - steps[pt.step].dig; }
    const upOf = (pt) => pt.up || 0, seat = (pt) => bearing + upOf(pt) - (pt.more || 0);
    const FL = opts.floorLoads || [];
    const overF = (b, f) => (f.ring ? Math.abs(PL.ringArea(PL.ringClipRect(f.ring, b))) : over(b, f.rects));
    const all = [...pts, ...pastPts], raw = all.map((pt) => FL.reduce((a, f) => a + f.kpa * overF(pt.bay, f), 0));
    const rawSum = raw.reduce((a, b) => a + b, 0);
    if (rawSum > EPS) all.forEach((pt, k) => { pt.load = load * raw[k] / rawSum; });
    else {
      const inner = [...interior, ...pastIn], sh = inner.length + 0.5 * (perimeter.length + pastOut.length);
      all.forEach((pt) => { pt.load = sh ? load * (inner.includes(pt) ? 1 : 0.5) / sh : 0; });
    }
    const pastLoad = pastPts.reduce((a, pt) => a + pt.load, 0), ownLoad = load - pastLoad;
    const boxes = [];
    const box = (kind, x0, x1, y0, y1, zb, zt) => boxes.push({ kind, x0, x1, y0, y1, z0: zb, z1: zt });
    const band = (kind, t, zb, zt, sides = edges) => {
      if (ring) {
        for (const e of sides) {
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
    const soilBp = F.frostBearing > 0 ? Math.min(F.frostBearing, tall ? F.tallBearingPressure : F.bearingPressure) : tall ? F.tallBearingPressure : F.bearingPressure;
    const pastBp = onShale || caissons ? bp : soilBp;
    const need = bp > 0 ? ownLoad / bp : 0, coverage = plate > EPS ? need / plate : 0;
    const digBottom = nb ? -z0 + F.subbase : F.subbase;
    const gw = F.groundwaterDepth;
    const wet = F.type !== 'pads' && !caissons && gw != null && gw < digBottom;
    const heavy = (F.type == null || F.type === '') && F.raftAbove > 0 && coverage > F.raftAbove;
    const tub = F.tub && F.tub.area > 0 ? F.tub : null;
    const raft = !!tub || F.type === 'raft' || wet || heavy;
    const rt = F.raftThickness;
    for (const pt of interior) { pt.w = Math.max(F.padSize, Math.sqrt(bp > 0 ? pt.load / bp : 0)); pt.d = F.padDepth * pt.w / F.padSize; }
    for (const pt of pastIn) { pt.w = Math.max(F.padSize, Math.sqrt(pastBp > 0 ? pt.load / pastBp : 0)); pt.d = F.padDepth * pt.w / F.padSize; }
    for (const pt of perimeter) { pt.w = Math.max(F.perimeterPadSize, Math.sqrt(bp > 0 ? pt.load / bp : 0)); pt.d = F.padDepth * pt.w / F.perimeterPadSize; }
    for (const pt of pastOut) { pt.w = Math.max(F.perimeterPadSize, Math.sqrt(pastBp > 0 ? pt.load / pastBp : 0)); pt.d = F.padDepth * pt.w / F.perimeterPadSize; }
    if (steps && onShale && !caissons) for (const pt of pts) pt.more = Math.max(0, sound - steps[pt.step].dig);
    const toShale = (pt) => { pt.deep = true; pt.more = Math.max(0, sound - fd); };
    if (onShale && !caissons) for (const pt of pastPts) {
      const least = pastIn.includes(pt) ? F.padSize : F.perimeterPadSize, a = soilBp > 0 ? pt.load / soilBp : 0;
      if (sound <= fd + EPS || a > F.raftAbove * (pt.bay.x1 - pt.bay.x0) * (pt.bay.y1 - pt.bay.y0)) toShale(pt);
      else { pt.w = Math.max(least, Math.sqrt(a)); pt.d = F.padDepth * pt.w / least; }
    }
    if (caissons) for (const [list, least] of [[interior, F.padSize], [perimeter, F.perimeterPadSize], [pastIn, F.padSize], [pastOut, F.perimeterPadSize]]) for (const pt of list) {
      pt.dia = Math.max(F.caissonMin, Math.sqrt(4 * pt.load / bp / Math.PI)); pt.w = Math.max(least, pt.dia + 0.6); pt.d = F.caissonCapDepth;
      const b0 = pt.past ? -fd : bearing + upOf(pt); pt.len = Math.max(sound, pt.d - b0) + F.caissonSocket - (pt.d - b0);
    }
    const drilled = caissons ? all : [];
    const under = rt - bearing, head = raft && !tub && gw != null && gw !== '' ? Math.max(0, under - gw) : 0, press = 9.81 * head;
    let pull = 0;
    if (press > 0) {
      const bayOf = pts.map((pt) => (ring ? Math.abs(PL.ringArea(PL.ringClipRect(ring, pt.bay))) : over(pt.bay, rects))), bays = bayOf.reduce((a, b) => a + b, 0);
      pts.forEach((pt, k) => { const A = bays > EPS ? bayOf[k] * plate / bays : 0; const pr = upOf(pt) ? Math.max(0, press - 9.81 * upOf(pt)) : press; pull += Math.max(0, pr * F.upliftFactor * A - F.deadShare * pt.load - 24 * rt * A); });
    }
    const anchors = Math.ceil(pull / F.anchorCapacity - EPS), anchorLen = anchors * (given ? Math.max(0, sound - under) + F.anchorBond : F.anchorLength);
    const wMax = (list) => list.reduce((a, pt) => Math.max(a, pt.w), 0), wMin = (list) => list.reduce((a, pt) => Math.min(a, pt.w), Infinity);
    const ps = wMax(interior), pp = wMax(perimeter);
    const strip = raft ? { vol: 0, form: 0 } : { vol: P * F.stripWidth * F.stripDepth, form: 2 * P * F.stripDepth };
    const zf = bearing - F.stripDepth;
    if (!raft && steps) for (const s of steps) band('strip', F.stripWidth, -s.dig - F.stripDepth, -s.dig, s.edges);
    else if (!raft) band('strip', F.stripWidth, zf, bearing);
    const bearingWalls = caissons ? false : F.perimeterPads == null || F.perimeterPads === ''
      ? ['woodFrame', 'lightGauge', 'icf'].includes(S.aboveGrade) && (S.timberFromStorey ?? 2) <= 1 : !F.perimeterPads;
    const sum = (list, f) => list.reduce((a, pt) => a + f(pt), 0);
    const more = (pt) => pt.more || 0, c0 = S.columnSizeAs || S.columnSize, padPts = raft ? [] : bearingWalls ? interior : pts;
    const legs = { vol: sum(padPts, more) * c0 * c0, form: sum(padPts, more) * 4 * c0 };
    const perimPads = raft || bearingWalls ? { n: 0, vol: 0, form: 0 } : { n: perimeter.length, vol: sum(perimeter, (pt) => pt.w * pt.w * pt.d - pt.w * F.stripWidth * F.stripDepth), form: sum(perimeter, (pt) => 4 * pt.w * pt.d) };
    const intPads = raft ? { n: 0, vol: 0, form: 0 } : { n: interior.length, vol: sum(interior, (pt) => pt.w * pt.w * pt.d), form: sum(interior, (pt) => 4 * pt.w * pt.d) };
    const raftQ = tub ? { area: tub.area, vol: tub.area * rt, form: tub.edge * rt } : raft ? { area: plate, vol: plate * rt, form: P * rt } : { area: 0, vol: 0, form: 0 };
    if (tub && ground) {
      const gr = ground.rects || [ground.rect], zb = -tub.dig / gr.reduce((a, x) => a + rArea(x), 0);
      for (const x of gr) box('raft', x.x0, x.x1, x.y0, x.y1, zb, zb + rt);
    } else if (raft && steps) for (const s of steps) boxes.push({ kind: 'raft', ring: s.ring, ...PL.ringBbox(s.ring), z0: -s.dig - rt, z1: -s.dig });
    else if (raft && ring) boxes.push({ kind: 'raft', ring, ...r, z0: bearing - rt, z1: bearing });
    else if (raft) for (const x of rects) box('raft', x.x0, x.x1, x.y0, x.y1, bearing - rt, bearing);
    for (const pt of raft || bearingWalls ? [] : perimeter) {
      const [x, y] = pt, pp = pt.w, dpP = pt.d;
      if (ring) {
        const cx = x - pt.n[0] * pp / 2, cy = y - pt.n[1] * pp / 2; pt.c = [cx, cy];
        box('pad', cx - pp / 2, cx + pp / 2, cy - pp / 2, cy + pp / 2, seat(pt) - dpP, seat(pt));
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
    if (!raft) for (const pt of interior) { const [x, y] = pt, w = pt.w; box('pad', x - w / 2, x + w / 2, y - w / 2, y + w / 2, seat(pt) - pt.d, seat(pt)); }
    for (const pt of padPts) if (more(pt) > EPS) { const [x, y] = pt.c || pt; box('stub', x - c0 / 2, x + c0 / 2, y - c0 / 2, y + c0 / 2, seat(pt), bearing + upOf(pt)); }
    for (const pt of drilled) { const h = pt.dia * Math.sqrt(Math.PI) / 4, [cx, cy] = pt.c || pt, b0 = pt.past ? -fd : bearing + upOf(pt); box('caisson', cx - h, cx + h, cy - h, cy + h, b0 - pt.d - pt.len, b0 - pt.d); }
    let frost = { vol: 0, form: 0 }, stubs = { vol: 0, form: 0, h: 0 };
    if (!nb) {
      const t = F.frostWallThickness;
      frost = { vol: P * fd * t, form: 2 * P * fd };
      band('wall', t, bearing, 0);
      const h = fd - S.slabOnGradeThickness, ss = F.stubSize;
      stubs = { vol: interior.length * ss * ss * h, form: interior.length * 4 * ss * h, h };
      for (const [x, y] of interior) box('stub', x - ss / 2, x + ss / 2, y - ss / 2, y + ss / 2, bearing, bearing + h);
    }
    const pg = { n: 0, vol: 0, form: 0, bulk: 0, trench: 0, sub: 0, area: 0 }, pastPads = bearingWalls ? pastIn : pastPts, tw = F.stripWidth + 2 * ws;
    const tdPast = (run) => run.dep + F.stripDepth - F.subbase;
    const tdPad = (pt) => fd + pt.d - F.subbase + (pt.more || 0), pitPast = (pt) => (pt.n && pastOut.includes(pt) ? Math.max(0, pt.w + 2 * ws - tw) : pt.w + 2 * ws) * (pt.w + 2 * ws);
    const runs = [];
    if (past) {
      const levels = (steps || [{ ring, dig: digBottom }]).map((s) => ({ base: s.dig + (raft ? rt : F.stripDepth), pieces: PL.ringPieces(s.ring) }));
      const away = (pieces, x, y) => Math.min(...pieces.map((g) => PL.distToRing(g, x, y)));
      const stepAt = (spots, near, thick) => (caissons ? 0 : Math.max(0, Math.min(given ? sound : Infinity, Math.max(...levels.map((l) => l.base - F.stepSlope * Math.max(0, Math.min(...spots.map(([x, y]) => away(l.pieces, x, y))) - near) - thick))) - fd));
      for (const pt of pastPads) pt.more = Math.max(more(pt), stepAt([pt], pt.w / 2, pt.d));
      for (const e of past.edges) {
        const n = Math.max(1, Math.ceil(e.len - 1e-9)), at = (i) => [e.a[0] + (e.b[0] - e.a[0]) * i / n, e.a[1] + (e.b[1] - e.a[1]) * i / n];
        for (let i = 0, last = null; i < n; i++) {
          const a = at(i), b = at(i + 1), dep = fd + stepAt([a, b], 0, F.stripDepth);
          if (last && Math.abs(last.dep - dep) < 1e-9) { last.b = b; last.len += e.len / n; } else runs.push(last = { a, b, len: e.len / n, face: e.face, dep });
        }
      }
    }
    const padsToShale = pastPads.filter((pt) => pt.deep && more(pt) > EPS).length;
    const wallDeep = sum(runs, (u) => u.len * u.dep), stepped = sum(runs.filter((u) => u.dep > fd + EPS), (u) => u.len), padsDown = pastPads.filter((pt) => !pt.deep && more(pt) > EPS).length;
    if (past) {
      const t = F.frostWallThickness, up = fd - S.slabOnGradeThickness, ss = F.stubSize, out = pastPads.filter((pt) => pastOut.includes(pt));
      pg.n = pastPads.length; pg.area = past.area; pg.sub = pg.bulk = past.area * F.subbase;
      pg.frost = wallDeep * t; pg.strip = pastLen * F.stripWidth * F.stripDepth;
      pg.pads = sum(pastPads, (pt) => pt.w * pt.w * pt.d) - sum(out, (pt) => pt.w * F.stripWidth * F.stripDepth);
      pg.stubs = pastIn.length * ss * ss * up + sum(pastPads, more) * c0 * c0;
      pg.vol = pg.frost + pg.strip + pg.pads + pg.stubs;
      pg.form = 2 * (wallDeep + pastLen * F.stripDepth) + sum(pastPads, (pt) => 4 * pt.w * pt.d) + pastIn.length * 4 * ss * up + sum(pastPads, more) * 4 * c0;
      pg.trench = tw * sum(runs, (u) => u.len * tdPast(u)) + sum(pastPads, (pt) => pitPast(pt) * tdPad(pt));
      for (const e of runs) {
        const nx = { left: -1, right: 1 }[e.face] || 0, ny = { street: -1, rear: 1 }[e.face] || 0;
        for (const [kind, w, zb, zt] of [['strip', F.stripWidth, -e.dep - F.stripDepth, -e.dep], ['frost', t, -e.dep, 0]]) box(kind, Math.min(e.a[0], e.b[0]) - (nx > 0 ? w : 0), Math.max(e.a[0], e.b[0]) + (nx < 0 ? w : 0), Math.min(e.a[1], e.b[1]) - (ny > 0 ? w : 0), Math.max(e.a[1], e.b[1]) + (ny < 0 ? w : 0), zb, zt);
      }
      for (const pt of pastPads) {
        const edge = pastOut.includes(pt), k = edge ? pt.w / 2 : 0, x = pt[0] - Math.sign(Math.round(pt.n[0] * 10)) * k, y = pt[1] - Math.sign(Math.round(pt.n[1] * 10)) * k, z = -fd - more(pt); pt.c = [x, y];
        box('pad', x - pt.w / 2, x + pt.w / 2, y - pt.w / 2, y + pt.w / 2, z - pt.d, z);
        if (!edge) box('stub', x - ss / 2, x + ss / 2, y - ss / 2, y + ss / 2, -fd, -fd + up);
        if (more(pt) > EPS) box('stub', x - c0 / 2, x + c0 / 2, y - c0 / 2, y + c0 / 2, z, -fd);
      }
    }
    const concrete = strip.vol + perimPads.vol + intPads.vol + frost.vol + stubs.vol + raftQ.vol + legs.vol + pg.vol;
    const formwork = strip.form + perimPads.form + intPads.form + frost.form + stubs.form + raftQ.form + legs.form + pg.form;

    const cs = S.columnSizeAs || S.columnSize;
    const lv = opts.levels && opts.levels.length === nb ? opts.levels
      : Array.from({ length: nb }, (_, k) => ({ z0: z0 + k * p.heights.basement, h: p.heights.basement }));
    const chs = lv.map((l) => Math.max(0, l.h - S.slabThickness)), chSum = chs.reduce((a, b) => a + b, 0);
    const ch = nb ? chSum / nb : 0;
    const colsAt = lv.map((l, k) => (steps ? interior.filter((pt) => pt.step <= k) : interior)), colM = colsAt.reduce((a, c, k) => a + c.length * chs[k], 0);
    const cols = steps ? { n: colsAt.reduce((a, c) => a + c.length, 0), vol: colM * cs * cs, form: colM * 4 * cs } : { n: interior.length * nb, vol: interior.length * cs * cs * chSum, form: interior.length * 4 * cs * chSum };
    lv.forEach((l, k) => { for (const [x, y] of colsAt[k]) box('column', x - cs / 2, x + cs / 2, y - cs / 2, y + cs / 2, l.z0, l.z0 + chs[k]); });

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
    const shoredArea = steps ? steps.reduce((a, s) => a + s.round * (s.dig - s.next), 0) : shoredLen * depthBulk;
    let bulk, outline, below = () => 0;
    const deep = (d) => Math.max(0, depthBulk - d);
    if (steps) {
      bulk = steps.reduce((a, s) => a + s.area * (s.dig - s.next), 0); below = (d) => steps.reduce((a, s) => a + s.area * Math.max(0, s.dig - Math.max(s.next, d)), 0);
      outline = { top: r, bottom: r, zTop: 0, zBottom: -depthBulk, ring, steps: steps.map((s) => ({ ring: s.ring, zTop: -s.next, zBottom: -s.dig })) };
    } else if (!nb || nShored + nDug === 4) {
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
    const tdStrip = nb ? F.stripDepth : fd + F.stripDepth - F.subbase;
    const td = (pt) => (nb ? pt.d + more(pt) : fd + pt.d - F.subbase);
    const trenchOwn = tub ? 0 : raft ? plate * rt : P * tw * tdStrip + sum(interior, (pt) => (pt.w + 2 * ws) ** 2 * td(pt)) +
      (bearingWalls ? 0 : sum(perimeter, (pt) => Math.max(0, pt.w + 2 * ws - tw) * (pt.w + 2 * ws) * td(pt)));
    const trench = trenchOwn + pg.trench; bulk += pg.bulk;
    const cutIn = (h, d, D = depthBulk) => Math.max(0, D + h - Math.max(D, d)), digOf = (pt) => depthBulk - upOf(pt);
    const bulkBelow = (d) => below(d) + (raft && !tub ? (steps ? steps.reduce((a, s) => a + s.only * cutIn(rt, d, s.dig), 0) : plate * cutIn(rt, d)) : 0);
    const pitsBelow = (d) => (raft ? 0 : (steps ? steps.reduce((a, s) => a + s.strip * tw * cutIn(tdStrip, d, s.dig), 0) : P * tw * cutIn(tdStrip, d)) + sum(interior, (pt) => (pt.w + 2 * ws) ** 2 * cutIn(td(pt), d, digOf(pt))) +
      (bearingWalls ? 0 : sum(perimeter, (pt) => Math.max(0, pt.w + 2 * ws - tw) * (pt.w + 2 * ws) * cutIn(td(pt), d, digOf(pt))))) +
      (past ? tw * sum(runs, (u) => u.len * cutIn(tdPast(u), d, F.subbase)) + sum(pastPads, (pt) => pitPast(pt) * cutIn(tdPad(pt), d, F.subbase)) : 0);
    const shaleBulk = bulkBelow(sd), shalePits = pitsBelow(sd);
    const shaleHard = given ? bulkBelow(sound) + pitsBelow(sound) : 0;
    const faceArea = tub ? 0 : steps ? steps.reduce((a, s) => a + s.round * Math.max(0, s.dig - Math.max(s.next, sound)), 0) : shoredLen * Math.max(0, depthBulk - sound);
    const from = F.deepFrom, sq = (a, b) => (Math.max(0, b - from) ** 2 - Math.max(0, a - from) ** 2) / 2, wallTo = (d) => d - F.subbase;
    const deepShoring = tub ? 0 : steps ? steps.reduce((a, s) => a + s.round * Math.max(0, sq(s.next, Math.min(s.dig, sound))), 0) : shoredLen * sq(0, Math.min(depthBulk, sound));
    const atShale = tub || !given || depthBulk <= sound ? 0 : steps ? steps.filter((s) => s.next < sound && s.dig > sound).reduce((a, s) => a + s.round, 0) : shoredLen;
    const shalePiles = F.shalePileSpacing > 0 ? atShale / F.shalePileSpacing * Math.min(F.shalePileSocket, Math.max(0, depthBulk - sound)) : 0;
    const deepDig = tub || !nb || depthBulk <= from ? 0 : steps ? steps.reduce((a, s) => a + s.area * sq(s.next, s.dig), 0) : ((depthBulk - from) / 6) * (below(from) + 4 * below((from + depthBulk) / 2));
    const reach = Math.max(6, F.rampSlope * (W + D));
    const liftedDig = tub || !nb ? 0 : below(reach), pitStairs = !nb ? 0 : 2 * Math.max(0, depthBulk - 3);
    const pitLabour = Array.from({ length: nb }, (_, k) => (steps ? steps[k].area : plate) * 100 * F.pitLabourLoss * (nb - k - 1)).reduce((a, b) => a + b, 0);
    const deepWallConcrete = !nb ? 0 : F.deepWallGrowth * (steps ? steps.reduce((a, s) => a + s.round * sq(Math.max(0, wallTo(s.next)), wallTo(s.dig)), 0) : round * own * sq(0, -z0));
    const water = gw != null && gw !== '' ? +gw : F.waterTaken, wetTo = (d) => Math.max(0, d + (raft && !tub ? rt : 0) - water);
    const drawdown = !nb || tub ? 0 : steps ? steps.reduce((a, s) => a + s.only * wetTo(s.dig), 0) : plate * wetTo(depthBulk);
    const rigLen = tub ? (depthBulk > 0 ? tub.shoring / depthBulk : 0) : !shored ? 0 : steps ? steps[steps.length - 1].round : shoredLen, rw = F.rigPlatformWidth;
    const rigStrip = (() => {
      if (!(rigLen > 0) || !(rw > 0)) return 0;
      if (tub) return Math.min(tub.area, rigLen * rw);
      if (ring) { const inner = PL.ringInset(ring, rw); return Math.min(plate, (plate - (inner ? PL.ringArea(inner) : 0)) * own); }
      const s = (k) => (shoredSide[k] ? 1 : 0), fb = s('front') + s('rear'), lr = s('left') + s('right');
      const box = W * D - Math.max(0, W - rw * lr) * Math.max(0, D - rw * fb);
      return Math.min(plate, rects.length > 1 ? Math.max(rigLen * rw - fb * lr * rw * rw, box - (W * D - plate)) : box);
    })();
    const rigShare = Math.min(1, Math.max(0, (depthBulk - F.rigPlatformFrom) / Math.max(EPS, F.rigPlatformFull - F.rigPlatformFrom)));
    const rigPlatform = rigStrip * F.rigPlatformDepth * rigShare;
    const caissonLen = sum(drilled, (pt) => pt.len), caissonVol = sum(drilled, (pt) => Math.PI / 4 * pt.dia ** 2 * pt.len);
    const voidVol = steps ? bulk - pg.bulk - plate * F.subbase : nb ? plate * -z0 : 0;
    const subbaseVol = (tub ? 0 : plate * F.subbase) + pg.sub;
    const backfill = tub ? tub.fill : Math.max(0, bulk + trench - concrete - voidVol - subbaseVol);
    const dug = bulk + trench;
    const disposal = dug - backfill * F.backfillReuse;
    const imported = backfill * (1 - F.backfillReuse) + subbaseVol;
    const fp = ground ? (ground.cut ? PL.ringArea(ground.ring) : (ground.rects || [ground.rect]).reduce((a, x) => a + rArea(x), 0)) : 0;
    const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
    return {
      boxes, outline,
      working: [
        ...(steps ? [`The garage's levels have outlines of their own, lowest first: ${steps.map((s) => `${n2(s.area)} m², ${n2(s.round)} m of wall, dug from ${n2(s.next)} to ${n2(s.dig)} m down`).join('; ')}. Dig ${steps.map((s) => `${n2(s.area)} × ${n2(s.dig - s.next)}`).join(' + ')} = ${n2(bulk)} m³; ` +
          `shoring ${steps.map((s) => `${n2(s.round)} × ${n2(s.dig - s.next)}`).join(' + ')} = ${n2(shoredArea)} m²; strip footing ${steps.map((s) => n2(s.strip)).join(' + ')} m (not twice where two levels' walls line up)` +
          (pts.some((pt) => pt.more > 0) ? `; pads under the shallower level${steps.length > 2 ? 's' : ''} go up to ${n2(Math.max(...pts.map((pt) => pt.more || 0)))} m deeper, to sound shale` : '')] : []),
        ring
          ? `Column grid ${F.columnGrid} m over the ${n2(plate)} m² ${nb ? 'garage' : 'building'} outline (${edges.length} sides, ${n2(P)} m round): ${interior.length} interior pads (grid points at least ${n2(F.columnGrid / 2)} m inside the outline), ${perimeter.length} points on the outline`
          : rects.length > 1
          ? `Column grid ${F.columnGrid} m over the ${rects.length} wings (grid lines through every corner): ${interior.length} interior pads, ${perimeter.length} perimeter pads; strip footing along the ${n2(P)} m outline`
          : `Column grid ${F.columnGrid} m over ${n2(W)} × ${n2(D)} m: ${nx} × ${ny} bays → ${interior.length} interior pads, ${perimeter.length} perimeter ${bearingWalls && !raft ? 'points (no pads: the wood-frame walls bear on the strip footing)' : 'pads'}`,
        `Load ${n2(ownLoad)} kN${past ? ` (of ${n2(load)}, the rest on the foundations past the garage)` : ''} ÷ ${n2(bp)} kPa${caissons ? ' (caissons on sound shale)' : onShale ? ' (footings on sound shale)' : tall ? ' (a tall building: its own bearing)' : ''} = ${n2(need)} m² of footing, ${Math.round(coverage * 100)}% of the ${n2(plate)} m² plate`,
        tub
          ? `Stepped raft (a tub), by takeoff: ${n2(tub.area)} m² along its slopes × ${n2(rt)} m = ${n2(raftQ.vol)} m³, edge formwork ${n2(tub.edge)} m × ${n2(rt)} = ${n2(raftQ.form)} m²; no strip footing or pads`
          : raft
          ? `Raft ${n2(plate)} m² × ${n2(rt)} m = ${n2(raftQ.vol)} m³, edge formwork ${n2(P)} m × ${n2(rt)} = ${n2(raftQ.form)} m² (${F.type === 'raft' ? 'chosen' : wet ? `groundwater ${n2(gw)} m below grade, above the ${n2(digBottom)} m dig: a watertight basement under the Foundation Drainage Policy` : `pads would cover over ${Math.round(F.raftAbove * 100)}% of the plate: a raft`}); no strip footing or pads`
          : `Pads by load, each carrying the floors over its own grid bay: interior ${interior.length ? `${n2(wMin(interior))}–${n2(ps)} m square` : 'none'}, ${bearingWalls ? `the outline's share on the strip footing (${n2(P * F.stripWidth)} m²)` : `perimeter ${perimeter.length ? `${n2(wMin(perimeter))}–${n2(pp)} m` : 'none'}`} (at least ${n2(F.padSize)} / ${n2(F.perimeterPadSize)} m × ${n2(F.padDepth)} m, deeper in proportion to width)`,
        `Strip footing ${n2(P)} m × ${F.stripWidth} × ${F.stripDepth} = ${n2(strip.vol)} m³; pads ${n2(perimPads.vol + intPads.vol)} m³` +
          (nb ? '' : `; ${fd > F.frostDepth ? `foundation wall to the ${n2(fd)} m founding depth (below the ${n2(F.frostDepth)} m frost depth)` : 'frost wall'} ${n2(P)} × ${n2(fd)} × ${F.frostWallThickness} = ${n2(frost.vol)} m³; ${interior.length} stubs ${n2(stubs.vol)} m³`),
        ...(past ? [`Ground floor past the garage: ${n2(past.area)} m² more than ${n2(past.span)} m from its wall, on the ground. Round its outside ${n2(pastLen)} m of frost wall × ${n2(wallDeep / (pastLen || 1))}${stepped > EPS ? ' deep on average' : ''} × ${F.frostWallThickness} = ${n2(pg.frost)} m³ on a strip footing × ${F.stripWidth} × ${F.stripDepth} = ${n2(pg.strip)} m³; ` +
          `${caissons ? `${pastPts.length} caissons under` : `${pastPads.length} pads for`} the ${n2(pastLoad)} kN of the floors over it, ${n2(pg.pads)} m³, and ${n2(pg.stubs)} m³ of short columns up to the slab; ${n2(pg.trench)} m³ of trenches and pits and ${n2(pg.bulk)} m³ of sub-base dig` +
          (stepped > EPS || padsDown ? `. Stepped down beside the garage: ${n2(stepped)} m of the wall and ${padsDown} pads go below frost depth, to stay under a line rising ${F.stepSlope} m a metre from the foot of the garage wall` : '') +
          (!caissons ? `. Pads there bear on the soil at ${n2(soilBp)} kPa${padsToShale ? `; ${padsToShale} would cover over ${Math.round(F.raftAbove * 100)}% of their bay, so they go down to sound shale` : ''}` : '')] : []),
        `Foundation concrete ${n2(concrete)} m³, formwork ${n2(formwork)} m²`,
        ...(given ? [`Shale at ${n2(sd)} m, sound from ${n2(sound)} m: ${tub ? 'the dig is entered, so it is not split into soil and shale' : `${n2(shaleBulk)} m³ of the bulk dig${raft ? ' and the raft\'s cut' : ''} and ${n2(shalePits)} m³ of the trenches and pits are in shale, ${n2(shaleHard)} m³ of it in sound shale` +
          (faceArea > 0 ? `; ${n2(faceArea)} m² of the shored face is sound shale, held by bolts, mesh and shotcrete` : '')}`] : []),
        ...(press > 0 ? [`Water at ${n2(gw)} m, ${n2(head)} m above the raft's underside: ${n2(press)} kPa up, × ${F.upliftFactor} against ${Math.round(F.deadShare * 100)}% of the floors' load (the dead part) and the raft's own ${n2(24 * rt)} kPa, bay by bay: ` +
          (pull > 0 ? `${n2(pull)} kN over ÷ ${n2(F.anchorCapacity)} kN = ${anchors} anchors, ${n2(anchorLen / anchors)} m each ${given ? `(${n2(F.anchorBond)} m in sound shale)` : '(depth to shale not given)'}` : 'the building holds itself down, no anchors')] : []),
        ...(caissons ? [`Caissons: ${drilled.length}, one a grid point, ${n2(Math.min(...drilled.map((x) => x.dia)))}–${n2(Math.max(...drilled.map((x) => x.dia)))} m across (load ÷ ${n2(bp)} kPa, at least ${n2(F.caissonMin)} m), ` +
          `from under a ${n2(F.caissonCapDepth)} m cap to ${n2(F.caissonSocket)} m into sound shale: ${n2(caissonLen)} m drilled, ${n2(caissonVol)} m³`] : []),
        ...(deepShoring + deepDig > EPS ? [`Deeper than ${n2(from)} m, each metre adds to the cost: shoring ${steps ? '' : `${n2(shoredLen)} m × (${n2(Math.min(depthBulk, sound))} − ${n2(from)})² ÷ 2 `}= ${n2(deepShoring)} m²·m, dig ${n2(deepDig)} m³·m, walls up to ${n2(F.deepWallGrowth * Math.max(0, -z0 - from))} m thicker at the bottom = ${n2(deepWallConcrete)} m³ of concrete`] : []),
        ...(liftedDig > EPS ? [`A truck ramp at ${Math.round(F.rampSlope * 100)}% (or a digger at the top) reaches ${n2(reach)} m down in a hole ${n2(W)} × ${n2(D)} m: ${n2(liftedDig)} m³ below that is lifted out from the top`] : []),
        ...(rigPlatform > EPS ? [`Platform for the shoring's drill rigs: ${n2(rigLen)} m of shored wall × ${n2(rw)} m wide${rigStrip < rigLen * rw - EPS ? ', corners once and no more than the site,' : ''} = ${n2(rigStrip)} m² × ${n2(F.rigPlatformDepth)} m deep${rigShare < 1 ? ` × ${n2(rigShare)} (a shallow dig, drilled by a smaller rig)` : ''} = ${n2(rigPlatform)} m³ of fill, placed and taken away`] : []),
        ...(pitStairs > EPS ? [`Temporary stairs into the pit: 2 × (${n2(depthBulk)} − 3) = ${n2(pitStairs)} m`] : []),
        ...(pitLabour > EPS ? [`Crews' time lost getting down and up: ${Math.round(F.pitLabourLoss * 1000) / 10}% for each level below the first, on that level's floor = ${n2(pitLabour)} m²·%`] : []),
        ...(shalePiles > EPS ? [`Soldier piles into sound shale below the shored face: ${n2(atShale)} m ÷ ${n2(F.shalePileSpacing)} m × ${n2(Math.min(F.shalePileSocket, depthBulk - sound))} m = ${n2(shalePiles)} m`] : []),
        ...(drawdown > EPS ? [`Pumped dry while building: water at ${n2(water)} m${gw != null && gw !== '' ? '' : ' (taken)'}, ${steps ? '' : `${n2(plate)} m² × ${n2(wetTo(depthBulk))} m `}= ${n2(drawdown)} m³ of ground drained`] : []),
        nb ? steps ? `Basement columns: ${colsAt.map((c, k) => `${c.length} × ${n2(chs[k])}`).join(' + ')} m, lowest level first = ${cols.n} columns ${cs} × ${cs} m = ${n2(cols.vol)} m³` : `Basement columns: ${interior.length} interior grid points × ${nb} level${nb > 1 ? 's' : ''} = ${cols.n} columns ${cs} × ${cs} m × ${chs.every((c) => Math.abs(c - chs[0]) < 1e-9) ? `${n2(ch)} m high` : `(${chs.map(n2).join(' + ')} m, lowest level first) ÷ ${nb} = ${n2(ch)} m high on average`} =${n2(cols.vol)} m³, formwork ${n2(cols.form)} m²` : 'No basement: no columns below grade',
        tub ? `Dig, fill and shoring entered with the tub: ${n2(tub.dig)} m³ dug, ${n2(tub.fill)} m³ filled, ${n2(tub.shoring)} m² shored` : `Bulk dig ${!nb ? 'sub-base strip under the footprint' : nShored === 4 ? 'shored all round, vertical at the shoring line'
          : `${nShored ? `shored on the ${Object.keys(shoredSide).filter((k) => shoredSide[k]).join(', ')} (party wall, or under the ${n2(room)} m a slope needs), ` : 'unshored: '}` +
            (nDug ? `dug with the neighbour on the ${Object.keys(dugSide).filter((k) => dugSide[k]).join(', ')} (one hole, vertical at the line), ` : '') +
            (nShored + nDug === 4 ? 'vertical all round' : `sloped on the ${Object.keys(shoredSide).filter((k) => !shoredSide[k] && !dugSide[k]).join(', ')} with ${ws} m workspace + ${F.batter}:1 batter`)} to ${n2(depthBulk)} m = ${n2(bulk)} m³` +
          (shored && !steps ? `; shoring ${n2(shoredLen)} m × ${n2(depthBulk)} m = ${n2(shoredLen * depthBulk)} m²` : ''),
        ...(tub ? [] : [`Trenches and pits (with ${ws} m workspace) ${n2(trench)} m³`,
        `Backfill = ${n2(dug)} dug − ${n2(concrete)} concrete − ${n2(voidVol)} basement − ${n2(subbaseVol)} sub-base = ${n2(backfill)} m³; disposal ${n2(disposal)} m³; imported fill ${n2(imported)} m³`]),
      ],
      q: {
        excavationMethod: nb ? (nShored === 4 ? 'shored' : nShored ? 'partly shored' : 'unshored') : 'shallow',
        shoredSides: nb ? Object.keys(shoredSide).filter((k) => shoredSide[k]) : [],
        excavationDepth: depthBulk, foundingDepth: nb ? -bearing : fd,
        bulkExcavation: bulk, trenchExcavation: trench, excavationVolume: dug,
        backfillVolume: backfill, disposalVolume: disposal, importedFill: imported, subbaseVolume: subbaseVol,
        shoringArea: tub ? tub.shoring : shored ? shoredArea : 0,
        pastGarageArea: pg.area, pastGarageFootings: pastLen, pastGaragePads: pg.n, pastGarageStepped: stepped,
        foundationArea: plate, foundationConcrete: concrete, foundationFormwork: formwork,
        foundationType: raft ? 'raft' : caissons ? 'caissons' : 'pads', raftArea: raftQ.area, raftConcrete: raftQ.vol, foundationLoad: load,
        bearingPressure: bp, footingCoverage: coverage, raftReason: tub ? 'tub' : raft ? (F.type === 'raft' ? 'chosen' : wet ? 'groundwater' : 'coverage') : null,
        deepShoring, liftedDig, pitStairs, pitLabour, shalePileLength: shalePiles, deepDig, deepWallConcrete, drawdownVolume: drawdown, rigPlatformLength: rigLen, rigPlatformArea: rigStrip, rigPlatformVolume: rigPlatform,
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
