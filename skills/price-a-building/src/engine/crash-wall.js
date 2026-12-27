
const BFCrashWall = (() => {
  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const { ringOf, ringCcw } = inNode ? require('../plan.js') : BFPlan;
  const { EPS } = inNode ? require('./common.js') : BFCommon;

  const PROUD = 0.06;

  function draw(p, stack) {
    const W = p.crashWall || {}, H = +W.height || 0, t = +W.thickness || 0, g = stack.find((f) => f.type !== 'basement');
    if (!(+W.length > EPS && H > EPS && t > EPS) || !g) return null;
    const given = W.top != null && W.top !== '', base = stack.filter((f) => f.type === 'basement').reduce((a, f) => a + f.height, 0);
    const z1 = Math.min(H, given ? +W.top : H - base), z0 = z1 - H;
    const side = W.side === 'left' || W.side === 'right' ? W.side : 'rear';
    const ring = ringCcw(ringOf(g)), n = ring.length, len = (i) => Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1]);
    const out = ([x, y]) => (side === 'rear' ? y : side === 'left' ? -x : x);
    let e = 0;
    const far = (i) => (out(ring[i]) + out(ring[(i + 1) % n])) / 2;
    for (let i = 1; i < n; i++) if (far(i) > far(e) + EPS) e = i;
    const starts = [0]; for (let k = 0; k < n; k++) starts.push(starts[k] + len((e + k) % n));
    const round = starts[n], L = Math.min(+W.length, round), extra = L - starts[1];
    const turn = extra <= 0 ? extra / 2 : W.turn != null && W.turn !== '' ? Math.min(+W.turn, extra) : extra / 2;
    const from = side === 'right' ? -turn : -(extra - turn), to = from + L;
    const at = (d) => { const m = ((d % round) + round) % round; let k = 0; while (k < n - 1 && m >= starts[k + 1] - 1e-9) k++;
      const i = (e + k) % n, a = ring[i], b = ring[(i + 1) % n], f = (m - starts[k]) / (len(i) || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    const corners = [];
    for (let turnNo = -1; turnNo <= 1; turnNo++) for (let k = 0; k < n; k++) { const d = starts[k] + turnNo * round; if (d > from + 1e-6 && d < to - 1e-6) corners.push(d); }
    const path = [from, ...corners.sort((a, b) => a - b), to].map(at);
    const moved = (d) => path.map((q, i) => {
      const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const u = i ? dir(path[i - 1], q) : dir(q, path[1]), v = i < path.length - 1 ? dir(q, path[i + 1]) : u;
      const N = [u[1] + v[1], -u[0] - v[0]], k = d * 2 / (N[0] ** 2 + N[1] ** 2);
      return [q[0] + N[0] * k, q[1] + N[1] * k];
    });
    const A = moved(PROUD), B = moved(PROUD - t), quads = [], up = (a, b) => quads.push([[...a, z0], [...b, z0], [...b, z1], [...a, z1]]);
    for (let i = 0; i + 1 < path.length; i++) {
      up(A[i], A[i + 1]); up(B[i], B[i + 1]);
      quads.push([[...A[i], z1], [...A[i + 1], z1], [...B[i + 1], z1], [...B[i], z1]]);
    }
    for (const i of [0, path.length - 1]) up(A[i], B[i]);
    return { side, z0, z1, thickness: t, length: L, path, quads };
  }

  return { draw, PROUD };
})();

if (typeof module !== 'undefined') module.exports = BFCrashWall;
