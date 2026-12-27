
const STREETS_TORONTO = {
  gap: { value: 1.0, status: 'placeholder', source: 'DRAFT ⚑: a gap between parcels narrower than this is the parcel fabric, not a street' },
  lane: { value: 10.0, status: 'placeholder', source: 'DRAFT ⚑: up to this width a public lane, paved wall to wall (Toronto lanes are mostly 3 to 6 m)' },
  maxStreet: { value: 45.0, status: 'placeholder', source: 'DRAFT ⚑: wider than this (or no parcel across within reach) is not read as a street: a park, rail corridor, reserve or the edge of the context. 45 m is the widest ROW on Official Plan Map 3' },
  pavement: [
    { upTo: 16.5, value: 7.3, status: 'placeholder', source: 'DRAFT ⚑: narrow old local street (15 m / 50 ft ROW): two lanes, no parking, about 3.9 m boulevards' },
    { upTo: 21.0, value: 8.5, status: 'placeholder', source: 'DRAFT ⚑: local residential street (18.5 to 20 m ROW), 8.5 m pavement as in Toronto local road standards: about 5 to 5.8 m boulevards' },
    { upTo: 24.5, value: 11.0, status: 'placeholder', source: 'DRAFT ⚑: collector (23 m ROW): about 6 m boulevards' },
    { upTo: 28.5, value: 14.0, status: 'placeholder', source: 'DRAFT ⚑: minor arterial (27 m ROW): four lanes, about 6.5 m boulevards' },
    { upTo: 33.0, value: 16.5, status: 'placeholder', source: 'DRAFT ⚑: arterial (30 m ROW): about 6.75 m boulevards' },
    { upTo: 45.0, value: 20.0, status: 'placeholder', source: 'DRAFT ⚑: major arterial (36 m ROW): about 8 m boulevards' },
  ],
};

if (typeof module !== 'undefined') module.exports = STREETS_TORONTO;
