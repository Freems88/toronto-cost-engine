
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

  function measure({ p, above, roofLevel, topHome, storeys, wallAt, columns, tall, coreWall, shearWall, elevators, central, booster, standpipeStairs, pump, part3 }) {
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
    const speed = elevators > 0 ? (T.elevatorSpeeds.find((v) => v * T.elevatorTime >= rise - EPS) || T.elevatorSpeeds[T.elevatorSpeeds.length - 1]) : 0;
    q.elevatorSpeed = speed;
    q.elevatorExtraSpeed = T.elevators ? elevators * Math.max(0, speed - T.elevatorBaseSpeed) : 0;
    if (q.elevatorExtraSpeed > EPS) working.push(`Elevators: ${n2(rise)} m in ${T.elevatorTime} s needs ${n2(speed)} m/s; ${elevators} × (${n2(speed)} − ${n2(T.elevatorBaseSpeed)}) = ${n2(q.elevatorExtraSpeed)} m/s over the usual`);

    const on = !!T.mechanical && part3 && topHome > 0, zoneH = (T.waterMax - T.waterMin) / G, zones = topHome > 0 ? Math.ceil(topHome / zoneH - 1e-9) : 0;
    const extra = on && booster ? Math.max(0, zones - 2) : 0;
    q.waterZones = zones; q.extraWaterZones = extra;
    let riser = 0; for (let k = 3; k < 3 + extra; k++) riser += (k - 1) * zoneH;
    q.expressRiserLength = riser * (central ? 3 : 1);
    q.boosterExtraLift = extra ? Math.max(0, topHome - 2 * zoneH) : 0;
    q.loopBreaks = on && central ? Math.max(0, Math.ceil(roofLevel / T.loopHeight - 1e-9) - 1) : 0;
    if (extra) working.push(`Water: ${n2(zoneH)} m a zone ((${T.waterMax} − ${T.waterMin}) ÷ 9.81), ${n2(topHome)} m to the top homes = ${zones} zones, ${extra} more than the usual two; express risers ${n2(q.expressRiserLength)} m`);
    if (q.loopBreaks) working.push(`Water loop: ${n2(roofLevel)} m, broken every ${T.loopHeight} m: ${q.loopBreaks}`);
    const hoseDrop = (T.hoseMax - T.hoseMin) / G, zoneTall = (T.standpipeMax - T.hoseMin) / G;
    q.reducingValves = on && pump ? standpipeStairs * above.filter((f) => roofLevel - f.z0 > hoseDrop + EPS).length : 0;
    q.highFireZones = on && pump ? Math.max(0, Math.ceil(roofLevel / zoneTall - 1e-9) - 1) : 0;
    if (q.reducingValves) working.push(`Standpipe: floors more than ${n2(hoseDrop)} m below the roof take a pressure-reducing valve a stair: ${q.reducingValves}`);

    q.highFacadeArea = T.facade ? wallAt.reduce((a, w) => a + (w.z >= T.windFrom - EPS ? w.area : 0), 0) : 0;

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

  return { GRADES, HIGH, columnStress, gradeAt, column, structure, measure, pumping };
})();

if (typeof module !== 'undefined') module.exports = BFTall;
