
const SUITE_TYPES = {
  suiteTypes: [
    { id: 'studio', name: 'Studio',          area: 38, mix: 0.10, partitionLength: 14,
      rooms: { bedroom: 0, den: 0, closet: 1, fullBath: 1, powder: 0, kitchen: 1, laundry: 1 } },
    { id: '1b',     name: '1 bedroom',       area: 52, mix: 0.40, partitionLength: 19,
      rooms: { bedroom: 1, den: 0, closet: 2, fullBath: 1, powder: 0, kitchen: 1, laundry: 1 } },
    { id: '1bd',    name: '1 bedroom + den', area: 60, mix: 0.15, partitionLength: 21,
      rooms: { bedroom: 1, den: 1, closet: 2, fullBath: 1, powder: 0, kitchen: 1, laundry: 1 } },
    { id: '2b',     name: '2 bedroom',       area: 75, mix: 0.25, partitionLength: 26,
      rooms: { bedroom: 2, den: 0, closet: 3, fullBath: 2, powder: 0, kitchen: 1, laundry: 1 } },
    { id: '3b',     name: '3 bedroom',       area: 95, mix: 0.10, partitionLength: 31,
      rooms: { bedroom: 3, den: 0, closet: 4, fullBath: 2, powder: 0, kitchen: 1, laundry: 1 } },
  ],
  doorRooms: ['bedroom', 'closet', 'fullBath', 'powder', 'laundry'],
  suiteEntryDoors: 1,
  wetRoomFloorArea: { fullBath: 4.5, powder: 2.5, laundry: 1.5 },
  kitchenFloorArea: 6,
  wallTile: { tubSurround: 6.4, vanityWall: 3.6, throughout: { fullBath: 20, powder: 14 } },
  wetRoomFixtures: {
    fullBath: ['wc', 'lavatory', 'tubOrShower'],
    powder:   ['wc', 'lavatory'],
    kitchen:  ['kitchenSink', 'dishwasherConnection'],
    kitchenette: ['kitchenSink'],
    laundry:  ['washerBox'],
  },
};

if (typeof module !== 'undefined') module.exports = SUITE_TYPES;
