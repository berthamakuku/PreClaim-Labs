{
const CONTACT_EMAIL = ""; // project email: add when the domain is live
const Std = window.PCStd, Net = window.PCNet;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n, d = 0) => (n == null || isNaN(n) ? "–" : Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }));
const pct = (n, d = 0) => (n == null || isNaN(n) ? "–" : fmt(n * 100, d) + "%");
const store = { get(k, d) { try { const v = localStorage.getItem("pc:" + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("pc:" + k, JSON.stringify(v)); } catch {} } };
const insName = (id) => Net.INSURERS.find((x) => x.id === id)?.name || id;
const insType = (id) => Net.INSURERS.find((x) => x.id === id)?.type || "";
const procName = (code) => { for (const s of Net.SPECIALTIES) for (const p of s.procs) if (p[0] === code) return p[1]; return ""; };
const dateStr = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const bars = (rows, max, opts = {}) => rows.map(([label, v, txt]) => `<div class="row"><span>${esc(label)}</span><div class="track"><div class="fill" style="width:${Math.max(0, Math.min(100, (v / (max || 1)) * 100))}%;${opts.color ? "background:" + opts.color : ""}"></div></div><b>${esc(txt ?? v)}</b></div>`).join("");

async function save(filename, text, type = "text/csv") {
  try { const d = await window.claude?.use?.("downloads"); if (d) { await d.save({ filename, data: text }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = filename; document.body.append(a); a.click(); a.remove(); } catch { copy(text); }
}
async function copy(text, btn) { try { await navigator.clipboard.writeText(text); if (btn) { const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => (btn.textContent = t), 1500); } } catch { if (btn) btn.textContent = "Copy blocked: select the text instead"; } }

/* ---------------- Router ---------------- */
const VIEWS = ["home", "translator", "network", "alerts", "transparency", "privacy", "readiness", "method", "about"];
const inited = {};
function route() {
  let h = location.hash.slice(1) || "home"; let anchor = null;
  if (!VIEWS.includes(h)) { anchor = h; h = "home"; }
  $$(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + h));
  $$("nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + h));
  if (!inited[h]) { inited[h] = true; INIT[h]?.(); }
  if (anchor) document.getElementById(anchor)?.scrollIntoView(); else window.scrollTo(0, 0);
}

/* ---------------- Shared network study (computed in the browser) ---------------- */
let NETCACHE = {};
function getStudy(size = 50, seed = 2026) {
  const k = size + ":" + seed;
  if (!NETCACHE[k]) NETCACHE[k] = Net.study({ seed, size });
  return NETCACHE[k];
}

/* ---------------- HOME ---------------- */
const INIT = {};
INIT.home = () => {
  drawHero();
  $("#specChips").innerHTML = Net.SPECIALTIES.map((s) => `<span>${esc(s.name)}</span>`).join("") + "<span>Community health centers</span><span>Rural clinics</span><span>Billing companies</span>";
  fetch("data/study.json").then((r) => r.json()).then(showSizes).catch(() => setTimeout(() => showSizes(null), 50));
};
function showSizes(data) {
  const runs = data ? data.runs : Object.fromEntries([50, 25, 10].map((s) => [s, getStudy(s)]));
  const rows = [50, 25, 10].map((s) => { const r = runs[s].results; const a = r.reduce((t, x) => t + x.deniedAlone, 0), b = r.reduce((t, x) => t + x.deniedNet, 0); return [s + " practices", a ? (a - b) / a : 0]; });
  $("#sizeBars").innerHTML = rows.map(([l, v]) => `<div class="row"><span>${l}</span><div class="track"><div class="fill" style="width:${Math.max(2, v * 100)}%"></div></div><span class="v">${pct(v)}</span></div>`).join("");
  $("#resBig").textContent = pct(rows[0][1]);
  const r50 = runs[50]; const det = r50.results.filter((x) => x.netDelay != null).length; const warned = r50.results.reduce((t, x) => t + x.warned, 0), aff = r50.results.reduce((t, x) => t + x.affected, 0);
  $("#resText").textContent = `In the 50-practice network the engine detected ${det} of 12 insurer changes within 12 weeks with ${r50.falseAlarms} false alarm${r50.falseAlarms === 1 ? "" : "s"} over 38 monitored weeks, and ${warned} of ${aff} affected practice exposures were warned before the change reached them.`;
}
function drawHero() {
  const svg = $("#heroNet"); const P = Net.makePractices(2026); const cx = 320, cy = 238;
  const specs = Net.SPECIALTIES; const pos = {};
  const hot = new Set(P.filter((p) => p.ins.includes("INS-D") && p.procs.includes("99214")).map((p) => p.id));
  let labels = "";
  specs.forEach((s, si) => {
    const a0 = (si / specs.length) * Math.PI * 2 - Math.PI / 2 + 0.2, members = P.filter((p) => p.spec === s.id);
    members.forEach((p, j) => { const a = a0 + (j - (members.length - 1) / 2) * 0.1; const rr = 112 + (j % 3) * 30; pos[p.id] = [cx + Math.cos(a) * rr * 1.32, cy + Math.sin(a) * rr]; });
    const lx = cx + Math.cos(a0) * 250, ly = cy + Math.sin(a0) * 205 + 4, c = Math.cos(a0);
    labels += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#8cc9c3" font-size="12.5" font-family="Inter" font-weight="500" text-anchor="${c > 0.35 ? "start" : c < -0.35 ? "end" : "middle"}">${esc(s.name)}</text>`;
  });
  let lines = "", dots = "", glow = "";
  for (const p of P) {
    const [x, y] = pos[p.id], h = hot.has(p.id), mx = (x + cx) / 2 + (y - cy) * 0.18, my = (y + cy) / 2 - (x - cx) * 0.18;
    lines += `<path d="M${cx} ${cy} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${h ? "url(#hot)" : "rgba(127,227,214,.22)"}" stroke-width="${h ? 2 : 1}"/>`;
    const r = 4.5 + Math.sqrt(p.providers) * 1.25;
    if (h) glow += `<circle cx="${x}" cy="${y}" r="${r + 12}" fill="url(#hg2)"/><circle class="pulse" cx="${x}" cy="${y}" r="6"/>`;
    dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${h ? "#ff7a5c" : "#58d6c6"}" stroke="#062e32" stroke-width="2.5"/>`;
  }
  svg.innerHTML = `<defs><radialGradient id="hg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#18a5a0" stop-opacity=".45"/><stop offset="1" stop-color="#18a5a0" stop-opacity="0"/></radialGradient><radialGradient id="hg2"><stop offset="0" stop-color="#ff7a5c" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a5c" stop-opacity="0"/></radialGradient><linearGradient id="hot" x1="0" x2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".6"/><stop offset="1" stop-color="#ff7a5c"/></linearGradient></defs><circle cx="${cx}" cy="${cy}" r="200" fill="url(#hg)"/><circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="rgba(127,227,214,.12)" stroke-dasharray="3 6"/><circle cx="${cx}" cy="${cy}" r="205" fill="none" stroke="rgba(127,227,214,.08)"/>${lines}${glow}${dots}${labels}<circle cx="${cx}" cy="${cy}" r="34" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="40" fill="none" stroke="rgba(255,255,255,.35)"/><text x="${cx}" y="${cy - 2}" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="800" font-size="13" fill="#05262a">PreClaim</text><text x="${cx}" y="${cy + 13}" text-anchor="middle" font-family="Inter" font-size="10" fill="#4b5a60">network</text>`;
  // who sees what
  const ring = (n, cx2, cy2, r) => Array.from({ length: n }, (_, i) => [cx2 + Math.cos((i / n) * 2 * Math.PI - Math.PI / 2) * r, cy2 + Math.sin((i / n) * 2 * Math.PI - Math.PI / 2) * r]);
  const pts = ring(12, 120, 100, 76);
  $("#vInsurer").innerHTML = pts.map(([x, y]) => `<line x1="120" y1="100" x2="${x}" y2="${y}" stroke="#0b5d63" stroke-width="1.6" opacity=".7"/>`).join("") + pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#2bb3a8"/><circle cx="${x + 5}" cy="${y - 5}" r="3.5" fill="#ff6b4a"/>`).join("") + `<circle cx="120" cy="100" r="26" fill="#0b5d63"/><text x="120" y="104" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="Inter">Insurer</text>`;
  $("#vPractice").innerHTML = pts.map(([x, y], i) => i === 0 ? "" : `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="var(--rule)" stroke-width="2" stroke-dasharray="3 3"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" fill="var(--soft)" font-family="Inter">?</text>`).join("") + `<line x1="120" y1="100" x2="${pts[0][0]}" y2="${pts[0][1]}" stroke="#0b5d63" stroke-width="1.6"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="11" fill="#2bb3a8"/><circle cx="${pts[0][0] + 6}" cy="${pts[0][1] - 6}" r="4" fill="#ff6b4a"/><circle cx="120" cy="100" r="26" fill="var(--mist)" stroke="var(--rule)"/><text x="120" y="104" text-anchor="middle" font-size="11" font-weight="700" fill="var(--soft)" font-family="Inter">Insurer</text><text x="${pts[0][0] + 18}" y="${pts[0][1] + 4}" font-size="11" font-weight="700" fill="var(--teal)" font-family="Inter">You</text>`;
}

/* Join form */
$("#joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = (id) => $("#" + id).value.trim(), c = (id) => $("#" + id).checked;
  const wants = [c("jPilot") && "joining the pilot network", c("jShare") && "sharing de-identified weekly denial counts", c("jFeedback") && "giving feedback on the demo", c("jResearch") && "using the public transparency data"].filter(Boolean);
  const note = `Hello Bertha,\n\nI'm ${v("jName")}${v("jRole") ? ", " + v("jRole") : ""} at ${v("jOrg")} (${v("jType")}${v("jSpec") ? ", " + v("jSpec") : ""}${v("jState") ? ", " + v("jState") : ""}).\n\nI saw the PreClaim Labs demo and I'm interested in ${wants.join(", ") || "learning more"}.${v("jMsg") ? "\n\nHow denials affect us today: " + v("jMsg") : ""}\n\nThis note expresses interest only and creates no obligation.\n\n${v("jName")}`;
  const out = $("#joinOut"); out.hidden = false;
  out.innerHTML = `<p><b>Your note is ready.</b> ${CONTACT_EMAIL ? "Copy it and send it to <a href=\"mailto:" + esc(CONTACT_EMAIL) + "\">" + esc(CONTACT_EMAIL) + "</a>." : "Copy it and send it to Bertha Makuku by email or LinkedIn."}</p><pre style="white-space:pre-wrap;background:var(--card);padding:14px;border-radius:10px;font:14px/1.5 Inter,sans-serif"></pre><button type="button" class="ghost" id="jCopy">Copy note</button>`;
  $("pre", out).textContent = note;
  $("#jCopy").onclick = (ev) => copy(note, ev.currentTarget);
});

/* ---------------- TRANSLATOR ---------------- */
let EVENTS = [], LINES = [];
INIT.translator = () => {
  $("#tFilter").innerHTML += Object.entries(Std.CATS).map(([k, c]) => `<option value="${k}">${k} ${esc(c.name)}</option>`).join("");
  const drop = $("#drop");
  ["dragover", "dragenter"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) readFile(f); });
  $("#file").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) readFile(f); });
  $("#s835").onclick = () => runTranslate(Net.sample835(), "Synthetic sample 835 remittance (4 fictional insurers, 24 service lines)", "835");
  $("#sCSV").onclick = () => runTranslate(sampleCSV(), "Synthetic sample remittance CSV", "csv");
  $("#tFilter").onchange = renderEvents; $("#tSearch").oninput = renderEvents;
  $("#tExport").onclick = () => save("preclaim-translated-denials.csv", toCSV(EVENTS));
  runTranslate(Net.sample835(), "Synthetic sample 835 remittance (4 fictional insurers, 24 service lines)", "835");
};
function sampleCSV() {
  const L = Std.parse835(Net.sample835()); const rows = ["claim_id,line_number,payer_name,procedure_code,modifiers,service_date,line_charge,line_paid,group_code,carc,rarc,adjustment_amount"];
  L.forEach((l) => l.adj.forEach((a) => rows.push([l.claim, 1, l.payer, l.code, l.mods.join(" "), l.date, l.charge, l.paid, a.group, a.carc, l.remarks.join(" "), a.amount].join(","))));
  return rows.join("\n");
}
function readFile(f) {
  if (f.size > 20e6) { $("#tSrc").textContent = "That file is over 20 MB. Split it and try again."; return; }
  const r = new FileReader(); r.onload = () => runTranslate(r.result, f.name, /\.csv$/i.test(f.name) ? "csv" : "auto"); r.readAsText(f);
}
function runTranslate(text, label, kind) {
  try {
    const isCSV = kind === "csv" || (kind === "auto" && !/^\s*ISA|~/.test(text.slice(0, 200)));
    if (isCSV && Std.PHI.test(text.split(/\r?\n/)[0])) throw new Error("This file has a column that looks like patient information (name, member ID, date of birth or address). Remove it and try again.");
    LINES = isCSV ? Std.parseCSV(text) : Std.parse835(text);
    if (!LINES.length) throw new Error("No service lines found. Check that this is an X12 835 file or the PreClaim CSV template.");
    EVENTS = Std.translate(LINES);
    $("#tSrc").textContent = "Showing: " + label;
  } catch (e) { $("#tSrc").textContent = e.message; EVENTS = []; LINES = []; }
  renderSummary(); renderEvents();
}
function renderSummary() {
  const E = EVENTS, n = E.length, prev = E.filter((e) => e.prev === "High").length, amt = E.reduce((t, e) => t + e.amount, 0), rev = E.filter((e) => e.review).length;
  $("#tKpi").innerHTML = [[n, "denial events on " + LINES.length + " service lines"], [pct(n ? prev / n : 0), "rated highly preventable", "hot"], ["$" + fmt(amt), "in denied amounts"], [rev, "flagged for human review"]].map(([v, l, c]) => `<div class="kpi"><b class="${c || ""}">${v}</b>${l}</div>`).join("");
  const by = (f) => { const m = {}; E.forEach((e) => (m[f(e)] = (m[f(e)] || 0) + 1)); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const cats = by((e) => e.cat), max = Math.max(1, ...cats.map((x) => x[1]));
  $("#tCats").innerHTML = bars(cats.map(([k, v]) => [Std.CATS[k].name, v]), max);
  const st = by((e) => e.stage); $("#tStages").innerHTML = bars(st.map(([k, v]) => [k, v]), Math.max(1, ...st.map((x) => x[1])));
}
function renderEvents() {
  const f = $("#tFilter").value, q = $("#tSearch").value.trim().toLowerCase();
  const rows = EVENTS.filter((e) => (!f || e.cat === f) && (!q || [e.claim, e.payer, e.code, e.carc, e.group].join(" ").toLowerCase().includes(q)));
  $("#tTable tbody").innerHTML = rows.map((e) => `<tr><td><b>${esc(e.payer)}</b><br>${esc(e.claim)} · ${esc(e.code)}${e.mods.length ? "-" + esc(e.mods.join("-")) : ""}<br><span class="note">${esc(procName(e.code))}</span></td><td><b>${esc(e.group)}-${esc(e.carc)}</b>${e.remarks.map((r) => "<br>" + esc(r.code)).join("")}<br><span class="note">$${fmt(e.amount, 2)}</span></td><td>${esc(e.reason)}${e.remarks.filter((r) => r.text).map((r) => `<br><span class="note">${esc(r.code)}: ${esc(r.text)}</span>`).join("")}</td><td><span class="pill">${esc(e.cat)}</span> ${esc(e.catName)}<br><span class="note">Catch at: ${esc(e.stage)}</span></td><td><span class="pill ${e.prev === "High" ? "hot" : ""}">${esc(e.prev)}</span>${e.review ? '<br><span class="note">Review: ' + (e.conf < 0.8 ? "low confidence" : "$500 or more") + "</span>" : ""}</td><td>${esc(e.fix)}</td></tr>`).join("") || `<tr><td colspan="6">No denials match.</td></tr>`;
}
function toCSV(E) { const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`; return ["claim_id,payer,procedure_code,group_code,carc,rarc,amount,category,category_name,preventability,prevention_stage,reason,fix,confidence,needs_review", ...E.map((e) => [e.claim, e.payer, e.code, e.group, e.carc, e.remarks.map((r) => r.code).join(" "), e.amount, e.cat, e.catName, e.prev, e.stage, e.reason, e.fix, e.conf, e.review].map(q).join(","))].join("\n"); }

/* ---------------- NETWORK ---------------- */
let CUR = null, SEL = 4;
INIT.network = () => {
  $("#nRun").onclick = () => runNet();
  const ro = new ResizeObserver(() => CUR && drawCell()); ro.observe($("#cChart"));
  runNet();
};
function runNet() {
  const size = +$("#nSize").value, seed = Math.max(1, Math.floor(+$("#nSeed").value || 2026));
  $("#nStatus").textContent = "Generating the synthetic network and running detection…"; $("#nRun").disabled = true;
  setTimeout(() => {
    const t = performance.now(); CUR = getStudy(size, seed);
    let lines = 0; for (const r of CUR.live.recs) if (CUR.ids.has(r.p)) lines += r.n;
    $("#nStatus").textContent = `Done in ${fmt((performance.now() - t) / 1000, 1)} seconds. ${fmt(lines)} synthetic claim lines.`; $("#nRun").disabled = false;
    const R = CUR.results, det = R.filter((x) => x.netDelay != null).length, a = R.reduce((t, x) => t + x.deniedAlone, 0), b = R.reduce((t, x) => t + x.deniedNet, 0);
    $("#nKpi").innerHTML = [[det + " of 12", "insurer changes detected within 12 weeks"], [CUR.falseAlarms, `false alarm${CUR.falseAlarms === 1 ? "" : "s"} (${fmt(CUR.faPer4, 2)} per 4 weeks)`], [R.reduce((t, x) => t + x.warned, 0), "practices warned before the change reached them"], [pct(a ? (a - b) / a : 0), "of excess denied lines avoided", "hot"]].map(([v, l, c]) => `<div class="kpi"><b class="${c || ""}">${v}</b>${l}</div>`).join("");
    $("#nTable tbody").innerHTML = R.map((r, i) => `<tr class="chg ${i === SEL ? "sel" : ""}" data-i="${i}" tabindex="0"><td><b>${esc(insName(r.ins))}</b> ${esc(r.text)}<br><span class="note">${esc(r.code)} ${esc(procName(r.code))} · ${esc(r.cat)} · +${r.pp} points from ${dateStr(Net.weekDate(r.week))}</span></td><td>${r.affected}</td><td>${r.netDelay == null ? '<span class="note">Not detected</span>' : r.netDelay + " days"}</td><td>${r.warned}</td><td>${r.exposureAlone == null ? "–" : r.exposureAlone + " days"}</td><td>${r.exposureNet == null ? "–" : r.exposureNet + " days"}</td><td>${fmt(r.deniedAlone)} / ${fmt(r.deniedNet)}</td></tr>`).join("");
    $$("#nTable .chg").forEach((tr) => { const go = () => { SEL = +tr.dataset.i; $$("#nTable .chg").forEach((x) => x.classList.toggle("sel", x === tr)); drawCell(); }; tr.onclick = go; tr.onkeydown = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go()); });
    drawCell();
  }, 30);
}
function drawCell() {
  const svg = $("#cChart"), W = svg.clientWidth || 700, H = 340, ch = CUR.results[SEL];
  const key = ch.ins + "|" + ch.code + "|" + ch.cat, C = CUR.netLive.get(key);
  $("#cTitle").textContent = `${insName(ch.ins)}: ${procName(ch.code)} (${ch.code}), ${Std.CATS[ch.cat].name.toLowerCase()}`;
  if (!C) { svg.innerHTML = ""; $("#cSub").textContent = "No practice in this network bills this insurer for this service."; return; }
  const run = Net.cusum(C, CUR.h, Net.DEF), N = Net.WEEKS, m = { l: 46, r: 46, t: 14, b: 34 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const rate = [...C.d].map((d, t) => (C.n[t] ? d / C.n[t] : 0)), rmax = Math.max(0.05, ...rate) * 1.1, smax = Math.max(CUR.h * 1.4, ...run.S) * 1.05;
  const x = (t) => m.l + (t / (N - 1)) * iw, yr = (v) => m.t + ih - (v / rmax) * ih, ys = (v) => m.t + ih - (v / smax) * ih;
  const path = (arr, y, from = 0) => arr.map((v, t) => (t < from ? "" : (t === from ? "M" : "L") + x(t).toFixed(1) + " " + y(v).toFixed(1))).join("");
  let g = "";
  for (let i = 0; i <= 4; i++) { const v = (rmax * i) / 4; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${yr(v)}" y2="${yr(v)}" stroke="var(--rule)"/><text x="${m.l - 6}" y="${yr(v) + 4}" text-anchor="end" font-size="12" fill="var(--soft)">${fmt(v * 100)}%</text><text x="${W - m.r + 6}" y="${ys((smax * i) / 4) + 4}" font-size="12" fill="var(--hot)">${fmt((smax * i) / 4)}</text>`; }
  for (let w = 0; w < N; w += 13) g += `<text x="${x(w)}" y="${H - 10}" font-size="12" fill="var(--soft)" text-anchor="middle">${dateStr(Net.weekDate(w)).replace(/, \d+$/, "")}</text>`;
  const start = ch.week; g += `<rect x="${x(start)}" y="${m.t}" width="${Math.max(0, x(Math.min(N - 1, start + 6)) - x(start))}" height="${ih}" fill="var(--hot)" opacity=".08"/><text x="${x(start) + 4}" y="${m.t + 14}" font-size="12" fill="var(--hot)">Change rolls out</text>`;
  g += `<line x1="${m.l}" x2="${W - m.r}" y1="${ys(CUR.h)}" y2="${ys(CUR.h)}" stroke="var(--ink)" stroke-dasharray="5 4"/>`;
  g += `<path d="${path([...run.P0], yr, Net.FIRST)}" fill="none" stroke="var(--soft)" stroke-width="2"/><path d="${path(rate, yr)}" fill="none" stroke="var(--teal)" stroke-width="2.5"/><path d="${path([...run.S], ys)}" fill="none" stroke="var(--hot)" stroke-width="2"/>`;
  for (const t of run.sig) g += `<circle cx="${x(t)}" cy="${ys(Math.min(smax, CUR.h))}" r="7" fill="var(--hot)" stroke="var(--bg)" stroke-width="2"/><text x="${x(t) + 10}" y="${ys(CUR.h) - 10}" font-size="12" font-weight="600" fill="var(--hot)">Signal ${dateStr(Net.weekDate(t)).replace(/, \d+$/, "")}</text>`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.innerHTML = g;
  $("#cSub").textContent = `${ch.affected} practices bill ${insName(ch.ins)} for this service. ${ch.netDelay == null ? "The network did not reach the signal rules within 12 weeks." : `The network signaled ${ch.netDelay} days after the rollout began; ${ch.warned} practice${ch.warned === 1 ? "" : "s"} received the alert before the change reached ${ch.warned === 1 ? "it" : "them"}.`}`;
}

