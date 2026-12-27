
const OBC_OPENINGS = {
  id: 'obc-2024-3.2.3.1',
  status: 'list',
  source: 'Ontario Building Code (2024), Div. B, 3.2.3.1, Tables 3.2.3.1.-D and -E (sprinklered throughout)',
  tables: {
    D: {
      name: 'Table 3.2.3.1.-D (Groups A, B, C, D, F3)',
      ld: [0, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9],
      rows: [
        [10, [0, 16, 24, 42, 66, 100]],
        [15, [0, 16, 20, 34, 50, 74, 100]],
        [20, [0, 16, 20, 30, 42, 60, 100]],
        [25, [0, 16, 18, 26, 38, 52, 90, 100]],
        [30, [0, 14, 18, 24, 34, 46, 78, 100]],
        [40, [0, 14, 16, 22, 30, 40, 64, 96, 100]],
        [50, [0, 14, 16, 20, 28, 36, 56, 82, 100]],
        [60, [0, 14, 16, 20, 26, 32, 50, 72, 98, 100]],
        [80, [0, 14, 16, 18, 22, 28, 42, 58, 80, 100]],
        [100, [0, 14, 16, 18, 22, 26, 36, 50, 68, 88, 100]],
        [150, [0, 14, 14, 16, 20, 22, 30, 40, 52, 66, 82, 100]],
      ],
    },
    E: {
      name: 'Table 3.2.3.1.-E (Groups E, F1, F2)',
      ld: [0, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      rows: [
        [10, [0, 8, 12, 20, 34, 50, 96, 100]],
        [15, [0, 8, 10, 16, 26, 36, 68, 100]],
        [20, [0, 8, 10, 14, 22, 30, 54, 86, 100]],
        [25, [0, 8, 10, 14, 18, 26, 44, 70, 100]],
        [30, [0, 8, 8, 12, 18, 24, 40, 60, 88, 100]],
        [40, [0, 8, 8, 12, 16, 20, 32, 48, 68, 94, 100]],
        [50, [0, 8, 8, 10, 14, 18, 28, 40, 58, 76, 100]],
        [60, [0, 8, 8, 10, 12, 16, 24, 36, 50, 66, 86, 100]],
        [80, [0, 8, 8, 10, 12, 14, 20, 30, 40, 52, 66, 84, 100]],
        [100, [0, 8, 8, 8, 10, 12, 18, 26, 34, 44, 56, 70, 84, 100]],
        [150, [0, 8, 8, 8, 10, 12, 16, 20, 26, 32, 40, 50, 60, 72, 84, 98, 100]],
        [200, [0, 8, 8, 8, 8, 10, 14, 18, 22, 28, 34, 42, 50, 60, 68, 80, 92, 100]],
      ],
    },
  },
  tableOf: { retail: 'E' },
  constructionTable: {
    D: [[0.10, 60, true, true], [0.25, 60, false, true], [0.50, 45, false, true], [1, 45, false, false]],
    E: [[0.10, 120, true, true], [0.25, 120, false, true], [0.50, 60, false, true], [1, 60, false, false]],
  },
  ncCladdingUpTo: { value: 0.10, status: 'sme', source: 'Tested (S134) assembly assumed above 10%' },
};

OBC_OPENINGS.construction = (table, pct) => {
  if (pct >= 1 - 1e-9) return null;
  const rows = OBC_OPENINGS.constructionTable[table] || OBC_OPENINGS.constructionTable.D;
  const r = rows.find((x) => pct <= x[0] + 1e-9);
  return { frr: r[1], ncConstruction: r[2], ncCladding: r[3] && pct <= OBC_OPENINGS.ncCladdingUpTo.value + 1e-9 };
};

OBC_OPENINGS.allowed = (table, ld, area) => {
  const T = OBC_OPENINGS.tables[table] || OBC_OPENINGS.tables.D;
  let c = -1;
  T.ld.forEach((d, i) => { if (ld >= d - 1e-9) c = i; });
  const row = T.rows.find((r) => area <= r[0] + 1e-9) || T.rows[T.rows.length - 1];
  const pct = c < 0 ? 0 : c < row[1].length ? row[1][c] : 100;
  return { pct: pct / 100, ldCol: c < 0 ? 0 : T.ld[c], areaRow: row[0], table: T.name };
};

if (typeof module !== 'undefined') module.exports = OBC_OPENINGS;
