// Checks a building file before it is priced. The engine fills anything it isn't told with a default, so a misspelt input would
// otherwise be priced as if it had never been written. Here it stops the run, with the closest name.
//   check(params, schema) -> { errors, warnings, defaults }
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

function distance(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase();
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const closest = (name, names) => names.map((n) => [distance(name, n), n]).sort((a, b) => a[0] - b[0]).filter(([d, n]) => d <= Math.max(2, Math.ceil(n.length / 3))).map((x) => x[1])[0];

// what every building has to say for itself, and what is worth saying (its default is printed when it isn't)
const MUST = ['site.frontage', 'site.depth', 'setbacks.front', 'setbacks.rear', 'setbacks.left', 'setbacks.right', 'sides.left', 'sides.right', 'floors.basement', 'floors.commercial', 'floors.residential', 'structure.aboveGrade'];
const WORTH = ['heights.residential', 'heights.commercial', 'heights.basement', 'suites.suiteTypes', 'useMix', 'core.stairs', 'core.elevators', 'core.stairArea', 'egress.regime', 'allowances.circulation', 'glazing.street', 'glazing.rear', 'glazing.side',
  'glazing.system', 'wall.cladding', 'wall.backup', 'bays.street', 'balconies', 'sprinklers.system', 'demolition.area'];
const at = (o, p) => p.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);

