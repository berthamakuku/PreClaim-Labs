/* PreClaim Synthetic Provider Network v1 and Network Early Warning Engine.
   Everything here is generated: no record comes from a real patient, provider, or insurer. */
(function (root) {
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function poisson(r, lam) {
    if (lam <= 0) return 0;
    if (lam > 40) { const n = Math.round(lam + Math.sqrt(lam) * gauss(r)); return n < 0 ? 0 : n; }
    let L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1;
  }
  function shuffle(a, r) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  const SPECIALTIES = [
    { id: "FM", name: "Family medicine", n: 8, procs: [["99213", "Office visit, established, low"], ["99214", "Office visit, established, moderate"], ["99395", "Preventive visit, 18 to 39"], ["36415", "Blood draw"]] },
    { id: "IM", name: "Internal medicine", n: 5, procs: [["99214", "Office visit, established, moderate"], ["99215", "Office visit, established, high"], ["80053", "Comprehensive metabolic panel"], ["93000", "Electrocardiogram"]] },
    { id: "PED", name: "Pediatrics", n: 4, procs: [["99392", "Preventive visit, age 1 to 4"], ["90460", "Vaccine administration"], ["99213", "Office visit, established, low"]] },
    { id: "OPT", name: "Optometry", n: 4, procs: [["92014", "Eye exam, established"], ["92004", "Eye exam, new"], ["92134", "Retinal imaging (OCT)"], ["92083", "Visual field test"]] },
    { id: "OPH", name: "Ophthalmology", n: 3, procs: [["92134", "Retinal imaging (OCT)"], ["67028", "Intravitreal injection"], ["66984", "Cataract surgery"], ["92014", "Eye exam, established"]] },
    { id: "ORTHO", name: "Orthopedics", n: 5, procs: [["73721", "MRI, knee"], ["20610", "Joint injection, major"], ["99204", "Office visit, new, moderate"], ["29881", "Knee arthroscopy"]] },
    { id: "CARD", name: "Cardiology", n: 4, procs: [["93306", "Echocardiogram"], ["78452", "Nuclear stress test"], ["93000", "Electrocardiogram"], ["99214", "Office visit, established, moderate"]] },
    { id: "DERM", name: "Dermatology", n: 4, procs: [["11102", "Skin biopsy"], ["17110", "Lesion destruction"], ["99213", "Office visit, established, low"]] },
    { id: "GI", name: "Gastroenterology", n: 4, procs: [["45378", "Colonoscopy"], ["43239", "Upper endoscopy with biopsy"], ["99214", "Office visit, established, moderate"]] },
    { id: "BH", name: "Behavioral health", n: 5, procs: [["90837", "Psychotherapy, 60 minutes"], ["90834", "Psychotherapy, 45 minutes"], ["90791", "Psychiatric evaluation"]] },
    { id: "PT", name: "Physical therapy", n: 4, procs: [["97110", "Therapeutic exercise"], ["97140", "Manual therapy"], ["97161", "PT evaluation"]] },
  ];
  const INSURERS = [
    { id: "INS-A", name: "Insurer A", type: "Medicare Part B" },
    { id: "INS-B", name: "Insurer B", type: "Medicaid managed care" },
    { id: "INS-C", name: "Insurer C", type: "Commercial" },
    { id: "INS-D", name: "Insurer D", type: "Commercial" },
    { id: "INS-E", name: "Insurer E", type: "Medicare Advantage" },
    { id: "INS-F", name: "Insurer F", type: "Marketplace" },
    { id: "INS-G", name: "Insurer G", type: "Medicaid managed care" },
    { id: "INS-H", name: "Insurer H", type: "Vision plan" },
  ];
  const CATS = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9"];
  const CARC_OF = { C1: ["27", ""], C2: ["22", ""], C3: ["197", "N54"], C4: ["11", "M76"], C5: ["97", ""], C6: ["50", ""], C7: ["16", "M127"], C8: ["16", "MA130"], C9: ["170", ""] };
  const BASE_MIX = { C1: 0.24, C2: 0.1, C3: 0.12, C4: 0.14, C5: 0.1, C6: 0.1, C7: 0.06, C8: 0.11, C9: 0.03 };
  const DIVISIONS = ["New England", "Middle Atlantic", "East North Central", "West North Central", "South Atlantic", "East South Central", "West South Central", "Mountain", "Pacific"];
  const WEEKS = 52;
  const START = Date.UTC(2026, 0, 5); // Monday, January 5, 2026

  // Injected insurer rule changes: the ground truth the engine must find.
  const CHANGES = [
    { id: "CHG-01", ins: "INS-C", code: "73721", cat: "C3", week: 14, pp: 20, text: "began requiring prior authorization for knee MRI" },
    { id: "CHG-02", ins: "INS-F", code: "92134", cat: "C4", week: 18, pp: 15, text: "began denying retinal imaging without a specific supporting diagnosis" },
    { id: "CHG-03", ins: "INS-E", code: "93306", cat: "C3", week: 22, pp: 25, text: "added echocardiograms to its prior authorization list" },
    { id: "CHG-04", ins: "INS-B", code: "90837", cat: "C5", week: 16, pp: 12, text: "began limiting 60-minute psychotherapy sessions" },
    { id: "CHG-05", ins: "INS-D", code: "99214", cat: "C7", week: 26, pp: 6, text: "began requesting visit notes for moderate-level office visits" },
    { id: "CHG-06", ins: "INS-G", code: "97110", cat: "C3", week: 20, pp: 18, text: "began requiring authorization renewal for therapeutic exercise" },
    { id: "CHG-07", ins: "INS-A", code: "20610", cat: "C4", week: 30, pp: 10, text: "began denying joint injections billed without a laterality modifier" },
    { id: "CHG-08", ins: "INS-C", code: "11102", cat: "C6", week: 28, pp: 8, text: "tightened medical necessity review for skin biopsies" },
    { id: "CHG-09", ins: "INS-F", code: "45378", cat: "C2", week: 34, pp: 15, text: "began denying screening colonoscopies routed as diagnostic" },
    { id: "CHG-10", ins: "INS-E", code: "67028", cat: "C3", week: 24, pp: 30, text: "added intravitreal injections to step-therapy authorization" },
    { id: "CHG-11", ins: "INS-H", code: "92014", cat: "C2", week: 32, pp: 12, text: "began rejecting medical eye exams billed to the vision plan" },
    { id: "CHG-12", ins: "INS-D", code: "93000", cat: "C9", week: 38, pp: 5, text: "began denying electrocardiograms interpreted by providers not enrolled for that service" },
  ];

  function makePractices(seed) {
    const r = rng(seed); const P = []; let k = 0;
    for (const s of SPECIALTIES) for (let i = 0; i < s.n; i++) {
      k++;
      const weekly = Math.round(70 + r() ** 1.8 * 1300); // about 300 to 6,000 lines a month
      const eye = s.id === "OPT" || s.id === "OPH";
      let pool = INSURERS.filter((x) => x.id !== "INS-H"); pool = shuffle(pool, r);
      const nIns = 5 + Math.floor(r() * 3);
      const ins = pool.slice(0, nIns).map((x) => x.id);
      if (eye) ins.push("INS-H");
      const w = ins.map(() => 0.3 + r()); const tw = w.reduce((a, b) => a + b, 0);
      P.push({ id: "P" + String(k).padStart(2, "0"), token: "p_" + Math.floor(r() * 16 ** 6).toString(16).padStart(6, "0"), spec: s.id, specName: s.name, div: 1 + Math.floor(r() * 9), rural: r() < 0.3, providers: 1 + Math.floor(r() ** 2 * 24), weekly, ins, share: Object.fromEntries(ins.map((x, j) => [x, w[j] / tw])), procs: s.procs.map((p) => p[0]) });
    }
    return P;
  }

  // Generate weekly contribution records: practice x insurer x procedure x week, adjudicated lines and denied lines per category.
  function generate({ seed = 2026, changes = CHANGES, practices = null } = {}) {
    const r = rng(seed * 7 + 1);
    const P = practices || makePractices(seed);
    const baseRate = {}; // insurer x category base rate
    for (const ins of INSURERS) { const tot = 0.06 + r() * 0.1; for (const c of CATS) baseRate[ins.id + c] = tot * BASE_MIX[c] * (0.6 + r() * 0.8); }
    const pracMult = Object.fromEntries(P.map((p) => [p.id, 0.7 + r() * 0.6]));
    // Insurer changes roll out over several weeks (contract renewals, regions), so practices are hit at different times.
    const rollout = {};
    for (const ch of changes) { rollout[ch.id] = {}; for (const p of P) rollout[ch.id][p.id] = ch.week + Math.floor(r() * 7); }
    const recs = []; // {p, ins, code, w, n, d:{cat:count}}
    for (const p of P) {
      const spec = SPECIALTIES.find((s) => s.id === p.spec);
      const pw = spec.procs.map((_, i) => 1 / (i + 1)); const pt = pw.reduce((a, b) => a + b, 0);
      for (const ins of p.ins) for (let pi = 0; pi < p.procs.length; pi++) {
        const code = p.procs[pi];
        if (ins === "INS-H" && !["92014", "92004"].includes(code)) continue;
        if (ins !== "INS-H" && (p.spec === "OPT") && code === "92014" && r() < 0) continue;
        const lam = p.weekly * p.share[ins] * pw[pi] / pt;
        for (let w = 0; w < WEEKS; w++) {
          const season = 1 + 0.08 * Math.sin((w / 52) * 2 * Math.PI);
          const n = poisson(r, lam * season); if (!n) continue;
          const d = {};
          for (const c of CATS) {
            let pr = baseRate[ins + c] * pracMult[p.id];
            for (const ch of changes) if (ch.ins === ins && ch.code === code && ch.cat === c && w >= rollout[ch.id][p.id]) pr += ch.pp / 100;
            const k = poisson(r, n * Math.min(pr, 0.95)); if (k) d[c] = Math.min(k, n);
          }
          recs.push({ p: p.id, ins, code, w, n, d });
        }
      }
    }
    return { practices: P, recs, changes, rollout };
  }

  // Build cell series. key -> {n:Float64Array, d:Float64Array, b:Int16Array(breadth)}
  function poolCells(data, practiceSet) {
    const cells = new Map(); const vol = new Map();
    for (const r of data.recs) {
      if (practiceSet && !practiceSet.has(r.p)) continue;
      const vk = r.ins + "|" + r.code;
      if (!vol.has(vk)) vol.set(vk, new Float64Array(WEEKS));
      vol.get(vk)[r.w] += r.n;
      for (const c in r.d) {
        const k = vk + "|" + c;
        if (!cells.has(k)) cells.set(k, { d: new Float64Array(WEEKS), b: new Int16Array(WEEKS) });
        const C = cells.get(k); C.d[r.w] += r.d[c]; C.b[r.w] += 1;
      }
    }
    for (const [k, C] of cells) C.n = vol.get(k.split("|").slice(0, 2).join("|"));
    return cells;
  }
  function practiceCells(data, pid) {
    const cells = new Map(); const vol = new Map();
    for (const r of data.recs) {
      if (r.p !== pid) continue;
      const vk = r.ins + "|" + r.code;
      if (!vol.has(vk)) vol.set(vk, new Float64Array(WEEKS)); vol.get(vk)[r.w] += r.n;
      for (const c in r.d) { const k = vk + "|" + c; if (!cells.has(k)) cells.set(k, { d: new Float64Array(WEEKS), b: new Int16Array(WEEKS) }); cells.get(k).d[r.w] += r.d[c]; cells.get(k).b[r.w] = 1; }
    }
    for (const [k, C] of cells) C.n = vol.get(k.split("|").slice(0, 2).join("|"));
    return cells;
  }

  const DEF = { base: 12, lag: 2, k: 0.5, breadth: 3, minN: 30, minBase: 30, floor: 0.005 };

  // CUSUM over one cell; returns series and signal weeks.
  function cusum(C, h, o = DEF) {
    const S = new Float64Array(WEEKS), P0 = new Float64Array(WEEKS), sig = []; let s = 0, cool = -1;
    for (let t = 0; t < WEEKS; t++) {
      let bn = 0, bd = 0;
      for (let j = t - o.lag - o.base; j < t - o.lag; j++) if (j >= 0) { bn += C.n[j]; bd += C.d[j]; }
      if (bn < o.minBase) { S[t] = 0; continue; }
      const p0 = Math.max(bd / bn, o.floor); P0[t] = p0;
      const n = C.n[t]; if (!n) { S[t] = s; continue; }
      const z = (C.d[t] - n * p0) / Math.sqrt(n * p0 * (1 - p0));
      s = Math.max(0, s + z - o.k); S[t] = s;
      if (s > h && C.b[t] >= o.breadth && n >= o.minN && t > cool) { sig.push(t); cool = t + 8; s = 0; }
    }
    return { S, P0, sig };
  }

  const FIRST = DEF.base + DEF.lag; // first week a baseline exists
  function runAll(cells, h, o) { const out = []; for (const [k, C] of cells) { const r = cusum(C, h, o); for (const t of r.sig) out.push({ key: k, t }); } return out; }

  // Smallest threshold meeting the false alarm target (at most one per 4 weeks across the cells monitored).
  function calibrate(cellsNull, o, target) {
    const weeks = WEEKS - FIRST; const allowed = target ?? weeks / 4;
    for (let h = 2; h <= 60; h += 0.5) { const fa = runAll(cellsNull, h, o).length; if (fa <= allowed) return { h, fa, allowed }; }
    return { h: 60, fa: NaN, allowed };
  }

  function truthFor(key, changes) { const [ins, code, cat] = key.split("|"); return changes.find((c) => c.ins === ins && c.code === code && c.cat === cat); }

  // Full detection study: network versus single practice.
  function study({ seed = 2026, size = 50, onStep } = {}) {
    const allP = makePractices(seed);
    const r = rng(seed + 99); const order = shuffle(allP.map((p) => p.id), r);
    const ids = new Set(size >= allP.length ? allP.map((p) => p.id) : order.slice(0, size));
    const live = generate({ seed, practices: allP });
    const nul = generate({ seed: seed + 1000, practices: allP, changes: [] });
    onStep && onStep("Calibrating network threshold");
    const netNull = poolCells(nul, ids);
    const cal = calibrate(netNull, DEF);
    const netLive = poolCells(live, ids);
    const sigs = runAll(netLive, cal.h, DEF);
    onStep && onStep("Calibrating single-practice threshold");
    const so = { ...DEF, breadth: 1, minN: 1, minBase: 10 };
    const pIds = [...ids];
    const nullCellsByP = pIds.map((pid) => practiceCells(nul, pid));
    let hs = 60;
    for (let h = 2; h <= 60; h += 0.5) {
      let fa = 0; for (const c of nullCellsByP) fa += runAll(c, h, so).length;
      if (fa / pIds.length <= (WEEKS - FIRST) / 4) { hs = h; break; }
    }
    onStep && onStep("Running detection");
    const results = live.changes.map((ch) => {
      const key = ch.ins + "|" + ch.code + "|" + ch.cat;
      const net = sigs.filter((s) => s.key === key && s.t >= ch.week).map((s) => s.t)[0];
      const affected = pIds.filter((pid) => { const p = allP.find((x) => x.id === pid); return p.ins.includes(ch.ins) && p.procs.includes(ch.code); });
      const starts = affected.map((pid) => live.rollout[ch.id][pid]);
      const single = affected.map((pid, i) => { const c = practiceCells(live, pid).get(key); if (!c) return null; const s = cusum(c, hs, so).sig.filter((t) => t >= starts[i])[0]; return s == null || s - starts[i] >= 12 ? null : s - starts[i]; });
      const delays = single.filter((x) => x != null).map((t) => (t + 1) * 7).sort((a, b) => a - b);
      const netOk = net != null && net - ch.week < 12;
      const netDelay = netOk ? (net - ch.week + 1) * 7 : null;
      const alertWeek = netOk ? net + 1 : null; // alert reaches members the week after the signal
      const warned = netOk ? starts.filter((s) => s >= alertWeek).length : 0;
      const median = (a) => { a = [...a].sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
      // Exposure: weeks a practice keeps billing under the new rule before it knows. Alone: until its own signal (12 weeks if never).
      // In the network: until the earlier of its own signal and the network alert (zero if the alert arrives before the change reaches it).
      let exAlone = [], exNet = [], lostAlone = 0, lostNet = 0;
      affected.forEach((pid, i) => {
        const own = single[i] == null ? 12 : single[i] + 1;
        const viaNet = alertWeek == null ? own : Math.max(0, Math.min(own, alertWeek - starts[i]));
        exAlone.push(own * 7); exNet.push(viaNet * 7);
        const vol = (w0, wk) => live.recs.reduce((t, r) => t + (r.p === pid && r.ins === ch.ins && r.code === ch.code && r.w >= w0 && r.w < w0 + wk ? r.n : 0), 0);
        lostAlone += vol(starts[i], own) * ch.pp / 100; lostNet += vol(starts[i], viaNet) * ch.pp / 100;
      });
      return { ...ch, affected: affected.length, netDelay, netWeek: net, alertWeek, warned, singleMedian: median(delays), singleDetected: delays.length, never: affected.length - delays.length, exposureAlone: median(exAlone), exposureNet: median(exNet), deniedAlone: Math.round(lostAlone), deniedNet: Math.round(lostNet) };
    });
    const fa = sigs.filter((s) => { const ch = truthFor(s.key, live.changes); return !ch || s.t < ch.week; });
    return { size: ids.size, h: cal.h, hs, falseAlarms: fa.length, faPer4: fa.length / ((WEEKS - FIRST) / 4), results, sigs, live, netLive, ids };
  }

  // Sample remittance file (X12 835) for one synthetic practice.
  function sample835(seed = 7) {
    const r = rng(seed); const ins = ["Insurer C", "Insurer F", "Insurer A", "Insurer B"];
    const rows = [
      ["73721", "", "CO", "197", "N54", 1450], ["92134", "RT", "CO", "11", "M76", 62], ["99214", "", "CO", "45", "", 38], ["99214", "", "PR", "3", "", 30],
      ["20610", "", "CO", "4", "", 118], ["90837", "", "CO", "97", "", 140], ["97110", "", "CO", "197", "", 66], ["93306", "", "CO", "170", "", 420],
      ["11102", "", "CO", "50", "", 155], ["45378", "", "CO", "22", "", 780], ["99213", "", "CO", "27", "", 92], ["99395", "", "CO", "204", "N130", 210],
      ["99214", "25", "CO", "16", "M127", 133], ["36415", "", "CO", "18", "", 12], ["92014", "", "CO", "109", "", 128], ["99215", "", "CO", "29", "", 188],
      ["67028", "LT", "CO", "198", "", 1960], ["80053", "", "CO", "151", "", 21], ["99204", "", "CO", "31", "", 246], ["43239", "", "CO", "252", "", 690],
      ["90834", "", "CO", "119", "", 110], ["97140", "", "OA", "23", "", 40], ["99213", "", "CO", "45", "", 44], ["78452", "", "CO", "197", "N54", 980],
    ];
    const pad = (s, n) => String(s).padEnd(n, " ");
    let x = `ISA*00*${pad("", 10)}*00*${pad("", 10)}*ZZ*${pad("SYNTHPAYER", 15)}*ZZ*${pad("SYNTHPRACTICE", 15)}*260601*1200*^*00501*000000101*0*T*:~`;
    x += "GS*HP*SYNTHPAYER*SYNTHPRACTICE*20260601*1200*101*X*005010X221A1~ST*835*0001~BPR*I*0*C*NON************20260601~TRN*1*SYNTH0001*1999999999~";
    let n = 0;
    ins.forEach((name, ii) => {
      x += `N1*PR*${name.toUpperCase()}~N1*PE*SYNTHETIC PRACTICE*XX*0000000000~`;
      rows.filter((_, i) => i % ins.length === ii).forEach((row, j) => {
        n++; const [code, mod, g, carc, rarc, amt] = row; const paid = g === "CO" && carc === "45" ? amt * 2 : 0;
        x += `CLP*SYN${String(n).padStart(4, "0")}*${paid ? 1 : 4}*${(amt + paid).toFixed(2)}*${paid.toFixed(2)}**12*SYNCLM${n}~`;
        x += `SVC*HC:${code}${mod ? ":" + mod : ""}*${(amt + paid).toFixed(2)}*${paid.toFixed(2)}**1~DTM*472*202605${String(1 + Math.floor(r() * 28)).padStart(2, "0")}~CAS*${g}*${carc}*${amt.toFixed(2)}~`;
        if (rarc) x += `LQ*HE*${rarc}~`;
      });
    });
    x += "SE*0*0001~GE*1*101~IEA*1*000000101~";
    return x.replace(/~/g, "~\n");
  }

  const weekDate = (w) => new Date(START + w * 7 * 864e5);
  const api = { rng, SPECIALTIES, INSURERS, CATS, CHANGES, DIVISIONS, WEEKS, FIRST, DEF, CARC_OF, makePractices, generate, poolCells, practiceCells, cusum, calibrate, runAll, study, sample835, weekDate, truthFor };
  if (typeof module !== "undefined") module.exports = api; else root.PCNet = api;
})(typeof window !== "undefined" ? window : globalThis);
