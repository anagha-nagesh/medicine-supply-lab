/* Medicine Supply Lab — pure calculation layer (no DOM). Tested in Node. */
(function (root) {
  "use strict";
  const H = 12;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sum = a => a.reduce((x, y) => x + y, 0);
  const num = (v, d) => (Number.isFinite(+v) && v !== "" && v !== null ? +v : d);

  /* Inverse standard normal CDF (Acklam's rational approximation). */
  function zFor(p) {
    p = clamp(p, 0.5, 0.9999);
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    if (p > 0.97575) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    const q = p - 0.5, r = q * q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  }

  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function normals(seed, n) { const r = rng(seed), out = []; for (let i = 0; i < n; i++) out.push(Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r())); return out; }

  /* Baseline forecast: level × compound trend × seasonal factor. Month t is 1-based. */
  function baseForecast(s, t) {
    const trend = Math.pow(1 + s.growth / 100, t - 1);
    const season = 1 + (s.seasonAmp / 100) * Math.cos(2 * Math.PI * (t - s.seasonPeak) / 12);
    return Math.max(0, s.base * trend * season);
  }
  function shockFactor(shocks, t) {
    let f = 1;
    for (const k of shocks || []) {
      const i = t - k.start, n = Math.max(1, k.duration);
      if (i < 0 || i >= n) continue;
      const m = Math.abs(k.magnitude) / 100;
      if (k.type === "increase") f *= 1 + m;
      else if (k.type === "decrease") f *= Math.max(0, 1 - m);
      else if (k.type === "spike") f *= 1 + m * (1 - Math.abs((i + 0.5) / n - 0.5) * 2 * (n > 1 ? 1 : 0));
      else if (k.type === "extended") f *= 1 + m * Math.min(1, (i + 1) / Math.max(1, Math.ceil(n / 3)));
    }
    return f;
  }
  function demandCurve(s) {
    const z = normals(s.seed, H);
    return Array.from({ length: H }, (_, i) => {
      const t = i + 1, base = baseForecast(s, t);
      const noise = s.variation === "random" ? Math.max(0, 1 + (s.cv / 100) * z[i]) : 1;
      const manual = 1 + num((s.manual || [])[i], 0) / 100;
      return Math.round(base * shockFactor(s.shocks, t) * noise * Math.max(0, manual));
    });
  }

  function safetyStock(s, periods) {
    if (s.ssMode === "manual") return Math.max(0, num(s.ssManual, 0));
    return Math.max(0, zFor(s.service / 100)) * (s.cv / 100) * s.base * Math.sqrt(Math.max(0, periods));
  }
  /* Reorder point = expected demand during lead time + safety stock (both in months). */
  function reorderPoint(s) {
    const L = s.lead, ltd = s.base * L, ss = safetyStock(s, L);
    return { leadDemand: ltd, ss, rop: ltd + ss, z: zFor(s.service / 100), sigmaL: (s.cv / 100) * s.base * Math.sqrt(L) };
  }

  function hhi(shares) {
    const v = shares.map(x => num(x, NaN)).filter(x => Number.isFinite(x) && x > 0);
    if (!v.length) return { value: null, total: 0, normalized: false, n: 0 };
    const total = sum(v);
    return { value: sum(v.map(x => Math.pow(100 * x / total, 2))), total, normalized: Math.abs(total - 100) > 0.05, n: v.length };
  }
  function apiShares(suppliers, apis) {
    return apis.map(a => ({ id: a.id, name: a.name, share: sum(suppliers.filter(x => x.api === a.id).map(x => num(x.share, 0))) }));
  }

  const POLICY_OFF = { buffer: false, dual: false, contract: false, quality: false };

  /* Monthly periodic-review, order-up-to simulation. */
  function simulate(s, policies, active) {
    active = Object.assign({}, POLICY_OFF, active);
    const B = policies.buffer, D = policies.dual, C = policies.contract;
    const sups = (active.dual ? D.suppliers : s.suppliers).map(x => Object.assign({}, x));
    const apis = s.apis;
    const demand = demandCurve(s);
    const L = Math.round(s.lead), R = Math.max(1, Math.round(s.review));
    const ss = safetyStock(s, L + R);
    const LEN = H + 40;
    const pipe = Array.from({ length: LEN }, () => ({ units: 0, value: 0 }));
    const rpipe = Array.from({ length: LEN }, () => ({ units: 0, value: 0 }));
    for (let m = 1; m <= L; m++) { const u = baseForecast(s, m); pipe[m] = { units: u, value: u * s.unitCost }; }

    let onHand = s.startInv, backlog = 0, reserve = 0, purchases = 0, contractPurch = 0;
    const target = active.buffer ? B.months * s.base : 0;
    if (active.buffer && B.prefilled) { reserve = target; purchases += target * s.unitCost; }
    const reserveStart = reserve;
    const rows = [];
    let holding = 0, expiredUnits = 0, contractMonths = 0;

    for (let t = 1; t <= H; t++) {
      const d = demand[t - 1];
      const cOn = active.contract && t <= C.duration;
      if (cOn) contractMonths++;
      const begin = onHand, reserveBegin = reserve;
      let received = 0, ordered = 0, shipped = 0;
      const receive = (p) => { purchases += p.value; if (cOn) contractPurch += p.value; received += p.units; };
      receive(pipe[t]); onHand += pipe[t].units;
      receive(rpipe[t]); reserve += rpipe[t].units;

      /* supply conditions for orders placed this month */
      const dis = (s.disruptions || []).filter(k => t >= k.start && (k.type === "exit" || t < k.start + k.duration));
      const ready = sups.filter(x => x.share > 0 && t >= num(x.readyMonth, 1));
      const shareReady = sum(ready.map(x => x.share));
      const state = ready.map(x => {
        let avail = 1, fillPts = 0, extra = 0;
        for (const k of dis) {
          const hit = k.target === "all" || k.target === x.id || k.target === x.api;
          if (!hit) continue;
          let sev = clamp(k.severity / 100, 0, 1);
          if (k.type === "exit") avail = 0;
          else if (k.type === "capacity" || k.type === "interruption") {
            if (k.type === "interruption") sev = 1;
            if (cOn) sev *= 1 - clamp(C.severityCut / 100, 0, 1);
            avail *= 1 - sev;
          } else if (k.type === "fill") fillPts += k.severity * (cOn ? 1 - clamp(C.stability / 100, 0, 1) : 1);
          else if (k.type === "lead") extra += Math.round(k.severity);
        }
        let cap = x.capacity / 100 * s.base;
        if (cOn) cap = Math.max(cap, C.commit / 100 * (x.share / shareReady) * s.base);
        const fill = clamp((s.fill - fillPts + (cOn ? C.uplift : 0)) / 100, 0, 1);
        return { x, capLeft: cap * avail, fill, lead: Math.max(0, L + num(x.leadAdd, 0) + extra), extra, alloc: x.share / shareReady };
      });

      const place = (qty, dest, fixedLead) => {
        if (qty <= 0 || !state.length) return;
        let short = 0;
        const ship = (st, q) => {
          const take = Math.min(q, st.capLeft); st.capLeft -= take;
          const units = take * st.fill;
          if (units <= 0) return 0;
          const value = units * s.unitCost * (1 + num(st.x.price, 0) / 100);
          const lead = fixedLead == null ? st.lead : fixedLead + st.extra;
          shipped += units;
          if (lead === 0) { receive({ units, value }); if (dest === rpipe) reserve += units; else onHand += units; }
          else { dest[t + lead].units += units; dest[t + lead].value += value; }
          return units;
        };
        for (const st of state) { const q = qty * st.alloc; short += q - ship(st, q); }
        /* shortfall is re-offered to suppliers that still have capacity */
        for (const st of state) { if (short <= 0.5) break; short -= ship(st, short); }
      };

      if ((t - 1) % R === 0) {
        let cover = 0; for (let m = t; m < t + L + R; m++) cover += baseForecast(s, m);
        const onOrder = sum(pipe.slice(t + 1).map(p => p.units));
        const qty = Math.max(0, cover + ss - (onHand + onOrder - backlog));
        ordered += qty; place(qty, pipe, null);
      }
      if (active.buffer && (t - 1) % Math.max(1, Math.round(B.freq)) === 0) {
        const onOrder = sum(rpipe.slice(t + 1).map(p => p.units));
        const qty = Math.max(0, target - reserve - onOrder);
        ordered += qty; place(qty, rpipe, Math.round(B.lead));
      }

      /* reserve release */
      let released = 0;
      const need = d + backlog;
      if (active.buffer && need > onHand && (d === 0 || onHand / d < B.threshold)) {
        released = Math.min(reserve, need - onHand); reserve -= released; onHand += released;
      }

      let servedBack = 0, fulfilled = 0, unmet = 0;
      if (s.convention === "backorder") {
        servedBack = Math.min(backlog, onHand); onHand -= servedBack;
        fulfilled = Math.min(d, onHand); onHand -= fulfilled;
        unmet = d - fulfilled; backlog = backlog - servedBack + unmet;
      } else {
        fulfilled = Math.min(d, onHand); onHand -= fulfilled; unmet = d - fulfilled;
      }
      const expired = active.buffer ? reserve * (B.loss / 100) / 12 : 0;
      reserve -= expired; expiredUnits += expired;
      const cycleReceived = onHand + fulfilled + servedBack - begin - released;
      holding += (begin + onHand) / 2 * s.unitCost * (s.holdRate / 100) / 12;
      if (active.buffer) holding += (reserveBegin + reserve) / 2 * s.unitCost * (B.holdRate / 100) / 12;
      rows.push({ t, demand: d, forecast: Math.round(baseForecast(s, t)), begin, received, cycleReceived, released, ordered, shipped, fulfilled, servedBack, unmet, backlog, end: onHand, reserve, expired, available: begin + cycleReceived + released });
    }

    const unmet = sum(rows.map(r => r.unmet)), totalDemand = sum(demand);
    const stock = rows.filter(r => r.unmet >= 0.5);
    const rotation = expiredUnits * s.unitCost;
    const costs = {
      procurement: purchases - rotation,
      holding,
      sourcing: active.dual ? D.qualCost + D.complexity * H : 0,
      disruption: unmet * s.penalty,
      rotation,
      incentive: active.contract ? contractPurch * (C.premium + C.incentivePct) / 100 + C.qualityCost * contractMonths : 0
    };
    costs.total = sum([costs.procurement, costs.holding, costs.sourcing, costs.disruption, costs.rotation, costs.incentive]);
    const hf = hhi(sups.map(x => x.share));
    const api = apiShares(sups, apis);
    return {
      rows, costs, ss, suppliers: sups, apiShares: api, reserveStart,
      firstStockout: stock.length ? stock[0].t : null,
      stockoutMonths: stock.length,
      unmet, totalDemand,
      service: totalDemand ? (1 - unmet / totalDemand) * 100 : 100,
      avgInv: sum(rows.map(r => (r.begin + r.end) / 2 + r.reserve)) / H,
      minInv: Math.min(...rows.map(r => r.end)),
      endInv: rows[H - 1].end + rows[H - 1].reserve,
      hhiFinished: hf.value,
      hhiApi: hhi(api.map(a => a.share)).value
    };
  }

  function validate(s, p) {
    const e = [], w = [];
    const need = (ok, m) => { if (!ok) e.push(m); };
    need(s.base > 0, "Average monthly demand must be above zero.");
    need(s.startInv >= 0, "Starting inventory cannot be negative.");
    need(s.lead >= 0 && s.lead <= 12, "Lead time must be between 0 and 12 months.");
    need(s.fill >= 0 && s.fill <= 100, "Fill rate must be between 0 and 100%.");
    need(s.service >= 50 && s.service < 100, "Target service level must be at least 50% and below 100%.");
    need(s.unitCost >= 0 && s.holdRate >= 0, "Costs cannot be negative.");
    for (const [label, list] of [["Scenario A", s.suppliers], ["Scenario B (dual sourcing)", p.dual.suppliers]]) {
      const h = hhi(list.map(x => x.share));
      if (h.value === null) e.push(label + ": enter at least one supplier share above zero.");
      else if (h.normalized) w.push(label + " supplier shares total " + h.total.toFixed(1) + "%, not 100%. Shares are normalised to 100% for HHI and allocation.");
      if (list.some(x => x.share < 0 || x.capacity < 0)) e.push(label + ": shares and capacities cannot be negative.");
    }
    return { errors: e, warnings: w };
  }

  /* ---------- FDA data import ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    text = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === "") q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (q) throw new Error("The CSV has an unclosed quotation mark.");
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    if (rows.length < 2) throw new Error("The CSV needs a header row and at least one record.");
    const head = rows[0].map(h => h.trim());
    return rows.slice(1).filter(r => r.some(c => c.trim() !== "")).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
  }

  const ALIASES = {
    generic: ["generic_name", "genericname", "generic name", "drug name", "active ingredient"],
    brand: ["proprietary_name", "brand_name", "brand name", "openfda.brand_name"],
    company: ["company_name", "companyname", "company", "manufacturer", "applicant", "openfda.manufacturer_name", "manufacturer_name"],
    status: ["status", "shortage status", "shortage_status"],
    updateType: ["update_type", "update type"],
    initial: ["initial_posting_date", "initial posting date", "initial_post_date", "date first posted"],
    updated: ["update_date", "date of update", "updated", "last updated"],
    discontinued: ["discontinued_date", "date discontinued"],
    reason: ["shortage_reason", "reason for shortage", "reason_for_shortage", "reason"],
    availability: ["availability", "availability information", "estimated duration", "estimated_duration"],
    related: ["related_info", "related information", "resolved_note"],
    presentation: ["presentation", "presentation and availability"],
    form: ["dosage_form", "dosage form"],
    ndc: ["package_ndc", "ndc"],
    category: ["therapeutic_category", "therapeutic category"]
  };
  function pick(raw, names) {
    const lower = {};
    for (const k of Object.keys(raw)) lower[k.toLowerCase().trim()] = raw[k];
    if (raw.openfda && typeof raw.openfda === "object") for (const k of Object.keys(raw.openfda)) lower["openfda." + k] = raw.openfda[k];
    for (const n of names) {
      let v = lower[n];
      if (Array.isArray(v)) v = v.join("; ");
      if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
    }
    return "";
  }
  function parseDate(v) {
    if (!v) return "";
    let m, y, mo, d;
    if ((m = v.match(/^(\d{4})-?(\d{2})-?(\d{2})/))) [, y, mo, d] = m;
    else if ((m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) [, mo, d, y] = m;
    else return "";
    const dt = new Date(Date.UTC(+y, +mo - 1, +d));
    if (dt.getUTCMonth() !== +mo - 1 || dt.getUTCDate() !== +d) return "";
    return dt.toISOString().slice(0, 10);
  }
  function normStatus(s) {
    const v = s.toLowerCase();
    if (!v) return "Not reported";
    if (v.includes("discontinu")) return "To be discontinued";
    if (v.includes("resolved")) return "Resolved";
    if (v.includes("current") || v === "in shortage" || v === "currently in shortage") return "Current";
    return "Other / unclear";
  }
  function normalize(rawList) {
    const seen = new Set(), records = [];
    let duplicates = 0, skipped = 0;
    for (const raw of rawList) {
      if (!raw || typeof raw !== "object") { skipped++; continue; }
      const g = k => pick(raw, ALIASES[k]);
      const r = {
        generic: g("generic"), brand: g("brand"), company: g("company"), statusRaw: g("status"), updateType: g("updateType"),
        initialRaw: g("initial"), updatedRaw: g("updated"), discontinued: parseDate(g("discontinued")), reason: g("reason"),
        availability: g("availability"), related: g("related"), presentation: g("presentation"), form: g("form"), ndc: g("ndc"), category: g("category")
      };
      if (!r.generic) { skipped++; continue; }
      r.status = normStatus(r.statusRaw);
      r.initial = parseDate(r.initialRaw); r.updated = parseDate(r.updatedRaw);
      r.flags = [];
      if (!r.company) r.flags.push("Manufacturer/applicant not reported");
      if (!r.initial) r.flags.push(r.initialRaw ? "Initial posting date unreadable: " + r.initialRaw : "Initial posting date missing");
      if (!r.reason) r.flags.push("Reason not reported");
      if (r.status === "Not reported" || r.status === "Other / unclear") r.flags.push("Status missing or unrecognised");
      if (r.status === "Current" && r.discontinued) r.flags.push("Marked current but carries a discontinuation date");
      if (r.initial && r.updated && r.updated < r.initial) r.flags.push("Update date is earlier than initial posting date");
      r.key = [r.generic, r.company, r.presentation, r.ndc, r.initial].join("|").toLowerCase();
      const full = r.key + "|" + r.status + "|" + r.updated + "|" + r.reason + "|" + r.availability;
      if (seen.has(full)) { duplicates++; continue; }
      seen.add(full);
      r.id = "r" + records.length;
      records.push(r);
    }
    const byKey = {};
    records.forEach(r => (byKey[r.key] = byKey[r.key] || new Set()).add(r.status));
    records.forEach(r => { if (byKey[r.key].size > 1) r.flags.push("Same product appears with more than one status"); });
    return { records, duplicates, skipped };
  }
  function parseImport(text, filename) {
    const trimmed = text.replace(/^\uFEFF/, "").trim();
    if (!trimmed) throw new Error("The file is empty.");
    let list, lastUpdated = "", total = null;
    if (trimmed[0] === "{" || trimmed[0] === "[") {
      let j;
      try { j = JSON.parse(trimmed); } catch (e) { throw new Error("This is not valid JSON (" + e.message + ")."); }
      if (j.error) throw new Error("The file holds an openFDA error message, not data: " + (j.error.message || j.error.code));
      list = Array.isArray(j) ? j : j.results;
      if (!Array.isArray(list)) throw new Error("JSON must be an openFDA response with a 'results' array, or an array of records.");
      lastUpdated = (j.meta && j.meta.last_updated) || "";
      total = j.meta && j.meta.results ? j.meta.results.total : null;
    } else if (/\.json$/i.test(filename || "")) throw new Error("This .json file does not contain JSON.");
    else list = parseCSV(trimmed);
    return { raw: list, lastUpdated, total };
  }

  function counts(records, fn) {
    const m = new Map();
    for (const r of records) { const k = fn(r); m.set(k, (m.get(k) || 0) + 1); }
    return [...m.entries()].map(([label, value]) => ({ label, value }));
  }

  root.MSL = { H, zFor, baseForecast, demandCurve, safetyStock, reorderPoint, hhi, apiShares, simulate, validate, parseCSV, parseImport, normalize, parseDate, counts, sum };
  if (typeof module !== "undefined") module.exports = root.MSL;
})(typeof window !== "undefined" ? window : globalThis);
