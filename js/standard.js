/* PreClaim Open Denial Standard v1: categories, reason-code rules, fix library, 835 and CSV readers.
   Runs in the browser (window.PC) and in Node (module.exports). */
(function (root) {
  const CATS = {
    C1: { name: "Eligibility and enrollment", stage: "Intake", prev: "High" },
    C2: { name: "Coverage and payer routing", stage: "Intake", prev: "High" },
    C3: { name: "Authorization and referral", stage: "Before scheduling", prev: "High" },
    C4: { name: "Coding and modifiers", stage: "Coding", prev: "High" },
    C5: { name: "Bundling and frequency", stage: "Coding", prev: "Medium" },
    C6: { name: "Medical necessity and non-covered services", stage: "Intake and coding", prev: "Medium" },
    C7: { name: "Documentation and attachments", stage: "Submission", prev: "High" },
    C8: { name: "Claim data and submission", stage: "Submission", prev: "High" },
    C9: { name: "Provider and credentialing", stage: "Before scheduling", prev: "High" },
    CX: { name: "Unclassified (needs review)", stage: "Review", prev: "Unknown" },
  };

  // Claim adjustment reason codes (X12 CARC) mapped to categories, with a plain-English reason.
  const CARC = {
    "27": ["C1", "Services were provided after the patient's coverage ended."],
    "26": ["C1", "Services were provided before the patient's coverage started."],
    "31": ["C1", "The insurer could not match the patient to one of its members."],
    "22": ["C2", "Another insurer may be primary under coordination of benefits."],
    "109": ["C2", "This insurer does not cover the claim; it belongs to a different payer or plan."],
    "204": ["C2", "The service is not covered under the patient's current benefit plan."],
    "197": ["C3", "Required prior authorization or precertification was not obtained."],
    "15": ["C3", "The authorization number is missing or invalid."],
    "198": ["C3", "The service went beyond what was authorized."],
    "4": ["C4", "The procedure code does not match the modifier, or a required modifier is missing."],
    "11": ["C4", "The diagnosis does not support the procedure billed."],
    "97": ["C5", "The service is bundled into another service paid on the same claim or day."],
    "151": ["C5", "The insurer considers the number or frequency of services excessive."],
    "119": ["C5", "The benefit maximum for this period has been reached."],
    "50": ["C6", "The insurer did not consider the service medically necessary."],
    "96": ["C6", "The charge is not covered by the plan."],
    "252": ["C7", "Additional documentation or an attachment is needed to process the claim."],
    "16": ["C8", "The claim is missing information or has a billing error."],
    "18": ["C8", "The claim is an exact duplicate of one already submitted."],
    "29": ["C8", "The claim was submitted after the insurer's filing deadline."],
    "170": ["C9", "The insurer does not pay this type of provider for this service."],
  };

  // Remark codes that sharpen CARC 16 into documentation (C7).
  const DOC_RARCS = new Set(["M127", "N706", "N29", "M127", "N225"]);
  const RARC = {
    N54: "Claim information is inconsistent with the pre-certified or authorized service.",
    M127: "Missing patient medical record for this service.",
    N706: "Missing documentation.",
    N29: "Missing documentation, orders, or notes summary.",
    N225: "Incomplete or invalid documentation.",
    M20: "Missing or incomplete HCPCS code.",
    M76: "Missing or incomplete diagnosis code.",
    N130: "Consult plan benefit documents for coverage information.",
    MA130: "The claim has a billing error; submit a new claim with the complete information.",
  };

  // Fix library: one prevention step per category.
  const FIX = {
    C1: "Run a real-time eligibility check at scheduling and again on the day of the visit; record the coverage dates.",
    C2: "Capture every plan the patient has and the coordination of benefits order at intake; route the claim to the plan that matches the visit reason.",
    C3: "Check the insurer's prior authorization list before scheduling; obtain and record the authorization number, units, and dates.",
    C4: "Confirm the diagnosis supporting the service is documented and carried to the claim; check required modifiers (for example RT, LT, 25, 59).",
    C5: "Check bundling edits and frequency limits before submission; track visit and benefit limits per plan.",
    C6: "Confirm coverage and medical necessity criteria before the service; obtain an advance notice where the plan allows it.",
    C7: "Attach the required records or notes at submission for services the insurer reviews.",
    C8: "Run claim edits for required fields before submission; check duplicates and the insurer's filing deadline.",
    C9: "Verify the rendering provider is credentialed and enrolled with the insurer for this service and location.",
    CX: "Send to a billing specialist for review and add a rule if the pattern repeats.",
  };

  const EXPECTED = (g, c) => (g === "CO" && c === "45") || (g === "PR" && ["1", "2", "3"].includes(c));

  function classify(group, carc, rarcs = []) {
    group = (group || "").trim().toUpperCase(); carc = String(carc || "").trim(); rarcs = rarcs.filter(Boolean);
    if (EXPECTED(group, carc)) return null; // contractual write-off or patient cost sharing: not a denial
    let cat = "CX", reason = "This code is not in the standard rule table yet.", conf = 0.5, rule = "none";
    if (CARC[carc]) { [cat, reason] = CARC[carc]; conf = 0.95; rule = "CARC " + carc; }
    if (carc === "16") {
      if (rarcs.some((r) => DOC_RARCS.has(r))) { cat = "C7"; reason = "Documentation needed to support the claim was missing."; rule = "CARC 16 + documentation remark"; conf = 0.9; }
      else if (!rarcs.length) conf = 0.7;
    }
    if (carc === "197" && rarcs.includes("N54")) conf = 0.97;
    const c = CATS[cat];
    return { cat, catName: c.name, stage: c.stage, prev: c.prev, reason, fix: FIX[cat], conf, rule, remarks: rarcs.map((r) => ({ code: r, text: RARC[r] || "" })) };
  }

  // ---------- X12 835 reader (005010X221A1) ----------
  function parse835(text) {
    text = text.replace(/\r?\n/g, "");
    const segTerm = text.length > 105 && text.startsWith("ISA") ? text[105] : "~";
    const elSep = text.startsWith("ISA") ? text[3] : "*";
    const compSep = text.startsWith("ISA") ? text.split(elSep)[16]?.[0] || ":" : ":";
    const segs = text.split(segTerm).map((s) => s.trim()).filter(Boolean).map((s) => s.split(elSep));
    const lines = []; let payer = "", claim = null, svc = null;
    for (const e of segs) {
      const id = e[0];
      if (id === "N1" && e[1] === "PR") payer = e[2] || "";
      else if (id === "CLP") { claim = { id: e[1], status: e[2], charge: +e[3] || 0, paid: +e[4] || 0, payer, remarks: [] }; svc = null; }
      else if (id === "MOA" || id === "MIA") { if (claim) claim.remarks.push(...e.slice(1).filter((x) => /^[A-Z]{1,2}\d+$/.test(x))); }
      else if (id === "SVC" && claim) {
        const proc = (e[1] || "").split(compSep);
        svc = { claim: claim.id, payer: claim.payer, code: proc[1] || "", mods: proc.slice(2).filter(Boolean), charge: +e[2] || 0, paid: +e[3] || 0, adj: [], remarks: [...claim.remarks], date: "" };
        lines.push(svc);
      } else if (id === "DTM" && svc && (e[1] === "472" || e[1] === "150")) svc.date = e[2];
      else if (id === "CAS" && svc) {
        for (let i = 2; i < e.length; i += 3) if (e[i]) svc.adj.push({ group: e[1], carc: e[i], amount: +e[i + 1] || 0 });
      } else if (id === "LQ" && svc && e[1] === "HE") svc.remarks.push(e[2]);
    }
    return lines;
  }

  // ---------- CSV reader (PreClaim remittance template) ----------
  function parseCSV(text) {
    const rows = text.trim().split(/\r?\n/).map((l) => l.split(",").map((x) => x.trim()));
    const h = rows.shift().map((x) => x.toLowerCase());
    const ix = (n) => h.indexOf(n);
    const need = ["claim_id", "payer_name", "procedure_code", "group_code", "carc"];
    const missing = need.filter((n) => ix(n) < 0);
    if (missing.length) throw new Error("Missing columns: " + missing.join(", "));
    const byKey = new Map();
    for (const r of rows) {
      const key = r[ix("claim_id")] + "|" + r[ix("procedure_code")] + "|" + (ix("line_number") >= 0 ? r[ix("line_number")] : "");
      if (!byKey.has(key)) byKey.set(key, { claim: r[ix("claim_id")], payer: r[ix("payer_name")], code: r[ix("procedure_code")], mods: ix("modifiers") >= 0 ? r[ix("modifiers")].split(/[ ;|]/).filter(Boolean) : [], charge: ix("line_charge") >= 0 ? +r[ix("line_charge")] : 0, paid: ix("line_paid") >= 0 ? +r[ix("line_paid")] : 0, adj: [], remarks: [], date: ix("service_date") >= 0 ? r[ix("service_date")] : "" });
      const L = byKey.get(key);
      if (r[ix("carc")]) L.adj.push({ group: r[ix("group_code")], carc: r[ix("carc")], amount: ix("adjustment_amount") >= 0 ? +r[ix("adjustment_amount")] : 0 });
      if (ix("rarc") >= 0 && r[ix("rarc")]) L.remarks.push(...r[ix("rarc")].split(/[ ;|]/).filter(Boolean));
    }
    return [...byKey.values()];
  }

  const PHI = /(patient[_ ]?name|member[_ ]?id|subscriber|date[_ ]?of[_ ]?birth|\bdob\b|\bssn\b|address)/i;

  function translate(lines) {
    const events = [];
    for (const L of lines) for (const a of L.adj) {
      const r = classify(a.group, a.carc, [...new Set(L.remarks)]);
      if (r) events.push({ ...r, claim: L.claim, payer: L.payer, code: L.code, mods: L.mods, group: a.group, carc: a.carc, amount: a.amount, date: L.date, review: r.conf < 0.8 || a.amount >= 500 });
    }
    return events;
  }

  const api = { CATS, CARC, RARC, FIX, classify, parse835, parseCSV, translate, PHI };
  if (typeof module !== "undefined") module.exports = api; else root.PCStd = api;
})(typeof window !== "undefined" ? window : globalThis);
