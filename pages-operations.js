(function () {
  "use strict";
  const { useState, useEffect, useMemo, useRef, Fragment } = React;
  const { html, fmt, money, Tag, Head, Panel, Stat, Num, Select, Table, Chart, HBars, FOREST, BURG, GOLD, INK } = window.UI;
  const M = window.MSL, DEMO = window.MSLDEMO, B = window.BRIEF, SRC = B.SOURCES;
  const MONTHS = Array.from({ length: 12 }, (_, i) => "M" + (i + 1));
  const clone = o => JSON.parse(JSON.stringify(o));
  const DEMO_RECS = M.normalize(DEMO.RECORDS).records;
  const DEMO_META = { source: "Built-in synthetic demonstration dataset (fictional)", lastUpdated: "", retrieved: "" };
  const KEY = "msl-v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const Ext = ({ k, children }) => html`<a href=${SRC[k][1]} target="_blank" rel="noopener noreferrer">${children || SRC[k][0]}</a>`;

  function initial() {
    const name = DEMO_RECS[0].generic, s = clone(DEMO.PROFILES[name].scenario);
    const base = { mode: "demo", selected: { demo: "r0", fda: null }, s, p: DEMO.policiesFor(s), active: { buffer: true, dual: false, contract: false }, hypoOk: false };
    const saved = (window.claude && window.claude.hot && window.claude.hot.data && window.claude.hot.data.st) || load();
    if (saved && saved.s && saved.p && saved.s.suppliers && saved.s.apis) return Object.assign(base, saved);
    return base;
  }

  /* ---------------- Overview ---------------- */
  function Network() {
    const node = (x, y, label, c, dash) => html`<g key=${label}><circle cx=${x} cy=${y} r="13" fill="#F5F2EB" stroke=${c} strokeWidth="2" strokeDasharray=${dash || ""}/><text x=${x} y=${y + 29} textAnchor="middle" className="tick">${label}</text></g>`;
    const line = (a, b, c, d, col, dash) => html`<line x1=${a} y1=${b} x2=${c} y2=${d} stroke=${col} strokeWidth="1.5" strokeDasharray=${dash || ""}/>`;
    return html`<svg viewBox="0 0 520 260" className="network" role="img" aria-label="Schematic supply network: one ingredient source feeds two finished-dose suppliers, a second source is not yet connected">
      ${line(70, 90, 210, 60, BURG)}${line(70, 90, 210, 170, BURG)}${line(70, 200, 210, 170, GOLD, "4 5")}
      ${line(210, 60, 350, 118, FOREST)}${line(210, 170, 350, 118, FOREST)}${line(350, 118, 465, 70, INK)}${line(350, 118, 465, 180, INK)}
      ${node(70, 90, "API source X", BURG)}${node(70, 200, "API source Y", GOLD, "3 3")}${node(210, 60, "Finished dose 1", FOREST)}${node(210, 170, "Finished dose 2", FOREST)}
      ${node(350, 118, "Distribution", INK)}${node(465, 70, "Hospital", INK)}${node(465, 180, "Pharmacy", INK)}
      <text x="70" y="55" textAnchor="middle" className="mark">shared dependency</text></svg>`;
  }
  function Overview({ go, sims }) {
    const [a, b] = sims;
    return html`<${Fragment}>
      <div className="hero">
        <div><div className="kicker">Medicine Supply Lab</div><h1 className="headline">When supply fails, what should policy do?</h1>
          <p className="lede">An interactive exploration of pharmaceutical demand planning, procurement resilience, and government intervention.</p>
          <p><button className="btn primary" onClick=${() => go("simulator")}>Open the policy simulator</button> <button className="btn" onClick=${() => go("intelligence")}>Explore shortage records</button></p></div>
        <${Network}/>
      </div>
      <div className="question"><span className="kicker">Research question</span><h2>How can demand planning, procurement strategy, and public policy reduce vulnerability to essential medicine shortages?</h2>
        <p>The working thesis: shortages are not only inventory problems. Manufacturing capacity, supplier concentration, economic incentives, purchasing practice and regulation also matter. No single factor is assumed to cause a shortage.</p></div>
      <div className="stats">
        <${Stat} label="Current scenario, no intervention" value=${a.firstStockout ? "Short from M" + a.firstStockout : "No stockout"} sub=${fmt(a.unmet) + " units unmet in 12 months"} tone=${a.unmet > 0.5 ? "risk" : "ok"}/>
        <${Stat} label="With selected intervention" value=${b.firstStockout ? "Short from M" + b.firstStockout : "No stockout"} sub=${fmt(b.unmet) + " units unmet"} tone=${b.unmet > 0.5 ? "risk" : "ok"}/>
        <${Stat} label="Modeled cost difference" value=${money(b.costs.total - a.costs.total)} sub="B minus A, including disruption proxy"/>
      </div>
      <div className="toc">${[["intelligence", "01", "Shortage Intelligence", "FDA records, status, reasons and timelines"], ["planner", "02", "Demand & Inventory Planner", "Twelve-month projection, safety stock, service trade-offs"], ["simulator", "03", "Supply Resilience Simulator", "Concentration and three policy interventions"], ["policy", "04", "Policy & Regulatory Analysis", "CMS, Medicaid, FDA and the national stockpile"], ["research", "05", "Research & Executive Brief", "Report and exportable brief"]].map(([k, n, t, d]) => html`<button key=${k} onClick=${() => go(k)}><span className="mono">${n}</span><b>${t}</b><span>${d}</span></button>`)}</div>
    <//>`;
  }

  /* ---------------- 01 Intelligence ---------------- */
  function Importer({ st, set, fda, setFda }) {
    const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
    const accept = (raws, meta) => {
      const n = M.normalize(raws);
      if (!n.records.length) throw new Error("No usable records: no row has a generic name. Expected openFDA field names such as generic_name, company_name and status.");
      const asOf = (meta.lastUpdated || meta.retrieved).slice(0, 10);
      const history = Object.assign({}, fda && fda.history);
      for (const r of n.records) { const h = (history[r.key] || []).filter(x => x.asOf !== asOf); h.push({ asOf, status: r.status, updated: r.updated }); history[r.key] = h.sort((x, y) => x.asOf.localeCompare(y.asOf)); }
      const next = { records: n.records, meta, history, duplicates: n.duplicates, skipped: n.skipped };
      setFda(next);
      set({ mode: "fda", selected: Object.assign({}, st.selected, { fda: n.records[0].id }), hypoOk: false });
      const stored = save(KEY + "-fda", next);
      const partial = meta.total && n.records.length + n.duplicates + n.skipped < meta.total;
      setMsg({ ok: true, text: "Imported " + fmt(n.records.length) + " records. " + n.duplicates + " exact duplicate(s) removed; " + n.skipped + " row(s) without a generic name skipped." + (partial ? " This file holds only part of the " + fmt(meta.total) + " records the API reports. Counts describe the file only." : "") + (stored ? "" : " The dataset is too large to save in this browser, so re-import it after a reload.") });
    };
    const onFiles = async e => {
      const files = [...e.target.files]; e.target.value = ""; if (!files.length) return;
      setBusy(true); setMsg(null);
      try {
        let raw = [], lastUpdated = "", total = null, names = [];
        for (const f of files) {
          const items = [];
          if (/\.zip$/i.test(f.name)) {
            if (!window.JSZip) throw new Error("Zip support did not load. Unzip the file and upload the .json inside.");
            const z = await window.JSZip.loadAsync(f);
            for (const n of Object.keys(z.files)) if (/\.(json|csv)$/i.test(n)) items.push([n, await z.files[n].async("string")]);
            if (!items.length) throw new Error("The zip holds no JSON or CSV file.");
          } else if (/\.(json|csv)$/i.test(f.name)) items.push([f.name, await f.text()]);
          else throw new Error(f.name + ": upload a .json, .csv or .zip file.");
          for (const [n, t] of items) { const p = M.parseImport(t, n); raw = raw.concat(p.raw); if (p.lastUpdated > lastUpdated) lastUpdated = p.lastUpdated; if (p.total) total = p.total; names.push(n); }
        }
        accept(raw, { source: "Uploaded FDA export: " + names.join(", "), lastUpdated, total, retrieved: new Date().toISOString().slice(0, 10) });
      } catch (err) { setMsg({ ok: false, text: err.message }); }
      setBusy(false);
    };
    const refresh = async () => {
      setBusy(true); setMsg(null);
      try {
        let skip = 0, total = Infinity, raw = [], lastUpdated = "";
        while (skip < total && skip < 25000) {
          const res = await fetch("https://api.fda.gov/drug/shortages.json?limit=100&skip=" + skip);
          if (!res.ok) throw new Error("The API answered with status " + res.status);
          const j = await res.json();
          total = j.meta.results.total; lastUpdated = j.meta.last_updated || lastUpdated; raw = raw.concat(j.results); skip += 100;
        }
        accept(raw, { source: "openFDA Drug Shortages API (live refresh)", lastUpdated, total, retrieved: new Date().toISOString().slice(0, 10) });
      } catch (err) { setMsg({ ok: false, text: "Live refresh is unavailable (" + err.message + "). Hosted preview pages block outside requests. Download the file from the openFDA download page and upload it here; the current data is unchanged." }); }
      setBusy(false);
    };
    return html`<${Panel} title="Load FDA data" className="importer">
      <p className="note">Get the file from the <${Ext} k="download">openFDA download page<//> (zipped JSON), then upload it here. JSON, CSV and zip all work. It stays in your browser.</p>
      <div className="row"><label className="btn primary file">Upload FDA file<input type="file" multiple accept=".json,.csv,.zip" onChange=${onFiles}/></label>
        <button className="btn" disabled=${busy} onClick=${refresh}>${busy ? "Working…" : "Refresh from openFDA"}</button></div>
      ${msg && html`<div className=${"alert " + (msg.ok ? "ok" : "bad")} role="status">${msg.ok ? "✓ " : "! "}${msg.text}</div>`}
    <//>`;
  }

  function Intelligence({ st, set, records, meta, rec, fda, setFda, go }) {
    const demo = st.mode === "demo";
    const [f, setF] = useState({ q: "", company: "", status: "", reason: "", year: "", pres: "" });
    const [page, setPage] = useState(0);
    const up = k => v => { setF(Object.assign({}, f, { [k]: v })); setPage(0); };
    const opts = fn => [["", "All"]].concat([...new Set(records.map(fn))].sort().map(v => [v, v]));
    const co = r => r.company || "Not reported", rs = r => r.reason || "Not reported", yr = r => r.initial ? r.initial.slice(0, 4) : "Not reported";
    const filtered = records.filter(r => (!f.q || r.generic.toLowerCase().includes(f.q.toLowerCase())) && (!f.company || co(r) === f.company) && (!f.status || r.status === f.status) && (!f.reason || rs(r) === f.reason) && (!f.year || yr(r) === f.year) && (!f.pres || r.presentation.toLowerCase().includes(f.pres.toLowerCase())));
    const pages = Math.max(1, Math.ceil(filtered.length / 10)), pg = Math.min(page, pages - 1);
    const count = s => filtered.filter(r => r.status === s).length;
    const sorted = fn => M.counts(filtered, fn).sort((a, b) => b.value - a.value);
    const reasons = sorted(rs), years = M.counts(filtered, yr).sort((a, b) => a.label.localeCompare(b.label));
    const choose = id => set({ selected: Object.assign({}, st.selected, { [st.mode]: id }), hypoOk: false });
    const loadDemo = () => { const p = DEMO.PROFILES[rec.generic]; const s = clone(p.scenario); set({ s, p: DEMO.policiesFor(s) }); go("planner"); };
    const hist = rec && fda && !demo ? (fda.history[rec.key] || []) : [];
    const events = rec ? [rec.initial && ["Initial posting", rec.initial], rec.updated && ["Last update in this dataset", rec.updated], rec.discontinued && ["Discontinuation date", rec.discontinued]].filter(Boolean) : [];
    const span = events.map(e => Date.parse(e[1])), lo = Math.min(...span), hiS = Math.max(...span);
    return html`<${Fragment}>
      <${Head} kicker="01 · Regulatory research terminal" title="Shortage Intelligence">Browse shortage records, their reported reasons and dates. FDA assesses a shortage on national supply and demand, and many fields come from manufacturers. See the <${Ext} k="faq">FDA shortage FAQ<//>.<//>
      <div className="source-line"><${Tag} k=${demo ? "demo" : "observed"}/> <b>Source:</b> ${meta.source} · <b>Dataset last updated:</b> ${meta.lastUpdated || (demo ? "not applicable" : "not stated in the file")} · <b>Imported:</b> ${meta.retrieved || "built in"}</div>
      <${Importer} st=${st} set=${set} fda=${fda} setFda=${setFda}/>
      <div className="filters">
        <div className="field"><label htmlFor="fq">Generic name</label><input id="fq" type="search" value=${f.q} onChange=${e => up("q")(e.target.value)}/></div>
        <${Select} label="Manufacturer" value=${f.company} onChange=${up("company")} options=${opts(co)}/>
        <${Select} label="Status" value=${f.status} onChange=${up("status")} options=${opts(r => r.status)}/>
        <${Select} label="Reason" value=${f.reason} onChange=${up("reason")} options=${opts(rs)}/>
        <${Select} label="Posting year" value=${f.year} onChange=${up("year")} options=${opts(yr)}/>
        <div className="field"><label htmlFor="fp">Presentation</label><input id="fp" type="search" value=${f.pres} onChange=${e => up("pres")(e.target.value)}/></div>
      </div>
      <p className="note">Counts below describe the ${fmt(filtered.length)} record(s) matching the filters, out of ${fmt(records.length)}. A record is a product presentation, so one shortage can produce several records.</p>
      <div className="stats five">
        <${Stat} label="Shortage records" value=${fmt(filtered.length)}/>
        <${Stat} label="Marked current" value=${fmt(count("Current"))} tone="risk"/>
        <${Stat} label="Marked resolved" value=${fmt(count("Resolved"))} tone="ok"/>
        <${Stat} label="To be discontinued" value=${fmt(count("To be discontinued"))}/>
        <${Stat} label="Manufacturers named" value=${fmt(new Set(filtered.filter(r => r.company).map(r => r.company)).size)} sub=${filtered.filter(r => !r.company).length + " record(s) name none"}/>
      </div>
      <div className="grid two">
        <${Panel} title="Reported shortage reasons" tags=${[demo ? "demo" : "observed", "calc"]}><${HBars} data=${reasons.slice(0, 12)} total=${filtered.length}/>${reasons.length > 12 && html`<p className="note">${reasons.length - 12} less frequent reason values not shown.</p>`}<//>
        <${Panel} title="Records by initial posting year" tags=${[demo ? "demo" : "observed", "calc"]}>${years.length ? html`<${Chart} title="Records by initial posting year" labels=${years.map(y => y.label === "Not reported" ? "n/r" : y.label)} bars=${[{ name: "Records", values: years.map(y => y.value), color: FOREST }]} height=${220}/>` : html`<p className="note">No records match.</p>`}<p className="note">Years reflect records present in this dataset, not every shortage that began that year.</p><//>
      </div>
      <${Panel} title="Select a record">
        <${Table} head=${["Generic name", "Manufacturer / applicant", "Status", "Posted", "Reason"]} rowClass=${i => rec && filtered[pg * 10 + i].id === rec.id ? "sel" : ""}
          rows=${filtered.slice(pg * 10, pg * 10 + 10).map(r => [html`<button className="link" aria-pressed=${rec && r.id === rec.id} onClick=${() => choose(r.id)}>${r.generic}</button>`, co(r), html`<span className=${"status s-" + r.status.split(" ")[0]}>${r.status}</span>`, r.initial || "Not reported", rs(r)])}/>
        ${!filtered.length && html`<p className="note">No records match these filters.</p>`}
        <div className="row pager"><button className="btn" disabled=${pg === 0} onClick=${() => setPage(pg - 1)}>Previous</button><span className="mono">Page ${pg + 1} of ${pages}</span><button className="btn" disabled=${pg >= pages - 1} onClick=${() => setPage(pg + 1)}>Next</button></div>
      <//>
      ${rec && html`<div className="grid two">
        <${Panel} title=${"Profile: " + rec.generic} tags=${[demo ? "demo" : "observed"]}>
          <dl className="profile">${[["Brand name", rec.brand], ["Manufacturer / applicant", rec.company], ["Presentation", rec.presentation], ["Dosage form", rec.form], ["Package NDC", rec.ndc], ["Therapeutic category", rec.category], ["Shortage status", rec.status], ["Initial posting date", rec.initial], ["Last update date", rec.updated], ["FDA-listed reason", rec.reason], ["Availability / duration information", rec.availability], ["Related information", rec.related]].map(([k, v]) => html`<${Fragment} key=${k}><dt>${k}</dt><dd className=${v ? "" : "missing"}>${v || "Not reported"}</dd><//>`)}</dl>
          ${rec.flags.length > 0 && html`<div className="alert bad">! Data quality: ${rec.flags.join("; ")}.</div>`}
          <p className="note">${demo ? "This record is fictional, so it has no FDA page." : html`Check the current status in the <a href="https://www.fda.gov/drugshortages" target="_blank" rel="noopener noreferrer">FDA drug shortages pages</a>. This snapshot may be out of date.`}</p>
          <div className="row">${demo ? html`<button className="btn primary" onClick=${loadDemo}>Load this demo profile into the planner</button>` : html`<button className="btn primary" onClick=${() => { set({ hypoOk: true }); go("simulator"); }}>Build a hypothetical scenario for this record</button>`}</div>
          ${demo ? html`<p className="note">${DEMO.PROFILES[rec.generic].note}</p>` : html`<p className="note">FDA records carry no demand, inventory, cost or market-share data. Supplier concentration for this product: <b>insufficient data</b>.</p>`}
        <//>
        <${Panel} title="Shortage history" tags=${[demo ? "demo" : "observed"]}>
          <p className="note"><b>What this shows:</b> the dates recorded on this entry. It does not show that the shortage was continuous between them.</p>
          ${events.length ? html`<ol className="timeline">${events.sort((a, b) => a[1].localeCompare(b[1])).map(([l, d]) => html`<li key=${l} style=${{ "--pos": hiS > lo ? (Date.parse(d) - lo) / (hiS - lo) : 0 }}><span className="mono">${d}</span><b>${l}</b></li>`)}</ol>` : html`<p>No usable dates on this record, so no timeline is drawn.</p>`}
          ${!demo && html`<h4>Status observations across your imports</h4>${hist.length ? html`<${Table} head=${["Dataset date", "Status", "Record update date"]} rows=${hist.map(h => [h.asOf, h.status, h.updated || "Not reported"])}/>` : null}<p className="note">Each row is an actual observation from a file you loaded. Import newer exports over time to build a history.</p>`}
        <//>
      </div>`}
      <${Panel} title="Reading the reason field" className="prose">
        <p>A shortage can come from several interacting causes: a quality failure at one plant, too little spare capacity elsewhere, a thin margin that discourages investment, and a slow route to approve alternatives. The reason on a record is one reported factor. It is not a full causal account of the supply chain.</p>
        <p>The <${Ext} k="task">2019 Task Force report<//> traced root causes to weak incentives for less profitable drugs, a market that does not reward mature quality management, and logistical and regulatory barriers to recovery.</p>
      <//>
    <//>`;
  }

  /* ---------------- shared controls ---------------- */
  const SHOCKS = [["increase", "Demand increase"], ["decrease", "Demand decrease"], ["spike", "Temporary spike"], ["extended", "Extended disruption"]];
  const DIS = [["capacity", "Supplier capacity reduction"], ["exit", "Supplier exit"], ["lead", "Extended lead time"], ["interruption", "Manufacturing interruption"], ["fill", "Reduced fill rate"]];
  function Events({ kind, st, setS }) {
    const s = st.s, key = kind === "shock" ? "shocks" : "disruptions", list = s[key];
    const up = (i, patch) => setS({ [key]: list.map((x, j) => j === i ? Object.assign({}, x, patch) : x) });
    const add = () => setS({ [key]: list.concat(kind === "shock" ? { type: "increase", magnitude: 20, start: 4, duration: 4 } : { type: "capacity", target: s.suppliers[0].id, start: 4, duration: 3, severity: 50 }) });
    const seen = {}; const targets = [["all", "All suppliers"]].concat(s.suppliers.concat(st.p.dual.suppliers).filter(x => !seen[x.id] && (seen[x.id] = 1)).map(x => [x.id, x.name]), s.apis.map(a => [a.id, a.name]));
    return html`<div className="events">
      ${list.map((k, i) => html`<div className="event" key=${i}>
        <${Select} label=${kind === "shock" ? "Shock type" : "Hypothetical disruption"} value=${k.type} onChange=${v => up(i, { type: v, severity: v === "lead" ? 2 : 50 })} options=${kind === "shock" ? SHOCKS : DIS}/>
        ${kind !== "shock" && html`<${Select} label="Affects" value=${k.target} onChange=${v => up(i, { target: v })} options=${targets}/>`}
        ${kind === "shock" && html`<${Num} label="Size" unit="%" value=${k.magnitude} min=${0} max=${kind === "shock" && k.type === "decrease" ? 100 : 200} step=${5} onChange=${v => up(i, { magnitude: v })}/>`}
        ${kind !== "shock" && (k.type === "capacity" || k.type === "fill") && html`<${Num} label=${k.type === "fill" ? "Fill-rate drop" : "Capacity lost"} unit=${k.type === "fill" ? "points" : "%"} value=${k.severity} min=${0} max=${100} step=${5} onChange=${v => up(i, { severity: v })}/>`}
        ${k.type === "lead" && html`<${Num} label="Added lead time" unit="months" value=${k.severity} min=${1} max=${6} onChange=${v => up(i, { severity: v })}/>`}
        <${Num} label="Start month" value=${k.start} min=${1} max=${12} onChange=${v => up(i, { start: v })}/>
        ${k.type !== "exit" && html`<${Num} label="Duration" unit="months" value=${k.duration} min=${1} max=${12} onChange=${v => up(i, { duration: v })}/>`}
        <button className="btn small" onClick=${() => setS({ [key]: list.filter((_, j) => j !== i) })}>Remove</button>
      </div>`)}
      ${!list.length && html`<p className="note">None modeled.</p>`}
      <button className="btn" onClick=${add}>${kind === "shock" ? "Add demand shock" : "Add supply disruption"}</button>
      ${kind !== "shock" && html`<p className="note">These are hypothetical. None is an observed event. Supply effects apply when an order is placed, so they reach inventory one lead time later.</p>`}
    </div>`;
  }

  function Invalid({ check }) {
    return html`<${Fragment}>
      ${check.errors.map(e => html`<div key=${e} className="alert bad" role="alert">! ${e}</div>`)}
      ${check.warnings.map(e => html`<div key=${e} className="alert warn">! ${e}</div>`)}
    <//>`;
  }

  /* ---------------- 02 Planner ---------------- */
  function Planner({ st, setS, sims, check, resetProfile }) {
    const s = st.s;
    const [view, setView] = useState("A");
    const r = view === "A" ? sims[0] : sims[1];
    const rp = M.reorderPoint(s);
    const marks = r.rows.filter(x => x.unmet >= 0.5).slice(0, 1).map(x => ({ i: x.t - 1, label: "first stockout" }));
    const manualSet = i => v => { const m = Array.from({ length: 12 }, (_, j) => (s.manual || [])[j] || 0); m[i] = v; setS({ manual: m }); };
    const curve = M.demandCurve(s);
    const levels = [80, 85, 90, 92, 95, 97, 98, 99, 99.5];
    const trade = useMemo(() => levels.map(l => ({ l, r: M.simulate(Object.assign({}, s, { service: l, ssMode: "auto" }), st.p, {}) })), [s, st.p]);
    const Q = s.base * s.review, saw = [];
    if (s.base > 0) { const d = s.base / 4; const ssv = rp.ss; let lvl = rp.rop + Q * 0.6, pending = [], Lw = Math.round(s.lead * 4);
      for (let w = 0; w < 32; w++) { pending = pending.map(p => ({ t: p.t - 1, q: p.q })); for (const p of pending) if (p.t <= 0) lvl += p.q; pending = pending.filter(p => p.t > 0);
        const pos = lvl + pending.reduce((a, p) => a + p.q, 0); if (pos <= rp.rop) { const q = rp.rop + Q - pos; if (Lw === 0) lvl += q; else pending.push({ t: Lw, q }); }
        saw.push({ lvl: Math.max(0, lvl), rop: rp.rop, ss: ssv }); lvl = Math.max(0, lvl - d); } }
    return html`<${Fragment}>
      <${Head} kicker="02 · Operations planning workstation" title="Demand & Inventory Planner">A 12-month scenario on abstract "units". It is not a forecast of any real shortage, and no clinical utilization data is used.<//>
      <${Invalid} check=${check}/>
      <div className="workstation">
        <aside className="controls">
          <${Panel} title="Baseline assumptions" tags=${[st.mode === "demo" ? "demo" : "assume"]}>
            <${Num} label="Average monthly demand" unit="units" value=${s.base} min=${100} max=${100000} step=${100} onChange=${v => setS({ base: v })}/>
            <${Num} label="Starting inventory" unit="units" value=${s.startInv} min=${0} max=${300000} step=${500} onChange=${v => setS({ startInv: v })}/>
            <${Num} label="Demand trend" unit="% per month" value=${s.growth} min=${-10} max=${10} step=${0.5} onChange=${v => setS({ growth: v })}/>
            <${Num} label="Demand volatility" unit="CV %" value=${s.cv} min=${0} max=${80} onChange=${v => setS({ cv: v })}/>
            <${Num} label="Supplier lead time" unit="months" value=${s.lead} min=${0} max=${8} onChange=${v => setS({ lead: v })}/>
            <${Select} label="Replenishment frequency" value=${String(s.review)} onChange=${v => setS({ review: +v })} options=${[["1", "Every month"], ["2", "Every 2 months"], ["3", "Every 3 months"]]}/>
            <${Num} label="Supplier fill rate" unit="%" value=${s.fill} min=${40} max=${100} onChange=${v => setS({ fill: v })}/>
            <${Num} label="Target service level" unit="%" value=${s.service} min=${50} max=${99.9} step=${0.1} onChange=${v => setS({ service: v })}/>
            <${Num} label="Unit acquisition cost" unit="$" value=${s.unitCost} min=${0} max=${1000} step=${0.1} slider=${false} onChange=${v => setS({ unitCost: v })}/>
            <${Num} label="Annual holding-cost rate" unit="%" value=${s.holdRate} min=${0} max=${60} onChange=${v => setS({ holdRate: v })}/>
            <${Num} label="Disruption cost proxy" unit="$ per unmet unit" value=${s.penalty} min=${0} max=${10000} step=${1} slider=${false} onChange=${v => setS({ penalty: v })} hint="An economic placeholder, not a value of patient health."/>
            <${Select} label="Unmet demand convention" value=${s.convention} onChange=${v => setS({ convention: v })} options=${[["lost", "Lost (not carried forward)"], ["backorder", "Backordered (served later)"]]}/>
            <button className="btn small" onClick=${resetProfile}>Reset all assumptions</button>
          <//>
          <${Panel} title="Demand pattern and shocks" tags=${["assume"]}>
            <${Num} label="Seasonal amplitude" unit="%" value=${s.seasonAmp} min=${0} max=${60} onChange=${v => setS({ seasonAmp: v })}/>
            <${Num} label="Seasonal peak month" value=${s.seasonPeak} min=${1} max=${12} onChange=${v => setS({ seasonPeak: v })}/>
            <${Select} label="Month-to-month variation" value=${s.variation} onChange=${v => setS({ variation: v })} options=${[["none", "Smooth (no random noise)"], ["random", "Seeded random, using volatility"]]}/>
            ${s.variation === "random" && html`<button className="btn small" onClick=${() => setS({ seed: s.seed + 1 })}>Draw another random path (seed ${s.seed})</button>`}
            <details><summary>Set your own variation by month</summary><div className="months">${MONTHS.map((m, i) => html`<${Num} key=${m} label=${m} unit="%" slider=${false} value=${(s.manual || [])[i] || 0} min=${-90} max=${200} onChange=${manualSet(i)}/>`)}</div></details>
            <h4>Demand shocks</h4><${Events} kind="shock" st=${st} setS=${setS}/>
          <//>
          <${Panel} title="Supply disruptions" tags=${["assume"]}><${Events} kind="dis" st=${st} setS=${setS}/><//>
        </aside>
        <div className="outputs">
          <div className="seg" role="group" aria-label="Scenario shown">${[["A", "Scenario A: no intervention"], ["B", "Scenario B: intervention"]].map(([k, l]) => html`<button key=${k} aria-pressed=${view === k} onClick=${() => setView(k)}>${l}</button>`)}</div>
          <div className="stats five">
            <${Stat} label="First modeled stockout" value=${r.firstStockout ? "M" + r.firstStockout : "None"} sub=${r.firstStockout ? "available < demand" : "No modeled stockout during planning horizon"} tone=${r.firstStockout ? "risk" : "ok"}/>
            <${Stat} label="Months short" value=${r.stockoutMonths}/>
            <${Stat} label="Unmet demand" value=${fmt(r.unmet)} sub="units"/>
            <${Stat} label="Lowest month-end stock" value=${fmt(r.minInv)}/>
            <${Stat} label="Stock at month 12" value=${fmt(r.endInv)} sub=${view === "B" && st.active.buffer ? "includes reserve" : "units"}/>
          </div>
          <${Panel} title="Inventory against demand" tags=${["calc", "assume"]}>
            <${Chart} title="Inventory and demand by month" labels=${MONTHS} marks=${marks} series=${[{ name: "Available inventory", values: r.rows.map(x => x.available), color: FOREST, width: 2.5 }, { name: "Demand", values: r.rows.map(x => x.demand), color: BURG, dash: "6 4" }, { name: "Ending inventory", values: r.rows.map(x => x.end), color: INK, dash: "2 3" }].concat(view === "B" && st.active.buffer ? [{ name: "Reserve held", values: r.rows.map(x => x.reserve), color: GOLD }] : [])}/>
          <//>
          <${Panel} title="Replenishment and unmet demand" tags=${["calc"]}>
            <${Chart} title="Replenishment and unmet demand by month" labels=${MONTHS} height=${210} bars=${[{ name: "Ordered", values: r.rows.map(x => x.ordered), color: "#A5B3A0" }, { name: "Supply received", values: r.rows.map(x => x.received), color: FOREST }, { name: "Unmet demand", values: r.rows.map(x => x.unmet), color: BURG }]}/>
          <//>
          <${Panel} title="Month-by-month reconciliation" tags=${["calc"]} note=${s.convention === "lost" ? "Ending = beginning + cycle receipts + reserve released − demand filled. Unmet demand is lost, so inventory never goes negative." : "Ending = beginning + cycle receipts + reserve released − backlog served − demand filled. Unmet demand joins the backlog."}>
            <${Table} numeric=${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} head=${["Month", "Forecast", "Demand", "Beginning", "Ordered", "Received", "Released", "Filled", "Unmet", "Backlog", "Ending"]} rowClass=${i => r.rows[i].unmet >= 0.5 ? "short" : ""}
              rows=${r.rows.map(x => ["M" + x.t + (x.unmet >= 0.5 ? " !" : ""), fmt(x.forecast), fmt(x.demand), fmt(x.begin), fmt(x.ordered), fmt(x.cycleReceived), fmt(x.released), fmt(x.fulfilled + x.servedBack), fmt(x.unmet), fmt(x.backlog), fmt(x.end)])}/>
          <//>
          <${Panel} title="Safety stock and reorder point" tags=${["calc"]}>
            <div className="row">
              <${Select} label="Safety stock method" value=${s.ssMode} onChange=${v => setS({ ssMode: v })} options=${[["auto", "Calculate from service level"], ["manual", "Enter my own"]]}/>
              ${s.ssMode === "manual" && html`<${Num} label="Safety stock" unit="units" value=${s.ssManual} min=${0} max=${200000} step=${500} onChange=${v => setS({ ssManual: v })}/>`}
            </div>
            <div className="formula">Reorder point = demand during lead time + safety stock<br/>${fmt(rp.rop)} = ${fmt(s.base)} × ${s.lead} + ${fmt(rp.ss)}</div>
            <p className="note">${s.ssMode === "auto" ? html`Safety stock = z × σ × √L = ${fmt(rp.z, 2)} × ${fmt(s.base * s.cv / 100)} × √${s.lead}. ` : "Safety stock is your manual value. "}Longer lead time raises both terms. More variability or a higher service level raises safety stock. This assumes roughly normal, independent monthly demand and a fixed lead time. The z-value is a cycle service level (chance of no stockout per cycle), which differs from the share of demand filled.</p>
            <${Chart} title="Illustrative inventory sawtooth with reorder point" labels=${saw.map((_, i) => "W" + (i + 1))} xTitle="Week" height=${200} series=${[{ name: "Inventory level", values: saw.map(x => x.lvl), color: FOREST }, { name: "Reorder point", values: saw.map(x => x.rop), color: BURG, dash: "6 4" }, { name: "Safety stock", values: saw.map(x => x.ss), color: GOLD, dash: "2 3" }]}/>
            <p className="note">Illustration only: steady demand with continuous review, ordering when inventory position reaches the reorder point. The 12-month projection reviews every ${s.review} month(s) and orders up to lead-time plus review-period demand plus ${fmt(sims[0].ss)} units of safety stock.</p>
          <//>
          <${Panel} title="Service level against holding cost" tags=${["calc", "assume"]} note="Each row reruns Scenario A at that target. Holding cost and the disruption proxy are illustrative economic assumptions, not industry values.">
            <div className="grid two">
              <div><h4>Holding cost, $</h4><${Chart} title="Holding cost by target service level" labels=${levels.map(l => l + "%")} height=${180} bars=${[{ name: "Holding cost", values: trade.map(t => t.r.costs.holding), color: GOLD }]}/></div>
              <div><h4>Unmet demand, units</h4><${Chart} title="Unmet demand by target service level" labels=${levels.map(l => l + "%")} height=${180} bars=${[{ name: "Unmet demand", values: trade.map(t => t.r.unmet), color: BURG }]}/></div>
            </div>
            <${Table} numeric=${[1, 2, 3, 4]} head=${["Target service", "Safety stock", "Average inventory", "Holding cost", "Unmet demand"]} rows=${trade.map(t => [t.l + "%", fmt(t.r.ss), fmt(t.r.avgInv), money(t.r.costs.holding), fmt(t.r.unmet)])}/>
          <//>
        </div>
      </div>
      <p className="sr-only">Projected demand: ${curve.join(", ")}</p>
    <//>`;
  }

  /* ---------------- 03 Simulator ---------------- */
  function Suppliers({ list, apis, onChange, dual }) {
    const up = (i, k, v) => onChange(list.map((x, j) => j === i ? Object.assign({}, x, { [k]: v }) : x));
    const cell = (i, x, k, min, max, label) => html`<input type="number" className="num" aria-label=${label + " for " + x.name} min=${min} max=${max} value=${x[k]} onChange=${e => { const v = e.target.value === "" ? 0 : +e.target.value; if (v >= min && v <= max) up(i, k, v); }}/>`;
    const total = M.sum(list.map(x => x.share));
    return html`<div>
      <${Table} head=${["Finished-dose supplier", "Share %", "Capacity % of avg demand", "API source"].concat(dual ? ["Extra lead (mo)", "Price premium %", "Ready month"] : []).concat([""])}
        rows=${list.map((x, i) => [html`<input type="text" aria-label="Supplier name" value=${x.name} onChange=${e => up(i, "name", e.target.value)}/>`, cell(i, x, "share", 0, 100, "Share"), cell(i, x, "capacity", 0, 500, "Capacity"),
          html`<select aria-label=${"API source for " + x.name} value=${x.api} onChange=${e => up(i, "api", e.target.value)}>${apis.map(a => html`<option key=${a.id} value=${a.id}>${a.name}</option>`)}</select>`]
          .concat(dual ? [cell(i, x, "leadAdd", 0, 6, "Extra lead"), cell(i, x, "price", -50, 200, "Price premium"), cell(i, x, "readyMonth", 1, 13, "Ready month")] : [])
          .concat([list.length > 1 ? html`<button className="btn small" onClick=${() => onChange(list.filter((_, j) => j !== i))}>Remove</button>` : ""]))}/>
      <div className="row"><button className="btn small" disabled=${list.length >= 6} onClick=${() => onChange(list.concat(DEMO.sup("n" + Date.now(), "Hypothetical supplier " + (list.length + 1), 0, 50, apis[0].id, dual ? { readyMonth: 4 } : {})))}>Add supplier</button>
        <span className=${"mono " + (Math.abs(total - 100) > 0.05 ? "warn-text" : "")}>Shares total ${fmt(total, 1)}%</span></div>
    </div>`;
  }
  function Conc({ title, r, which, apis }) {
    const shares = which === "api" ? r.apiShares.map(a => ({ label: a.name, value: a.share })) : r.suppliers.map(x => ({ label: x.name, value: x.share }));
    const v = which === "api" ? r.hhiApi : r.hhiFinished, list = shares.filter(x => x.value > 0), t = M.sum(list.map(x => x.value));
    return html`<div className="conc"><h4>${title}</h4><div className="hhi">${B.hhiText(v)}<small> HHI</small></div>
      <${HBars} data=${list.map(x => ({ label: x.label, value: Math.round(1000 * x.value / t) / 10 }))}/>
      <div className="mono formula-s">${list.map(x => fmt(100 * x.value / t, 1) + "²").join(" + ")} = ${fmt(v)}</div></div>`;
  }

  function Simulator({ st, set, setS, sims, check, rec }) {
    const [a, b] = sims, s = st.s, p = st.p, A = st.active;
    const setP = (k, patch) => set({ p: Object.assign({}, p, { [k]: Object.assign({}, p[k], patch) }) });
    const toggle = k => set({ active: Object.assign({}, A, { [k]: !A[k] }) });
    const gated = st.mode === "fda" && !st.hypoOk;
    const diff = (x, y, f, better) => { const d = y - x; if (Math.abs(d) < 0.5) return "No change"; const pct = Math.abs(x) > 1e-9 ? " (" + (d > 0 ? "+" : "−") + fmt(Math.abs(100 * d / x), 0) + "%)" : ""; return html`<span className=${better ? (better * d > 0 ? "good" : "bad-t") : ""}>${d > 0 ? "▲ +" : "▼ −"}${f(Math.abs(d))}${pct}</span>`; };
    const stock = r => r.firstStockout ? "Month " + r.firstStockout : "No modeled stockout during planning horizon";
    const rows = [["First modeled stockout month", stock(a), stock(b), a.firstStockout && b.firstStockout ? (b.firstStockout === a.firstStockout ? "No change" : (b.firstStockout > a.firstStockout ? "▲ " : "▼ ") + Math.abs(b.firstStockout - a.firstStockout) + " months " + (b.firstStockout > a.firstStockout ? "later" : "earlier")) : "n/a"],
      ["Stockout duration (months)", a.stockoutMonths, b.stockoutMonths, diff(a.stockoutMonths, b.stockoutMonths, fmt, -1)],
      ["Unmet demand (units)", fmt(a.unmet), fmt(b.unmet), diff(a.unmet, b.unmet, fmt, -1)],
      ["Modeled service level", fmt(a.service, 1) + "%", fmt(b.service, 1) + "%", (b.service >= a.service ? "+" : "−") + fmt(Math.abs(b.service - a.service), 1) + " points"],
      ["Average inventory", fmt(a.avgInv), fmt(b.avgInv), diff(a.avgInv, b.avgInv, fmt)],
      ["Procurement cost", money(a.costs.procurement), money(b.costs.procurement), diff(a.costs.procurement, b.costs.procurement, money, -1)],
      ["Holding cost", money(a.costs.holding), money(b.costs.holding), diff(a.costs.holding, b.costs.holding, money, -1)],
      ["Sourcing and qualification", money(a.costs.sourcing), money(b.costs.sourcing), diff(a.costs.sourcing, b.costs.sourcing, money, -1)],
      ["Disruption cost proxy", money(a.costs.disruption), money(b.costs.disruption), diff(a.costs.disruption, b.costs.disruption, money, -1)],
      ["Reserve expiry loss", money(a.costs.rotation), money(b.costs.rotation), diff(a.costs.rotation, b.costs.rotation, money, -1)],
      ["Policy incentive cost", money(a.costs.incentive), money(b.costs.incentive), diff(a.costs.incentive, b.costs.incentive, money, -1)],
      ["Total modeled system cost", money(a.costs.total), money(b.costs.total), diff(a.costs.total, b.costs.total, money, -1)],
      ["Finished-dose supplier HHI", B.hhiText(a.hhiFinished), B.hhiText(b.hhiFinished), diff(a.hhiFinished, b.hhiFinished, fmt)],
      ["API supplier HHI", B.hhiText(a.hhiApi), B.hhiText(b.hhiApi), diff(a.hhiApi, b.hhiApi, fmt)]];
    const solo = useMemo(() => B.variants(s, p, A), [s, p, A]);
    const Toggle = ({ k, n, title }) => html`<button className=${"toggle " + (A[k] ? "on" : "")} role="switch" aria-checked=${A[k]} onClick=${() => toggle(k)}><span className="mono">Policy ${n}</span><b>${title}</b><span className="state">${A[k] ? "● Active in Scenario B" : "○ Off"}</span></button>`;
    const head = html`<${Head} kicker="03 · Policy laboratory" title="Supply Resilience Simulator">Scenario A keeps your supplier structure, lead time and inventory policy. Scenario B adds the interventions you switch on. Both face the same demand and disruptions.<//>`;
    if (gated) return html`<${Fragment}>${head}<${Panel} title="Insufficient data for this record"><p>FDA records do not include demand, inventory, capacity, costs or market shares. Nothing is filled in automatically for <b>${rec ? rec.generic : "the selected record"}</b>.</p><p>You can run a hypothetical scenario with your current assumptions. It will not describe the real product or its manufacturer.</p><button className="btn primary" onClick=${() => set({ hypoOk: true })}>Use hypothetical assumptions</button><//><//>`;
    return html`<${Fragment}>${head}
      <${Invalid} check=${check}/>
      <div className="toggles"><${Toggle} k="buffer" n="1" title="Buffer inventory reserve"/><${Toggle} k="dual" n="2" title="Dual-sourcing incentive"/><${Toggle} k="contract" n="3" title="Resilience-based contract"/></div>
      <${Panel} className="compare" title="Scenario A against Scenario B" tags=${["calc", "assume"]}>
        <div className="ab">
          ${[["A", "No additional intervention", a], ["B", "Intervention active", b]].map(([k, l, r]) => html`<div key=${k} className=${"ab-col ab-" + k}><div className="kicker">Scenario ${k}</div><h4>${l}</h4><div className="big">${r.firstStockout ? "Short from M" + r.firstStockout : "No stockout"}</div><dl><dt>Unmet</dt><dd>${fmt(r.unmet)}</dd><dt>Service</dt><dd>${fmt(r.service, 1)}%</dd><dt>Total cost</dt><dd>${money(r.costs.total)}</dd></dl></div>`)}
        </div>
        <${Chart} title="Ending inventory and unmet demand, A and B" labels=${MONTHS} series=${[{ name: "A inventory incl. reserve", values: a.rows.map(x => x.end + x.reserve), color: INK, dash: "6 4" }, { name: "B inventory incl. reserve", values: b.rows.map(x => x.end + x.reserve), color: FOREST, width: 2.5 }]}/>
        <${Chart} title="Unmet demand, A and B" labels=${MONTHS} height=${170} bars=${[{ name: "A unmet", values: a.rows.map(x => x.unmet), color: GOLD }, { name: "B unmet", values: b.rows.map(x => x.unmet), color: BURG }]}/>
        <${Table} numeric=${[1, 2, 3]} head=${["Metric", "Scenario A", "Scenario B", "B vs A"]} rows=${rows}/>
        <div className="finding"><div className="kicker">What the results say</div>${B.effectiveness(a, b, A, s).map(t => html`<p key=${t}>${t}</p>`)}</div>
        <h4>Each policy on its own</h4>
        <${Table} numeric=${[1, 2, 3, 4]} head=${["Run", "Unmet demand", "Service", "Total cost", "Cost excl. disruption proxy"]} rows=${solo.map(([n, r]) => [n, fmt(r.unmet), fmt(r.service, 1) + "%", money(r.costs.total), money(r.costs.total - r.costs.disruption)])}/>
      <//>
      <div className="grid three policy-controls">
        <${Panel} title="Policy 1: reserve settings" tags=${["assume"]} note="A hypothetical reserve, not a recommended stockpile quantity for any medicine.">
          <${Num} label="Extra coverage" unit="months of demand" value=${p.buffer.months} min=${0} max=${6} step=${0.25} onChange=${v => setP("buffer", { months: v })}/>
          <${Num} label="Reserve replenishment every" unit="months" value=${p.buffer.freq} min=${1} max=${6} onChange=${v => setP("buffer", { freq: v })}/>
          <${Num} label="Replenishment lead time" unit="months" value=${p.buffer.lead} min=${0} max=${8} onChange=${v => setP("buffer", { lead: v })}/>
          <${Num} label="Reserve holding-cost rate" unit="% a year" value=${p.buffer.holdRate} min=${0} max=${60} onChange=${v => setP("buffer", { holdRate: v })}/>
          <${Num} label="Expiry / rotation loss" unit="% a year" value=${p.buffer.loss} min=${0} max=${60} onChange=${v => setP("buffer", { loss: v })}/>
          <${Num} label="Release threshold" unit="months of cover" value=${p.buffer.threshold} min=${0.25} max=${1.5} step=${0.05} onChange=${v => setP("buffer", { threshold: v })} hint="Reserve opens when stock covers less than this share of the month's demand."/>
          <${Select} label="Reserve at month 1" value=${p.buffer.prefilled ? "y" : "n"} onChange=${v => setP("buffer", { prefilled: v === "y" })} options=${[["y", "Already built (purchase is costed)"], ["n", "Must be built during the year"]]}/>
        <//>
        <${Panel} title="Policy 2: sourcing settings" tags=${["assume"]} note="Supplier mix is edited below. A second name is not resilience if both depend on one ingredient source, plant or region.">
          <${Num} label="One-time qualification cost" unit="$" slider=${false} value=${p.dual.qualCost} min=${0} max=${10000000} step=${1000} onChange=${v => setP("dual", { qualCost: v })}/>
          <${Num} label="Added procurement complexity" unit="$ a month" slider=${false} value=${p.dual.complexity} min=${0} max=${1000000} step=${100} onChange=${v => setP("dual", { complexity: v })}/>
          <p className="note">Set lead-time difference, capacity limit, price premium and ready month per supplier in the table. Before a source is ready, its share goes to the others. The model does not simulate regional events; model one with a disruption on "All suppliers".</p>
        <//>
        <${Panel} title="Policy 3: contract terms" tags=${["assume"]} note="Hypothetical mechanisms informed by policy research. They are not actual government contracts, and the effects are your assumptions.">
          <${Num} label="Contract duration" unit="months" value=${p.contract.duration} min=${1} max=${12} onChange=${v => setP("contract", { duration: v })}/>
          <${Num} label="Reliability incentive" unit="% of purchases" value=${p.contract.incentivePct} min=${0} max=${20} step=${0.5} onChange=${v => setP("contract", { incentivePct: v })}/>
          <${Num} label="Assumed fill-rate gain" unit="points" value=${p.contract.uplift} min=${0} max=${15} step=${0.5} onChange=${v => setP("contract", { uplift: v })}/>
          <${Num} label="Minimum committed capacity" unit="% of allocation" value=${p.contract.commit} min=${0} max=${200} step=${5} onChange=${v => setP("contract", { commit: v })}/>
          <${Num} label="Quality-investment incentive" unit="$ a month" slider=${false} value=${p.contract.qualityCost} min=${0} max=${1000000} step=${100} onChange=${v => setP("contract", { qualityCost: v })}/>
          <${Num} label="Assumed cut in disruption severity" unit="%" value=${p.contract.severityCut} min=${0} max=${100} step=${5} onChange=${v => setP("contract", { severityCut: v })} hint="Applies to capacity cuts and interruptions, not supplier exit."/>
          <${Num} label="Procurement cost premium" unit="%" value=${p.contract.premium} min=${0} max=${50} step=${0.5} onChange=${v => setP("contract", { premium: v })}/>
          <${Num} label="Allocation stability" unit="%" value=${p.contract.stability} min=${0} max=${100} step=${5} onChange=${v => setP("contract", { stability: v })} hint="Share of any fill-rate drop the contract protects against."/>
          <p className="note">The <${Ext} k="task">Task Force report<//> recommends private-sector contracts that support sustainable returns and reward quality, plus a rating of quality management maturity.</p>
        <//>
      </div>
      <${Panel} title="Supplier concentration" tags=${[st.mode === "demo" ? "demo" : "assume", "calc"]} note="Illustrative scenario only. FDA shortage data does not give market shares, and counting manufacturers is not a market HHI. Finished-dose and API suppliers are different levels of the chain. API shares here are derived from the API source each finished-dose supplier is assigned.">
        <h4>Scenario A supplier structure</h4>
        <${Suppliers} list=${s.suppliers} apis=${s.apis} onChange=${l => setS({ suppliers: l })}/>
        <h4>Scenario B structure, used when Policy 2 is on</h4>
        <${Suppliers} dual list=${p.dual.suppliers} apis=${s.apis} onChange=${l => setP("dual", { suppliers: l })}/>
        <div className="grid four">
          <${Conc} title="A · finished dose" r=${a}/><${Conc} title="A · API" r=${a} which="api"/><${Conc} title="B · finished dose" r=${b}/><${Conc} title="B · API" r=${b} which="api"/>
        </div>
        <p className="note">HHI = sum of squared percentage shares (maximum 10,000). Example: 60² + 30² + 10² = 4,600. A lower HHI alone does not guarantee fewer shortages.</p>
      <//>
      <${Panel} title="Stress applied to both scenarios" tags=${["assume"]}><${Events} kind="dis" st=${st} setS=${setS}/><//>
    <//>`;
  }

  window.PAGES = { Overview, Intelligence, Planner, Simulator, Ext, DEMO_RECS, DEMO_META, initial, clone, save, KEY, MONTHS };
})();
