
const BFTall = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2 } = inNode ? require('./common.js') : BFCommon;
  const GRADES = [35, 40, 45, 50, 55, 60];
  const HIGH = GRADES.slice(1);
  const G = 9.81;

  const columnStress = (fc, rho) => 0.8 * ((0.85 - 0.0015 * fc) * 0.65 * fc * (1 - rho) + 0.85 * 400 * rho);
  function gradeAt(share, base, T) {
    const i = GRADES.indexOf(base), k = (T.strengthTo - share) / Math.max(EPS, T.strengthTo - T.strengthFrom);
    return GRADES[Math.max(0, Math.min(i, Math.ceil(i * k - 1e-9)))];
  }
  function column(kN, size, T, top = GRADES[GRADES.length - 1]) {
    for (const fc of GRADES) if (fc <= top && columnStress(fc, T.columnSteel) * size * size * 1000 >= kN - EPS) return { fc, size };
    const need = Math.sqrt(kN / (columnStress(top, T.columnSteel) * 1000));
    return { fc: top, size: Math.max(size, Math.ceil(need / 0.05 - 1e-6) * 0.05) };
  }

  function structure({ p, floors, DEFAULTS }) {
    const S = p.structure, T = p.tall || {}, D = DEFAULTS.structure;
    const up = floors.filter((f) => f.type !== 'basement'), n = up.length;
    Object.assign(S, { coreWallThicknessAs: S.coreWallThickness, shearWallThicknessAs: S.shearWallThickness, columnSizeAs: S.columnSize });
    const out = { storeys: {}, working: [], on: !!T.structure && S.aboveGrade === 'concrete' };
    if (!out.on || !n) return out;
    const over = Math.max(0, n - T.wallsFromStoreys);
    if (over > 0) {
      if (S.coreWallThickness === D.coreWallThickness) S.coreWallThicknessAs = S.coreWallThickness + over * T.coreWallPerStorey;
      if (S.shearWallThickness === D.shearWallThickness) S.shearWallThicknessAs = S.shearWallThickness + over * T.shearWallPerStorey;
      out.working.push(`Walls thicken past ${T.wallsFromStoreys} storeys (averages over the height): core ${n2(S.coreWallThickness * 1000)} + ${over} × ${n2(T.coreWallPerStorey * 1000)} = ${n2(S.coreWallThicknessAs * 1000)} mm, shear ${n2(S.shearWallThicknessAs * 1000)} mm`);
    }
    const grid = p.foundation.columnGrid, perFloor = p.foundation.floorLoad * T.loadFactor, edge = grid * T.edgeTributary;
    const carriedBy = (area, from) => up.slice(from).reduce((a, f) => a + (area > EPS ? Math.min(1, f.area / area) : 0), 0);
    let ground = null;
    up.forEach((f, i) => {
      const carried = carriedBy(f.area, i), kN = carried * edge * perFloor;
      if (!ground) ground = column(kN, S.aboveColumnSize, T).fc;
      out.storeys[f.label] = { carried, kN, ...column(kN, S.aboveColumnSize, T, gradeAt(i / n, ground, T)) };
    });
    for (let i = n - 2; i >= 0; i--) { const lower = out.storeys[up[i].label], over = out.storeys[up[i + 1].label]; if (up[i].area <= up[i + 1].area * 1.05) lower.size = Math.max(lower.size, over.size); }
    for (const s of Object.values(out.storeys)) s.inner = column(s.carried * grid * grid * perFloor, S.aboveColumnSize, T, s.fc).size;
    const base = out.storeys[up[0].label];
    out.working.push(`A column on the outside face carries ${n2(grid)} × ${n2(T.edgeTributary)} m of each floor over it at ${n2(p.foundation.floorLoad)} × ${n2(T.loadFactor)} = ${n2(edge * perFloor)} kN a floor: ${n2(base.carried)} floors at the ground = ${n2(base.kN)} kN, so ${base.fc} MPa and ${n2(base.size * 1000)} mm square`);
    if (ground > GRADES[0]) out.working.push(`Strength comes down with height: ${ground} MPa for the first ${n2(T.strengthFrom * 100)}% of the storeys, then evenly to 35 MPa at ${n2(T.strengthTo * 100)}%`);
    const low = floors.filter((f) => f.type === 'basement');
    if (low.length) {
      const b = low[0].area, share = b > EPS ? Math.min(1, up[Math.min(1, n - 1)].area / b) : 1;
      const at = column((carriedBy(up[Math.min(1, n - 1)].area, 0)) * grid * grid * perFloor, S.columnSize, T);
      S.columnSizeAs = Math.sqrt(share * at.size * at.size + (1 - share) * S.columnSize * S.columnSize);
      if (S.columnSizeAs > S.columnSize + EPS) out.working.push(`Basement columns under the tower: ${at.fc} MPa, ${n2(at.size * 1000)} mm square, over ${n2(share * 100)}% of the basement; ${n2(S.columnSizeAs * 1000)} mm on average`);
    }
    return out;
  }

  function narrowSide(f) {
    const rs = f.rects && f.rects.length ? f.rects : [f.rect];
    const span = (a, b) => Math.max(...rs.map((r) => r[b])) - Math.min(...rs.map((r) => r[a]));
    return Math.min(span('x0', 'x1'), span('y0', 'y1'));
  }

  const ramp = (x, from, to) => Math.max(0, Math.min(1, (x - from) / Math.max(EPS, to - from)));
  const breaks = (x, every) => (every > EPS && x > 0 ? Math.max(0, Math.ceil(x / every - 1e-9) - 1) : 0);
  const drawn = (v, rule) => (v != null && v !== '' ? +v : rule);
  function pricedSpeed(v, speeds) {
    const at = speeds.map((s, i) => [i ? (s + speeds[i - 1]) / 2 : s / 2, s]);
    if (v <= at[0][0]) return at[0][1];
    for (let i = 1; i < at.length; i++) if (v <= at[i][0]) return at[i - 1][1] + (at[i][1] - at[i - 1][1]) * (v - at[i - 1][0]) / (at[i][0] - at[i - 1][0]);
    return at[at.length - 1][1];
  }

  function roofEdges(surfaces) {
    const edges = surfaces.filter((s) => s.tag === 'parapet' && s.geom && s.length > EPS).map((s) => {
      const g = s.geom, alongX = Math.abs(g.x1 - g.x0) >= Math.abs(g.y1 - g.y0), [a, b] = alongX ? [g.x0, g.x1] : [g.y0, g.y1];
      return { face: s.face, alongX, a: Math.min(a, b), b: Math.max(a, b), z: g.z0, length: s.length };
    });
    const out = [], N = 10;
    for (const e of edges) for (let i = 0; i < N; i++) {
      const t = e.a + (e.b - e.a) * (i + 0.5) / N;
      const under = edges.reduce((m, o) => (o.face === e.face && o.alongX === e.alongX && o.z < e.z - EPS && o.a <= t && t <= o.b ? Math.max(m, o.z) : m), 0);
      out.push({ z: e.z, drop: e.z - under, length: e.length / N });
    }
    return out;
  }

  function measure({ p, above, roofLevel, topHome, storeys, wallAt, roofEdges = [], columns, tall, coreWall, shearWall, elevators, lowElevators = 0, lowElevatorsTo = 0, stairs = 0, homeFloors = 0, tank = 0, damper = 0, wallArea = 0, central, booster, standpipeStairs, pump, part3 }) {
    const T = p.tall || {}, S = p.structure, q = { }, working = [...tall.working];
    const grade = Object.fromEntries(HIGH.map((g) => [g, 0])), heightAll = above.reduce((a, f) => a + f.height, 0);
    if (tall.on && heightAll > EPS) for (const f of above) {
      const s = tall.storeys[f.label]; if (!s || !(s.fc > GRADES[0])) continue;
      grade[s.fc] += (columns[f.label] || 0) + (coreWall * S.coreWallThicknessAs + shearWall * S.shearWallThicknessAs) * f.height / heightAll;
    }
    for (const g of HIGH) q[`concrete${g}`] = grade[g];
    q.highStrengthConcrete = HIGH.reduce((a, g) => a + grade[g], 0);
    if (q.highStrengthConcrete > EPS) working.push(`Stronger concrete in columns and walls: ${HIGH.filter((g) => grade[g] > EPS).map((g) => `${g} MPa ${n2(grade[g])} m³`).join(', ')}`);

    const rise = above.length ? above[above.length - 1].z0 - above[0].z0 : 0;
    const speedFor = (m) => T.elevatorSpeeds.find((v) => v * T.elevatorTime >= m - EPS) || T.elevatorSpeeds[T.elevatorSpeeds.length - 1];
    const speed = elevators > 0 ? speedFor(rise) : 0, priced = (m) => pricedSpeed(m / T.elevatorTime, T.elevatorSpeeds), over = (m) => Math.max(0, priced(m) - T.elevatorBaseSpeed);
    const lowTop = above[lowElevatorsTo - 1], low = lowTop ? Math.min(elevators, lowElevators) : 0, lowRise = low ? lowTop.z0 - above[0].z0 : 0;
    q.elevatorSpeed = speed;
    q.elevatorExtraSpeed = T.elevators ? (elevators - low) * over(rise) + low * over(lowRise) : 0;
    if (q.elevatorExtraSpeed > EPS) working.push(`Elevators: ${n2(rise)} m in ${T.elevatorTime} s needs ${n2(speed)} m/s, priced on an even line between standard speeds; ${elevators - low} × (${n2(priced(rise))} − ${n2(T.elevatorBaseSpeed)})${low ? ` + ${low} that rise ${n2(lowRise)} m × (${n2(priced(lowRise))} − ${n2(T.elevatorBaseSpeed)})` : ''} = ${n2(q.elevatorExtraSpeed)} m/s over the usual`);

    const on = !!T.mechanical && part3 && topHome > 0, zoneH = (T.waterMax - T.waterMin) / G, zones = topHome > 0 ? drawn(T.waterZones, breaks(topHome, zoneH) + 1) : 0;
    const extra = on && booster ? Math.max(0, zones - 2) : 0;
    q.waterZones = zones; q.extraWaterZones = extra;
    let riser = 0; for (let k = 3; k < 3 + extra; k++) riser += Math.min(topHome, (k - 1) * zoneH);
    q.expressRiserLength = riser * (central ? 3 : 1);
    q.boosterExtraLift = extra ? Math.max(0, topHome - 2 * zoneH) : 0;
    q.loopBreaks = on && central ? drawn(T.loopBreaks, breaks(roofLevel, T.loopHeight)) : 0;
    q.loopBreakArea = q.loopBreaks ? above.reduce((a, f) => a + (f.z0 >= roofLevel / (q.loopBreaks + 1) - EPS ? f.area : 0), 0) : 0;
    if (extra) working.push(`Water: ${n2(zoneH)} m a zone ((${T.waterMax} − ${T.waterMin}) ÷ 9.81), ${n2(topHome)} m to the top homes = ${zones} zones, ${n2(extra)} more than the usual two; express risers ${n2(q.expressRiserLength)} m`);
    if (q.loopBreaks) working.push(`Water loop: ${n2(roofLevel)} m, no part of it over ${T.loopHeight} m: ${n2(q.loopBreaks)} break${q.loopBreaks > 1 ? 's' : ''}, serving ${n2(q.loopBreakArea)} m² of floor above`);
    const hoseDrop = (T.hoseMax - T.hoseMin) / G, zoneTall = (T.standpipeMax - T.hoseMin) / G;
    q.reducingValves = on && pump ? standpipeStairs * above.filter((f) => roofLevel - f.z0 > hoseDrop + EPS).length : 0;
    q.highFireZones = on && pump ? drawn(T.highFireZones, breaks(roofLevel, zoneTall)) : 0;
    q.fireExpressLength = 0; for (let k = 1; k <= q.highFireZones; k++) q.fireExpressLength += standpipeStairs * roofLevel * k / (q.highFireZones + 1);
    if (q.reducingValves) working.push(`Standpipe: floors more than ${n2(hoseDrop)} m below the roof take a pressure-reducing valve a stair: ${q.reducingValves}`);
    if (q.highFireZones) working.push(`High fire zones: ${n2(roofLevel)} m, no part of the standpipe over ${n2(zoneTall)} m ((${T.standpipeMax} − ${T.hoseMin}) ÷ 9.81): ${n2(q.highFireZones)}, on ${n2(q.fireExpressLength)} m of express riser`);

    const press = (z) => (z / 10) ** 0.2 - 2 ** 0.2, wind = (z) => Math.max(1, press(Math.max(z, 20)) / press(T.windFull));
    q.highFacadeArea = T.facade ? wallAt.reduce((a, w) => a + (w.z >= T.windFrom - EPS ? w.area * wind(w.z) : 0), 0) : 0;

    const H = roofLevel, big = H > T.tallFrom + EPS ? 1 : 0, say = (on2, text) => { if (on2) working.push(text); };
    const heightOf = (f) => f.height, mid = above.length ? above[Math.floor(above.length / 2)] : null;
    q.slenderness = mid ? H / Math.max(EPS, narrowSide(mid)) : 0;
    const steady = T.steady && S.aboveGrade === 'concrete' ? big : 0, geaAbove = above.reduce((a, f) => a + f.area, 0);
    const tankPart = tank > 0 || damper > 0 ? 0 : steady * (q.slenderness > T.slenderTank + EPS ? 1 : 0);
    q.steadyTankAuto = tankPart * geaAbove * T.tankShare;
    say(q.steadyTankAuto, `Steadying: ${n2(H)} m ÷ ${n2(mid ? narrowSide(mid) : 0)} m on its narrow side = ${n2(q.slenderness)}: a water tank of ${n2(geaAbove)} m² × ${T.tankShare} = ${n2(q.steadyTankAuto)} m³`);
    const sets = !T.steady || S.aboveGrade !== 'concrete' ? 0 : T.outriggers != null && T.outriggers !== '' ? +T.outriggers : 0;
    const arm = mid ? narrowSide(mid) / 3 : 0, face = 4 * arm * 2 * (mid ? heightOf(mid) : 0);
    q.outriggerSets = sets; q.outriggerConcrete = sets * face * T.outriggerThickness; q.outriggerForms = sets * face * 2;
    say(sets, `Outrigger walls (tie the core to the outside columns): ${n2(sets)} sets × 4 walls × ${n2(arm)} m × ${n2(mid ? 2 * heightOf(mid) : 0)} m × ${T.outriggerThickness} m = ${n2(q.outriggerConcrete)} m³`);
    const sys = !!T.systems && part3;
    q.secondWaterMains = sys && H >= T.secondWaterFrom - EPS ? 1 : 0;
    q.backupFirePumps = sys && pump ? drawn(T.backupPumps, H > T.backupPumpFrom + EPS ? 1 + q.highFireZones : 0) : 0;
    say(q.backupFirePumps, `Backup fire pumps: over ${T.backupPumpFrom} m the fire department can't pump to the top, so one for each pump: ${n2(q.backupFirePumps)}`);
    const more = sys ? drawn(T.upperRooms, breaks(H, T.sectionHeight)) : 0;
    q.upperElectricalRooms = more;
    q.upperCableLength = 0; for (let k = 1; k <= more; k++) q.upperCableLength += 2 * H * k / (more + 1);
    q.upperStairSections = more * stairs;
    q.lobbyDoors = sys && T.lobbyDoors !== false ? big * 2 * homeFloors : 0;
    say(more, `Sections of ${T.sectionHeight} m in ${n2(H)} m: ${n2(more)} electrical room${more > 1 ? 's' : ''} part way up on ${n2(q.upperCableLength)} m of cable, and ${n2(q.upperStairSections)} more stair sections with their own fans`);
    say(q.lobbyDoors, `Elevator lobbies closed off against the draft: 2 doors on each of ${homeFloors} floors of homes`);
    const site = !!T.site && part3;
    q.facadeTests = site ? big : 0;
    q.aircraftLights = site ? big * 4 * Math.ceil(H / 45 - 1e-9) : 0;
    q.craneExtraHeight = site ? Math.max(0, H - T.tallFrom) : 0;
    q.climbingScreenArea = site && S.aboveGrade === 'concrete' ? wallArea * ramp(storeys, T.screensFrom - 10, T.screensFrom + 10) : 0;

    const A = T.access || {}, topZ = roofEdges.reduce((m, e) => Math.max(m, e.z), 0), tops = roofEdges.filter((e) => e.z > topZ - 12 && e.drop > (A.anchorsFrom || 0));
    const sum = (es) => es.reduce((a, e) => a + e.length, 0), tooFar = sum(tops.filter((e) => e.drop > A.davitsTo + EPS)), reach = tops.reduce((m, e) => Math.max(m, e.drop), 0);
    const bmu = !site || !A.on ? 0 : T.bmu != null && T.bmu !== '' ? +T.bmu : tooFar > 0.1 * sum(tops) ? 1 : 0, cover = Math.min(1, bmu);
    let anchors = 0, bases = 0;
    if (A.on) for (const e of roofEdges) {
      const top = e.z > topZ - 12 && e.drop > A.anchorsFrom, own = top ? 1 - cover : 1;
      anchors += e.length * own * ramp(e.drop, A.anchorsFrom, 2 * A.anchorsFrom) / A.anchorSpacing;
      bases += e.length * own * ramp(e.drop, A.davitsFrom, 3 * A.davitsFrom) / A.davitSpacing;
    }
    anchors = Math.round(anchors); bases = Math.round(bases);
    q.roofAnchors = anchors; q.davitBases = bases;
    q.davitArms = Math.min(A.davitArms || 0, bases);
    q.facadeMachines = bmu; q.bmuTravel = bmu * reach; q.bmuTrack = bmu ? +T.bmuTrack || 0 : 0;
    say(anchors, `Roof edges and terraces: an anchor every ${A.anchorSpacing} m = ${n2(anchors)}, a davit base every ${A.davitSpacing} m = ${n2(bases)} (both come in evenly with the wall under the edge), ${n2(q.davitArms)} davit arms`);
    say(bmu, `BMU (building maintenance unit): ${n2(bmu)}, on ${q.bmuTrack ? `${n2(q.bmuTrack)} m of track` : 'a fixed mast, no track'}, reaching ${n2(reach)} m down${tooFar > 0.1 * sum(tops) ? `: davits can’t be used for a drop over ${A.davitsTo} m (CSA Z91)` : ', as entered'}`);

    const mean = (n) => { let s = 0; for (let i = 1; i <= n; i++) s += Math.max(0, i - 3); return n ? s * T.labourPerFloor / n : 0; };
    const points = T.labour && S.aboveGrade === 'concrete' && storeys > T.labourFromStoreys ? (mean(storeys) - mean(T.labourFromStoreys)) * 100 : 0;
    q.heightLabourPoints = points; q.heightLabour = points * above.reduce((a, f) => a + f.area, 0);
    if (points > 0) working.push(`Labour lost to hoisting and travel: 1% a floor over the third averages ${n2(mean(storeys) * 100)}% over ${storeys} storeys, less ${n2(mean(T.labourFromStoreys) * 100)}% at ${T.labourFromStoreys} already in the rates = ${n2(points)}%`);
    return { quantities: q, working };
  }

  function pumping({ p, above, below, aboveVolume }) {
    const T = p.tall || {}, area = above.reduce((a, f) => a + f.area, 0), on = !!T.pumping && p.structure.aboveGrade === 'concrete';
    if (!on) return { volume: 0, share: 0, working: [] };
    const at = (n) => Math.min(1, T.pumpedShare + T.pumpedPerStorey * n);
    const share = area > EPS ? above.reduce((a, f, i) => a + f.area * at(i + 1), 0) / area : 0, volume = below * T.pumpedShare + aboveVolume * share;
    return { volume, share, working: volume > EPS ? [`Pumped concrete: ${n2(T.pumpedShare * 100)}% of ${n2(below)} m³ below grade + ${n2(share * 100)}% of ${n2(aboveVolume)} m³ above (${n2(T.pumpedShare * 100)}% and ${n2(T.pumpedPerStorey * 100)} points more a storey, to all of it, averaged by floor area) = ${n2(volume)} m³`] : [] };
  }

  const ITEMS = [
    ['Holding it up and steady', { B1010hs: 'the columns and walls carry more floors', B1010pm: 'the crane can’t place it all', B1010or: 'where the structure’s own shape asks for them', B1010sd: 'slender towers sway in the wind', B1010td: 'slender towers sway in the wind', A10kr: 'the soil alone can’t carry it', B2010w: 'wind pressure rises with height' }],
    ['Moving people, water and power', { D10v: 'a longer trip in the same time', D20z: 'pressure limits at the taps', D20x: 'pressure limits in the loop', D40x: 'pressure limits at the hoses', D40y: 'pressure limits in the standpipe', D40b: 'past the fire department’s reach', G30w: 'the code asks for two mains', D50x: 'long low-voltage cables lose too much', D30s: 'one fan can’t hold a whole stair', C1020l: 'the draft up the shafts' }],
    ['Building and looking after it', { Z20h: 'waiting for and riding the hoist', Z20c: 'more mast, ties and climbs', Z20s: 'high winds at the open floors', B2010t: 'to prove the wall before it is ordered', E1099f: 'davits aren’t allowed for drops over 150 m', D50a9: 'aircraft' }],
  ];

  return { ITEMS, ramp, breaks, roofEdges, pricedSpeed, narrowSide, GRADES, HIGH, columnStress, gradeAt, column, structure, measure, pumping };
})();

if (typeof module !== 'undefined') module.exports = BFTall;
