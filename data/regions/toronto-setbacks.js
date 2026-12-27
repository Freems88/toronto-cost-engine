
const SETBACKS_TORONTO = {
  id: 'toronto-2026-draft',
  types: {
    mainStreet: {
      name: 'main-street mid-rise',
      front: { value: 1.5, status: 'placeholder', source: 'Never 0 (widens the sidewalk zone); By-law 569-2013 CR zones allow 0' },
      rear: { value: 7.5, status: 'placeholder', source: 'By-law 569-2013 CR zones, rear yard where the lot abuts a residential zone; Mid-Rise Building Performance Standards' },
      side: { value: 0, status: 'placeholder', source: 'By-law 569-2013 CR zones: built to the side lot lines (party walls)' },
    },
    tower: {
      name: 'tall building on a podium',
      front: { value: 3, status: 'placeholder', source: 'Never 0 (a wider pedestrian clearway)' },
      rear: { value: 7.5, status: 'placeholder', source: 'By-law 569-2013, rear yard where the lot abuts a residential zone' },
      side: { value: 0, status: 'placeholder', source: 'Podium built to the side lot lines (Tall Building Design Guidelines, 2013)' },
    },
    freestanding: {
      name: 'freestanding apartment or walk-up',
      front: { value: 6, status: 'placeholder', source: 'By-law 569-2013 RM / RA zones, front yard (often the average of the neighbours instead)' },
      rear: { value: 7.5, status: 'placeholder', source: 'By-law 569-2013 RM / RA zones, rear yard' },
      side: { value: 1.5, status: 'placeholder', source: 'By-law 569-2013 RM zones, side yard for an apartment building' },
    },
    gardenSuite: {
      name: 'garden unit', suite: true,
      front: { value: 0, status: 'placeholder', source: 'No front yard: a garden unit stands in the rear yard; its distance to the main building is the separation rule' },
      rear: { value: 1.5, status: 'placeholder', source: 'By-law 569-2013, 150.7 (garden units): rear lot line, about 1.5 m (from memory, to confirm)' },
      side: { value: 1.5, status: 'placeholder', source: 'By-law 569-2013, 150.7 (garden units): side lot lines, about 1.5 m, less where the wall has no openings (from memory, to confirm)' },
    },
    lanewaySuite: {
      name: 'laneway unit', suite: true,
      front: { value: 0, status: 'placeholder', source: 'No front yard: a laneway unit stands at the lane; its distance to the main building is the separation rule' },
      rear: { value: 1.5, status: 'placeholder', source: 'By-law 569-2013, 150.8 (laneway units): from the lane, about 1.5 m (from memory, to confirm)' },
      side: { value: 0.6, status: 'placeholder', source: 'By-law 569-2013, 150.8 (laneway units): side lot lines, about 0.6 m, more where the wall has openings (from memory, to confirm)' },
    },
  },
  towerFromLotLines: { value: 12.5, status: 'placeholder', source: 'Tall Building Design Guidelines (2013): tower 12.5 m from side and rear lot lines' },
};

SETBACKS_TORONTO.of = (type) => {
  const t = SETBACKS_TORONTO.types[type];
  return { front: t.front.value, rear: t.rear.value, left: t.side.value, right: t.side.value };
};

if (typeof module !== 'undefined') module.exports = SETBACKS_TORONTO;
