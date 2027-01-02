
const Costing = (() => {
  const ym = (d) => (d ? String(d).slice(0, 7) : null);
  const inputs = () => (typeof module !== 'undefined' && typeof require === 'function' ? require('./inputs.js') : BFInputs);
  const months = (from, to) => { const [ya, ma] = from.split('-').map(Number), [yb, mb] = to.split('-').map(Number); return (yb - ya) * 12 + ((mb || 1) - (ma || 1)); };
  const monthOf = (k) => (k.length === 4 ? k + '-01' : k.slice(0, 7));
  const lastOf = (index) => { let last; for (const k in index) { const m = monthOf(k); if (last === undefined || m > last) last = m; } return last; };
  function indexAt(index, date) {
    let first, firstValue, hit, hitValue;
    for (const k in index) {
      const m = monthOf(k);
      if (first === undefined || m <= first) { first = m; firstValue = index[k]; }
      if (m <= date && (hit === undefined || m >= hit)) { hit = m; hitValue = index[k]; }
    }
    return hit === undefined ? firstValue : hitValue;
  }
  function indexValue(esc, date) {
    const last = lastOf(esc.index);
    if (date > last) return indexAt(esc.index, last) * Math.pow(1 + (esc.annual || 0), months(last, date) / 12);
    return indexAt(esc.index, date);
  }
  function escalationFactor(from, to, esc) {
    from = ym(from); to = ym(to);
    if (!from || !to || from === to || !esc) return 1;
    if (esc.index && Object.keys(esc.index).length) {
      const a = indexValue(esc, from), b = indexValue(esc, to);
      if (a > 0 && b > 0) return b / a;
    }
    return Math.pow(1 + (esc.annual || 0), months(from, to) / 12);
  }

  function locationFactor(from, to, index) {
    if (!from || !to || from === to || !index) return 1;
    const a = index[from], b = index[to];
    return a > 0 && b > 0 ? b / a : 1;
  }

  function seriesFor(esc, div, from, to) {
    const d = esc && esc.divisions && div && esc.divisions[div];
    if (d && d.index && from && to) {
      const first = Object.keys(d.index).sort()[0];
      if (from >= first && to >= first) return { esc: { index: d.index, annual: esc.annual }, name: `${d.name} (div. ${div})` };
    }
    return { esc, name: esc && esc.index && Object.keys(esc.index).length ? 'composite' : null };
  }

  function byRepetition(rateSet, result) {
    const q = result.quantities, p = result.params;
    if (!rateSet || !rateSet.items || !p || !p.structure || (p.structure.aboveGrade !== 'concrete' && !p.structure.formworkByElement) || !(q.storeysAbove > 0) || q.repeatedFloorShare == null) return rateSet;
    const items = {};
    for (const [k, it] of Object.entries(rateSet.items)) {
      if (!it.byRepeat && !it.byElement) continue;
      let own = it;
      if (it.byRepeat) {
        const { easy, hard, source } = it.byRepeat, t = Math.max(0, Math.min(1, (q.repeatedFloorShare - hard.at) / (easy.at - hard.at)));
        const mix = (f) => hard[f] + (easy[f] - hard[f]) * t;
        own = { ...it, rate: mix('rate'), low: mix('low'), high: mix('high'), status: 'placeholder', source: `${source}. Here ${Math.round(q.repeatedFloorShare * 100)}% repeats` };
      }
      if (it.byElement) {
        const of = {};
        for (const [key, e] of Object.entries(it.byElement)) {
          const whole = e.below ? q[e.below[1]] : 0;
          const s = e.rate == null ? 1 : whole > 0 ? Math.min(1, (q[e.below[0]] || 0) / whole) : 0;
          const at = (f) => ((1 - s) * (e.rate || 0) * own[f] + s * (e.fixed || 0) * it[f]) / it.rate;
          const above = s < 1 ? `$${e.rate}/m² above grade${own === it ? '' : ' before the repetition'}` : '';
          const rest = s > 0 ? `$${e.fixed}/m² ${s < 1 ? `on the ${Math.round(s * 100)}% below grade` : 'whatever the floors do'}` : '';
          of[key] = { rate: at('rate'), low: at('low'), high: at('high'), status: 'placeholder',
            source: `${s < 1 ? own.source : it.source}. By element: ${[above, rest].filter(Boolean).join(', ')}` };
        }
        own = { ...own, of };
      }
      items[k] = own;
    }
    return Object.keys(items).length ? { ...rateSet, items: { ...rateSet.items, ...items } } : rateSet;
  }

  function byDepth(rateSet, result) {
    if (!rateSet || !rateSet.items) return rateSet;
    const items = {}, q = result.quantities;
    for (const [k, it] of Object.entries(rateSet.items)) {
      if (!it.byDepth) continue;
      const { at, fixed, of } = it.byDepth, long = q[of[1]] || 0; if (!(long > 0)) continue;
      const depth = (q[of[0]] || 0) / long, f = fixed + (1 - fixed) * depth / at;
      items[k] = { ...it, rate: it.rate * f, low: it.low * f, high: it.high * f, source: `${it.source}. Here ${Math.round(depth * 1000)} mm on average` };
    }
    return Object.keys(items).length ? { ...rateSet, items: { ...rateSet.items, ...items } } : rateSet;
  }

  function resolveRate(key, trade, rates, rateSet, estimateDate, esc, location, div) {
    if (rates[key] != null) return { rate: rates[key], low: rates[key], high: rates[key], status: 'yours', source: 'Entered in the tool',
      base: rates[key], date: ym(estimateDate), factor: 1, place: location, locFactor: 1 };
    if (!rateSet) return null;
    const shared = rateSet.items[key] || (rateSet.byTrade && rateSet.items[rateSet.byTrade[trade]]);
    if (!shared) return null;
    const it = shared.of && shared.of[key] ? { ...shared, ...shared.of[key] } : shared;
    const date = ym(it.date || rateSet.date), S = seriesFor(esc, div, date, ym(estimateDate)), f = escalationFactor(date, estimateDate, S.esc);
    const place = it.location || rateSet.location || null, lf = locationFactor(place, location, rateSet.locationIndex);
    return { rate: it.rate * f * lf, low: (it.low ?? it.rate) * f * lf, high: (it.high ?? it.rate) * f * lf, status: it.status, source: it.source,
      base: it.rate, date, factor: f, series: S.name, place, locFactor: lf };
  }

  function contractPrices(prices, lines, esc, estDate) {
    for (const K of prices || []) {
      const all = lines.flatMap((l) => l.components), on = all.filter((c) => K.items.includes(c.key) && c.qty > 0), qty = on.reduce((a, c) => a + c.qty, 0);
      if (!(qty > 0)) continue;
      const parts = Object.entries(K.divisions || {}), whole = parts.reduce((a, [, s]) => a + s, 0);
      const by = (div) => escalationFactor(K.date, estDate, seriesFor(esc, div, K.date, estDate).esc);
      const factor = whole > 0 ? parts.reduce((a, [d, s]) => a + s / whole * by(d), 0) : by(null), rate = K.amount * factor / qty;
      const set = (c, r, source) => { if (c.status !== 'yours') Object.assign(c, { rate: r, status: 'list', source, contract: K.name, baseRate: r / factor, rateDate: ym(K.date), escalation: factor, escSeries: parts.length ? `divisions ${parts.map(([d]) => d).join(' and ')}` : null, rateLocation: null, locationFactor: 1, cost: c.qty * r, low: c.qty * r, high: c.qty * r }); };
      const said = K.kind === 'estimate' ? 'an estimate made for this building' : 'a contract price';
      for (const c of on) set(c, rate, `${K.name}: ${said}, escalated from its date and spread evenly over what it covers`);
      for (const c of all) if ((K.includes || []).includes(c.key) && c.qty > 0) set(c, 0, `In the ${K.kind === 'estimate' ? 'estimate' : 'contract price'}: ${K.name}`);
    }
  }

  const pick = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const active = (when, p) => !when || Object.entries(when).every(([k, v]) => (Array.isArray(v) ? v.includes(pick(p, k)) : pick(p, k) === v));

  function schedule(result, S, rates = {}, pre = null) {
    if (!S) return null;
    const q = result.quantities, p = result.params, part = q.obcPart === 9 ? 9 : 3;
    const TP = S.tallPace, up = (result.floors || []).filter((f) => f.type !== 'basement').length;
    if (TP && part !== 9 && ((p.structure && p.structure.aboveGrade) || 'concrete') === 'concrete' && up > TP.storeys[0]) {
      const t = Math.min(1, (up - TP.storeys[0]) / (TP.storeys[1] - TP.storeys[0]));
      const quick = (x) => ({ ...x, ...Object.fromEntries(['value', 'low', 'high'].map((k) => [k, x[k] + (TP[k] - x[k]) * t])) });
      const o = S.part3.overlap;
      S = { ...S, part3: { ...S.part3, cycle: { ...S.part3.cycle, concrete: quick(S.part3.cycle.concrete) },
        ...(o ? { overlap: { ...o, envelopePerFloor: quick(o.envelopePerFloor), finishesPace: quick(o.finishesPace) } } : {}) } };
    }
    const P = (part === 9 && S.part9) || S.part3, P3 = S.part3;
    const fig = (k) => (P[k] != null ? P[k] : P3[k]);
    const cyc = (sys) => (P.cycle && P.cycle[sys]) || P3.cycle[sys];
    const sys = (p.structure && p.structure.aboveGrade) || 'concrete';
    const above = (result.floors || []).filter((f) => f.type !== 'basement');
    const nAbove = above.length, nBelow = q.storeysBelow || 0;
    const nSys = sys === 'concrete' ? 0 : above.filter((f) => f.storey >= p.structure.timberFromStorey).length;
    const nConc = nAbove - nSys, shored = nBelow > 0 && (q.shoringArea || 0) > 0;
    const sysName = { concrete: 'concrete', massTimber: 'mass timber', woodFrame: 'wood frame', hollowcore: 'block and plank', icf: 'ICF and plank', steelDeck: 'steel and deck', lightGauge: 'light-gauge steel' };
    const r1 = (x) => Math.round(x * 100) / 100;
    const at = (k) => (f) => (f.rate ? f[{ value: 'value', low: 'high', high: 'low' }[k]] : f[k]);
    const r0 = (x) => Math.round(x).toLocaleString('en-CA');
    const build = (v) => {
      const ph = [{ id: 'start', name: fig('start').name, months: v(fig('start')), working: `${r1(v(fig('start')))} months` }];
      if (nBelow) {
        const wd = v(fig('workingDays')), shA = shored ? q.shoringArea : 0, dig = q.excavationVolume || 0;
        const hole = q.excavationDepth > 0 ? dig / q.excavationDepth : 0, crews = P.digCrewArea ? Math.max(1, hole / v(P.digCrewArea)) : 1;
        const shD = shA / v(fig('shoringRate')) / crews, rock = fig('shaleDigRate') ? Math.min(dig, q.shaleHardExcavation || 0) : 0,
          digD = (dig - rock) / v(fig('digRate')) / crews + (rock ? rock / v(fig('shaleDigRate')) / crews : 0), lvl = v(fig('levelStructure'));
        const m = (shD + digD) / wd + nBelow * lvl;
        ph.push({ id: 'belowGrade', name: 'Below grade: shoring, excavation, foundations, walls and slabs', months: m, dig: (shD + digD) / wd,
          working: (shA ? `shoring ${r0(shA)} m² ÷ ${r1(v(fig('shoringRate')))} m²/day${crews > 1 ? ` ÷ ${r1(crews)} crews` : ''} = ${r1(shD)} days; ` : '') +
            `dig ${r0(dig - rock)} m³ ÷ ${r1(v(fig('digRate')))} m³/day${rock ? ` + ${r0(rock)} m³ of sound shale ÷ ${r1(v(fig('shaleDigRate')))} m³/day` : ''}${crews > 1 ? ` ÷ ${r1(crews)} crews (a hole of ${r0(hole)} m²)` : ''} = ${r1(digD)} days; ${r1(shD + digD)} days ÷ ${r1(wd)} days/month = ${r1((shD + digD) / wd)}` +
            ` + ${nBelow} level${nBelow > 1 ? 's' : ''} × ${r1(lvl)} = ${r1(m)} months` });
      } else if (q.onGarage) ph.push({ id: 'belowGrade', name: 'On the shared garage (below grade is in the Site column)', months: 0, working: '0 months' });
      else ph.push({ id: 'belowGrade', name: 'Foundations at grade (no basement)', months: v(fig('noBasement')), working: `${r1(v(fig('noBasement')))} months` });
      const terms = [[nConc, 'concrete'], [nSys, sys]].filter(([n]) => n > 0);
      const fpm = P.framePerM2 ? v(P.framePerM2) : 0, area = above.reduce((a, f) => a + (f.area || 0), 0);
      const sm = terms.reduce((a, [n, s]) => a + n * v(cyc(s)), 0) + fpm * area;
      ph.push({ id: 'structure', name: 'Structure above grade', months: sm,
        working: terms.length ? `${terms.map(([n, s]) => `${n} ${sysName[s] || s} storey${n > 1 ? 's' : ''} × ${r1(v(cyc(s)))}`).join(' + ')}` +
          (fpm ? ` + ${r1(fpm * 100)} a 100 m² of floor × ${Math.round(area).toLocaleString('en-CA')} m²` : '') + ` = ${r1(sm)} months` : 'no storeys above grade' });
      const ov = P.overlap;
      if (ov && nAbove) {
        const cycles = [...Array(nConc).fill(v(cyc('concrete'))), ...Array(nSys).fill(nSys ? v(cyc(sys)) : 0)];
        const lag = Math.round(v(ov.lag)), eMin = v(ov.envelopePerFloor), pace = v(ov.finishesPace);
        const fOf = (f) => (ov.finishesBase ? v(ov.finishesBase) + v(ov.finishesPerM2) * (f.area || 0) : v(ov.finishesPerFloor));
        const com = ov.commissioningBase ? v(ov.commissioningBase) + v(ov.commissioningPerStorey) * nAbove : v(ov.commissioning);
        const sDone = [];
        cycles.reduce((a, c) => { sDone.push(a + c); return a + c; }, 0);
        const floors = [];
        let eDone = 0, fStart = -Infinity;
        for (let i = 0; i < nAbove; i++) {
          const eS = Math.max(sDone[Math.min(i + lag, nAbove - 1)], eDone);
          eDone = eS + Math.max(cycles[i], eMin);
          const fS = Math.max(eDone, fStart + pace), fPer = fOf(above[i]);
          fStart = fS;
          floors.push({ storey: i + 1, structure: sDone[i], envelope: [eS, eDone], finishes: [fS, fS + fPer] });
        }
        const lastFin = Math.max(...floors.map((x) => x.finishes[1]));
        const fPer = floors.reduce((a, x) => a + x.finishes[1] - x.finishes[0], 0) / nAbove;
        const EL = P.elevators, elev = EL && (q.elevators || 0) > 0 ? v(EL.base) + v(EL.perStorey) * nAbove : 0;
        const elevEnd = elev ? sm + elev : null, end = Math.max(lastFin + com, elevEnd || 0), tail = Math.max(0, end - sm);
        const HO = P.hoist, hoistOn = !!(HO && nAbove - (q.roofEnclosure || 0) >= v(HO.fromStoreys));
        const closeIn = floors[nAbove - 1].envelope[1];
        const hoist = hoistOn ? [sDone[Math.min(Math.round(v(HO.erectAt)), nAbove) - 1], elevEnd != null ? elevEnd : closeIn] : null;
        ph.push({ id: 'tail', name: 'After top-out: the upper floors’ envelope and finishes, commissioning, occupancy', months: tail,
          working: `envelope ${lag} storeys behind the structure, ${r1(eMin)} months a floor (or the floor cycle); finishes ${ov.finishesBase ? `${r1(v(ov.finishesBase))} + ${r1(v(ov.finishesPerM2) * 100)} per 100 m² of floor (average ${r1(fPer)})` : r1(fPer)} months a floor from close-in, ` +
            `a new floor at most every ${r1(pace)}; top floor closed in at ${r1(closeIn)}, its finishes done at ${r1(lastFin)}, + ${ov.commissioningBase ? `${r1(v(ov.commissioningBase))} + ${nAbove} × ${r1(v(ov.commissioningPerStorey))} = ` : ''}${r1(com)} commissioning and PDI = ` +
            `${r1(lastFin + com)}` + (elev ? `; elevators ${r1(v(EL.base))} + ${nAbove} × ${r1(v(EL.perStorey))} = ${r1(elev)} months from top-out, handed over at ${r1(elevEnd)}` : '') +
            `; ${r1(end)} months from the structure’s start, less top-out ${r1(sm)} = ${r1(tail)} months`,
          overlap: { floors, commissioning: [lastFin, end], closeIn, lag, envelopePerFloor: eMin, finishesPerFloor: fPer, finishesPace: pace,
            elevators: elev ? [sm, elevEnd] : null, hoist, end } });
      } else if (ov) {
        const c0 = ov.commissioningBase ? v(ov.commissioningBase) : v(ov.commissioning);
        ph.push({ id: 'tail', name: 'Commissioning and occupancy (no storeys above grade)', months: c0, working: `${r1(c0)} months` });
      } else {
        const tb = v(fig('tailBase')), tp = v(fig('tailPerStorey')), tm = P.tailPerM2 ? v(P.tailPerM2) : 0, gea = q.gea || 0;
        const tl = tb + tp * nAbove + tm * gea;
        ph.push({ id: 'tail', name: 'After top-out: close-in, finishes, commissioning, occupancy', months: tl,
          working: `${r1(tb)}` + (tp ? ` + ${nAbove} storeys × ${r1(tp)}` : '') + (tm ? ` + ${r1(tm * 100)} a 100 m² × ${Math.round(gea).toLocaleString('en-CA')} m² GEA` : '') + ` = ${r1(tl)} months` });
      }
      return ph;
    };
    const phases = build(at('value')), lo = build(at('low')), hi = build(at('high'));
    const sum = (ph) => ph.reduce((a, x) => a + x.months, 0);
    phases.forEach((x, i) => Object.assign(x, { low: lo[i].months, high: hi[i].months }));
    const overlap = (phases.find((x) => x.overlap) || {}).overlap || null;
    const myDur = rates['schedule.duration'], myStart = rates['schedule.monthsToStart'], M = pre || S.monthsToStart;
    const duration = myDur != null ? myDur : sum(phases), durationLow = myDur != null ? myDur : sum(lo), durationHigh = myDur != null ? myDur : sum(hi);
    const k = myDur != null && sum(phases) > 0 ? myDur / sum(phases) : 1;
    const activities = [], milestones = [];
    const act = (id, name, a, b, extra = {}) => activities.push({ id, name, start: a * k, end: b * k, months: (b - a) * k, ...extra });
    const mile = (id, name, m) => milestones.push({ id, name, month: m * k });
    let t0 = 0, s0 = 0;
    for (const x of phases) {
      const a = t0, b = t0 + x.months;
      if (x.id === 'start') act('start', 'Start: demolition, mobilisation, hoarding, site services', a, b, { phase: 'start' });
      else if (x.id === 'belowGrade') {
        if (x.dig != null) {
          act('excavation', 'Shoring and excavation', a, a + x.dig, { phase: 'belowGrade' });
          act('belowGradeStructure', `Below-grade structure: footings, walls and slabs, ${nBelow} level${nBelow > 1 ? 's' : ''}`, a + x.dig, b, { phase: 'belowGrade' });
        } else if (x.months > 0) act('foundations', x.name, a, b, { phase: 'belowGrade' });
        mile('foundations', 'Foundations done: the structure above grade starts', b);
        s0 = b;
      } else if (x.id === 'structure') {
        act('structure', x.name, a, b, { phase: 'structure' });
        mile('topOut', 'Top-out', b);
      } else if (x.id === 'tail' && !overlap) act('tail', x.name, a, b, { phase: 'tail' });
      t0 = b;
    }
    if (overlap) {
      const O = overlap, span = (key) => [Math.min(...O.floors.map((f) => f[key][0])), Math.max(...O.floors.map((f) => f[key][1]))];
      const [e0, e1] = span('envelope'), [f0, f1] = span('finishes');
      act('envelope', `Envelope, floor by floor, ${O.lag} storeys behind the structure`, s0 + e0, s0 + e1, { phase: 'tail', along: true });
      act('finishes', 'Finishes, floor by floor, from close-in', s0 + f0, s0 + f1, { phase: 'tail', along: true });
      if (O.elevators) act('elevators', 'Elevators: the permanent cars, from top-out to handover', s0 + O.elevators[0], s0 + O.elevators[1], { phase: 'tail', along: true });
      if (O.hoist) act('hoist', 'Hoist on site: erected as soon as the structure allows, down at the elevator handover', s0 + O.hoist[0], s0 + O.hoist[1], { phase: 'tail', along: true, equipment: true });
      act('commissioning', 'Commissioning and PDI', s0 + O.commissioning[0], s0 + O.end, { phase: 'tail', along: true });
      mile('closeIn', 'Top floor closed in (weathertight)', s0 + O.closeIn);
      if (O.hoist) { mile('hoistUp', 'Hoist erected', s0 + O.hoist[0]); mile('hoistDown', 'Hoist down', s0 + O.hoist[1]); }
      if (O.elevators) mile('elevators', 'Elevators handed over', s0 + O.elevators[1]);
    }
    mile('substantial', 'Substantial performance', sum(phases));
    milestones.sort((a, b) => a.month - b.month);
    const monthsToStart = myStart != null ? myStart : M.value, startLow = myStart != null ? myStart : M.low, startHigh = myStart != null ? myStart : M.high;
    return {
      part, phases, overlap, activities, milestones, worked: sum(phases), duration, durationLow, durationHigh,
      durationStatus: myDur != null ? 'yours' : S.status, monthsToStart, monthsToStartLow: startLow, monthsToStartHigh: startHigh,
      monthsToStartStatus: myStart != null ? 'yours' : pre ? pre.status : S.status, monthsToStartName: M.name, monthsToStartFrom: pre ? 'proforma' : 'rateSet',
      toMidpoint: monthsToStart + duration / 2, toMidpointLow: startLow + durationLow / 2, toMidpointHigh: startHigh + durationHigh / 2,
      status: S.status, source: S.source,
    };
  }

  const SPEND_PHASE = (code) => (/^Z/.test(code) ? 'whole' : /^(G10|F10hs|F10hm)/.test(code) ? 'start' : /^A/.test(code) ? 'belowGrade' : /^B10/.test(code) ? 'structure'
    : /^(B[23]|F10hr)/.test(code) ? 'envelope' : /^G/.test(code) ? 'siteWorks' : 'finishes');
  function spend(cost) {
    const sc = cost && cost.schedule;
    if (!sc || !(sc.duration > 0) || !(sc.worked > 0)) return null;
    const D = sc.duration, f = D / sc.worked, k = cost.total ? cost.grandTotal / cost.total : 1;
    const win = { whole: [{ from: 0, to: D, w: 1 }] };
    const d1 = cost.divisionOneInUse && cost.divisionOne && cost.divisionOne.cost > 0 ? cost.divisionOne : null;
    if (d1) win.whole = d1.items.filter((x) => x.cost > 0).map((x) => ({ from: Math.min(x.from, D), to: Math.min(x.to, D), w: x.cost / d1.cost }));
    let t0 = 0, s0 = null;
    for (const p of sc.phases) { win[p.id] = [{ from: t0 * f, to: (t0 + p.months) * f, w: 1 }]; if (p.id === 'structure') s0 = t0; t0 += p.months; }
    const ov = sc.overlap && s0 != null ? sc.overlap : null;
    if (ov) {
      const n = ov.floors.length, at = (x) => (s0 + x) * f;
      win.envelope = ov.floors.map((x) => ({ from: at(x.envelope[0]), to: at(x.envelope[1]), w: 1 / n }));
      win.finishes = ov.floors.map((x) => ({ from: at(x.finishes[0]), to: at(x.finishes[1]), w: 1 / n }));
      win.siteWorks = [{ from: at(ov.commissioning[0]), to: Math.min(D, at(ov.commissioning[1])), w: 1 }];
    }
    const NAMES = { start: 'Start: site preparation (G10)', belowGrade: 'Below grade: substructure (A)', structure: 'Structure above grade (B10)',
      tail: 'After top-out: envelope, interiors, services, site work', garage: 'Shared garage below grade (A)',
      envelope: 'Envelope and roofing (B20, B30), floor by floor', finishes: 'Interiors, services, equipment (C, D, E), floor by floor',
      siteWorks: 'Site works (G20 to G40), at commissioning',
      buildings: 'The buildings: structure, envelope, interiors, services', whole: d1 ? 'General conditions (Div 01): staff, equipment and temporary services over their months' : 'General conditions (Div 01), over the whole build' };
    const ids = sc.phases.map((p) => p.id).flatMap((id) => (id === 'tail' && ov ? ['envelope', 'finishes', 'siteWorks'] : [id]));
    const groups = [...ids, 'whole'].map((id) => {
      const W = win[id];
      return { id, name: NAMES[id] || id, from: Math.min(...W.map((x) => x.from)), to: Math.max(...W.map((x) => x.to)), windows: W, trade: 0, elements: [] };
    });
    const byId = Object.fromEntries(groups.map((g) => [g.id, g]));
    const FALL = { belowGrade: ['garage', 'buildings'], structure: ['buildings'], tail: ['buildings'], start: [],
      envelope: ['tail', 'buildings'], finishes: ['tail', 'buildings'], siteWorks: ['tail', 'buildings'] };
    const home = (id) => byId[id] || (FALL[id] || []).map((x) => byId[x]).find(Boolean) || groups[groups.length - 2] || byId.whole;
    for (const l of cost.elements) if (l.cost) { const g = home(SPEND_PHASE(l.code)); g.trade += l.cost; g.elements.push(l.code); }
    const n = Math.max(1, Math.ceil(D - 1e-9));
    const months = Array.from({ length: n }, (_, i) => ({ month: i + 1, from: i, to: Math.min(i + 1, D), trade: 0, byGroup: {} }));
    for (const g of groups) {
      g.amount = g.trade * k;
      if (!g.trade) continue;
      for (const W of g.windows) {
        const part = g.trade * W.w, len = W.to - W.from;
        if (len < 1e-9) { const M = months[Math.min(n - 1, Math.floor(W.from + 1e-9))]; M.trade += part; M.byGroup[g.id] = (M.byGroup[g.id] || 0) + part; continue; }
        for (const M of months) {
          const o = Math.min(M.to, W.to) - Math.max(M.from, W.from);
          if (o > 1e-12) { const a = part * o / len; M.trade += a; M.byGroup[g.id] = (M.byGroup[g.id] || 0) + a; }
        }
      }
    }
    let cum = 0;
    for (const M of months) {
      M.spend = M.trade * k; cum += M.spend; M.cumulative = cum; M.pct = cost.grandTotal ? cum / cost.grandTotal : 0;
      for (const id of Object.keys(M.byGroup)) M.byGroup[id] *= k;
    }
    const doneAt = (m) => groups.reduce((a, g) => a + g.windows.reduce((b, W) => b + g.amount * W.w * (W.to - W.from < 1e-9 ? (m >= W.from ? 1 : 0) : Math.max(0, Math.min(1, (m - W.from) / (W.to - W.from)))), 0), 0);
    const ms = [['start', 'Construction start', 0], ['foundations', 'Below grade done', win.belowGrade && win.belowGrade[0].to],
      ['topOut', 'Top-out', win.structure && win.structure[0].to], ...(ov ? [['closeIn', 'Top floor closed in', (s0 + ov.closeIn) * f]] : []), ['sp', 'Substantial performance', D]]
      .filter(([, , m]) => m != null).map(([id, name, m]) => { const c = doneAt(m); return { id, name, month: m, cumulative: c, pct: cost.grandTotal ? c / cost.grandTotal : 0 }; });
    return { method: 'phaseStraightLine', duration: D, stretched: Math.abs(f - 1) > 1e-9 ? f : null, addOnFactor: k,
      total: cost.grandTotal, tradeTotal: cost.total, groups, months, milestones: ms, status: 'placeholder' };
  }

  const GC_TRADE = 'general-conditions';
  const GC_CODE = 'Z10';
  const GC_PACKAGE = { id: 'gc', name: 'General requirements', mf: '01', trades: [GC_TRADE, 'height-labour', 'height-access'] };

  function addSpreads(m, list, f = 1) {
    for (const [k, d, u, ph] of list) { const s = m.get(k) || { d: 0, u: 0, ph: false }; s.d += d * f; s.u += u * f; if (ph) s.ph = true; m.set(k, s); }
    return m;
  }
  const entries = (m) => [...m].map(([k, s]) => [k, s.d, s.u, s.ph]);
  const together = (m) => { let d = 0, u = 0; for (const s of m.values()) if (s.ph) { d += s.d; u += s.u; } return { d, u }; };
  function rss(m) {
    const p = together(m); let d = p.d * p.d, u = p.u * p.u;
    for (const s of m.values()) if (!s.ph) { d += s.d * s.d; u += s.u * s.u; }
    return { d: Math.sqrt(d), u: Math.sqrt(u) };
  }
  const span = (cost, m) => { const r = rss(m); return { low: cost - r.d, high: cost + r.u }; };

  function divisionOne(result, D, sc, rates = {}, mode = null) {
    if (!D || !sc || !sc.activities) return null;
    const own = new Set(D.perBuilding || []), keep = (itemId) => (mode === 'perBuilding' ? own.has(itemId) : mode && mode.shared ? !own.has(itemId) : true);
    const size = mode && mode.shared ? mode.shared : null;
    const q = size ? { ...result.quantities, ...size } : result.quantities, p = result.params, nAbove = q.storeysAbove || 0, part = q.obcPart === 9 ? 9 : 3;
    const sys = size ? size.structure : (p.structure && p.structure.aboveGrade) || 'concrete';
    const tier = D.tiers.find((t) => (t.part == null || t.part === part) && (t.maxStoreys == null || nAbove <= t.maxStoreys) && (t.maxGea == null || (q.gea || 0) <= t.maxGea)
      && (!t.structure || t.structure.includes(sys))) || D.tiers[D.tiers.length - 1];
    const end = sc.duration;
    const at = (k) => {
      if (k === 'start') return 0;
      if (k === 'end') return end;
      const [id, side] = k.split('.'), a = sc.activities.find((x) => x.id === id);
      return a ? a[side] : null;
    };
    const r2 = (x) => Math.round(x * 100) / 100, money = (x) => Math.round(x).toLocaleString('en-CA');
    const gea = q.gea || 0;
    const countOf = (c) => {
      if (typeof c === 'number') return c;
      const pts = c.byStoreys || c.byGea, x = c.byStoreys ? nAbove : gea, last = pts[pts.length - 1];
      if (x <= pts[0][0]) return pts[0][1];
      if (x >= last[0]) return last[1];
      const i = pts.findIndex(([g]) => x < g), [g0, c0] = pts[i - 1], [g1, c1] = pts[i];
      return c0 + (c1 - c0) * (x - g0) / (g1 - g0);
    };
    const more = size && size.buildings > 1 ? size.buildings - 1 : 0;
    const extra = more ? (D.siteExtra || []).map(([id, itemId, c, from, to, r]) => [id, itemId, c * more, from, to, r, `; ${r2(c)} for each of the ${more} further building${more > 1 ? 's' : ''}`]) : [];
    const mix = tierMix(D, tier.id, nAbove, gea);
    const crewItems = (tierId) => [...(D.crews[tierId] || []).filter((e) => keep(e[1])), ...extra].map(([id, itemId, countIn, from, to, tierRate, note]) => {
      const count = countOf(countIn);
      const scaled = (typeof countIn === 'number' ? '' : countIn.byStoreys ? `; the count by storeys, ${countIn.byStoreys.map(([g, c]) => `${r2(c)} at ${g}`).join(' to ')}` : `; the count by GEA, ${countIn.byGea.map(([g, c]) => `${r2(c)} at ${money(g)} m²`).join(' to ')}`) + (note || '');
      const I = D.items[itemId], mine = rates[`${GC_CODE}.${id}`] != null ? rates[`${GC_CODE}.${id}`] : rates[`${GC_CODE}.${itemId}`];
      const R = tierRate || I;
      const rate = mine != null ? mine : R.value, lo = mine != null ? mine : R.low, hi = mine != null ? mine : R.high;
      const a = at(from), b = to == null ? a : at(to), there = a != null && b != null;
      const months = there && I.unit === 'mo' ? Math.max(0, b - a) : 0;
      const qty = !there ? 0 : I.unit === 'mo' ? count * months : I.unit === 'ste' ? count * (q.suiteCount || 0) : count;
      let working = !there ? `no ${String(from).split('.')[0]} on this building: none`
        : I.unit === 'mo' ? `${r2(count)} × ${r2(months)} months (${from} to ${to}) × $${money(rate)} a month`
          : I.unit === 'ste' ? `${r2(count)} × ${q.suiteCount || 0} units × $${money(rate)} (at ${from})` : `${r2(count)} × $${money(rate)} (at ${from})`;
      if (there) working += scaled;
      return { key: `${GC_CODE}.${id}`, id, item: `${GC_CODE}.${itemId}`, itemName: I.name, name: I.name, unit: I.unit, count, qty,
        from: there ? a : 0, to: there ? b : 0, rate, low: qty * lo, high: qty * hi, cost: qty * rate,
        status: mine != null ? 'yours' : D.status, source: mine != null ? 'Entered in the tool' : D.source, working };
    });
    const nameOf = (id) => (D.tiers.find((t) => t.id === id) || { name: id }).name;
    const items = mix.length === 1 ? crewItems(mix[0].id) : mixCrews(mix.map((m) => ({ ...m, name: (D.tiers.find((t) => t.id === m.id) || {}).short || nameOf(m.id), items: crewItems(m.id) })));
    const main = mix.reduce((a, m) => (m.share > a.share ? m : a));
    const sum = (k) => items.reduce((x, i) => x + i[k], 0);
    const mixName = mix.length === 1 ? nameOf(mix[0].id) : `Between two tiers: ${mix.map((m) => `${pctOf(m.share)} ${nameOf(m.id)}`).join(' + ')}`;
    const tierName = mode === 'perBuilding' ? `${mixName}: this building's own items (the site team is in the Site column)`
      : size ? `${mixName}: one team for the whole site` : mixName;
    return { tier: main.id, mix, tierName, mode: mode === 'perBuilding' ? 'perBuilding' : size ? 'shared' : null, items, cost: sum('cost'), low: sum('low'), high: sum('high'), status: D.status };
  }

  const pctOf = (x) => `${Math.round(x * 100)}%`;

  function tierMix(D, tierId, storeys, gea) {
    const blends = D.blends || [];
    if (!blends.some((b) => b.from === tierId || b.to === tierId)) return [{ id: tierId, share: 1 }];
    const along = (x, r) => (r ? Math.min(1, Math.max(0, (x - r[0]) / (r[1] - r[0]))) : 0);
    let id = blends[0].from;
    for (const b of blends) {
      const w = Math.max(along(storeys, b.byStoreys), along(gea, b.byGea));
      if (w >= 1) { id = b.to; continue; }
      if (w > 0) return [{ id: b.from, share: 1 - w }, { id: b.to, share: w }];
      break;
    }
    return [{ id, share: 1 }];
  }

  function mixCrews(crews) {
    const ids = [...new Set(crews.flatMap((c) => c.items.map((x) => x.id)))];
    return ids.map((id) => {
      const parts = crews.map((c) => ({ c, x: c.items.find((i) => i.id === id) })).filter((p) => p.x);
      const sum = (k) => parts.reduce((a, p) => a + p.c.share * p.x[k], 0);
      const qty = sum('qty'), cost = sum('cost'), count = sum('count');
      const on = parts.filter((p) => p.x.qty > 0), spanOf = on.length ? on : parts;
      const r2 = (v) => Math.round(v * 100) / 100, unit = parts[0].x.unit;
      const working = `${parts.map((p) => `${Math.round(p.c.share * 1000) / 10}% × ${r2(p.x.qty)} ${unit} (${p.c.name}: ${p.x.working})`).join(' + ')} = ${r2(qty)} ${unit}`;
      return { ...parts[0].x, count, qty, rate: qty > 0 ? cost / qty : parts[0].x.rate, cost, low: sum('low'), high: sum('high'),
        from: Math.min(...spanOf.map((p) => p.x.from)), to: Math.max(...spanOf.map((p) => p.x.to)), working };
    });
  }

  function compute(result, { elements, assemblies, template, rates = {}, rateSet = null, estimateDate = null, location = null, preconstruction = null, schedule: siteSchedule = null, gcPct = false, divisionOneMode = null }) {
    const q = result.quantities, p = result.params;
    rateSet = byDepth(byRepetition(rateSet, result), result);
    const mine0 = inputs().checkRates(rates);
    rates = mine0.rates;
    const sched = siteSchedule || schedule(result, rateSet && rateSet.schedule, rates, preconstruction);
    if (!template.packages.some((x) => x.trades.includes(GC_TRADE))) {
      const id = template.packages.some((x) => x.id === GC_PACKAGE.id) ? 'div01' : GC_PACKAGE.id;
      template = { ...template, packages: [{ ...GC_PACKAGE, id, trades: GC_PACKAGE.trades.filter((t) => !template.packages.some((x) => x.trades.includes(t))) }, ...template.packages] };
    }
    const esc = rateSet && rateSet.escalation ? { ...rateSet.escalation } : null;
    if (esc && rates['escalation.annual'] != null) { esc.annual = rates['escalation.annual']; esc.index = null; esc.divisions = null; esc.status = 'yours'; esc.source = 'Entered in the tool'; }
    const estDate = ym(estimateDate) || ym(rateSet && rateSet.date);
    const loc = location || (rateSet && rateSet.location) || null;
    const tradeToPkg = {};
    for (const pk of template.packages) for (const t of pk.trades) tradeToPkg[t] = pk.id;
    const pkgMf = Object.fromEntries(template.packages.map((x) => [x.id, x.mf]));
    const pkgIds = new Set(template.packages.map((x) => x.id));
    const itemPkg = template.items || {}, scope = template.scope || {};

    const itemOf = (key, trade) => {
      if (!rateSet || rateSet.items[key]) return { id: key, name: null };
      const shared = rateSet.byTrade && rateSet.byTrade[trade];
      return shared && rateSet.items[shared] ? { id: shared, name: rateSet.items[shared].name || null } : { id: key, name: null };
    };

    const priced = elements.map((e) => {
      const qty = typeof e.driver === 'function' ? e.driver(q) : q[e.driver];
      const asm = assemblies[e.code], mix = q.wallMix && q.wallMix[e.code];
      const defs = asm ? asm.components : [{ id: 'item', name: e.name, unit: e.unit, factor: 1, trade: e.trade || 'tbc' }];
      const components = defs.map((c) => {
        const factorFor = (x) => (!active(c.when, x) ? 0 : typeof c.factor === 'function' ? c.factor(x, q) : c.factor);
        const factor = mix ? mix.reduce((a, m) => a + m.share * factorFor({ ...p, wall: { ...p.wall, cladding: m.cladding, backup: m.backup } }), 0) : factorFor(p);
        const cqty = factor == null ? null : qty * factor;
        const key = `${e.code}.${c.id}`;
        const home = tradeToPkg[c.trade] || 'unassigned';
        const r = resolveRate(key, c.trade, rates, rateSet, estDate, esc, loc, pkgMf[home]);
        const has = r != null && cqty != null;
        const sc = scope[key] || {}, it = itemOf(key, c.trade);
        return {
          key, id: c.id, name: c.name, unit: c.unit, factor, qty: cqty, trade: c.trade, item: it.id, itemName: it.name, per: c.per || null,
          package: pkgIds.has(itemPkg[key]) ? itemPkg[key] : home, tradePackage: home,
          scope: sc.status || 'included', scopeNote: sc.note || '',
          rate: r ? r.rate : null, status: r ? r.status : null, source: r ? r.source : null,
          baseRate: r ? r.base : null, rateDate: r ? r.date : null, escalation: r ? r.factor : 1, escSeries: r ? r.series || null : null,
          rateLocation: r ? r.place : null, locationFactor: r ? r.locFactor : 1,
          cost: has ? cqty * r.rate : null, low: has ? cqty * r.low : null, high: has ? cqty * r.high : null,
        };
      });
      for (const c of components) if (c.per) {
        const base = components.find((x) => x.id === c.per);
        c.basis = base ? { name: base.name, unit: base.unit, qty: base.qty } : null;
      }
      return { e, qty, asm, components };
    });
    contractPrices(p.contracts && p.contracts.prices, priced, esc, estDate);
    const lines = priced.map(({ e, qty, asm, components }) => {
      const pr = components.filter((c) => c.cost != null);
      const sum = (k) => pr.reduce((a, c) => a + c[k], 0);
      return {
        code: e.code, name: e.nameBy ? e.nameBy(p, q) : e.name, unit: e.unit, qty, assembly: asm ? (asm.nameBy ? asm.nameBy(p, q) : asm.name) : null, components,
        cost: sum('cost'), low: sum('low'), high: sum('high'),
        pricedCount: pr.length, complete: pr.length === components.length,
        rate: pr.length && qty ? sum('cost') / qty : null,
      };
    });

    const own = (c) => [c.item, c.cost - c.low, c.high - c.cost, c.status === 'placeholder'];
    let gcSpread = [];
    const contrib = (c) => (c.cost == null ? [] : c.trade === GC_TRADE && c.pct ? gcSpread : [own(c)]);
    const spreadOf = (comps) => comps.reduce((m, c) => addSpreads(m, contrib(c)), new Map());

    const d1raw = divisionOne(result, rateSet && rateSet.divisionOne, sched, rates, divisionOneMode);
    const d1all = (() => {
      if (!d1raw) return null;
      const date = ym(rateSet.date), S = seriesFor(esc, '01', date, estDate), f = escalationFactor(date, estDate, S.esc);
      const lf = locationFactor(rateSet.location || null, loc, rateSet.locationIndex), k = f * lf;
      if (Math.abs(k - 1) < 1e-12) return d1raw;
      const items = d1raw.items.map((x) => (x.status === 'yours' ? x : { ...x, rate: x.rate * k, cost: x.cost * k, low: x.low * k, high: x.high * k }));
      const sum = (key) => items.reduce((a, x) => a + x[key], 0);
      return { ...d1raw, items, cost: sum('cost'), low: sum('low'), high: sum('high'), escalation: f, locationFactor: lf };
    })();
    const d1 = d1all && rateSet.divisionOne.inUse && !gcPct && rates['oncost.gc'] == null ? d1all : null;
    if (d1) {
      const home = tradeToPkg[GC_TRADE] || 'unassigned';
      const comps = d1.items.map((x) => {
        const sc = scope[x.key] || {};
        return { key: x.key, id: x.id, name: x.name, unit: x.unit, factor: 1, qty: x.qty, trade: GC_TRADE, item: x.item, itemName: x.itemName, per: null,
          package: pkgIds.has(itemPkg[x.key]) ? itemPkg[x.key] : home, tradePackage: home, scope: sc.status || 'included', scopeNote: sc.note || '',
          rate: x.rate, status: x.status, source: x.source, baseRate: x.rate, rateDate: null, escalation: 1, escSeries: null, rateLocation: null, locationFactor: 1,
          cost: x.cost, low: x.low, high: x.high, window: [x.from, x.to], working: x.working };
      });
      const sumC = (k) => comps.reduce((a, c) => a + c[k], 0);
      lines.push({ code: GC_CODE, name: 'General conditions (Division 01)', unit: '$', qty: null, assembly: null, components: comps,
        cost: sumC('cost'), low: sumC('low'), high: sumC('high'), pricedCount: comps.length, complete: true, rate: null, generalConditions: true, itemised: true });
    } else {
      const others = lines.flatMap((l) => l.components).filter((c) => c.cost != null && c.trade !== GC_TRADE);
      const basis = others.reduce((a, c) => a + c.cost, 0), bLow = others.reduce((a, c) => a + c.low, 0), bHigh = others.reduce((a, c) => a + c.high, 0);
      const def = rateSet && rateSet.generalConditions, mine = rates['oncost.gc'];
      const g = mine != null ? { pct: mine, low: mine, high: mine, status: 'yours', source: 'Entered in the tool' }
        : def ? { pct: def.pct, low: def.low ?? def.pct, high: def.high ?? def.pct, status: def.status, source: def.source } : null;
      const key = `${GC_CODE}.item`, home = tradeToPkg[GC_TRADE] || 'unassigned', sc = scope[key] || {};
      const c = {
        key, id: 'item', name: (def && def.name) || 'General conditions (% of the other trades)', unit: '$', factor: 1, qty: basis,
        trade: GC_TRADE, item: key, itemName: null, per: null, pct: true,
        package: pkgIds.has(itemPkg[key]) ? itemPkg[key] : home, tradePackage: home,
        scope: sc.status || 'included', scopeNote: sc.note || '',
        rate: g ? g.pct : null, status: g ? g.status : null, source: g ? g.source : null,
        baseRate: g ? g.pct : null, rateDate: null, escalation: 1, escSeries: null, rateLocation: null, locationFactor: 1,
        rateLow: g ? g.low : null, rateHigh: g ? g.high : null,
        cost: g ? basis * g.pct : null, low: g ? bLow * g.low : null, high: g ? bHigh * g.high : null,
      };
      lines.push({ code: GC_CODE, name: 'General conditions (Division 01)', unit: '$', qty: basis, assembly: null, components: [c],
        cost: c.cost || 0, low: c.low || 0, high: c.high || 0, pricedCount: g ? 1 : 0, complete: !!g, rate: g ? g.pct : null, generalConditions: true });
      if (g) gcSpread = [...entries(addSpreads(new Map(), others.map(own), g.pct)), [key, basis * (g.pct - g.low), basis * (g.high - g.pct), g.status === 'placeholder']];
    }
    for (const l of lines) Object.assign(l, span(l.cost, spreadOf(l.components)));

    const pk = new Map(template.packages.map((x) => [x.id, { id: x.id, name: x.name, mf: x.mf, components: [], cost: 0, low: 0, high: 0, pricedCount: 0, inScope: 0, notInScope: 0 }]));
    pk.set('unassigned', { id: 'unassigned', name: 'Unassigned (trade not in this template)', mf: '', components: [], cost: 0, low: 0, high: 0, pricedCount: 0, inScope: 0, notInScope: 0 });
    for (const l of lines) for (const c of l.components) {
      const P = pk.get(c.package);
      P.components.push({ ...c, element: l.code, elementName: l.name });
      if (c.cost != null) {
        P.cost += c.cost; P.low += c.low; P.high += c.high; P.pricedCount++;
        if (c.scope === 'included') P.inScope += c.cost; else P.notInScope += c.cost;
      }
    }
    for (const P of pk.values()) {
      const by = new Map();
      for (const c of P.components) {
        const id = `${c.item}|${c.unit}`;
        if (!by.has(id)) by.set(id, { id, item: c.item, name: c.itemName || c.name, unit: c.unit, trades: [], components: [],
          qty: 0, cost: 0, low: 0, high: 0, pricedCount: 0, inScope: 0, unquantified: 0, basis: null });
        const I = by.get(id);
        I.components.push(c);
        if (!I.trades.includes(c.trade)) I.trades.push(c.trade);
        if (c.qty == null) I.unquantified++; else I.qty += c.qty;
        if (c.cost != null) { I.cost += c.cost; I.low += c.low; I.high += c.high; I.pricedCount++; if (c.scope === 'included') I.inScope += c.cost; }
        if (c.basis && c.basis.qty != null && c.qty != null) {
          I.basis = I.basis || { name: c.basis.name, unit: c.basis.unit, qty: 0 };
          I.basis.qty += c.basis.qty;
        }
      }
      P.items = [...by.values()].map((I) => {
        const names = new Set(I.components.map((c) => c.name)), scopes = new Set(I.components.map((c) => c.scope));
        const rates = new Set(I.components.filter((c) => c.rate != null).map((c) => +c.rate.toFixed(6)));
        const statuses = new Set(I.components.filter((c) => c.status).map((c) => c.status));
        return { ...I, name: names.size === 1 ? I.components[0].name : I.name, qty: I.unquantified === I.components.length ? null : I.qty,
          rate: I.pricedCount && I.qty ? I.cost / I.qty : null, uniformRate: rates.size <= 1,
          status: statuses.size === 1 ? [...statuses][0] : statuses.size ? 'mixed' : null,
          scope: scopes.size === 1 ? [...scopes][0] : 'mixed',
          elements: [...new Set(I.components.map((c) => c.element))] };
      }).sort((a, b) => b.cost - a.cost || (b.qty || 0) - (a.qty || 0));
      const lead = P.items.find((x) => x.qty != null && x.qty > 0);
      P.measure = lead ? { name: lead.name, unit: lead.unit, qty: lead.qty, item: lead.id, rate: P.pricedCount ? P.cost / lead.qty : null } : null;
      Object.assign(P, span(P.cost, spreadOf(P.components)));
      for (const I of P.items) Object.assign(I, span(I.cost, spreadOf(I.components)));
    }
    const div = (x) => (x.id === 'unassigned' ? Infinity : /^\d+/.test(x.mf || '') ? parseInt(x.mf, 10) : 1e6);
    const packages = [...pk.values()].filter((x) => x.id !== 'unassigned' || x.components.length)
      .map((x, i) => [x, i]).sort((a, b) => div(a[0]) - div(b[0]) || a[1] - b[1]).map(([x]) => x);
    const all = lines.flatMap((l) => l.components);
    const total = lines.reduce((a, l) => a + l.cost, 0);
    const byStatus = {};
    for (const c of all) if (c.cost != null) byStatus[c.status] = (byStatus[c.status] || 0) + c.cost;
    const mk = rateSet && rateSet.market ? rateSet.market : null;
    const marketOn = (amount) => (mk ? [['market', amount * (mk.down || 0), amount * (mk.up || 0)]] : []);
    let S = addSpreads(spreadOf(all), marketOn(total));
    const { low, high } = span(total, S);

    const oncosts = [];
    let gt = total, gl = low, gh = high;
    const design = p && p.design === 'repeated' ? 'repeated' : 'new';
    for (const o0 of (rateSet && rateSet.oncosts) || []) {
      const o1 = o0.byDesign ? { ...o0, ...(o0.byDesign[design] || o0.byDesign.new), design } : o0;
      const fits = !o1.only || Object.entries(o1.only).every(([path, want]) => {
        const v = path.split('.').reduce((x, k) => (x == null ? x : x[k]), p);
        return Array.isArray(want) ? want.includes(v) : v === want;
      });
      const o = fits ? o1 : { ...o1, pct: 0, low: 0, high: 0 };
      const mine = fits ? rates[`oncost.${o.id}`] : undefined;
      const timed = o.annual != null && sched;
      const months = timed ? sched.toMidpoint : o.months || 0;
      const fm = (v, m) => (o.annual != null ? Math.pow(1 + v, m / 12) - 1 : v), f = (v) => fm(v, months);
      const pct = f(mine != null ? mine : o.annual != null ? o.annual : o.pct);
      const pl = f(mine != null ? mine : o.low ?? o.pct), ph = f(mine != null ? mine : o.high ?? o.pct);
      oncosts.push({ id: o.id, name: o.name, ...(o.design ? { design: o.design } : {}), pct, base: gt, amount: gt * pct, status: mine != null ? 'yours' : o.status, source: mine != null ? 'Entered in the tool' : o.source,
        input: mine != null ? mine : (o.annual != null ? o.annual : o.pct), annual: o.annual != null, months, scheduled: !!timed });
      const mine$ = [o.id, gt * (pct - pl), gt * (ph - pct), mine == null && o.status === 'placeholder'];
      const own$ = timed ? [mine$, ['schedule', gt * (pct - fm(mine != null ? mine : o.annual, sched.toMidpointLow)), gt * (fm(mine != null ? mine : o.annual, sched.toMidpointHigh) - pct)]] : [mine$];
      const line = span(gt * pct, addSpreads(addSpreads(new Map(), entries(S), pct), own$));
      S = addSpreads(addSpreads(new Map(), entries(S), 1 + pct), own$);
      gt += gt * pct;
      ({ low: gl, high: gh } = span(gt, S));
      Object.assign(oncosts[oncosts.length - 1], { running: gt, runningLow: gl, runningHigh: gh, low: line.low, high: line.high });
    }
    const rangeName = (k) => (k === 'market' ? 'Market band' : k === 'schedule' ? 'Construction schedule (months to midpoint)' : (rateSet && rateSet.items[k] && rateSet.items[k].name)
      || ((rateSet && rateSet.oncosts) || []).filter((o) => o.id === k).map((o) => o.name)[0]
      || (all.find((c) => c.item === k) || {}).name || k);
    const driver = ([k, s]) => ({ key: k, name: rangeName(k), down: s.d, up: s.u });
    const ph = together(S), members = [...S].filter(([, s]) => s.ph && s.d + s.u > 0).map(driver)
      .map((x) => ({ ...x, share: (x.down + x.up) / (ph.d + ph.u) })).sort((a, b) => b.share - a.share);
    const sources = [...S].filter(([, s]) => !s.ph).map(driver)
      .concat(members.length ? [{ key: 'placeholders', name: 'Placeholder figures ⚑, moving together', down: ph.d, up: ph.u, members }] : []);
    const v2 = sources.reduce((a, s) => a + s.down * s.down + s.up * s.up, 0);
    const range = {
      method: 'placeholdersTogether', market: mk ? { down: mk.down, up: mk.up, status: mk.status, source: mk.source } : null,
      drivers: sources.map((x) => ({ ...x, share: v2 ? (x.down * x.down + x.up * x.up) / v2 : 0 }))
        .filter((x) => x.share > 0).sort((a, b) => b.share - a.share),
    };

    const bench = benchmark(rateSet && rateSet.benchmarks, q, p, lines, total);
    const rangeOf = (comps, amount, sub) => span(amount, addSpreads(spreadOf(comps), sub ? marketOn(amount) : []));
    const subtotals = ladder(q, lines, all, total, low, high, oncosts, bench, rates, rangeOf, d1, rateSet);

    const out = {
      template: template.name, rateSet: rateSet ? rateSet.name : null, rateSetDate: rateSet ? rateSet.date || null : null, rateSetUpdated: rateSet ? rateSet.updated || null : null, elements: lines, packages, total, low, high,
      oncosts, grandTotal: gt, grandLow: gl, grandHigh: gh, range, schedule: sched, divisionOne: d1all, divisionOneInUse: !!d1,
      spreads: entries(S),
      packageTotal: packages.reduce((a, x) => a + x.cost, 0),
      inScopeTotal: packages.reduce((a, x) => a + x.inScope, 0),
      notInScopeTotal: packages.reduce((a, x) => a + x.notInScope, 0),
      componentCount: all.length,
      pricedCount: all.filter((c) => c.cost != null).length,
      inputIssues: mine0.issues,
      unquantified: all.filter((c) => c.qty == null).length,
      costByStatus: byStatus,
      escalation: esc ? { estimateDate: estDate, annual: esc.annual, method: esc.index && Object.keys(esc.index).length && rates['escalation.annual'] == null ? 'index' : 'annual',
        status: esc.status, source: esc.source, disclaimer: esc.disclaimer || null, indexName: esc.indexName || null,
        byDivision: !!(esc.divisions && Object.keys(esc.divisions).length && rates['escalation.annual'] == null),
        lastIndex: esc.index && Object.keys(esc.index).length ? Object.keys(esc.index).sort().pop() : null,
        escalated: all.filter((c) => c.cost != null && Math.abs(c.escalation - 1) > 1e-9).length } : null,
      location: { project: loc, rates: rateSet ? rateSet.location || null : null,
        adjusted: all.filter((c) => c.cost != null && Math.abs(c.locationFactor - 1) > 1e-9).length },
      checks: ((rateSet && rateSet.checks) || []).map((ch) => {
        const measured = all.filter((c) => ch.trades.includes(c.trade) && c.cost != null).reduce((a, c) => a + c.cost, 0);
        const above = q.geaAbove || 0, below = Math.max(0, (q.gea || 0) - above);
        const allowance = (ch.aboveGrade || 0) * above + (ch.belowGrade || 0) * below;
        return { id: ch.id, name: ch.name, measured, allowance, diff: measured - allowance,
          ratio: allowance ? measured / allowance : null, perM2: above + below ? measured / (above + below) : 0,
          aboveGrade: ch.aboveGrade, belowGrade: ch.belowGrade, areaAbove: above, areaBelow: below, source: ch.source, status: ch.status };
      }),
      benchmark: bench,
      subtotals,
    };
    out.spend = spend(out);
    return out;
  }

  function ladder(q, lines, all, total, low, high, oncosts, bench, rates, rangeOf, d1 = null, rateSet = null) {
    const gea = q.gea || 0, suites = q.suiteCount > 0 ? q.suiteCount : 0;
    const row = (o) => ({ ...o, perM2: gea ? o.amount / gea : null, perSuite: suites ? o.amount / suites : null });
    const sum = (ls, k) => ls.reduce((a, l) => a + l[k], 0);
    const siteLines = lines.filter((l) => /^G/.test(l.code));
    const gcC = all.filter((c) => c.trade === GC_TRADE && c.cost != null);
    const priced = all.filter((c) => c.cost != null), part = (comps) => { const a = sum(comps, 'cost'); return { amount: a, ...rangeOf(comps, a, false) }; };
    const siteC = siteLines.flatMap((l) => l.components).filter((c) => c.cost != null);
    const site = part(siteC), gc = part(gcC);
    const beforeC = priced.filter((c) => c.trade !== GC_TRADE), beforeAmt = total - gc.amount;
    const before = { amount: beforeAmt, ...rangeOf(beforeC, beforeAmt, true) };
    const siteSet = new Set(siteC), building = part(beforeC.filter((c) => !siteSet.has(c)));
    const gcItem = gcC.find((c) => c.pct) || all.find((c) => c.trade === GC_TRADE && c.pct);
    const out = [
      row({ id: 'building', kind: 'part', name: 'Building trades (excl. site work)', ...building, amount: before.amount - site.amount }),
      row({ id: 'site', kind: 'part', name: 'Site work (Uniformat G)', ...site }),
      row({ id: 'trades', kind: 'sub', name: 'Trades before general conditions', ...before }),
      row({ id: 'gc', kind: 'part', name: d1 ? `General conditions (Div 01), itemised: ${d1.tierName}` : 'General conditions (Div 01)', ...gc, oncost: 'gc',
        pct: gcItem && gcItem.rate != null ? gcItem.rate : d1 && before.amount ? gc.amount / before.amount : null,
        input: rates['oncost.gc'] != null ? rates['oncost.gc'] : gcItem ? gcItem.rate : null, itemised: !!d1,
        status: gcItem ? gcItem.status : d1 ? d1.status : null, source: gcItem ? gcItem.source : d1 ? rateSet.divisionOne.source : null }),
      row({ id: 'construction', kind: 'sub', name: 'Trade cost incl. general conditions', amount: total, low, high }),
    ];
    const late = (o) => o.id === 'contingency' || o.id === 'escalation' || o.id === 'changeOrders';
    let run = { amount: total, low, high }, hardDone = false;
    for (const o of oncosts) {
      if (late(o) && !hardDone && out[out.length - 1].kind !== 'sub') {
        out.push(row({ id: 'hard', kind: 'sub', name: 'Construction cost before contingencies and escalation', ...run }));
      }
      if (late(o)) hardDone = true;
      out.push(row({ id: o.id, kind: 'part', name: o.name, amount: o.amount, low: o.low, high: o.high,
        pct: o.pct, input: o.input, annual: o.annual, months: o.months, status: o.status, source: o.source, oncost: o.id }));
      run = { amount: o.running, low: o.runningLow, high: o.runningHigh };
    }
    out.push(row({ id: 'allin', kind: 'total', name: 'Total construction cost', ...run }));
    return out;
  }

  function benchmark(bm, q, p, lines, total) {
    if (!bm || !(q.suiteCount > 0)) return null;
    const unit = bm.perFt2 ? 10.7639 : 1;
    const n = q.storeysAbove, wood = p && p.structure && p.structure.aboveGrade;
    const band = bm.bands.find((b) => b.structure && b.structure === wood && n <= b.maxStoreys)
      || bm.bands.find((b) => !b.structure && n <= b.maxStoreys);
    if (!band) return null;
    const site = lines.filter((l) => /^G/.test(l.code)).reduce((a, l) => a + l.cost, 0);
    const gcCost = lines.flatMap((l) => l.components).filter((c) => c.trade === GC_TRADE && c.cost != null).reduce((a, c) => a + c.cost, 0);
    const before = total - gcCost;
    const gcPct = before > 0 ? gcCost / before : 0;
    const measured = (before - site) * (1 + gcPct);
    const above = q.geaAbove || 0, below = Math.max(0, (q.gea || 0) - above);
    const pk = bm.parking || { low: 0, high: 0 };
    const low = (above * band.low + below * pk.low) * unit, high = (above * band.high + below * pk.high) * unit;
    return { name: bm.name, source: bm.source, status: bm.status, band: band.name, parking: below > 0 ? pk.name : null,
      bandLow: band.low * unit, bandHigh: band.high * unit, parkingLow: pk.low * unit, parkingHigh: pk.high * unit,
      areaAbove: above, areaBelow: below, site, gc: gcPct,
      measured, low, high, perM2: q.gea ? measured / q.gea : 0,
      position: measured < low ? 'below' : measured > high ? 'above' : 'within',
      where: high > low ? (measured - low) / (high - low) : null,
      premiums: (bm.premiums || []).map((x) => ({ name: x.name, upTo: x.upTo * unit })) };
  }

  function surfaceCost(cost, contrib, elements) {
    const lines = new Map(cost.elements.map((l) => [l.code, l]));
    const pkgName = new Map(cost.packages.map((x) => [x.id, x.name]));
    const out = [];
    for (const e of elements) {
      const keys = e.parts || (typeof e.driver === 'string' ? [e.driver] : []);
      const m = keys.reduce((a, k) => a + (contrib[k] || 0), 0);
      const line = lines.get(e.code);
      if (!(m > 0) || !line || !(line.qty > 0)) continue;
      const f = m / line.qty;
      out.push({
        code: e.code, name: e.name, unit: e.unit, qty: m, share: f,
        cost: line.cost * f, low: line.low * f, high: line.high * f, complete: line.complete,
        components: line.components.map((c) => ({
          name: c.name, trade: c.trade, package: c.package, packageName: pkgName.get(c.package) || c.package,
          status: c.status, scope: c.scope, qty: c.qty == null ? null : c.qty * f, unit: c.unit,
          cost: c.cost == null ? null : c.cost * f,
        })),
      });
    }
    return out;
  }

  function combineRange(costs) {
    const total = costs.reduce((a, c) => a + c.grandTotal, 0);
    const m = costs.reduce((acc, c) => addSpreads(acc, c.spreads || []), new Map());
    const { low, high } = span(total, m);
    return { grandTotal: total, grandLow: low, grandHigh: high, spreads: entries(m) };
  }

  return { compute, schedule, divisionOne, tierMix, spend, SPEND_PHASE, combineRange, surfaceCost, escalationFactor, indexValue, seriesFor, locationFactor, GC_TRADE, GC_CODE };
})();

if (typeof module !== 'undefined') module.exports = Costing;
