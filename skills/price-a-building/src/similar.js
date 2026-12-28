
const BFSimilar = (() => {
  const WEIGHT = { storeys: 1, homes: 0.5, structure: 0.5, housing: 0.3 };
  const ratio = (a, b) => Math.abs(Math.log(a / b));
  const distance = (a, b) => WEIGHT.storeys * ratio(a.storeys, b.storeys) + WEIGHT.homes * ratio(a.homes, b.homes)
    + (a.group.structure === b.group.structure ? 0 : WEIGHT.structure) + ((a.housing || '') === (b.housing || '') ? 0 : WEIGHT.housing);
  const nearest = (records, r, n = 4) => records.filter((x) => x.slug !== r.slug && !x.readsLow).map((x) => [distance(r, x), x])
    .sort((p, q) => p[0] - q[0] || p[1].name.localeCompare(q[1].name)).slice(0, n).map((p) => p[1].slug);
  return { WEIGHT, distance, nearest };
})();
if (typeof module !== 'undefined') module.exports = BFSimilar;
