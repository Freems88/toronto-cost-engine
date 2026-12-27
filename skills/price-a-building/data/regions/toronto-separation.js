
const SEPARATION_TORONTO = {
  suite: {
    lowHeight: 4.0,
    low: { value: 4.0, status: 'list', source: 'By-law 569-2013, 150.7.60.30(1) (By-law 849-2025) and 150.8.60.30(1) (By-law 847-2025): unit at most 4.0 m tall' },
    tall: { value: 7.5, status: 'list', source: 'By-law 569-2013, 150.7.60.30(1) and 150.8.60.30(1): unit taller than 4.0 m' },
    eastEndGarden: { value: 5.0, status: 'list', source: 'By-law 569-2013, 150.7.60.30(1): garden unit over 4.0 m in the east-end area (Coxwell, Massey Creek, Don River, Sunrise, Victoria Park, the lake)' },
  },
  principal: {
    rule: 'halfCombinedHeight', status: 'placeholder',
    source: 'No as-of-right figure for two principal buildings on one residential lot (By-law 569-2013, Chapter 10.5): rezoning, the figure comes from the site-specific by-law. Default: half the combined height, as many site exceptions use',
  },
};

if (typeof module !== 'undefined') module.exports = SEPARATION_TORONTO;
