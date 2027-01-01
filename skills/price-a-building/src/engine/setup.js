
const BFSetup = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2, systemOf } = inNode ? require('./common.js') : BFCommon;

  function resolve(p, checked, warnings) {
    const concreteFrame = p.structure.aboveGrade === 'concrete';
    const shareIn = p.structure.shearDemisingShare;
    p.structure = { ...p.structure, partyWalls: p.structure.partyWalls || null,
      partyWallsAs: p.structure.partyWalls || (concreteFrame ? 'concrete' : 'block'),
      coreWalls: p.structure.coreWalls || null,
      coreWallsAs: p.structure.coreWalls || (concreteFrame || p.structure.aboveGrade === 'massTimber' ? 'concrete' : 'block'),
      shearDemisingShare: shareIn === '' || shareIn == null ? null : shareIn,
      shearDemisingShareAs: Math.min(1, Math.max(0, shareIn === '' || shareIn == null ? (concreteFrame ? 0.6 : 0) : +shareIn || 0)),
      aboveColumnShare: p.structure.aboveColumnShare === '' || p.structure.aboveColumnShare == null ? null : p.structure.aboveColumnShare,
      parapets: p.structure.parapets || null,
      parapetsAs: p.structure.parapets || (concreteFrame ? 'concrete' : 'framed') };
    p.partitions = { ...p.partitions, serviceWalls: p.partitions.serviceWalls || null, serviceWallsAs: p.partitions.serviceWalls || (concreteFrame ? 'block' : 'drywall') };
    p.structure.aboveColumnShareAs = p.structure.aboveColumnShare != null ? +p.structure.aboveColumnShare
      : concreteFrame ? Math.max(0, 1 - p.structure.columnsPerWall * p.structure.shearDemisingShareAs) : 1;
    const sys = systemOf(p.structure), depth = p.structure.floorDepth || {};
    p.structure.floorAs = sys.floor;
    p.structure.familyAs = sys.family;
    p.structure.bearingAs = sys.bearing;
    p.structure.bearingDemisingShareAs = sys.bearing ? 1 - p.structure.shearDemisingShareAs : 0;
    p.structure.floorDepthAs = depth[p.structure.aboveGrade] ?? null;
    if (p.structure.aboveGrade === 'icf') p.wall = { ...p.wall, backup: 'icf' };
    p.roof = { ...p.roof, covering: p.roof.covering === 'shingle' ? 'shingle' : 'metal' };
    let fixedOut = null;
    const FB = p.building || {};
    if (FB.width > 0 && FB.depth > 0) {
      const S0 = { ...p.setbacks }, F = p.site.frontage, Dp = p.site.depth, W = FB.width, Db = FB.depth;
      const keep = FB.side === 'right' ? 'right' : 'left', far = keep === 'right' ? 'left' : 'right';
      let k = S0[keep], o = F - k - W;
      if (o < 0) { k = Math.max(0, F - W); o = Math.max(0, F - k - W); }
      let fr = S0.front, re = Dp - fr - Db;
      if (re < 0) { fr = Math.max(0, Dp - Db); re = Math.max(0, Dp - fr - Db); }
      p.setbacks = { ...S0, [keep]: k, [far]: o, front: fr, rear: re };
      const need = { frontage: W + S0.left + S0.right, depth: Db + S0.front + S0.rear };
      const fits = F >= need.frontage - EPS && Dp >= need.depth - EPS, cut = F < W - EPS || Dp < Db - EPS;
      fixedOut = { width: W, depth: Db, side: keep, minimum: S0, setbacks: { ...p.setbacks }, need, fits, cut };
      if (!fits) warnings.push(`Fixed design ${n2(W)} × ${n2(Db)} m: the ${n2(F)} × ${n2(Dp)} m lot is under the ${n2(need.frontage)} × ${n2(need.depth)} m it needs ` +
        `with the yards entered (front ${n2(S0.front)}, rear ${n2(S0.rear)}, sides ${n2(S0.left)} / ${n2(S0.right)} m). ` +
        (cut ? 'The lot is smaller than the building itself: the building is cut to the lot, so it is no longer as designed.'
          : `Yards cut to fit: front ${n2(fr)}, rear ${n2(re)}, left ${n2(p.setbacks.left)}, right ${n2(p.setbacks.right)} m.`));
    }
    const SIDES = ['front', 'rear', 'left', 'right'];
    if ((p.stepbacks || []).some((e) => SIDES.some((k) => e[k] < 0))) {
      p.stepbacks = p.stepbacks.map((e, i) => {
        const out = { ...e };
        for (const k of SIDES) {
          const yard = Math.max(0, +p.setbacks[k] || 0);
          if (!(e[k] != null && -e[k] > yard + EPS)) continue;
          out[k] = yard ? -yard : 0;
          const issue = { path: `stepbacks.${i}.${k}`, label: `Stepback from storey ${e.fromStorey}, ${k}`, entered: e[k], used: out[k], kind: 'pastLotLine',
            message: `Stepback from storey ${e.fromStorey}, ${k}: ${n2(e[k])} m would run past the lot line (the ${k} setback is ${n2(yard)} m). Cut back to ${n2(out[k])} m.` };
          checked.issues.push(issue);
          warnings.push(issue.message);
        }
        return out;
      });
    }
    const shareOf = (side) => { const v = (p.partyShare || {})[side]; return v == null || !(v >= 0) ? 1 : Math.min(1, v); };
    return { fixedOut, shareOf };
  }

  return { resolve };
})();

if (typeof module !== 'undefined') module.exports = BFSetup;
