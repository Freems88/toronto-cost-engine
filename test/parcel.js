const assert = require('assert');
const P = require('../src/parcel.js');
const BuiltForm = require('../src/geometry.js');

let n = 0;
const near = (a, b, msg, tol = 1e-3) => { n++; assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b}`); };
const ok = (c, msg) => { n++; assert.ok(c, msg); };
const rot = (pts, deg, dx = 0, dy = 0) => {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  return pts.map(([x, y]) => [x * c - y * s + dx, x * s + y * c + dy]);
};

near(P.signedArea([[0, 0], [10, 0], [10, 30], [0, 30]]), 300, 'ccw rectangle area +300');
near(P.signedArea([[0, 0], [0, 30], [10, 30], [10, 0]]), -300, 'cw rectangle area −300');
near(P.areaIn([[[0, 0], [10, 0], [10, 30], [0, 30]]], [{ x0: -5, x1: 4, y0: -5, y1: 50 }]), 120, 'clip to x ≤ 4');
near(P.projection(-79.4, 43.65).ky, 111105.4, 'metres per degree of latitude', 0.1);
near(P.projection(-79.4, 43.65).kx, 80676.2, 'metres per degree of longitude', 0.1);

const grid = { lon0: -79.7, lat0: 43.55, cell: 0.005, quantum: 1e-7 };
const dec = P.decodeTile({ i: 2, j: 3, p: [[42, 'COMMON', [[100, 200, 10, 0, 0, 10]], ['1 MAIN ST', 105, 205, 2]]] }, grid);
near(dec[0].rings[0][0][0], -79.69 + 100e-7, 'decoded lon', 1e-10);
near(dec[0].rings[0][2][1], 43.565 + 210e-7, 'decoded lat (200 + 0 + 10)', 1e-10);
ok(dec[0].address.label === '1 MAIN ST' && dec[0].address.count === 2, 'decoded address');
near(dec[0].address.lon, -79.69 + 105e-7, 'decoded address lon', 1e-10);

{
  const ring = rot([[0, 0], [10, 0], [10, 30], [0, 30]], 30, 500, 200);
  const pt = rot([[5, -1]], 30, 500, 200)[0];
  const f = P.fitLot([ring], { point: pt });
  near(f.rect.frontage, 10, 'rectangle: frontage');
  near(f.rect.depth, 30, 'rectangle: depth');
  near(f.rect.area, 300, 'rectangle: parcel area');
  near(f.rect.miss, 0, 'rectangle: missed');
  near(f.rect.over, 0, 'rectangle: overhung');
  ok(!f.rect.poor && f.best === 'rect', 'rectangle: good fit, rectangle chosen');
  const xs = f.rect.outline[0].map((p) => p[0]), ys = f.rect.outline[0].map((p) => p[1]);
  near(Math.min(...xs), 0, 'rectangle: outline from x = 0'); near(Math.max(...xs), 10, 'rectangle: outline to x = 10');
  near(Math.min(...ys), 0, 'rectangle: outline from y = 0'); near(Math.max(...ys), 30, 'rectangle: outline to y = 30');
  const g = P.fitLot([ring], { side: (f.side + 1) % 4 });
  near(g.rect.frontage, 30, 'rectangle, long side as street: frontage'); near(g.rect.depth, 10, 'rectangle, long side as street: depth');
  const lp = P.lotParams(f);
  ok(lp.site.frontage === 10 && lp.site.depth === 30 && lp.shape.type === 'rect', 'rectangle: engine inputs');
  const back = P.worldToLot(f, f.rect, ring[2]);
  near(back[0], 10, 'world → lot x'); near(back[1], 30, 'world → lot y');
  const there = P.lotToWorld(f, f.rect, [10, 30]);
  near(there[0], ring[2][0], 'lot → world x'); near(there[1], ring[2][1], 'lot → world y');
}

{
  const f = P.fitLot([[[0, 0], [10, 0], [10, 32], [0, 28]]], { point: [5, -1] });
  near(f.rect.frontage, 10, 'slanted rear: frontage');
  near(f.rect.depth, 30, 'slanted rear: depth (mean)');
  near(f.rect.miss, 5, 'slanted rear: missed 5 m²');
  near(f.rect.over, 5, 'slanted rear: overhung 5 m²');
  near(f.rect.missPct, 5 / 300, 'slanted rear: 1.7% missed');
  ok(!f.rect.poor, 'slanted rear: within 5%');
}
{
  const f = P.fitLot([[[0, 0], [10, 0], [11, 30], [1, 30]]], { point: [5, -1] });
  near(f.rect.frontage, 9.9944, 'parallelogram: frontage, square to the side lines', 1e-4);
  near(f.rect.depth, 30.0167, 'parallelogram: depth', 1e-4);
  near(f.rect.miss, 0.8324, 'parallelogram: missed 0.83 m²', 1e-3);
  near(f.rect.over, 0.8324, 'parallelogram: overhung 0.83 m²', 1e-3);
  ok(!f.rect.poor, 'parallelogram: within 5%');
}
{
  const f = P.fitLot([[[0, 0], [10, 0], [10, 40], [0, 20]]], { point: [5, -1] });
  near(f.rect.depth, 30, 'steep rear: depth');
  near(f.rect.miss, 25, 'steep rear: missed 25 m²');
  near(f.rect.over, 25, 'steep rear: overhung 25 m²');
  ok(f.rect.poor, 'steep rear: flagged as a poor fit (8.3%)');
}

{
  const u = P.union([[[[0, 0], [10, 0], [10, 30], [0, 30]]], [[[10, 0], [20, 0], [20, 30], [10, 30]]]]);
  ok(u.length === 1 && u[0].length === 4, 'two lots: one ring of 4 corners');
  near(P.signedArea(u[0]), 600, 'two lots: 600 m²');
  const f = P.fitLot(u, { point: [10, -1] });
  near(f.rect.frontage, 20, 'two lots: frontage 20'); near(f.rect.depth, 30, 'two lots: depth 30');
  near(f.rect.miss + f.rect.over, 0, 'two lots: exact');
}
{
  const u = P.union([[[[0, 0], [10, 0], [10, 30], [0, 30]]], [[[10, 0], [20, 0], [20, 15], [10, 15]]], [[[10, 15], [20, 15], [20, 30], [10, 30]]]]);
  ok(u.length === 1 && u[0].length === 4, 'T-junction: one ring of 4 corners');
  near(P.signedArea(u[0]), 600, 'T-junction: 600 m²');
}
{
  const u = P.union([[[[0, 0], [10, 0], [10, 30], [0, 30]]], [[[10.004, 0.003], [20, 0], [20, 30], [9.997, 30.002]]]]);
  ok(u.length === 1, 'near-shared corners: one ring');
  near(P.signedArea(u[0]), 600, 'near-shared corners: 600 m²', 0.3);
}
{
  const u = P.union([[[[0, 0], [10, 0], [10, 30], [0, 30]]], [[[10, 0], [20, 0], [20, 15], [10, 15]]]]);
  ok(u.length === 1 && u[0].length === 6, 'L: one ring of 6 corners');
  near(P.signedArea(u[0]), 450, 'L: 450 m²');
  const f = P.fitLot(u, { point: [10, -1] });
  ok(f.L && f.best === 'L', 'L: chosen over the rectangle');
  near(f.L.frontage, 20, 'L: frontage'); near(f.L.depth, 30, 'L: depth');
  ok(f.L.corner === 'rearRight', 'L: notch at the rear right');
  near(f.L.width, 10, 'L: notch width'); near(f.L.notchDepth, 15, 'L: notch depth');
  near(f.L.miss + f.L.over, 0, 'L: exact');
  const lp = P.lotParams(f);
  ok(lp.shape.type === 'L' && lp.shape.corner === 'rearRight' && lp.shape.width === 10 && lp.shape.depth === 15 && lp.site.frontage === 20,
    'L: engine inputs');
}
{
  const u = P.union([[[[0, 0], [10, 0], [10, 30], [0, 30]]], [[[15, 0], [25, 0], [25, 30], [15, 30]]]]);
  ok(u.length === 2, 'apart: two rings');
}

{
  const lot = [[0, 0], [10, 0], [10, 30], [0, 30]];
  const nb = [[[[-10, 0], [0, 0], [0, 30], [-10, 30]]], [[[10, 0], [20, 0], [20, 30], [10, 30]]], [[[0, 30], [10, 30], [10, 60], [0, 60]]]];
  const f = P.fitLot([lot], { neighbours: nb.map((r) => r) });
  const s = f.sides[f.side];
  ok(Math.abs(s.a[1]) < 1e-9 && Math.abs(s.b[1]) < 1e-9, 'street side: the front, the only side with no neighbour');
  near(f.rect.frontage, 10, 'street side: frontage 10');
  const g = P.fitLot([lot], { neighbours: nb.slice(1), point: [5, -2] });
  ok(Math.abs(g.sides[g.side].a[1]) < 1e-9 && Math.abs(g.sides[g.side].b[1]) < 1e-9, 'corner lot: the side nearest the address');
  const h = P.fitLot([lot], { neighbours: nb.slice(1) });
  near(h.sides[h.side].length, 10, 'corner lot, no address: the shorter open side');
}

{
  const lot = [[0, 0], [7, 0], [7, 32], [0, 32]];
  const nb = [[[[-7, 0], [0, 0], [0, 32], [-7, 32]]], [[[0, 32], [7, 32], [7, 64], [0, 64]]]];
  const rows = [-20, -10, 0, 10, 20, 30].flatMap((x) => [[x, -4], [x, -16]]);
  const L0 = P.streetLine(rows);
  near(L0.c[0], 5, 'street line: centre x'); near(L0.c[1], -10, 'street line: centre y');
  near(Math.abs(L0.u[0]), 1, 'street line: runs along x');
  const f = P.fitLot([lot], { point: [6, 16], neighbours: nb, streetPoints: rows });
  ok(f.sideReason === 'street', 'narrow corner lot: side chosen from the street');
  near(f.rect.frontage, 7, 'narrow corner lot: frontage 7'); near(f.rect.depth, 32, 'narrow corner lot: depth 32');
  const g = P.fitLot([lot], { point: [6, 16], neighbours: nb });
  ok(g.sideReason === 'shortest', 'narrow corner lot, no street: shortest open side');
  near(g.rect.frontage, 7, 'narrow corner lot, no street: frontage 7');
  ok(P.streetLine([[0, 0], [10, 0], [0, 10], [10, 10], [5, 5]]) === null, 'street line: none from a cluster');
}
{
  const D = {"ring":[[0,0],[8.92,-31.24],[2.23,-33.19],[-6.44,-2.44]],"point":[-1.23,-11.39],"touching":[[[-6.44,-2.44],[2.23,-33.19],[-4.05,-35.02],[-12.59,-4.78]],[[8.92,-31.24],[15.2,-53.2],[-22.51,-64.15],[-28.77,-42.26]]],"street":[[95.1,63.9],[86.6,63.6],[81.2,65],[73.3,59.6],[68,57.4],[60.2,55],[55.1,52.7],[46.5,50.3],[41.6,46.1],[33,44.7],[28.2,40.9],[22.1,41.5],[12.5,34.5],[86.6,27.3],[80.2,25.3],[-101.7,-2.2],[69.7,20.4],[60.8,9.3],[57.8,-4],[49.6,3.7],[43.7,3.8],[30.1,1.2],[-1.2,-11.4],[-5.8,-16.7],[-12.4,-12.1],[-16.5,-20.4],[-24.7,-17.1],[-33.8,-19.6],[-40.6,-22.3],[-51.4,-24.7],[-115.2,-48.1],[-122,-66.5],[-126.3,-59.1],[-132.4,-60.6]]};
  const f = P.fitLot([D.ring], { point: D.point, neighbours: D.touching.map((r) => [r]), streetPoints: D.street });
  ok(f.sideReason === 'street', '501 Davenport: side chosen from the street');
  ok(f.rect.frontage > 6.85 && f.rect.frontage < 7.0, `501 Davenport: frontage ~6.9 m (got ${f.rect.frontage.toFixed(2)})`);
  ok(f.rect.depth > 31.9 && f.rect.depth < 32.5, `501 Davenport: depth ~32 m (got ${f.rect.depth.toFixed(2)})`);
  ok(!f.rect.poor, '501 Davenport: a good fit');
}
{
  const D = {"ring":[[0,0],[-1.64,5.43],[1.71,5.59],[2,4.56],[8.35,5.32],[20.25,7.01],[22.53,-0.9]],"point":[10.67,1.58],"touching":[[[-6.28,9.96],[18.34,13.61],[20.25,7.01],[8.35,5.32],[2,4.56],[1.71,5.59],[-1.64,5.43],[0,0],[-3.53,0.14]]],"street":[[149.6,5.1],[146.6,1.7],[144.9,0.4],[129.9,2.7],[143.3,-35.3],[136.3,-35.7],[105.7,-36.5],[101,-36.7],[94.7,14.2],[92.6,20],[96.3,-32.6],[88,12.8],[86,18.5],[91.2,-32.3],[80.8,12.6],[78.8,18.5],[73.4,12.2],[72.2,17.7],[65.8,11.8],[65.2,17.9],[58,13],[58.1,19.1],[51.4,12.9],[51.1,18.9],[44.9,13.7],[44.3,19.3],[38.5,12.8],[37.3,18.1],[62.1,-39.5],[10.7,1.6],[26.9,-33.2],[26.5,-36.1],[6.2,14.2],[16.9,-37.5],[16.5,-41.3],[8.4,-36.8],[9,-42.5],[2.9,14.2],[1.1,-29.7],[2.2,-31.8],[-2.5,-31.6],[-6.1,-25.2],[-10.9,-32.3],[-10.1,-31.4],[-10.4,10.4],[-14.5,-28.8],[-16.7,11.7],[-17.5,-31.2],[-21.4,8.4],[-28,10.5],[-33.8,13.2],[-23.6,-26.1],[-25.2,-28.7],[-40.2,12.3],[-33.8,-25],[-36.1,-27.5],[-64.8,8.5],[-57.8,-29.8],[-61.4,-33.8],[-65.4,-36.8],[-74.8,15],[-80.3,12.4],[-72.8,-31.8],[-85,12.4],[-82.4,-24],[-90.2,12.9],[-89.1,18],[-83.5,-29.8],[-81,-31.6],[-94.2,14.1],[-94,18.9],[-101.4,15.3],[-99.1,19],[-91.6,-25.2],[-107.8,16.3],[-101.5,-28.2],[-114.1,16.3],[-118.3,16.3],[-105.7,-18.3],[-109.5,-18.4],[-122.7,16.5],[-113.1,-18.4],[-118.7,-25.1],[-130.1,14],[-131.7,17],[-133.8,19.5],[-119.4,-29.2],[-141.5,15.4],[-122.9,-26.1],[-125.5,-26.6],[-129.8,-20.5],[-133.8,-20.5],[-138.9,-20.7]]};
  const f = P.fitLot([D.ring], { point: D.point, neighbours: D.touching.map((r) => [r]), streetPoints: D.street });
  ok(f.sideReason === 'street', '1304 Dundas W: side chosen from the street');
  ok(f.rect.frontage > 22 && f.rect.frontage < 22.6, `1304 Dundas W: frontage along Dundas ~22.4 m (got ${f.rect.frontage.toFixed(2)})`);
  ok(f.rect.depth > 5.5 && f.rect.depth < 6.5, `1304 Dundas W: depth ~5.9 m (got ${f.rect.depth.toFixed(2)})`);
  ok(f.rect.poor, '1304 Dundas W: flagged as a rough fit');
}

{
  const outline = [[-0.5, 0], [9.5, 0], [10.5, 30], [0.5, 30]];
  const f = { rect: { outline: [outline] } };
  const r = BuiltForm.compute({ site: { frontage: 10, depth: 30, parcel: { outline: f.rect.outline[0], label: 'test lot' } } });
  const pc = r.site.parcel;
  near(pc.area, 300, 'engine: parcel area'); near(pc.lotArea, 300, 'engine: lot area');
  near(pc.miss, 7.5, 'engine: missed'); near(pc.over, 7.5, 'engine: overhung');
  ok(!pc.poor && !r.flags.some((x) => /Lot vs parcel/.test(x)), 'engine: no flag at 2.5%');
  ok(r.assumptions.some((x) => /parcel fabric/.test(x)), 'engine: assumption names the source');
  const r2 = BuiltForm.compute({ site: { frontage: 10, depth: 25, parcel: { outline: f.rect.outline[0] } } });
  near(r2.site.parcel.inside, 244.583, 'engine: inside after a depth edit', 0.01);
  ok(r2.site.parcel.poor && r2.flags.some((x) => /Lot vs parcel/.test(x)), 'engine: flagged after a depth edit');
  ok(BuiltForm.compute({}).site.parcel === null, 'engine: no parcel, null');
}
{
  const u = P.union([[[[0, 0], [10, 0], [10, 30], [0, 30]]], [[[10, 0], [20, 0], [20, 15], [10, 15]]]]);
  const f = P.fitLot(u, { point: [10, -1] });
  const lp = P.lotParams(f);
  const r = BuiltForm.compute({ ...lp, site: { ...lp.site, parcel: { outline: f.L.outline[0] } }, setbacks: { front: 0, rear: 0, left: 0, right: 0 }, floors: { basement: 1, commercial: 1, residential: 3 } });
  const pc = r.site.parcel;
  ok(pc.notch && pc.notch.x0 === 10 && pc.notch.y0 === 15 && pc.notch.x1 === 20 && pc.notch.y1 === 30, 'engine L: notch on the lot lines');
  near(pc.lotArea, 450, 'engine L: lot 600 − 150 = 450');
  near(pc.miss + pc.over, 0, 'engine L: exact');
  ok(!pc.poor, 'engine L: no fit flag');
  near(r.quantities.siteOpenArea, 0, 'engine L: the site works follow the L parcel (450 − 450)');
  ok(r.flags.some((x) => /L lot: the basement still takes the whole .*10.00 × 15.00 m notch/.test(x)), 'engine L: the basement over the notch flagged');
  const l1 = r.floors.find((x) => x.label === 'L1');
  near(l1.area, 450, 'engine L: ground floor plate 450 m²');
}

{
  const s = P.clipSeg([0, 0], [10, 0], { x0: 2, x1: 5, y0: -1, y1: 1 });
  ok(s && s.x0 === 2 && s.x1 === 5 && s.y0 === 0 && s.y1 === 0, 'clipSeg: horizontal line cut to x 2..5');
  const d = P.clipSeg([0, 0], [10, 10], { x0: 0, x1: 5, y0: 0, y1: 5 });
  near(d.x1, 5, 'clipSeg: diagonal ends at x 5'); near(d.y1, 5, 'clipSeg: diagonal ends at y 5');
  ok(P.clipSeg([20, 0], [30, 0], { x0: 0, x1: 5, y0: 0, y1: 5 }) === null, 'clipSeg: outside is null');
}
{
  const A = [[10, 0], [20, 0], [20, 30], [10, 30]];
  const B = [[-100, -80], [-100, -20], [100, -20], [100, -80]];
  const C = [[200, 0], [210, 0], [210, 10], [200, 10]];
  const r = BuiltForm.compute({ site: { frontage: 10, depth: 30, parcel: { outline: [[0, 0], [10, 0], [10, 30], [0, 30]], context: [A, B, C] } } });
  const cx = r.site.parcel.context;
  ok(cx.box.x0 === -40 && cx.box.x1 === 50 && cx.box.y0 === -40 && cx.box.y1 === 70, 'context: box 40 m beyond the lot lines');
  ok(cx.parcels.length === 2, 'context: two parcels reach the box');
  near(cx.parcels.reduce((a, q) => a + P.signedArea(q), 0), 2100, 'context: 300 + 1800 m² inside the box');
  ok(cx.edges.length === 5, 'context: 4 + 1 lines');
  near(cx.edges.reduce((a, e) => a + Math.hypot(e.x1 - e.x0, e.y1 - e.y0), 0), 80 + 90, 'context: line lengths 10+30+10+30 + 90');
  const r0 = BuiltForm.compute({ site: { frontage: 10, depth: 30, parcel: { outline: [[0, 0], [10, 0], [10, 30], [0, 30]] } } });
  near(r.quantities.boulevardArea, 57.5, 'context: boulevard measured, 10 × 5.75');
  ok(JSON.stringify({ ...r0.quantities, boulevardArea: 0 }) === JSON.stringify({ ...r.quantities, boulevardArea: 0 }), 'context: no other quantity moves');
  ok(r0.site.parcel.context === null, 'context: none given, null');
}

{
  const b = P.decodeBuildings({ i: 2, j: 3, b: [[123, [[100, 200, 10, 0, 0, 10]]]] }, grid);
  near(b[0].h, 12.3, 'building height 123 dm = 12.3 m');
  near(b[0].rings[0][0][0], -79.69 + 100e-7, 'building ring lon', 1e-10);
  near(b[0].rings[0][2][1], 43.565 + 210e-7, 'building ring lat', 1e-10);
}
{
  const sq = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const B = [
    { h: 9, rings: [sq(10, 20, 2, 28)] },
    { h: 6, rings: [sq(1, 9, 1, 25)] },
    { h: 12, rings: [sq(6, 16, 0, 10)] },
    { h: 20, rings: [sq(40, 60, 0, 10)] },
    { h: 15, rings: [sq(-30, -10, 0, 20), sq(-25, -15, 5, 15)] },
    { h: 8, rings: [sq(100, 110, 0, 10)] },
    { h: 0, rings: [sq(20, 25, 0, 5)] },
    { h: 11, rings: [sq(-10, 25, 0, 12)] },
    { h: 7, rings: [sq(9.9, 20, 0, 10)] },
  ];
  const r = BuiltForm.compute({ site: { frontage: 10, depth: 30, parcel: { outline: sq(0, 10, 0, 30), buildings: B } } });
  const cx = r.site.parcel.context;
  ok(cx.buildings.length === 7, 'buildings: seven blocks in the box');
  near(cx.buildings.reduce((a, b) => a + P.polyArea(b.rings), 0), 1120, 'buildings: 260 + 60 + 100 + 300 + 120 + 180 + 100 m²');
  ok(cx.onLot === 1, 'buildings: the one on the lot is left out');
  ok(cx.cut === 3, 'buildings: three cut back to the lot lines');
  near(cx.buildings.reduce((a, b) => a + P.areaIn(b.rings, [{ x0: 0, x1: 10, y0: 0, y1: 30 }]), 0), 0, 'buildings: none on the lot');
  const row = cx.buildings.filter((b) => b.h === 11).map((b) => Math.round(P.polyArea(b.rings))).sort((a, b) => a - b);
  ok(row.join() === '120,180', 'buildings: the row in two, 120 and 180 m²');
  const court = cx.buildings.find((b) => b.h === 15);
  ok(court.rings.length === 2 && P.signedArea(court.rings[1]) < 0, 'buildings: the courtyard kept as a hole (clockwise)');
  near(Math.max(...cx.buildings.find((b) => b.h === 20).rings[0].map((p) => p[0])), 50, 'buildings: cut at the box edge x = 50');
  ok(cx.parcels.length === 0 && cx.edges.length === 0, 'buildings only: no parcels');
}

{
  const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const lotR = { x0: 0, x1: 12, y0: 0, y1: 40 };
  const ex = P.existingOnLot([
    { h: 7.5, rings: [sq(2, 6, 10, 18)] },
    { h: 4.5, rings: [sq(1, 20, 11, 30), sq(5, 24, 7, 26).reverse()] },
    { h: 3.0, rings: [sq(10.8, 32, 14.8, 37)] },
  ], lotR);
  ok(ex.buildings.length === 3, 'three buildings touch the lot (the garage by its sliver)');
  near(ex.buildings[2].footprint, 6, 'garage: 1.2 × 5 inside the lot');
  near(ex.buildings[0].footprint, 96, 'house footprint 8 × 12');
  ok(ex.buildings[0].storeys === 2, 'house: 7.5 m average roof -> 2 storeys');
  near(ex.buildings[1].footprint, 96, 'bungalow 100 less the 4 m² courtyard');
  ok(ex.buildings[1].storeys === 1, 'bungalow: 4.5 m -> 1 storey');
  near(ex.area, 294, '192 + 96 + 6 = 294 m² to demolish');
  const row = P.existingOnLot([{ h: 7.5, rings: [sq(-8, 0, 4, 8)] }], lotR);
  near(row.buildings[0].footprint, 32, 'row block: the 4 m end on the lot, 32 m²');
  near(row.buildings[0].wholeFootprint, 96, 'row block whole footprint 12 × 8');
  near(row.area, 64, 'row block share: 32 × 2 = 64 m²');
  ok(P.existingOnLot([{ h: 2.0, rings: [sq(1, 1, 5, 5)] }], lotR).buildings[0].storeys === 1, 'a low shed is at least 1 storey');
  near(P.existingOnLot([], lotR).area, 0, 'nothing on the lot: 0');
}

{
  const SR = require('../data/regions/toronto-streets.js');
  const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const st = P.streetBands([sq(0, 0, 20, 20), sq(-40, -40, 60, -20), sq(40, 0, 60, 20)], null, SR);
  const streets = st.segments.filter((g) => g.kind === 'street');
  ok(streets.length === 4, 'sidewalks: four street edges (A bottom, A right, C left, C bottom)');
  ok(streets.every((g) => Math.abs(g.row - 20) < 1e-6 && g.pavement === 8.5 && Math.abs(g.boulevard - 5.75) < 1e-6), 'sidewalks: ROW 20, pavement 8.5, boulevard 5.75');
  ok(st.segments.filter((g) => g.kind === 'unread').length === 8, 'sidewalks: the other 8 edges unread (B top by its median)');
  ok(st.bands.length === 6, 'sidewalks: four bands and two corner fans');
  near(st.bands.reduce((a, r) => a + P.signedArea(r), 0), 571.344, 'sidewalks: 4 × 130 + 2 × 25.672 m²');
  near(st.kerbs.reduce((a, e) => a + Math.hypot(e.x1 - e.x0, e.y1 - e.y0), 0), 98.013, 'sidewalks: kerbs 80 + 2 × 9.006 m');
  const st2 = P.streetBands([[[0, 0], [30, 0], [30, 15], [15, 15], [15, 30], [0, 30]], sq(35, -10, 80, 33), sq(-10, 35, 33, 80)], null, SR);
  const has = (x0, y0, x1, y1) => st2.kerbs.some((e) => Math.hypot(e.x0 - x0, e.y0 - y0) + Math.hypot(e.x1 - x1, e.y1 - y1) < 1e-6);
  ok(has(30, 20.75, 20.75, 20.75) && has(20.75, 20.75, 20.75, 30), 'sidewalks: kerbs trimmed at the inside corner (20.75, 20.75)');
  ok(st2.segments.filter((g) => g.kind === 'lane').length === 2, 'sidewalks: the L right and top edges are 5 m lanes');
  const lane = P.streetBands([sq(0, 0, 20, 20), sq(0, 26, 20, 46)], null, SR);
  ok(lane.segments.filter((g) => g.kind === 'lane').length === 2 && lane.bands.length === 0, 'sidewalks: a 6 m gap is a lane, no band');
  ok(P.streetBands([sq(0, 0, 20, 20), sq(0, 20.4, 20, 40)], null, SR).segments.some((g) => g.kind === 'gap'), 'sidewalks: a 0.4 m gap is the fabric, no band');
}
{
  const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const site = { frontage: 10, depth: 30, parcel: { outline: sq(0, 0, 10, 30), context: [sq(-30, 0, 0, 30), sq(10, 0, 20, 30), sq(-30, -50, 20, -20), sq(-30, 36, 20, 66)] } };
  const r = BuiltForm.compute({ site });
  const S = r.site.parcel.context.streets;
  ok(S && S.front && Math.abs(S.front.row - 20) < 1e-6 && S.front.pavement === 8.5 && Math.abs(S.front.boulevard - 5.75) < 1e-6, 'engine sidewalks: front street 20 / 8.5 / 5.75');
  ok(S.segments.some((g) => g.kind === 'lane' && Math.abs(g.row - 6) < 1e-6), 'engine sidewalks: the 6 m lane behind');
  ok(S.status === 'placeholder', 'engine sidewalks: flagged draft');
  ok(r.site.parcel.street && Math.abs(r.site.parcel.street.width - 20) < 1e-6 && r.site.parcel.street.status === 'placeholder', 'street in front: 20 m, flagged an estimate');
  ok(BuiltForm.compute({ site: { ...site, parcel: { ...site.parcel, context: [sq(-30, 0, 0, 30), sq(10, 0, 20, 30)] } } }).site.parcel.street === null, 'nothing across: no street width');
  const r0 = BuiltForm.compute({ site: { frontage: 10, depth: 30 } });
  near(r.quantities.boulevardArea, 57.5, 'engine sidewalks: boulevard 10 × 5.75 = 57.5 m²');
  near(r0.quantities.boulevardArea, 30, 'no picked lot: boulevard 10 × 3.0 = 30 m²');
  ok(r.assumptions.some((t) => /Boulevard 5\.75 m deep, measured/.test(t)), 'engine sidewalks: the measured boulevard listed as an assumption');
  ok(JSON.stringify({ ...r0.quantities, boulevardArea: 0 }) === JSON.stringify({ ...r.quantities, boulevardArea: 0 }), 'engine sidewalks: nothing else moves');
  near(BuiltForm.compute({ site, siteWorks: { boulevardMeasured: false } }).quantities.boulevardArea, 30, 'boulevardMeasured off: 10 × 3.0');
  near(BuiltForm.compute({ site: { ...site, parcel: { ...site.parcel, context: [sq(-30, 0, 0, 30), sq(10, 0, 20, 30)] } } }).quantities.boulevardArea, 30, 'nothing across the street: 10 × 3.0');
}

console.log(`Parcel fit OK: ${n} checks`);
