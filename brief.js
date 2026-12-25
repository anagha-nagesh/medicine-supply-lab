/* Brief and report content, generated from the current record and scenario; plus PDF export. */
(function () {
  "use strict";
  const { fmt, money } = window.UI;
  const M = window.MSL;

  const SOURCES = {
    openfda: ["openFDA Drug Shortages API", "https://open.fda.gov/apis/drug/drugshortages/"],
    download: ["openFDA Drug Shortages download page", "https://open.fda.gov/apis/drug/drugshortages/download/"],
    faq: ["FDA: Frequently asked questions about drug shortages", "https://www.fda.gov/drugs/drug-shortages/frequently-asked-questions-about-drug-shortages"],
    role: ["FDA: Supply chain, FDA's role", "https://www.fda.gov/emergency-preparedness-and-response/supply-chain/supply-chain-fdas-role"],
    task: ["FDA Drug Shortages Task Force (2019): Root Causes and Potential Solutions", "https://www.fda.gov/drugs/drug-shortages/report-drug-shortages-root-causes-and-potential-solutions"],
    taskpdf: ["Task Force report, full text (PDF)", "https://fda.gov/media/131130/download"],
    partb: ["CMS: Part B drugs and biologicals", "https://www.cms.gov/cms-guide-medical-technology-companies-and-other-interested-parties/payment/part-b-drugs"],
    partbov: ["CMS: Part B drug payment limits overview (PDF)", "https://www.cms.gov/files/document/part-b-drug-payment-limits-overview.pdf"],
    aspfiles: ["CMS: ASP pricing files", "https://www.cms.gov/medicare/payment/part-b-drugs/asp-pricing-files"],
    ful: ["Medicaid.gov: Federal Upper Limit", "https://www.medicaid.gov/medicaid/prescription-drugs/federal-upper-limit"],
    pricing: ["Medicaid.gov: Pharmacy pricing", "https://www.medicaid.gov/medicaid/prescription-drugs/pharmacy-pricing"],
    cfr: ["42 CFR 447.514: Upper limits for multiple source drugs", "https://www.law.cornell.edu/cfr/text/42/447.514"],
    sns: ["42 U.S.C. 247d-6b: Strategic National Stockpile", "https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title42-section247d-6b"],
    ylr: ["Yurukoglu, Liebman & Ridley (2017), The Role of Government Reimbursement in Drug Shortages, AEJ: Economic Policy 9(2)", "https://www.aeaweb.org/articles?id=10.1257/pol.20160035"],
    usp: ["RAPS (June 2026), summary of the USP 2025 Annual Drug Shortage Report", "https://www.raps.org/resource/usp-drug-shortages-declined-in-2025-but-are-lasting-longer.html"]
  };

  const stockText = r => r.firstStockout ? "Month " + r.firstStockout : "No modeled stockout during planning horizon";
  const hhiText = v => v === null ? "Insufficient data" : fmt(v);

  function variants(s, p, active) {
    return [
      ["Baseline", M.simulate(s, p, {}), {}],
      ["Buffer inventory", M.simulate(s, p, { buffer: true }), { buffer: true }],
      ["Dual sourcing", M.simulate(s, p, { dual: true }), { dual: true }],
      ["Resilience contract", M.simulate(s, p, { contract: true }), { contract: true }],
      ["Scenario B (selected mix)", M.simulate(s, p, active), active]
    ];
  }

  const POLICY_TEXT = {
    buffer: { name: "a targeted buffer reserve", barrier: "Needs funding, storage, rotation discipline and agreed release rules.", risk: "Expiry and obsolescence; a reserve can hide an underlying capacity problem and delay its repair." },
    dual: { name: "qualifying an additional supply source", barrier: "Qualification takes time and money, and regulatory approvals for a new source can be lengthy.", risk: "Splitting volume can weaken each supplier's economics; a second source sharing an ingredient supplier adds little." },
    contract: { name: "reliability-based purchasing contracts", barrier: "Buyers need usable information on facility quality and must agree to pay a premium.", risk: "Higher expenditure, less flexibility, and dependence on a limited set of approved sources." }
  };

  function recommendations(s, p, active) {
    const [base, ...rest] = variants(s, p, active);
    const b = base[1];
    return ["buffer", "dual", "contract"].map((k, i) => {
      const r = rest[i][1], cut = b.unmet - r.unmet, extra = r.costs.total - b.costs.total;
      const spend = (r.costs.total - r.costs.disruption) - (b.costs.total - b.costs.disruption);
      let verdict, text;
      if (b.unmet < 0.5) { verdict = "Not supported"; text = "The baseline shows no unmet demand, so the model gives no service reason to adopt " + POLICY_TEXT[k].name + " under these assumptions."; }
      else if (cut < 0.01 * b.unmet) { verdict = "Not supported"; text = "Do not adopt " + POLICY_TEXT[k].name + " on this evidence: unmet demand changes by less than 1% (" + fmt(cut) + " units)."; }
      else if (extra <= 0) { verdict = "Supported, with assumptions"; text = "Evaluate " + POLICY_TEXT[k].name + ": it cuts modeled unmet demand by " + fmt(cut) + " units (" + fmt(100 * cut / b.unmet) + "%) and total modeled cost falls by " + money(-extra) + ". That saving depends on the $" + s.penalty + " per-unit disruption proxy; direct spending changes by " + money(spend) + "."; }
      else { verdict = "Trade-off"; text = "Consider " + POLICY_TEXT[k].name + " only if the service gain is worth it: unmet demand falls by " + fmt(cut) + " units (" + fmt(100 * cut / b.unmet) + "%) while total modeled cost rises by " + money(extra) + "."; }
      return { key: k, verdict, text, barrier: POLICY_TEXT[k].barrier, risk: POLICY_TEXT[k].risk, cut, extra };
    });
  }

  function effectiveness(a, b, active, s) {
    const on = [active.buffer && "buffer inventory", active.dual && "dual sourcing", active.contract && "resilience contracting"].filter(Boolean);
    if (!on.length) return ["No intervention is switched on, so Scenario B equals Scenario A."];
    const out = [];
    const du = a.unmet - b.unmet, dc = b.costs.total - a.costs.total, dh = b.costs.holding - a.costs.holding;
    const list = on.join(" + ");
    if (a.unmet < 0.5 && b.unmet < 0.5) out.push("Under the selected assumptions neither scenario has unmet demand. " + list + " changes total modeled cost by " + money(dc) + " without a service gain.");
    else if (du > 0.5) out.push("Under the selected assumptions, " + list + " reduces modeled unmet demand by " + fmt(du) + " units (" + fmt(100 * du / a.unmet) + "%) and " + (dc > 0 ? "raises" : "lowers") + " total modeled cost by " + money(Math.abs(dc)) + ".");
    else if (du < -0.5) out.push("Under the selected assumptions, " + list + " increases modeled unmet demand by " + fmt(-du) + " units. Check new-source timing, capacity and allocation.");
    else out.push("Under the selected assumptions, " + list + " leaves modeled unmet demand unchanged and changes total cost by " + money(dc) + ".");
    if (Math.abs(dh) >= 1) out.push("Holding cost " + (dh > 0 ? "increases" : "decreases") + " by " + money(Math.abs(dh)) + ".");
    const ds = (b.costs.total - b.costs.disruption) - (a.costs.total - a.costs.disruption);
    if (du > 0.5 && ds > 0) out.push("Excluding the disruption proxy, direct spending rises by " + money(ds) + ", or " + money(ds / du) + " per unit of unmet demand avoided. The proxy is set at " + money(s.penalty) + " per unit.");
    if (active.dual && a.hhiApi !== null && b.hhiApi !== null) out.push("Finished-dose HHI moves from " + fmt(a.hhiFinished) + " to " + fmt(b.hhiFinished) + "; API HHI from " + fmt(a.hhiApi) + " to " + fmt(b.hhiApi) + ". Lower concentration does not by itself guarantee fewer shortages.");
    return out;
  }

  function recordLines(rec, meta) {
    if (!rec) return [["Record", "No shortage record selected"]];
    return [["Generic name", rec.generic], ["Manufacturer / applicant", rec.company || "Not reported"], ["Status in this dataset", rec.status + (rec.statusRaw && rec.statusRaw !== rec.status ? " (" + rec.statusRaw + ")" : "")],
      ["Reported reason", rec.reason || "Not reported"], ["Presentation", rec.presentation || "Not reported"], ["Initial posting date", rec.initial || "Not reported"], ["Last update date", rec.updated || "Not reported"],
      ["Availability information", rec.availability || "Not reported"], ["Source", meta.source], ["Dataset last updated", meta.lastUpdated || "Not stated in file"], ["Retrieved / imported", meta.retrieved || "Built in"]];
  }

  /* Blocks: {h}, {p}, {table:{head,rows}}, {list}, {tag} */
  function buildBrief(ctx) {
    const { s, p, active, rec, meta, mode } = ctx;
    const vs = variants(s, p, active), a = vs[0][1], b = vs[4][1], recs = recommendations(s, p, active);
    const demo = mode === "demo";
    const rp = M.reorderPoint(s);
    const out = [];
    const H = h => out.push({ h }), P = x => out.push({ p: x }), T = (head, rows) => out.push({ table: { head, rows } }), L = list => out.push({ list }), G = tag => out.push({ tag });

    H("1. Executive summary");
    P("Policy question: how can demand planning, procurement strategy and public policy reduce vulnerability to essential medicine shortages?");
    P("Modeled vulnerability: " + (a.firstStockout ? "the baseline first runs short in month " + a.firstStockout + ", with " + a.stockoutMonths + " shortage month(s) and " + fmt(a.unmet) + " units of unmet demand (" + fmt(a.service, 1) + "% modeled service level)." : "the baseline has no modeled stockout during the 12-month planning horizon."));
    L(effectiveness(a, b, active, s));
    if (!demo) P("The planning and supplier inputs below are hypothetical. They are not FDA data and do not describe the named product or manufacturer.");

    H("2. Shortage context");
    G(demo ? "Illustrative demo data (fictional record)" : "Observed public data (manufacturer-reported fields are not independently verified measurements)");
    T(["Field", "Value"], recordLines(rec, meta));
    P("A reported reason is not necessarily a complete causal explanation of the supply chain.");

    H("3. Demand planning findings");
    G("Modeled assumptions");
    T(["Assumption", "Value"], [["Average monthly demand", fmt(s.base) + " units"], ["Monthly trend", s.growth + "%"], ["Demand variability (CV)", s.cv + "%"], ["Seasonal amplitude", s.seasonAmp + "%"], ["Demand shocks", s.shocks.length ? s.shocks.map(k => k.type + " " + k.magnitude + "% from M" + k.start + " for " + k.duration).join("; ") : "None"], ["Supply disruptions (hypothetical)", s.disruptions.length ? s.disruptions.map(k => k.type + " on " + targetName(k.target, s, p) + " from M" + k.start + (k.type === "exit" ? "" : " for " + k.duration) + (k.type === "lead" ? " (+" + k.severity + " mo)" : k.type === "capacity" || k.type === "fill" ? " (" + k.severity + "%)" : "")).join("; ") : "None"], ["Starting inventory", fmt(s.startInv)], ["Lead time / review period", s.lead + " / " + s.review + " months"], ["Supplier fill rate", s.fill + "%"], ["Target service level", s.service + "%"]]);
    G("Calculated from those assumptions");
    T(["Month", "Demand", "Received", "Unmet", "Ending inventory"], b.rows.map((r, i) => ["M" + r.t, fmt(r.demand), "A " + fmt(a.rows[i].received) + " / B " + fmt(r.received), "A " + fmt(a.rows[i].unmet) + " / B " + fmt(r.unmet), "A " + fmt(a.rows[i].end) + " / B " + fmt(r.end)]));
    P("Safety stock for the reorder point: " + fmt(rp.ss) + " units; reorder point: " + fmt(rp.rop) + " units (" + fmt(rp.leadDemand) + " lead-time demand plus safety stock). The projection protects lead time plus review period with " + fmt(a.ss) + " units of safety stock.");

    H("4. Supplier risk");
    G(demo ? "Illustrative demo allocations; HHI calculated" : "Hypothetical allocations (insufficient public data for actual shares); HHI calculated");
    for (const [label, r] of [["Scenario A", a], ["Scenario B", b]]) {
      T([label + " finished-dose supplier", "Share", "API source"], r.suppliers.filter(x => x.share > 0).map(x => [x.name, x.share + "%", (s.apis.find(q => q.id === x.api) || {}).name || "Not set"]));
      P(label + ": finished-dose HHI " + hhiText(r.hhiFinished) + "; API HHI " + hhiText(r.hhiApi) + " (0 to 10,000 scale).");
    }
    P("Data limitation: FDA shortage records do not provide market shares, production capacity or API dependencies.");

    H("5. Policy comparison");
    G("Calculated from modeled assumptions");
    T(["Scenario", "First stockout", "Months short", "Unmet units", "Service", "Total cost"], vs.map(([n, r]) => [n, r.firstStockout ? "M" + r.firstStockout : "None", fmt(r.stockoutMonths), fmt(r.unmet), fmt(r.service, 1) + "%", money(r.costs.total)]));

    H("6. Cost and service trade-offs");
    const C = [["Procurement", "procurement"], ["Holding", "holding"], ["Sourcing / qualification", "sourcing"], ["Disruption proxy", "disruption"], ["Reserve expiry", "rotation"], ["Policy incentives", "incentive"], ["Total", "total"]];
    T(["Component", "Scenario A", "Scenario B"], C.map(([n, k]) => [n, money(a.costs[k]), money(b.costs[k])]).concat([["Unmet demand (units)", fmt(a.unmet), fmt(b.unmet)], ["Service level", fmt(a.service, 1) + "%", fmt(b.service, 1) + "%"]]));
    P("The disruption proxy is an economic placeholder per unmet unit. It does not value patient health or human life.");

    H("7. Policy recommendations");
    P("Each recommendation below follows from the single-policy model runs. It applies only to these assumptions.");
    recs.forEach((r, i) => { P((i + 1) + ". [" + r.verdict + "] " + r.text); L(["Implementation barrier: " + r.barrier, "Unintended consequence: " + r.risk]); });
    P("Research-based next step (not a model output): improve visibility into upstream ingredient and facility dependencies before relying on any supplier-concentration estimate.");

    H("8. Sources and methodology");
    L(["Demand(t) = base x (1+trend)^(t-1) x seasonal factor x shock factor x variation.",
      "Monthly periodic review, order-up-to level = forecast over lead time + review period + safety stock. Unmet demand is " + (s.convention === "lost" ? "lost (not carried forward)." : "backordered and served first from later supply."),
      "Safety stock = z(service level) x monthly standard deviation x square root of protection months (or a manual value).",
      "HHI = sum of squared supplier percentage shares. Service level = 1 - unmet demand / total demand.",
      "Total cost = procurement + holding + sourcing + disruption proxy + reserve expiry + policy incentives."]);
    out.push({ links: ["openfda", "faq", "role", "task", "partb", "ful", "cfr", "sns", "ylr"].map(k => SOURCES[k]) });
    return out;
  }
  function targetName(t, s, p) {
    if (t === "all") return "all suppliers";
    const x = s.suppliers.concat(p.dual.suppliers).find(q => q.id === t) || s.apis.find(q => q.id === t);
    return x ? x.name : t;
  }

  const clean = t => String(t).replace(/[–—−]/g, "-").replace(/→/g, "->").replace(/≈/g, "~").replace(/×/g, "x").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\xFF\n]/g, "?");

  function toPDF(blocks, title, banner) {
    const doc = new window.jspdf.jsPDF({ unit: "pt", format: "letter" });
    const W = 612, M0 = 54, width = W - 2 * M0; let y = 60;
    const space = h => { if (y + h > 740) { doc.addPage(); y = 60; } };
    const text = (t, size, o = {}) => {
      doc.setFont(o.font || "helvetica", o.style || "normal"); doc.setFontSize(size); doc.setTextColor(...(o.color || [32, 37, 34]));
      for (const line of doc.splitTextToSize(clean(t), width - (o.indent || 0))) { space(size * 1.35); doc.text(line, M0 + (o.indent || 0), y); y += size * 1.35; }
    };
    text("MEDICINE SUPPLY LAB | POLICY BRIEF", 8, { color: [128, 91, 96], style: "bold" }); y += 8;
    text(title, 18, { font: "times", style: "bold" }); y += 4;
    text(banner, 8.5, { color: [128, 91, 96], style: "bold" }); y += 6;
    for (const b of blocks) {
      if (b.h) { y += 10; space(60); text(b.h, 13, { font: "times", style: "bold" }); doc.setDrawColor(214, 208, 197); doc.line(M0, y - 9, W - M0, y - 9); y += 6; }
      else if (b.p) { text(b.p, 10); y += 4; }
      else if (b.tag) { text(b.tag.toUpperCase(), 8, { color: [83, 107, 91], style: "bold" }); y += 2; }
      else if (b.list) { for (const i of b.list) text("- " + i, 10, { indent: 10 }); y += 4; }
      else if (b.links) { for (const [n, u] of b.links) { text(n, 9); text(u, 8, { color: [83, 107, 91] }); y += 2; } }
      else if (b.table) {
        const { head, rows } = b.table, n = head.length;
        const fr = n === 2 ? [0.34, 0.66] : n === 3 ? [0.46, 0.2, 0.34] : n === 5 ? [0.09, 0.13, 0.26, 0.23, 0.29] : n === 6 ? [0.29, 0.13, 0.13, 0.15, 0.12, 0.18] : head.map(() => 1 / n);
        const draw = (cells, bold) => {
          doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(8.5); doc.setTextColor(32, 37, 34);
          const lines = cells.map((c, i) => doc.splitTextToSize(clean(c), width * fr[i] - 6));
          const h = Math.max(...lines.map(l => l.length)) * 10.5 + 5;
          space(h); let x = M0;
          lines.forEach((l, i) => { doc.text(l, x, y); x += width * fr[i]; });
          y += h; doc.setDrawColor(214, 208, 197); doc.line(M0, y - 9, W - M0, y - 9);
        };
        space(40); draw(head, true); rows.forEach(r => draw(r, false)); y += 4;
      }
    }
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setFont("helvetica", "normal"); doc.setTextColor(107, 111, 105); doc.text("Educational simulation. Not clinical guidance or a procurement instruction. Page " + i + " of " + pages, M0, 766); }
    return doc.output("blob");
  }

  window.BRIEF = { SOURCES, variants, recommendations, effectiveness, buildBrief, toPDF, stockText, hhiText, recordLines, targetName };
})();
