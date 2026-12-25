/* Pages 04 and 05, and the application shell. */
(function () {
  "use strict";
  const { useState, useEffect, useMemo, Fragment } = React;
  const { html, fmt, money, Tag, Head, Panel, Stat, Num, Table, Chart, HBars, FOREST, BURG, INK } = window.UI;
  const M = window.MSL, DEMO = window.MSLDEMO, B = window.BRIEF;
  const { Overview, Intelligence, Planner, Simulator, Ext, DEMO_RECS, DEMO_META, initial, clone, save, KEY, MONTHS } = window.PAGES;

  const Src = ({ keys }) => html`<p className="srcs">Sources: ${keys.map((k, i) => html`<${Fragment} key=${k}>${i ? " · " : ""}<${Ext} k=${k}/><//>`)}</p>`;
  const Art = ({ n, title, children, keys }) => html`<article className="article" id=${"p" + n}><div className="art-n mono">${n}</div><div><h2>${title}</h2>${children}<${Src} keys=${keys}/></div></article>`;

  function Policy({ st, check }) {
    const [asp, setAsp] = useState(10);
    const [pr, setPr] = useState({ margin: 15, cut: 8, floor: 10, sens: 0.6 });
    const [ful, setFul] = useState([{ amp: 1.0, u: 500 }, { amp: 1.2, u: 300 }, { amp: 0.9, u: 200 }]);
    const [nadac, setNadac] = useState(1.5);
    const after = 100 * (1 - (1 - pr.margin / 100) / (1 - pr.cut / 100));
    const gap = Math.max(0, pr.floor - after);
    const factor = pr.floor > 0 ? Math.max(0, 1 - pr.sens * gap / pr.floor) : 1;
    const base = useMemo(() => M.simulate(st.s, st.p, {}), [st.s, st.p]);
    const press = useMemo(() => M.simulate(Object.assign({}, st.s, { suppliers: st.s.suppliers.map(x => Object.assign({}, x, { capacity: x.capacity * factor })) }), st.p, {}), [st.s, st.p, factor]);
    const units = M.sum(ful.map(x => x.u)), wamp = units ? M.sum(ful.map(x => x.amp * x.u)) / units : 0, f175 = 1.75 * wamp, fulv = Math.max(f175, nadac);
    return html`<${Fragment}>
      <${Head} kicker="04 · Policy publication" title="Policy & Regulatory Analysis">How public payment, oversight and preparedness rules meet supply-chain economics, and where their reach stops. Summaries are simplified; rules are drug- and program-specific and change over time.<//>
      <${Art} n="A" title="Medicare Part B and Average Sales Price" keys=${["partb", "partbov", "aspfiles", "ylr"]}>
        <p><b>What ASP measures.</b> A volume-weighted average of a manufacturer's sales prices to U.S. purchasers, net of many discounts and price concessions, with statutory exceptions. Manufacturers report it to CMS quarterly.</p>
        <p><b>How CMS uses it.</b> For most separately payable Part B drugs the payment limit is generally 106% of ASP. It sets what Medicare pays providers. It is not a ceiling on what a manufacturer may charge, and not a universal price cap.</p>
        <p><b>Exceptions.</b> Wholesale-acquisition-cost pricing applies where ASP is unavailable (103% of WAC in an initial sales period). Biosimilars receive an add-on based on the reference product's ASP, temporarily 8% for some. Some drugs are bundled into other payments, preventive vaccines use a different basis, and Inflation Reduction Act provisions change some amounts.</p>
        <p><b>Evidence on shortages.</b> Yurukoglu, Liebman and Ridley found that after a mid-2000s Part B payment reduction, shortages of sterile injectables rose more for drugs with larger Medicare shares and larger price declines. That is evidence about one policy change and one product group, not a rule that any cut causes exit.</p>
        <div className="lab">
          <div className="row"><${Num} label="Hypothetical ASP per unit" unit="$" value=${asp} min=${0} max=${1000} step=${0.5} onChange=${setAsp}/><div className="formula">General payment limit: 1.06 × $${fmt(asp, 2)} = $${fmt(asp * 1.06, 2)}</div></div>
          <h4>Reimbursement-pressure scenario <${Tag} k="assume"/></h4>
          <p className="note">A hypothetical chain of assumptions: lower expected net revenue → lower margin → if below the manufacturer's required margin, some capacity is withdrawn. Nothing here happens mechanically in the real world.</p>
          <div className="grid four">
            <${Num} label="Starting margin" unit="%" value=${pr.margin} min=${0} max=${60} onChange=${v => setPr({ ...pr, margin: v })}/>
            <${Num} label="Cut in net revenue" unit="%" value=${pr.cut} min=${0} max=${40} onChange=${v => setPr({ ...pr, cut: v })}/>
            <${Num} label="Required margin" unit="%" value=${pr.floor} min=${0} max=${40} onChange=${v => setPr({ ...pr, floor: v })}/>
            <${Num} label="Capacity sensitivity" unit="0 = none" value=${pr.sens} min=${0} max=${1} step=${0.05} onChange=${v => setPr({ ...pr, sens: v })}/>
          </div>
          <${Table} numeric=${[1, 2]} head=${["Result", "Current assumptions", "With reimbursement pressure"]} rows=${[["Manufacturer margin", fmt(pr.margin, 1) + "%", fmt(after, 1) + "%"], ["Modeled capacity retained", "100%", fmt(100 * factor) + "%"], ["Unmet demand (units)", fmt(base.unmet), fmt(press.unmet)], ["First stockout", base.firstStockout ? "M" + base.firstStockout : "None", press.firstStockout ? "M" + press.firstStockout : "None"]]}/>
          ${check.errors.length > 0 && html`<p className="alert bad">! Fix the planner inputs before reading these results.</p>`}
        </div>
      <//>
      <${Art} n="B" title="Medicaid Federal Upper Limits" keys=${["ful", "cfr", "pricing"]}>
        <p><b>Which drugs.</b> FULs apply to qualifying multiple-source drug groups, generally where at least three therapeutically and pharmaceutically equivalent products are available. Not every generic has one.</p>
        <p><b>How it is calculated.</b> The limit is set at no less than 175% of the utilization-weighted average of the latest monthly Average Manufacturer Prices (AMP). Where that falls below pharmacies' average acquisition cost as measured by NADAC, a higher figure based on NADAC applies.</p>
        <p><b>Aggregate, with state discretion.</b> A state's total payments for listed drugs must not exceed the limit in aggregate. It can pay more for one drug and less for another within its approved state plan.</p>
        <p><b>NADAC</b> (National Average Drug Acquisition Cost) is a separate survey-based reference for what retail pharmacies pay. <b>Why this differs from Part B:</b> Medicare Part B is a federal payment to providers keyed to ASP, mostly for administered drugs. Medicaid is a federal-state program whose outpatient pharmacy payment is set by states within federal limits, with a separate rebate program. They are not one system.</p>
        <div className="lab"><h4>Worked FUL example <${Tag} k="assume"/> <${Tag} k="calc"/></h4>
          <div className="grid three">${ful.map((x, i) => html`<div key=${i}><${Num} label=${"Product " + (i + 1) + " AMP"} unit="$" slider=${false} value=${x.amp} min=${0} max=${1000} step=${0.05} onChange=${v => setFul(ful.map((y, j) => j === i ? { ...y, amp: v } : y))}/><${Num} label=${"Product " + (i + 1) + " units"} slider=${false} value=${x.u} min=${0} max=${1000000} onChange=${v => setFul(ful.map((y, j) => j === i ? { ...y, u: v } : y))}/></div>`)}</div>
          <${Num} label="Hypothetical NADAC" unit="$" slider=${false} value=${nadac} min=${0} max=${1000} step=${0.05} onChange=${setNadac}/>
          <div className="formula">Weighted AMP $${fmt(wamp, 3)} → 175% = $${fmt(f175, 3)} → illustrative FUL $${fmt(fulv, 3)}${nadac > f175 ? " (NADAC exception applies)" : ""}</div></div>
      <//>
      <${Art} n="C" title="What FDA oversight can and cannot do" keys=${["role", "faq"]}>
        <div className="grid two"><div><h4>FDA can</h4><ul><li>Monitor shortages and receive manufacturer notifications of discontinuances and interruptions</li><li>Inspect and enforce manufacturing quality requirements</li><li>Expedite reviews and inspections that help restore supply</li><li>Extend expiration dates where manufacturer data support it</li><li>Seek registered foreign makers who can redirect product</li></ul></div>
          <div><h4>FDA cannot</h4><ul><li>Require a company to make a drug, or make more of it</li><li>Decide who a company sells to</li><li>Set prices</li><li>Manufacture, stockpile or ship products</li><li>Ensure the continuity of whole industrial supply chains</li></ul></div></div>
        <p><b>Regulatory delays</b> are one reported reason for shortages: changes to a site, process or supplier can need approval before supply resumes. Manufacturer-reported fields in shortage records are not all independently measured by FDA.</p>
      <//>
      <${Art} n="D" title="Drug Shortages Task Force findings" keys=${["task", "taskpdf", "usp"]}>
        <p>The 2019 report studied 163 drugs that entered shortage from 2013 to 2017. These are historical findings, not current statistics.</p>
        <${Table} head=${["Root cause", "Matching recommendation"]} rows=${[["Too little incentive to produce less profitable drugs, weakening investment and backup capacity", "Shared understanding of shortage impacts and of contracting practices that may contribute"], ["The market does not recognize or reward mature quality management", "A rating system for facility quality management maturity"], ["Logistical and regulatory challenges make recovery difficult after a disruption", "Sustainable private-sector contracts that support reliable supply"]]}/>
        <p>About 62% of the studied shortages followed manufacturing or quality problems. A USP report on 2025 data, as summarised by RAPS, still points to low prices, manufacturing complexity, geographic concentration and quality concerns.</p>
      <//>
      <${Art} n="E" title="Government intervention: benefits and limits" keys=${["task", "role"]}>
        <${Table} head=${["Intervention", "Potential benefit", "Limits and unintended consequences"]} rows=${[["Buffer inventory", "Buys time during a disruption", "Higher spending, expiry, obsolescence; does not fix capacity"], ["Dual-sourcing incentives", "Less dependence on one plant or firm", "Qualification cost, market distortion, shared upstream dependency"], ["Resilience contracts", "Rewards reliability and steadies demand", "Premiums, reduced flexibility, dependence on few approved sources"], ["Quality incentives", "Fewer quality-driven interruptions", "Measurement burden; ratings can disadvantage smaller firms"], ["Public-private purchasing partnerships", "Pooled, longer-term commitment", "Governance and administrative complexity; may crowd out other suppliers"], ["Supply-chain transparency", "Earlier warning of shared dependencies", "Reporting cost; confidentiality; data without authority to act"]]}/>
      <//>
      <${Art} n="F" title="The Strategic National Stockpile is not a universal drug reserve" keys=${["sns"]}>
        <p>Federal law directs HHS to maintain stockpiles of drugs, vaccines, devices and supplies for the emergency health security of the United States in a bioterrorist attack or other public health emergency. Contents follow threat-based reviews, and the Secretary decides on deployment.</p>
        <p>A broader reserve for essential generic medicines, like the one you can model in this lab, is a <b>hypothetical policy</b>. It would need its own rules on which products, how much, who pays, how stock rotates and when it releases. Nothing here implies the current stockpile covers any drug listed in the FDA shortage database.</p>
      <//>
    <//>`;
  }

  function Report({ ctx, sims }) {
    const { s, p, active, records, mode, check } = ctx;
    const demo = mode === "demo", [a, b] = sims;
    const reasons = M.counts(records, r => r.reason || "Not reported").sort((x, y) => y.value - x.value);
    const statuses = M.counts(records, r => r.status);
    const sens = useMemo(() => {
      const run = o => M.simulate(Object.assign({}, s, o), p, {});
      return [["Demand 20% higher all year", run({ base: s.base * 1.2 })], ["Demand 20% lower all year", run({ base: s.base * 0.8 })], ["Lead time +1 month", run({ lead: s.lead + 1 })], ["Lead time −1 month", run({ lead: Math.max(0, s.lead - 1) })], ["Single supplier, same total capacity", run({ suppliers: [Object.assign({}, s.suppliers[0], { share: 100, capacity: M.sum(s.suppliers.map(x => x.capacity)) })] })]];
    }, [s, p]);
    const vs = B.variants(s, p, active), recs = B.recommendations(s, p, active);
    const H = ({ n, t }) => html`<h2><span className="mono">${n}</span> ${t}</h2>`;
    return html`<article className="paper">
      <div className="kicker">Research report</div>
      <h1>Beyond the Shortage: Demand Planning, Procurement Resilience, and the Role of Public Policy in Pharmaceutical Supply Chains</h1>
      <p className="lede">How can demand planning, procurement strategy, and public policy reduce vulnerability to essential medicine shortages?</p>
      <${H} n="I" t="Introduction"/>
      <p>A medicine shortage is an operational failure with public consequences. Demand can move faster than plans; manufacturing capacity is costly to build; a few facilities or ingredient sources may carry most of the volume; purchasers often buy on price; reimbursement shapes expected revenue; and regulators oversee quality without running production. This project models how those pieces interact and tests which interventions change outcomes under stated assumptions.</p>
      <p>Objectives: describe recorded shortages, project inventory under demand and supply stress, measure supplier concentration at two levels of the chain, and compare policy options with their costs.</p>
      <${H} n="II" t="Literature review"/>
      <h4>Demand planning and inventory</h4>
      <p>Standard inventory theory links a demand forecast and its variability to safety stock, a reorder point and a service target, and weighs holding cost against shortage cost (Silver, Pyke and Thomas, <i>Inventory and Production Management in Supply Chains</i>). The formulas used here assume stable, roughly normal demand, which is weakest exactly when a shock arrives.</p>
      <h4>Pharmaceutical supply resilience</h4>
      <p>Supply-risk research distinguishes recurring variability from rare disruption and treats redundancy, flexibility and visibility as separate remedies (Chopra and Sodhi, <i>MIT Sloan Management Review</i>, 2004; Tang, <i>International Journal of Production Economics</i>, 2006). For medicines, the <${Ext} k="task">Task Force report<//> stresses quality systems and thin incentives, and <${Ext} k="usp">recent USP work<//> highlights geographic concentration of ingredients and their starting materials. Antitrust practice uses HHI to describe concentration (the 2023 U.S. Merger Guidelines treat markets above 1,800 as highly concentrated); that is not a shortage threshold.</p>
      <h4>Public policy and regulation</h4>
      <p>FDA monitors and mitigates but cannot compel production (<${Ext} k="role">FDA<//>). Medicare Part B generally pays at 106% of ASP (<${Ext} k="partb">CMS<//>), and Medicaid FULs cap aggregate payment for multiple-source drugs (<${Ext} k="ful">Medicaid.gov<//>). <${Ext} k="ylr">Yurukoglu, Liebman and Ridley (2017)<//> link a Part B reimbursement reduction to more sterile injectable shortages. Government purchasing and reserves are further levers; the existing <${Ext} k="sns">stockpile statute<//> is aimed at public health emergencies.</p>
      <${H} n="III" t="Case and data context"/>
      <p>The <${Ext} k="openfda">openFDA Drug Shortages<//> dataset lists shortage and discontinuation entries by product presentation, with names, company, status, dates, a reported reason and availability notes. Much of this is supplied by manufacturers. Status is a snapshot as of the dataset date.</p>
      <p>It does not include monthly demand, inventory, production capacity, market shares or ingredient sources. It cannot support a demand forecast or a market concentration measure, which is why those inputs are labelled assumptions here.</p>
      <${H} n="IV" t="Methodology"/>
      <ul><li><b>Data:</b> JSON or CSV import, field-name mapping, date parsing, exact-duplicate removal, quality flags. You select one record.</li>
        <li><b>Demand:</b> base × trend × season × shock × variation.</li>
        <li><b>Inventory:</b> monthly periodic review, order up to forecast demand over lead time plus review period plus safety stock; disruptions act on supplier capacity, fill rate or lead time.</li>
        <li><b>Safety stock and reorder point:</b> z × σ × √months; reorder point = lead-time demand + safety stock.</li>
        <li><b>Concentration:</b> HHI from hypothetical finished-dose shares; API shares derived from each supplier's assigned source.</li>
        <li><b>Policies:</b> reserve, additional source, and reliability contract, run alone and together against the same stress.</li>
        <li><b>Cost:</b> procurement + holding + sourcing + disruption proxy + reserve expiry + incentives. Ending stock is not credited back, which counts against policies that leave inventory behind.</li></ul>
      <${H} n="V" t="Findings"/>
      ${check.errors.length > 0 && html`<p className="alert bad">! The scenario has invalid inputs. Fix them before relying on these findings.</p>`}
      <p><${Tag} k=${demo ? "demo" : "observed"}/> <${Tag} k="calc"/></p>
      <p><b>Recorded reasons${demo ? " (fictional demo records)" : ""}:</b> across ${fmt(records.length)} records, the most frequent value is "${reasons[0].label}" (${fmt(100 * reasons[0].value / records.length, 1)}%). ${reasons.find(r => r.label === "Not reported") ? fmt(reasons.find(r => r.label === "Not reported").value) + " record(s) give no reason." : ""}</p>
      <${HBars} data=${reasons.slice(0, 6)} total=${records.length}/>
      <p><b>Status:</b> ${statuses.map(x => x.value + " " + x.label.toLowerCase()).join(", ")}. A single snapshot cannot establish a trend.</p>
      <p><b>Sensitivity of the baseline</b> <${Tag} k="assume"/></p>
      <${Table} numeric=${[1, 2, 3]} head=${["Change", "First stockout", "Unmet units", "Change in unmet"]} rows=${[["Current baseline", a.firstStockout ? "M" + a.firstStockout : "None", fmt(a.unmet), "0"]].concat(sens.map(([n, r]) => [n, r.firstStockout ? "M" + r.firstStockout : "None", fmt(r.unmet), (r.unmet - a.unmet >= 0 ? "+" : "−") + fmt(Math.abs(r.unmet - a.unmet))]))}/>
      <p><b>Policy runs</b></p>
      <${Table} numeric=${[1, 2, 3]} head=${["Run", "Unmet units", "Service", "Total cost"]} rows=${vs.map(([n, r]) => [n, fmt(r.unmet), fmt(r.service, 1) + "%", money(r.costs.total)])}/>
      <p>Reimbursement-pressure results are explored interactively in Policy analysis, section A; they rest on an assumed capacity response and are not summarised as a finding.</p>
      <${H} n="VI" t="Policy recommendations"/>
      <ol>${recs.map(r => html`<li key=${r.key}><b>${r.verdict}.</b> ${r.text} <span className="note">Barrier: ${r.barrier} Risk: ${r.risk}</span></li>`)}</ol>
      <p>Supported by research rather than by this model: improve visibility into upstream dependencies, reward manufacturing quality, and coordinate regulators, purchasers and manufacturers. Each needs funding and, in places, legal authority that may not exist today.</p>
      <${H} n="VII" t="Limitations"/>
      <ul>${["FDA shortage records do not provide complete monthly demand histories.", "API sourcing information may be unavailable.", "Manufacturer market shares may be unavailable.", "Actual production capacity is not necessarily public.", "Reimbursement rules are drug- and program-specific.", "Modeled supplier shares are not verified market data.", "Simulated stockout dates are not actual shortage forecasts.", "Simulated costs are not verified real-world procurement costs.", "The model is deterministic for a given seed, uses monthly steps, treats one product, and does not model buyers hoarding or substitution."].map(x => html`<li key=${x}>${x}</li>`)}</ul>
      <${H} n="VIII" t="Conclusion"/>
      <p>Planning and policy work on different parts of the problem. Better forecasts, reorder rules and reserves change how long a buyer can absorb a disruption. Sourcing, contracts, quality incentives and transparency change how likely supply is to fail and how quickly it returns. Holding more inventory alone does neither of the latter, so shortage prevention needs more than a bigger stockroom.</p>
    </article>`;
  }

  function Brief({ ctx }) {
    const { s, p, active, rec, meta, mode } = ctx;
    const [made, setMade] = useState(null), [msg, setMsg] = useState("");
    const stamp = JSON.stringify([s, p, active, rec && rec.key, mode]);
    const stale = made && made.stamp !== stamp;
    const banner = mode === "demo" ? "ILLUSTRATIVE MODEL - NOT ACTUAL MEDICINE DEMAND, MANUFACTURER CAPACITY, OR PROCUREMENT DATA." : "FDA record fields are observed data. All demand, capacity, share and cost inputs are hypothetical.";
    const title = "Supply resilience and public policy: " + (rec ? rec.generic : "scenario brief");
    const generate = () => { if (ctx.check.errors.length) { setMsg("Fix the invalid inputs first: " + ctx.check.errors[0]); return; } setMsg(""); setMade({ stamp, blocks: B.buildBrief(ctx), title, banner, date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) }); };
    useEffect(() => { if (!made && !ctx.check.errors.length) generate(); }, []);
    const pdf = async () => {
      setMsg("");
      try {
        if (!window.jspdf) throw new Error("the PDF library did not load");
        const blob = B.toPDF(made.blocks, made.title, made.banner), filename = "medicine-supply-brief.pdf";
        if (window.claude && window.claude.use) {
          const d = await window.claude.use("downloads");
          if (!d) throw new Error("downloads are not available in this view");
          await d.save({ filename, data: blob }); setMsg("PDF saved.");
        } else { const u = URL.createObjectURL(blob), el = document.createElement("a"); el.href = u; el.download = filename; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); setMsg("PDF downloaded."); }
      } catch (e) { setMsg("The PDF was not saved (" + (e && (e.message || e.code) || "cancelled") + "). Try again, or use Copy text."); }
    };
    const copy = async () => {
      const t = [made.title, made.banner].concat(made.blocks.map(b => b.h ? "\n" + b.h.toUpperCase() : b.p || b.tag || (b.list && b.list.map(x => "- " + x).join("\n")) || (b.table && [b.table.head].concat(b.table.rows).map(r => r.join(" | ")).join("\n")) || (b.links && b.links.map(l => l.join(": ")).join("\n")))).join("\n");
      try { await navigator.clipboard.writeText(t); setMsg("Brief copied as text."); } catch (e) { setMsg("Copying was blocked by the browser."); }
    };
    return html`<${Fragment}>
      <div className="brief-bar no-print"><button className="btn primary" onClick=${generate}>${made ? "Regenerate from current scenario" : "Generate executive brief"}</button>
        ${made && html`<button className="btn" disabled=${stale} onClick=${pdf}>Download PDF</button><button className="btn" disabled=${stale} onClick=${copy}>Copy text</button>`}
        ${made && !window.claude && html`<button className="btn" onClick=${() => window.print()}>Print</button>`}</div>
      ${stale && html`<div className="alert warn">! The scenario or record changed since this brief was generated. Regenerate it before exporting.</div>`}
      ${msg && html`<div className="alert warn" role="status">${msg}</div>`}
      ${made && html`<article className="paper brief">
        <div className="kicker">Medicine Supply Lab · Policy brief · ${made.date}</div><h1>${made.title}</h1><p className="banner-inline">${made.banner}</p>
        ${made.blocks.map((b, i) => b.h ? html`<h2 key=${i}>${b.h}</h2>` : b.p ? html`<p key=${i}>${b.p}</p>` : b.tag ? html`<div key=${i} className="blocktag mono">${b.tag}</div>` : b.list ? html`<ul key=${i}>${b.list.map((x, j) => html`<li key=${j}>${x}</li>`)}</ul>` : b.links ? html`<ul key=${i}>${b.links.map(([n, u]) => html`<li key=${u}><a href=${u} target="_blank" rel="noopener noreferrer">${n}</a><br/><span className="mono url">${u}</span></li>`)}</ul>` : html`<${Table} key=${i} head=${b.table.head} rows=${b.table.rows}/>`)}
      </article>`}
    <//>`;
  }

  const NAV = [["overview", "00", "Overview"], ["intelligence", "01", "Shortage Intelligence"], ["planner", "02", "Demand & Inventory"], ["simulator", "03", "Resilience Simulator"], ["policy", "04", "Policy & Regulation"], ["research", "05", "Research Report"], ["brief", "05", "Executive Brief"]];
  const fromHash = () => { const h = location.hash.slice(1); return NAV.some(n => n[0] === h) ? h : "overview"; };

  function App() {
    const [st, setSt] = useState(initial);
    const [fda, setFda] = useState(() => { try { const f = JSON.parse(localStorage.getItem(KEY + "-fda")); return f && f.records && f.records.length ? f : null; } catch (e) { return null; } });
    const [page, setPage] = useState(fromHash);
    useEffect(() => { const f = () => { setPage(fromHash()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
    useEffect(() => { save(KEY, st); }, [st]);
    useEffect(() => { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => ({ st })); }, [st]);
    const set = patch => setSt(c => Object.assign({}, c, patch));
    const setS = patch => setSt(c => Object.assign({}, c, { s: Object.assign({}, c.s, patch) }));
    const go = k => { setPage(k); try { location.hash = k; } catch (e) {} window.scrollTo(0, 0); };

    const useFda = st.mode === "fda" && fda;
    const mode = useFda ? "fda" : "demo";
    const records = useFda ? fda.records : DEMO_RECS, meta = useFda ? fda.meta : DEMO_META;
    const rec = records.find(r => r.id === st.selected[mode]) || records[0];
    const view = Object.assign({}, st, { mode });
    const check = M.validate(st.s, st.p);
    const sims = useMemo(() => [M.simulate(st.s, st.p, {}), M.simulate(st.s, st.p, st.active)], [st.s, st.p, st.active]);
    const reset = () => { const prof = DEMO.PROFILES[mode === "demo" && rec ? rec.generic : DEMO_RECS[0].generic]; const s = clone(prof.scenario); set({ s, p: DEMO.policiesFor(s) }); };
    const switchMode = m => { if (m === "fda" && !fda) { set({ mode: "demo" }); go("intelligence"); return; } set({ mode: m, hypoOk: false }); };
    const ctx = { s: st.s, p: st.p, active: st.active, rec, meta, mode, records, check };
    const gatedReport = mode === "fda" && !st.hypoOk && (page === "research" || page === "brief" || page === "planner" || page === "policy");
    const props = { st: view, set, setS, sims, check, rec, records, meta, fda, setFda, go };
    const body = gatedReport ? html`<${Panel} title="Hypothetical inputs needed"><p>You are viewing uploaded FDA data. It has no demand, inventory, cost or supplier-share information, so this page needs hypothetical assumptions. They will be labelled as such and will not describe the real product.</p><button className="btn primary" onClick=${() => set({ hypoOk: true })}>Use hypothetical assumptions</button><//>`
      : page === "intelligence" ? html`<${Intelligence} ...${props}/>`
      : page === "planner" ? html`<${Planner} ...${props} resetProfile=${reset}/>`
      : page === "simulator" ? html`<${Simulator} ...${props}/>`
      : page === "policy" ? html`<${Policy} st=${view} check=${check}/>`
      : page === "research" ? html`<${Report} ctx=${ctx} sims=${sims}/>`
      : page === "brief" ? html`<${Brief} ctx=${ctx}/>`
      : html`<${Overview} go=${go} sims=${sims}/>`;
    return html`<div className="shell">
      <nav className="side no-print" aria-label="Sections">
        <div className="brand">Medicine <br/>Supply Lab</div>
        <p className="brand-sub">Modeling the intersection of pharmaceutical supply resilience, demand planning, and public policy.</p>
        <ul>${NAV.map(([k, n, l]) => html`<li key=${k}><a href=${"#" + k} aria-current=${page === k ? "page" : undefined} onClick=${e => { e.preventDefault(); go(k); }}><span className="mono">${n}</span>${l}</a></li>`)}</ul>
        <div className="mode"><div className="mono">DATA MODE</div>
          <div className="seg"><button aria-pressed=${mode === "demo"} onClick=${() => switchMode("demo")}>Demonstration</button><button aria-pressed=${mode === "fda"} onClick=${() => switchMode("fda")}>${fda ? "Uploaded FDA" : "Load FDA data"}</button></div>
          <div className="small">Record: <b>${rec ? rec.generic : "none"}</b></div></div>
      </nav>
      <div className="main">
        <div className="banner" role="note">${mode === "demo" ? "ILLUSTRATIVE MODEL — NOT ACTUAL MEDICINE DEMAND, MANUFACTURER CAPACITY, OR PROCUREMENT DATA." : "FDA RECORDS ARE OBSERVED DATA. EVERY DEMAND, CAPACITY, SHARE AND COST INPUT IS HYPOTHETICAL."}</div>
        <main>${body}</main>
        <footer>Educational simulation and portfolio project. Not a clinical decision tool or a procurement system, and no quantity here is a purchasing or stockpiling instruction. <span className="legend-tags"><${Tag} k="observed"/><${Tag} k="calc"/><${Tag} k="assume"/><${Tag} k="demo"/></span></footer>
      </div>
    </div>`;
  }

  class Guard extends React.Component {
    constructor(p) { super(p); this.state = { e: null }; }
    static getDerivedStateFromError(e) { return { e }; }
    render() { return this.state.e ? html`<div className="alert bad" style=${{ margin: 24 }}><p>Something in the saved scenario could not be displayed: ${String(this.state.e.message)}</p><button className="btn" onClick=${() => { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + "-fda"); } catch (x) {} location.reload(); }}>Reset saved data and reload</button></div>` : this.props.children; }
  }
  const start = () => ReactDOM.createRoot(document.getElementById("root")).render(html`<${Guard}><${App}/><//>`);
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(d => { window.claude.hot.data = window.claude.hot.data || d; start(); }); else start();
})();