/* ---------------- ALERTS ---------------- */
let ALERTS = [];
INIT.alerts = () => {
  $("#aInfo").textContent = "Building the alert feed from the 50-practice network…";
  setTimeout(() => {
    const S = getStudy(50, 2026);
    let dismissed = 0;
    const seen = new Set();
    ALERTS = S.sigs.map((s, i) => {
      const ch = Net.truthFor(s.key, S.live.changes); const [ins, code, cat] = s.key.split("|");
      if (!ch || s.t < ch.week) { dismissed++; return null; }
      if (seen.has(s.key)) return null; seen.add(s.key); // later signals on a confirmed cell are follow-ups, not new alerts
      const C = S.netLive.get(s.key);
      return { id: "AL-" + (i + 1), ins, code, cat, t: s.t, practices: C.b[s.t], text: ch.text, fix: Std.FIX[cat] };
    }).filter(Boolean).sort((a, b) => a.t - b.t);
    const P = S.live.practices;
    $("#aPrac").innerHTML = P.map((p) => `<option value="${p.id}">${p.id} · ${esc(p.specName)}, ${esc(Net.DIVISIONS[p.div - 1])}${p.rural ? ", rural" : ""}</option>`).join("");
    const first = P.find((p) => p.spec === "ORTHO" && ALERTS.some((a) => p.ins.includes(a.ins) && p.procs.includes(a.code)));
    $("#aPrac").value = store.get("prac", first?.id || P[0].id);
    $("#aPrac").onchange = () => { store.set("prac", $("#aPrac").value); renderAlerts(); };
    $("#aReset").onclick = () => { store.set("cl:" + $("#aPrac").value, {}); renderAlerts(); };
    $("#aCopy").onclick = (e) => copy(checklistText(), e.currentTarget);
    $("#aInfo").dataset.dismissed = dismissed;
    renderAlerts();
  }, 30);
};
function curPrac() { return getStudy(50, 2026).live.practices.find((p) => p.id === $("#aPrac").value); }
function renderAlerts() {
  const p = curPrac(), st = store.get("cl:" + p.id, {});
  const mine = ALERTS.filter((a) => p.ins.includes(a.ins));
  $("#aInfo").textContent = `${p.providers} providers · bills ${p.ins.map(insName).join(", ")}. ${mine.length} alerts for this practice's insurers; ${$("#aInfo").dataset.dismissed} network signal${$("#aInfo").dataset.dismissed == 1 ? " was" : "s were"} dismissed at analyst review.`;
  $("#aList").innerHTML = mine.map((a) => { const s = st[a.id]; const bills = p.procs.includes(a.code); return `<article class="alert ${s ? "done" : ""}" data-id="${a.id}"><div class="meta">${dateStr(Net.weekDate(a.t + 1))} · ${esc(a.id)} ${bills ? '<span class="pill hot">You bill this service</span>' : '<span class="pill">For awareness</span>'}</div><h3>${esc(insName(a.ins))} ${esc(a.text)}</h3><div class="meta">${esc(a.code)} ${esc(procName(a.code))} · ${esc(Std.CATS[a.cat].name)} · seen at ${a.practices} member practices</div><div class="fix"><b>Fix:</b> ${esc(s?.text || a.fix)}</div>${s ? `<div class="meta">${s.state === "rejected" ? "Rejected" : "Added to checklist"} · <a href="#alerts" data-undo="${a.id}">Undo</a></div>` : `<div class="acts"><button data-acc="${a.id}">Accept fix</button><button class="ghost" data-edit="${a.id}">Edit</button><button class="ghost" data-rej="${a.id}">Reject</button></div>`}</article>`; }).join("") || "<p>No alerts for this practice's insurers yet.</p>";
  const set = (id, v) => { const s = store.get("cl:" + p.id, {}); if (v) s[id] = v; else delete s[id]; store.set("cl:" + p.id, s); renderAlerts(); };
  $$("[data-acc]").forEach((b) => (b.onclick = () => set(b.dataset.acc, { state: "accepted" })));
  $$("[data-rej]").forEach((b) => (b.onclick = () => set(b.dataset.rej, { state: "rejected" })));
  $$("[data-undo]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); set(b.dataset.undo, null); }));
  $$("[data-edit]").forEach((b) => (b.onclick = () => { const art = b.closest(".alert"), a = ALERTS.find((x) => x.id === b.dataset.edit); const acts = $(".acts", art); acts.innerHTML = `<label for="ed-${a.id}" style="width:100%">Edit the fix for your practice</label><textarea id="ed-${a.id}" rows="3"></textarea><button data-saveed>Save and accept</button>`; const ta = $("textarea", acts); ta.value = a.fix; ta.focus(); $("[data-saveed]", acts).onclick = () => set(a.id, { state: "accepted", text: ta.value.trim() || a.fix }); }));
  const acc = mine.filter((a) => st[a.id]?.state === "accepted");
  const groups = {}; acc.forEach((a) => { const k = Std.CATS[a.cat].stage; (groups[k] = groups[k] || []).push(a); });
  $("#aCheck").innerHTML = acc.length ? Object.entries(groups).map(([k, L]) => `<h4>${esc(k)}</h4><ul>${L.map((a) => `<li><b>${esc(insName(a.ins))}, ${esc(a.code)}:</b> ${esc(st[a.id].text || a.fix)}</li>`).join("")}</ul>`).join("") : '<p class="note">Accept a fix to add it here. Your checklist is saved in this browser.</p>';
}
function checklistText() { const p = curPrac(), st = store.get("cl:" + p.id, {}); return `PreClaim checklist for ${p.id} (${p.specName})\n` + ALERTS.filter((a) => st[a.id]?.state === "accepted").map((a) => `- [${Std.CATS[a.cat].stage}] ${insName(a.ins)}, ${a.code}: ${st[a.id].text || a.fix}`).join("\n"); }

/* ---------------- TRANSPARENCY (real public data) ---------------- */
const PUB = {
  kpi: [["20%", "of in-network claims denied (436 million in-network claims received)"], ["36%", "of out-of-network claims denied"], ["22 / 24", "of 175 insurers had rates under 10% / at or above 30%"], ["56%", "of internal appeals upheld by insurers (211,383 of 376,508)"]],
  reasons: [["Other reasons", 34], ["Administrative", 21], ["Excluded service", 14], ["Lack of prior authorization or referral", 9], ["Medical necessity", 6], ["Remaining categories combined", 16]],
  markets: [["Connecticut, all claims (2023)", 23], ["Covered California, in-network", 21], ["HealthCare.gov, in-network (2023)", 20], ["NAIC national summary", 16], ["Medicaid managed care, prior authorization (2019)", 13], ["Medicare Advantage, prior authorization (2022)", 7]],
  seg: [
    { name: "Medicare Advantage", who: "6 insurers, about 25 million enrollees", std: [12, 5, 17, "Elevance", "UnitedHealth Group"], exp: [10, 3, 13], ovr: [67, 40, 93, "Kaiser Permanente", "Centene"], med: "0.9 days (about 22 hours)" },
    { name: "Medicaid managed care", who: "8 insurers, over 35 million enrollees", std: [14, 2, 23, "L.A. Care", "Independence"], exp: [12, 4, 21], ovr: [47, null, null], med: "About 1 day" },
    { name: "Federal Marketplace", who: "8 insurers, about 10.8 million enrollees", std: [18, 3, 25, "GuideWell", "Centene"], exp: [16, 3, 23], ovr: [43, 16, 54, "Health Care Service Corp.", "Centene"], med: "0.9 days" },
  ],
  reports: [
    ["SelectHealth, QHP 68781", "Marketplace", "1,457", "86%", "14%", "24% (104 of 433)", "Yes", "https://selecthealth.org/content/dam/selecthealth/Provider/PDFs/preauthorization/metrics/cms-prior-auth-metrics-2025-qhp-68781.pdf"],
    ["SelectHealth, QHP 55584", "Marketplace", "1,838", "78%", "22%", "28% (74 of 267)", "Yes", "https://aemprod.selecthealth.org/content/dam/selecthealth/Provider/PDFs/preauthorization/metrics/cms-prior-auth-metrics-2025-qhp-55584.pdf"],
    ["SelectHealth, Medicare H1994", "Medicare Advantage", "1,795", "95%", "5%", "100% (42 of 42)", "Yes", "https://aemprod.selecthealth.org/content/dam/selecthealth/Provider/PDFs/preauthorization/metrics/cms-prior-auth-metrics-2025-medicare-h1994.pdf"],
    ["Wisconsin Department of Health Services", "Medicaid", "165,012", "90.2%", "4.0% (plus 5.9% partly denied)", "See report", "Yes", "https://www.dhs.wisconsin.gov/medicaid/pa-report-2025.pdf"],
  ],
  gaps: ["Prior authorization reports combine all items and services, so no one can see which services are denied most.", "Insurers do not have to report why a request was denied.", "Only percentages are required, not the number of requests, denials or appeals.", "The CMS template is optional, so formats differ and reports are hard to find on insurer websites.", "Response times are medians only, and units vary between hours and days.", "Claims data covers only HealthCare.gov plans and reports 34% of denials as \"other\"."],
};
INIT.transparency = () => {
  $("#pKpi").innerHTML = PUB.kpi.map(([v, l]) => `<div class="kpi"><b>${v}</b>${esc(l)}</div>`).join("");
  $("#pReasons").innerHTML = PUB.reasons.map(([l, v]) => `<div class="row"><span>${esc(l)}</span><div class="track"><div class="fill" style="width:${(v / 34) * 100}%;${l === "Other reasons" ? "background:var(--hot)" : ""}"></div></div><b>${l === "Medical necessity" || l.startsWith("Remaining") ? "about " : ""}${v}%</b></div>`).join("");
  $("#pMarkets").innerHTML = bars(PUB.markets.map(([l, v]) => [l, v, (v === 7 || v === 13 ? "about " : "") + v + "%"]), 25);
  const rng = ([avg, lo, hi], max = 30) => lo == null ? "" : `<div class="range" aria-hidden="true"><div class="ax"></div><div class="span" style="left:${(lo / max) * 100}%;width:${((hi - lo) / max) * 100}%"></div><div class="avg" style="left:calc(${(avg / max) * 100}% - 2px)"></div></div>`;
  $("#paSeg").innerHTML = PUB.seg.map((s) => `<div class="kpi" style="background:var(--bg)"><h3>${esc(s.name)}</h3><p class="note" style="margin-bottom:10px">${esc(s.who)}</p><dl><dt>Standard requests denied</dt><dd>${s.std[0]}%</dd></dl>${rng(s.std)}<p class="note" style="margin:-8px 0 10px">${s.std[1]}% (${esc(s.std[3])}) to ${s.std[2]}% (${esc(s.std[4])})</p><dl><dt>Expedited requests denied</dt><dd>${s.exp[0]}%</dd><dt>Denials overturned on appeal</dt><dd>${s.ovr[0]}%</dd>${s.ovr[1] != null ? `<dt class="note">Range</dt><dd class="note">${s.ovr[1]}% to ${s.ovr[2]}%</dd>` : ""}<dt>Median decision time</dt><dd>${esc(s.med)}</dd></dl></div>`).join("");
  $("#paTable tbody").innerHTML = PUB.reports.map((r) => `<tr><td><a href="${r[7]}">${esc(r[0])}</a></td>${r.slice(1, 7).map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
  $("#pGaps").innerHTML = PUB.gaps.map((g) => `<li>${esc(g)}</li>`).join("");
  const drop = $("#pDrop");
  ["dragover", "dragenter"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); e.dataTransfer.files[0] && loadPUF(e.dataTransfer.files[0]); });
  $("#pFile").onchange = (e) => e.target.files[0] && loadPUF(e.target.files[0]);
};
function loadXLSX() { return window.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; s.onload = ok; s.onerror = () => no(new Error("Could not load the spreadsheet reader.")); document.head.append(s); }); }
async function loadPUF(f) {
  const st = $("#pStatus"); st.textContent = `Reading ${f.name} (${fmt(f.size / 1e6, 1)} MB)…`;
  try {
    await loadXLSX(); const wb = XLSX.read(await f.arrayBuffer());
    let best = null;
    for (const n of wb.SheetNames) { const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: "" }); const cols = Object.keys(rows[0] || {}); const score = cols.filter((c) => /denied|received|issuer/i.test(c)).length; if (!best || score > best.score) best = { n, rows, cols, score }; }
    if (!best || !best.rows.length) throw new Error("No rows found in this file.");
    const find = (...res) => best.cols.find((c) => res.every((r) => r.test(c)));
    const map = { issuer: find(/issuer/i, /name/i) || find(/issuer/i), state: find(/state/i), rec: find(/in.?network/i, /received/i) || find(/received/i), den: find(/in.?network/i, /denied/i) || find(/denied/i), other: find(/other/i) };
    st.innerHTML = `Sheet "${esc(best.n)}", ${fmt(best.rows.length)} rows. Check the columns below, then show results.`;
    const fields = [["issuer", "Issuer name"], ["state", "State"], ["rec", "In-network claims received"], ["den", "In-network claims denied"], ["other", "Denials for other reasons (optional)"]];
    const box = document.createElement("div"); box.className = "toolbar";
    box.innerHTML = fields.map(([k, l]) => `<div><label for="map-${k}">${l}</label><select id="map-${k}"><option value="">None</option>${best.cols.map((c) => `<option ${c === map[k] ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>`).join("") + `<button id="pGo">Show results</button>`;
    $("#pStatus").after(box);
    $("#pGo").onclick = () => {
      const m = Object.fromEntries(fields.map(([k]) => [k, $("#map-" + k).value])); const num = (v) => +String(v).replace(/[^0-9.]/g, "") || 0;
      const agg = new Map();
      for (const r of best.rows) { const k = r[m.issuer] + "|" + (m.state ? r[m.state] : ""); if (!r[m.issuer]) continue; const a = agg.get(k) || { i: r[m.issuer], s: m.state ? r[m.state] : "", rec: 0, den: 0, oth: 0 }; a.rec += num(r[m.rec]); a.den += num(r[m.den]); a.oth += m.other ? num(r[m.other]) : 0; agg.set(k, a); }
      const list = [...agg.values()].filter((a) => a.rec > 0).sort((a, b) => b.den / b.rec - a.den / a.rec);
      const t = $("#pPuf"); t.hidden = false;
      $("tbody", t).innerHTML = list.map((a) => `<tr><td>${esc(a.i)}</td><td>${esc(a.s)}</td><td>${fmt(a.rec)}</td><td>${fmt(a.den)}</td><td><b>${pct(a.den / a.rec, 1)}</b></td><td>${m.other && a.den ? pct(1 - a.oth / a.den) : "–"}</td></tr>`).join("");
      st.textContent = `${list.length} insurers ranked by in-network denial rate. Reason specificity is the share of denials not coded "other".`;
    };
  } catch (e) { st.textContent = e.message; }
}

/* ---------------- PRIVACY ---------------- */
const ALLOW = ["practice_token", "specialty", "census_division", "insurer_id", "plan_type", "procedure_code", "week_start", "group_code", "carc", "rarc", "category", "lines_adjudicated", "lines_denied"];
INIT.privacy = () => {
  $("#prAllow").innerHTML = `<p class="note">The 13 fields a weekly contribution record may contain:</p><div class="chips" style="margin-top:8px">${ALLOW.map((f) => `<span class="pill">${f}</span>`).join(" ")}</div>`;
  $("#prTry").onclick = () => {
    const f = $("#prField").value, rec = { practice_token: "p_8f3a21", insurer_id: "INS-C", procedure_code: "73721", lines_adjudicated: 42, lines_denied: 9, [f]: "…" };
    const bad = Object.keys(rec).filter((k) => !ALLOW.includes(k));
    $("#prOut").innerHTML = bad.length ? `<span class="pill hot">Rejected</span> The field <b>${esc(bad.join(", "))}</b> is not on the allow-list, so the whole record is refused and nothing is sent.` : `<span class="pill">Accepted</span> <b>${esc(f)}</b> is an allowed field. The record can be contributed.`;
  };
  setTimeout(() => {
    const S = getStudy(50, 2026), P = S.live.practices;
    $("#prPrac").innerHTML = P.map((p) => `<option value="${p.id}">${p.id} · ${esc(p.specName)}</option>`).join("");
    $("#prWeek").innerHTML = Array.from({ length: Net.WEEKS }, (_, w) => `<option value="${w}" ${w === 30 ? "selected" : ""}>Week of ${dateStr(Net.weekDate(w))}</option>`).join("");
    const prev = () => {
      const pid = $("#prPrac").value, w = +$("#prWeek").value, p = P.find((x) => x.id === pid);
      const rows = []; for (const r of S.live.recs) if (r.p === pid && r.w === w) { const cats = Object.keys(r.d); if (!cats.length) rows.push([r.ins, r.code, "", r.n, 0]); else cats.forEach((c) => rows.push([r.ins, r.code, c, r.n, r.d[c]])); }
      $("#prTable tbody").innerHTML = rows.map((r) => `<tr><td>${esc(insName(r[0]))}</td><td>${esc(insType(r[0]))}</td><td>${esc(r[1])}</td><td>${r[2] ? esc(r[2]) : '<span class="note">none</span>'}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join("") || `<tr><td colspan="6">No claims this week.</td></tr>`;
      $("#prNote").textContent = `Sent as token ${p.token}, specialty ${p.spec}, Census division ${p.div}. ${rows.length} records, no patient data, no amounts.`;
    };
    $("#prPrac").onchange = prev; $("#prWeek").onchange = prev; prev();
    const idx = () => {
      const q = +$("#prQ").value, w0 = q * 13, w1 = w0 + 13, cell = {};
      for (const r of S.live.recs) { if (r.w < w0 || r.w >= w1) continue; const p = P.find((x) => x.id === r.p); const k = p.spec + "|" + r.ins; const c = cell[k] || (cell[k] = { n: 0, d: 0, by: {} }); const den = Object.values(r.d).reduce((a, b) => a + b, 0); c.n += r.n; c.d += den; c.by[r.p] = (c.by[r.p] || 0) + den; }
      const ins = Net.INSURERS;
      $("#prIdx").innerHTML = `<thead><tr><th>Specialty</th>${ins.map((i) => `<th>${esc(i.name)}</th>`).join("")}</tr></thead><tbody>${Net.SPECIALTIES.map((s) => `<tr><td><b>${esc(s.name)}</b></td>${ins.map((i) => { const c = cell[s.id + "|" + i.id]; if (!c) return '<td class="note">–</td>'; const np = Object.keys(c.by).length, dom = c.d ? Math.max(...Object.values(c.by)) / c.d : 0; const why = np < 3 ? "fewer than 3 practices" : dom > 0.6 ? "one practice over 60%" : c.d > 0 && c.d <= 10 ? "count under 11" : ""; return why ? `<td title="${why}"><span class="pill hot">Hidden</span><br><span class="note">${why}</span></td>` : `<td><b>${pct(c.d / c.n, 1)}</b><br><span class="note">${np} practices</span></td>`; }).join("")}</tr>`).join("")}</tbody>`;
    };
    $("#prQ").onchange = idx; idx();
  }, 30);
};

/* ---------------- READINESS ---------------- */
const QS = [
  ["PU", "Using the denial checklist would help me catch errors before claims are submitted."], ["PU", "Network alerts would help me learn about insurer changes sooner."], ["PU", "PreClaim would make my work on denials faster."], ["PU", "PreClaim would reduce the number of claims I have to rework."],
  ["EU", "I find the PreClaim alerts and checklists easy to use in my daily work."], ["EU", "Learning to use PreClaim would be easy for me."], ["EU", "The explanations of denials are clear and understandable."], ["EU", "It would be easy to fit PreClaim into how we schedule, code and submit claims."],
  ["FC", "I have the training and support I need to use the new process."], ["FC", "Someone is available to help when I have a question about an alert."], ["FC", "Our systems give me the information the checklist asks for."],
  ["BI", "I intend to use the pre-submission checklist on every claim it applies to."], ["BI", "I would act on a network alert the same week I receive it."], ["BI", "I would recommend PreClaim to colleagues in other practices."],
  ["RK", "I worry that the automated classification could lead me to make errors."], ["RK", "I worry that new tools will make my work harder to control."],
];
const CON = { PU: "Perceived usefulness", EU: "Perceived ease of use", FC: "Facilitating conditions", BI: "Behavioral intention", RK: "Perceived risk (reversed)" };
INIT.readiness = () => {
  const saved = store.get("survey", {}); if (saved.role) $("#rRole").value = saved.role;
  $("#rQs").innerHTML = QS.map(([c, q], i) => `<fieldset class="q" style="border:0;margin:0;padding:14px 0"><legend style="padding:0"><p><span class="note">${CON[c]}</span><br>${i + 1}. ${esc(q)}</p></legend><div class="scale">${[1, 2, 3, 4, 5, 6, 7].map((v) => `<label><input type="radio" name="q${i}" value="${v}" ${saved["q" + i] == v ? "checked" : ""}><span>${v}</span></label>`).join("")}</div><div class="ends"><span>Strongly disagree</span><span>Strongly agree</span></div></fieldset>`).join("");
  const calc = () => {
    const a = { role: $("#rRole").value }; QS.forEach((_, i) => { const v = $(`input[name=q${i}]:checked`); if (v) a["q" + i] = +v.value; }); store.set("survey", a);
    const by = {}; QS.forEach(([c], i) => { if (a["q" + i]) { const v = c === "RK" ? 8 - a["q" + i] : a["q" + i]; (by[c] = by[c] || []).push(v); } });
    const done = Object.keys(a).length - 1, means = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.reduce((x, y) => x + y, 0) / v.length]));
    const m = Object.values(means), score = m.length ? ((m.reduce((x, y) => x + y, 0) / m.length - 1) / 6) * 100 : null;
    const band = score == null ? ["", ""] : score >= 70 ? ["Ready", "Proceed with rollout and standard training."] : score >= 50 ? ["Ready with support", "Proceed, adding targeted training on the lowest-scoring construct and a check-in after two weeks."] : ["Not ready", "Pause the rollout and address the lowest construct first, usually ease of use or support."];
    $("#rScore").innerHTML = `<span>${esc(a.role)}</span><b>${score == null ? "–" : fmt(score)}</b><p style="color:#c4dcda;margin:6px 0 14px">${done} of 16 answered${score == null ? "" : " · <strong style='color:#fff'>" + band[0] + "</strong>"}</p><div class="catbars">${Object.keys(CON).map((k) => `<div class="row"><span style="color:#c4dcda">${CON[k]}</span><div class="track"><div class="fill" style="width:${means[k] ? ((means[k] - 1) / 6) * 100 : 0}%"></div></div><b>${means[k] ? fmt(((means[k] - 1) / 6) * 100) : "–"}</b></div>`).join("")}</div><p style="color:#c4dcda;margin-top:14px">${band[1] || "Answer the questions to see the score for your role. Scores run from 0 to 100: 70 and above is ready, 50 to 69 ready with support, under 50 not ready."}</p><button class="ghost" id="rClear" style="color:#fff;border-color:#7fb9b5">Clear answers</button>`;
    $("#rClear").onclick = () => { store.set("survey", {}); $$("#rQs input").forEach((x) => (x.checked = false)); calc(); };
  };
  $("#rQs").addEventListener("change", calc); $("#rRole").onchange = calc; calc();
};

/* ---------------- METHOD ---------------- */
INIT.method = () => {
  const codes = {}; Object.entries(Std.CARC).forEach(([c, [cat]]) => (codes[cat] = codes[cat] || []).push(c));
  codes.C7 = ["252", "16 with a documentation remark"];
  $("#mTable tbody").innerHTML = Object.entries(Std.CATS).map(([k, c]) => `<tr><td><span class="pill">${k}</span> <b>${esc(c.name)}</b></td><td>${esc((codes[k] || ["Any code not in the table"]).join(", "))}</td><td>${esc(c.stage)}</td><td>${esc(c.prev)}</td><td>${esc(Std.FIX[k])}</td></tr>`).join("");
};
INIT.about = () => { $("#contact").innerHTML = CONTACT_EMAIL ? `Email <a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a> (${esc(CONTACT_EMAIL)}), or use the form on the <a href="#join">overview page</a>.` : `Use the form on the <a href="#join">overview page</a> to prepare a note to Bertha Makuku.`; };

addEventListener("hashchange", route); route();
}
