// The README says the engine sends nothing. Two checks: no file of the engine reaches for the network or starts another program,
// and every worked building prices, prints and writes its submission with the network calls of Node set to fail the run.
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const OWN = /^(?:node:)?(?:fs|path)$|^\.{1,2}\//;
const REACHES = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|eval)\s*\(|new\s+(?:XMLHttpRequest|WebSocket|EventSource|Function|Image)\b|\bimport\s*\(|process\.binding/;
const wrong = (js) => [...[...js.matchAll(/\brequire\(\s*([^)]*)\)/g)].map((m) => m[1].trim()).filter((x) => !/^['"`][^'"`]+['"`]$/.test(x) || !OWN.test(x.slice(1, -1))), ...(js.match(REACHES) || [])];
let n = 0;
for (const f of ['price.js', ...walk('lib'), ...walk('src'), ...walk('data')].filter((x) => x.endsWith('.js'))) { assert.deepStrictEqual(wrong(fs.readFileSync(path.join(ROOT, f), 'utf8')), [], `${f} reaches outside`); n++; }
// the check itself finds what it is for
for (const js of ["require('https')", "require('node:net')", 'require(name)', "require('child_process')", 'fetch(url)', 'new WebSocket(u)', "import('x')"]) { assert.ok(wrong(js).length, js); n++; }
assert.deepStrictEqual(Object.keys(require('../package.json').dependencies || {}), []); n++;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-offline-')), guard = path.join(dir, 'guard.js');
fs.writeFileSync(guard, `const stop = (w) => () => { require('fs').writeSync(2, 'NETWORK CALL: ' + w); process.exit(99); };
require('net').Socket.prototype.connect = stop('net'); require('dgram').createSocket = stop('dgram');
for (const k of ['lookup', 'resolve', 'resolve4', 'resolve6']) require('dns')[k] = stop('dns');
for (const k of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) require('child_process')[k] = stop('child_process');
globalThis.fetch = stop('fetch');`);
const run = (...a) => spawnSync(process.execPath, ['-r', guard, ...a], { encoding: 'utf8' });
for (const js of ["fetch('http://127.0.0.1:9')", "require('http').get('http://127.0.0.1:9')", "require('net').connect(9)"]) { assert.strictEqual(run('-e', js).status, 99, `the guard stops ${js}`); n++; }
for (const f of fs.readdirSync(path.join(ROOT, 'examples')).filter((x) => x.endsWith('.json'))) {
  const mine = path.join(dir, f); fs.copyFileSync(path.join(ROOT, 'examples', f), mine);
  for (const a of [['--full'], ['--json'], ['--submit', '--agree']]) { const r = run(path.join(ROOT, 'price.js'), mine, ...a); assert.strictEqual(r.status, 0, `${f} ${a.join(' ')}: ${r.stderr}`); n++; }
}
for (const a of [['--find', 'stair'], ['--rates', 'brick']]) { assert.strictEqual(run(path.join(ROOT, 'price.js'), ...a).status, 0); n++; }
fs.rmSync(dir, { recursive: true });
console.log(`offline: ${n} checks passed`);