function check(params, S) {
  const errors = [], warnings = [];
  if (!isObj(params)) return { errors: ['The building needs a "params" object with its inputs.'], warnings, defaults: [] };
  const paths = Object.keys(S.inputs), groups = new Set(Object.keys(S.groups)), hidden = (p) => (S.inputs[p] || {}).hidden;
  const value = (p, v, o) => {
    if (v === null) return;
    if (o.options) { if (!o.options.includes(v)) { const c = closest(String(v), o.options); errors.push(`${p}: "${v}" is not a choice. ${c ? `Did you mean "${c}"? ` : ''}Choices: ${o.options.join(', ')}.`); } return; }
    if (o.unit === 'bool') { if (typeof v !== 'boolean') errors.push(`${p}: ${JSON.stringify(v)} should be true or false.`); return; }
    if (['m', 'm2', 'm3', 'pct', 'n', 'x'].includes(o.unit)) {
      if (typeof v !== 'number' || !Number.isFinite(v)) errors.push(`${p}: ${JSON.stringify(v)} should be a number (metric, no unit written).`);
      else if (o.unit === 'pct' && v > 1) errors.push(`${p}: ${v} should be a share from 0 to 1 (${v / 100} for ${v}%).`);
    }
  };
  const rowsOf = (p, rows, R) => {
    if (!Array.isArray(rows)) { errors.push(`${p}: should be a list of rows.`); return; }
    rows.forEach((r, i) => {
      if (!isObj(r)) { errors.push(`${p}, row ${i + 1}: should be an object.`); return; }
      for (const [k, v] of Object.entries(r)) {
        const f = R.fields[k];
        if (!f) { const c = closest(k, Object.keys(R.fields)); errors.push(`${p}, row ${i + 1}: there is no "${k}". ${c ? `Did you mean "${c}"?` : `It takes: ${Object.keys(R.fields).join(', ')}.`}`); continue; }
        value(`${p}, row ${i + 1}, ${k}`, v, Array.isArray(f[1]) ? { options: f[1] } : { unit: f[1] });
      }
    });
  };
  (function walk(o, base) {
    for (const [k, v] of Object.entries(o)) {
      const p = base ? `${base}.${k}` : k;
      if (hidden(p)) { errors.push(`${p}: this one isn't set in a building file.`); continue; }
      if (S.rows[p] && !S.dynamic[p]) { rowsOf(p, v, S.rows[p]); continue; }
      if (S.dynamic[p]) {
        if (!isObj(v)) { errors.push(`${p}: should be an object, one entry a floor.`); continue; }
        const label = new RegExp(S.dynamic[p]);
        for (const [f, x] of Object.entries(v)) {
          if (!label.test(f)) errors.push(`${p}: "${f}" is not a floor. Use ${S.dynamic[p].includes('basement') ? 'basement, commercial, residential, ground, or ' : ''}one floor such as L2 or B1.`);
          else if (S.rows[p]) rowsOf(`${p}.${f}`, x, S.rows[p]);
          else { value(`${p}.${f}`, x, { unit: S.byFloor[p][1] }); if (p === 'heights.byFloor' && x > 8) warnings.push(`${p}.${f} is ${x} m. That is very tall for one floor: is it in feet?`); }
        }
        continue;
      }
      if (S.inputs[p]) { value(p, v, S.inputs[p]); continue; }
      const inside = paths.some((x) => x.startsWith(`${p}.`)) || Object.keys(S.rows).some((x) => x.startsWith(`${p}.`)) || groups.has(p);
      if (inside) { if (isObj(v)) walk(v, p); else errors.push(`${p}: should be an object with its own inputs.`); continue; }
      const same = base ? paths.concat(Object.keys(S.rows)).filter((x) => x.startsWith(`${base}.`)).map((x) => x.slice(base.length + 1).split('.')[0]) : [...groups];
      const elsewhere = paths.filter((x) => x.endsWith(`.${k}`)), c = closest(k, [...new Set(same)]);
      errors.push(`${p}: there is no such input. ${c ? `Did you mean "${base ? `${base}.` : ''}${c}"?` : elsewhere.length ? `Did you mean "${elsewhere[0]}"?` : `Look it up: node price.js --find ${k}`}`);
    }
  })(params, '');
  for (const p of MUST) if (at(params, p) == null) errors.push(`${p}: say what it is${S.inputs[p] && S.inputs[p].label ? ` (${S.inputs[p].label.toLowerCase()})` : ''}. Every building needs it, so it is never left to a default.`);

  // garage rows are only read with extent 'site': without it they would be dropped without a word
  const garage = at(params, 'belowGrade.rows');
  if (Array.isArray(garage) && garage.length && at(params, 'belowGrade.extent') !== 'site') errors.push('belowGrade.rows: add "extent": "site" beside them, or the garage is priced under the building\'s own outline instead.');

  // likely mistakes in otherwise valid figures
  const big = (p, max, unit, why) => { const v = at(params, p); if (typeof v === 'number' && v > max) warnings.push(`${p} is ${v} ${unit}. ${why}`); };
  for (const p of ['heights.residential', 'heights.basement']) big(p, 5, 'm', 'That is very tall for one floor: is it in feet?');
  big('heights.commercial', 8, 'm', 'That is very tall for one floor: is it in feet?');
  big('site.frontage', 150, 'm', 'That is a very wide lot: is it in feet?');
  big('site.depth', 150, 'm', 'That is a very deep lot: is it in feet?');
  const homes = at(params, 'suites.suiteTypes');
  if (Array.isArray(homes)) {
    const mix = homes.reduce((a, t) => a + (Number(t.mix) || 0), 0);
    if (Math.abs(mix - 1) > 0.02) errors.push(`suites.suiteTypes: the shares (mix) add to ${Math.round(mix * 1000) / 1000}, not 1.`);
    for (const t of homes) if (t.area > 250) warnings.push(`suites.suiteTypes: "${t.name || t.id}" is ${t.area} m² on average. Is it in square feet?`);
  }
  const top = (at(params, 'floors.commercial') || 0) + (at(params, 'floors.residential') || 0), under = at(params, 'floors.basement') || 0;
  for (const [group, o] of [['useMix', params.useMix], ['heights.byFloor', at(params, 'heights.byFloor')]]) for (const f of Object.keys(isObj(o) ? o : {})) {
    const n = Number(f.slice(1));
    if ((/^L\d+$/.test(f) && n > top) || (/^B\d+$/.test(f) && n > under)) errors.push(`${group}.${f}: the building has ${top} floors above grade and ${under} below, so there is no ${f}.`);
  }
  const none = (g) => { const f = params.floors || {}; return f[g] === 0; };
  const defaults = WORTH.filter((p) => at(params, p) == null && !(p === 'heights.commercial' && none('commercial')) && !(p === 'heights.basement' && none('basement'))).map((p) => {
    const o = S.inputs[p];
    const label = p.startsWith('heights.') ? 'floor to floor' : o && o.label;
    return `${p}${label ? ` (${label})` : ''}: ${o ? (o.default == null ? 'worked out by the engine' : JSON.stringify(o.default)) : p === 'balconies' ? 'none' : 'the engine\'s usual figures'}`;
  });
  return { errors, warnings, defaults };
}
module.exports = { check, closest, MUST, WORTH };
