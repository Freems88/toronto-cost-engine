
const GUIDELINES_TORONTO = (() => {
  const MID = 'Mid-Rise Building Design Guidelines (2025)', TALL = 'Tall Building Design Guidelines (2013)';
  const midNote = 'adopted by Planning and Housing Committee 2024-12-05 for evaluating applications, not by City Council; a 2026 update goes to Council in 2027';
  const r = (value, doc, section, text) => ({ value, status: 'list', doc, section, source: `${doc}, ${section}: ${text}` });
  return {
    id: 'toronto-guidelines-2026-12',
    lowRiseStoreys: 4,
    midRise: {
      name: MID, adopted: false, note: midNote,
      heightToStreet: r(1.0, MID, '3.1a', 'maximum height corresponds to the right-of-way width, 5 storeys (16.5 m) up to 14 storeys (45 m)'),
      maxHeight: r(45, MID, '3.1a', 'up to 14 storeys (45 m)'),
      deepLot: r(1.0, MID, '3.1c', 'additional height taller than the ROW width may be considered on deep lots, with increased setbacks / step-backs equal to or greater than the additional height'),
      streetwallMin: r(10.5, MID, '3.2.2d', 'streetwall at least 3 storeys (10.5 m)'),
      streetwallShare: r(0.8, MID, '3.2.2d', 'streetwall up to 80% of the adjacent right-of-way width'),
      streetwallMax: r(25.5, MID, '3.2.2d', 'streetwall up to a limit of 8 storeys (25.5 m)'),
      streetwallNarrow: r(20, MID, '3.2.2e', 'up to 6 storeys (20 m) may be appropriate along streets with a ROW under 27 m'),
      narrowStreet: r(27, MID, '3.2.2e', 'streets with a ROW width of less than 27 m'),
      frontStepback: r(3.0, MID, '3.2.2g', 'pedestrian perception step-back above the streetwall no less than 3.0 m'),
      rearSetback: r(7.5, MID, '3.3.1a', 'a minimum setback of 7.5 m from the rear property line to the building face'),
      rearStepback: r(2.5, MID, '3.3.1c', 'for heights over 20 m (6 storeys), a 2.5 m step-back along the rear, at the 7th storey'),
      rearStepbackFrom: r(7, MID, '3.3.1c', 'the 7th storey'),
      sideAbove: r(5.5, MID, '3.4, Figure 3.4.7', 'in main street contexts upper storeys above the streetwall provide a minimum 5.5 m setback from the side property lines'),
    },
    tall: {
      name: TALL, adopted: true, note: 'adopted by City Council, 2013',
      baseMin: r(10.5, TALL, '3.1.1b', 'base building at least 10.5 m'),
      baseShare: r(0.8, TALL, '3.1.1b', 'base building up to 80% of the adjacent right-of-way width'),
      baseStepped: r(1.0, TALL, '3.1.1b', 'additional base height with a step-back of at least 3 m, the total not over 100% of the right-of-way width'),
      baseStep: r(3.0, TALL, '3.1.1b', 'a step-back of at least 3 m for base height above 80% of the right-of-way'),
      baseMax: r(24, TALL, '3.1.1b', 'up to a limit of 24 m'),
      towerStepback: r(3.0, TALL, '3.2.2b', 'step back the tower, including balconies, 3 m or greater from the face of the base building along all street frontages'),
      towerFromLotLines: r(12.5, TALL, '3.2.3', 'set back towers 12.5 m or greater from the side and rear property lines or centre line of an abutting lane'),
      towerPlate: r(750, TALL, '3.2.1', 'limit the tower floor plate to 750 square metres'),
    },
  };
})();

if (typeof module !== 'undefined') module.exports = GUIDELINES_TORONTO;
