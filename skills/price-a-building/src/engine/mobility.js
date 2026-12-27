
const BFMobility = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { EPS, n2 } = inNode ? require('./common.js') : BFCommon;

  function count({ p, suites, areasByUse, TH }) {
    const Mo = p.mobility || {}, BR = (Mo.bikeRates || {})[Mo.bikeZone] || {};
    const up = (v) => Math.ceil(v - 1e-9);
    const netUse = (u) => (areasByUse[u] ? areasByUse[u].net : 0);
    const nonResArea = netUse('retail') + netUse('office');
    const nonResCounts = nonResArea > (Mo.nonResExemptArea ?? 2000) + EPS;
    const bikesOn = Mo.bikeRequired !== false;
    const mob = {
      stalls: TH && areasByUse.parking ? suites.count * ((TH.garage && TH.garage.spaces) || 1)
        : areasByUse.parking && p.parking.areaPerStall ? Math.floor(areasByUse.parking.gross / p.parking.areaPerStall + 1e-9) : 0,
      resLong: bikesOn ? up((BR.unitLong || 0) * suites.count) : 0, resShort: bikesOn ? up((BR.unitShort || 0) * suites.count) : 0,
      nrLong: bikesOn && nonResCounts ? up((BR.retailLong || 0) * netUse('retail') / 100) + up((BR.officeLong || 0) * netUse('office') / 100) : 0,
      nrShort: bikesOn && nonResCounts ? up((BR.retailShort || 0) * netUse('retail') / 100) + up((BR.officeShort || 0) * netUse('office') / 100) : 0,
    };
    mob.bikeLong = mob.resLong + mob.nrLong; mob.bikeShort = mob.resShort + mob.nrShort;
    mob.ev = suites.count > 0 ? Math.max(0, mob.stalls - (Mo.visitorStalls || 0)) * (Mo.evResidentialShare ?? 1) : 0;
    mob.forSale = TH ? 0 : Math.max(0, mob.stalls - (Mo.visitorStalls || 0));
    mob.eBike = mob.resLong > 0 ? Math.max(1, up((Mo.eBikeShare ?? 0.15) * mob.resLong)) : 0;
    mob.working = [
      ...(bikesOn ? [] : ['Bicycle parking not required (mobility.bikeRequired off): no spaces counted']),
      `Bicycle Zone ${Mo.bikeZone}: residential ⌈${BR.unitLong} × ${suites.count} units⌉ = ${mob.resLong} long-term, ⌈${BR.unitShort} × ${suites.count}⌉ = ${mob.resShort} short-term (By-law 569-2013, 230.5.10.1(5))`,
      nonResCounts ? `Retail ${n2(netUse('retail'))} m² and office ${n2(netUse('office'))} m² (net): ${mob.nrLong} long-term, ${mob.nrShort} short-term (Table 230.5.10.1(1))`
        : `Retail and office ${n2(nonResArea)} m² (net) is 2,000 m² or less: no bicycle spaces required for them (230.5.10.1(3))`,
      `EV-ready stalls = (${mob.stalls} stalls − ${Mo.visitorStalls || 0} visitor) × ${Mo.evResidentialShare ?? 1} = ${Math.round(mob.ev * 100) / 100} (By-law 569-2013, 200.5.1.10(14)(A): an energized Level 2 outlet at every residential space)`,
      ...(mob.stalls ? [TH ? `Stalls sold or let on their own: none (each townhouse's garage belongs to the unit)` : `Stalls sold or let on their own = ${mob.stalls} stalls − ${Mo.visitorStalls || 0} visitor = ${mob.forSale}`] : []),
      `E-bike outlets = max(1, ⌈${Mo.eBikeShare ?? 0.15} × ${mob.resLong} long-term spaces⌉) = ${mob.eBike} (TGS v4 AQ 2.4, voluntary since June 2026)`,
    ];
    return mob;
  }

  return { count };
})();

if (typeof module !== 'undefined') module.exports = BFMobility;
