// npm test: every check here, one after another
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
let bad = 0;
for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('.js') && x !== 'all.js')) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' });
  if (r.status) { bad++; console.error(`FAILED ${f}\n${r.stderr.split('\n').slice(0, 12).join('\n')}`); } else console.log(r.stdout.trim().split('\n').pop() || f);
}
if (bad) { console.error(`${bad} failed`); process.exit(1); }
console.log('All checks passed');
