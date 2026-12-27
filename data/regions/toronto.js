// Toronto: the rates, the trade packages and the city's own rules, kept together so another region can take their place.
const setbacks = require('./toronto-setbacks.js');
module.exports = {
  id: 'toronto', name: 'Toronto', currency: 'CAD',
  rateSet: require('../rates/toronto-2026-draft.js'), template: require('../packages/toronto-draft.js'),
  params: { ...{"rules":{"maxTowerPlate":750},"amenity":{"outdoorPerSuite":2,"outdoorMin":40},"mobility":{"bikeZone":1}}, bylaw: { setbacks } },
};
