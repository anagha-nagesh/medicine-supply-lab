/* Shared components and SVG charts. */
(function () {
  "use strict";
  const { useState, useRef, useEffect } = React;
  const html = htm.bind(React.createElement);

  const INK = "#202522", FOREST = "#536B5B", BURG = "#805B60", GOLD = "#8F7443", SAGE = "#A5B3A0", STONE = "#D6D0C5", MUTE = "#6B6F69";
  const fmt = (v, d = 0) => v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const money = v => (v < 0 ? "-$" : "$") + fmt(Math.abs(Math.round(v)));
  const short = v => { const a = Math.abs(v); return a >= 1e6 ? fmt(v / 1e6, 1) + "M" : a >= 1e3 ? fmt(v / 1e3, Math.round(v) % 1000 ? 1 : 0) + "k" : fmt(v, a < 10 && v % 1 ? 1 : 0); };

  const TAGS = { observed: ["■", "Observed public data"], calc: ["ƒ", "Calculated metric"], assume: ["◇", "Modeled assumption"], demo: ["△", "Illustrative demo data"] };
  const Tag = ({ k }) => html`<span className=${"tag tag-" + k}><span aria-hidden="true">${TAGS[k][0]}</span> ${TAGS[k][1]}</span>`;

  const Head = ({ kicker, title, children }) => html`<header className="page-head"><div className="kicker">${kicker}</div><h1>${title}</h1>${children && html`<p className="lede">${children}</p>`}</header>`;
  const Panel = ({ title, tags, children, className, note }) => html`<section className=${"panel " + (className || "")}>
    ${(title || tags) && html`<div className="panel-head">${title && html`<h3>${title}</h3>`}<div className="tags">${(tags || []).map(t => html`<${Tag} key=${t} k=${t}/>`)}</div></div>`}
    ${note && html`<p className="note">${note}</p>`}${children}</section>`;
  const Stat = ({ label, value, sub, tone }) => html`<div className=${"stat " + (tone ? "tone-" + tone : "")}><div className="stat-label">${label}</div><div className="stat-value">${value}</div>${sub && html`<div className="stat-sub">${sub}</div>`}</div>`;

  let uid = 0;
  function Num({ label, value, onChange, min = 0, max = 100, step = 1, unit, slider = true, hint }) {
    const [id] = useState(() => "n" + ++uid);
    const [text, setText] = useState(String(value));
    useEffect(() => { if (+text !== value) setText(String(value)); }, [value]);
    const commit = t => { setText(t); if (t !== "" && Number.isFinite(+t) && +t >= min && +t <= max) onChange(+t); };
    const bad = text === "" || !(+text >= min && +text <= max);
    return html`<div className="field">
      <label htmlFor=${id}>${label}${unit && html`<span className="unit"> (${unit})</span>`}</label>
      <div className="field-row">
        ${slider && html`<input type="range" aria-label=${label + " slider"} min=${min} max=${max} step=${step} value=${value} onChange=${e => commit(e.target.value)}/>`}
        <input id=${id} className="num" type="number" min=${min} max=${max} step=${step} value=${text} aria-invalid=${bad} onChange=${e => commit(e.target.value)} onBlur=${() => setText(String(value))}/>
      </div>
      ${bad && html`<div className="err">Enter a value from ${min} to ${max}. The last valid value is still in use.</div>`}
      ${hint && html`<div className="hint">${hint}</div>`}
    </div>`;
  }
  function Select({ label, value, onChange, options }) {
    const [id] = useState(() => "s" + ++uid);
    return html`<div className="field"><label htmlFor=${id}>${label}</label><select id=${id} value=${value} onChange=${e => onChange(e.target.value)}>${options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return html`<option key=${v} value=${v}>${l}</option>`; })}</select></div>`;
  }
  const Table = ({ head, rows, numeric = [], caption, rowClass }) => html`<div className="table-wrap"><table>
    ${caption && html`<caption>${caption}</caption>`}
    <thead><tr>${head.map((h, i) => html`<th key=${i} className=${numeric.includes(i) ? "r" : ""}>${h}</th>`)}</tr></thead>
    <tbody>${rows.map((r, j) => html`<tr key=${j} className=${rowClass ? rowClass(j) : ""}>${r.map((c, i) => html`<td key=${i} className=${numeric.includes(i) ? "r" : ""}>${c}</td>`)}</tr>`)}</tbody></table></div>`;

  function useWidth() {
    const ref = useRef(null); const [w, setW] = useState(680);
    useEffect(() => { if (!ref.current) return; const ro = new ResizeObserver(e => setW(Math.max(260, e[0].contentRect.width))); ro.observe(ref.current); return () => ro.disconnect(); }, []);
    return [ref, w];
  }
  const niceMax = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p; return 10 * p; };

  /* series: {name, values, color, dash, width}; bars: same shape drawn as grouped columns */
  function Chart({ labels, series = [], bars = [], height = 250, marks = [], yFmt = short, title, xTitle }) {
    const [ref, w] = useWidth(); const [hi, setHi] = useState(null);
    const all = series.concat(bars), m = { l: 46, r: 12, t: 16, b: 24 };
    const n = labels.length, iw = w - m.l - m.r, ih = height - m.t - m.b;
    const top = Math.max(0, ...all.flatMap(s => s.values));
    const max = top <= 4 && all.every(s => s.values.every(Number.isInteger)) ? 4 : niceMax(top);
    const band = iw / n, x = i => m.l + band * (i + 0.5), y = v => m.t + ih * (1 - v / max);
    const bw = Math.min(20, (band - 6) / Math.max(1, bars.length) - 2);
    const move = e => { const r = e.currentTarget.getBoundingClientRect(); setHi(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - m.l) / band)))); };
    return html`<figure className="chart" ref=${ref}>
      <div className="legend">${all.map(s => html`<span key=${s.name}><svg width="22" height="10" aria-hidden="true">${bars.includes(s) ? html`<rect x="5" width="10" height="10" rx="2" fill=${s.color}/>` : html`<line x1="0" y1="5" x2="22" y2="5" stroke=${s.color} strokeWidth="2.5" strokeDasharray=${s.dash || ""}/>`}</svg>${s.name}</span>`)}</div>
      <svg width=${w} height=${height} role="img" aria-label=${title} onPointerMove=${move} onPointerLeave=${() => setHi(null)}>
        ${marks.map((k, i) => html`<g key=${"m" + i}><rect x=${x(k.i) - band / 2} y=${m.t} width=${band} height=${ih} fill=${BURG} opacity="0.11"/><text x=${x(k.i)} y=${m.t - 4} textAnchor="middle" className="mark">${k.label}</text></g>`)}
        ${[0, 0.25, 0.5, 0.75, 1].map(f => html`<g key=${f}><line x1=${m.l} x2=${w - m.r} y1=${y(max * f)} y2=${y(max * f)} stroke=${STONE} strokeWidth="1"/><text x=${m.l - 6} y=${y(max * f) + 3} textAnchor="end" className="tick">${yFmt(max * f)}</text></g>`)}
        ${labels.map((l, i) => (w > 520 || i % 2 === 0) && html`<text key=${i} x=${x(i)} y=${height - 8} textAnchor="middle" className="tick">${l}</text>`)}
        ${hi !== null && html`<line x1=${x(hi)} x2=${x(hi)} y1=${m.t} y2=${m.t + ih} stroke=${INK} strokeWidth="1" opacity="0.4"/>`}
        ${bars.map((s, j) => s.values.map((v, i) => v > 0 && html`<rect key=${j + "-" + i} x=${x(i) - (bars.length * (bw + 2)) / 2 + j * (bw + 2)} y=${y(v)} width=${Math.max(2, bw)} height=${Math.max(1, m.t + ih - y(v))} rx="2" fill=${s.color}/>`))}
        ${series.map(s => html`<polyline key=${s.name} fill="none" stroke=${s.color} strokeWidth=${s.width || 2} strokeDasharray=${s.dash || ""} strokeLinejoin="round" points=${s.values.map((v, i) => x(i) + "," + y(v)).join(" ")}/>`)}
        ${hi !== null && series.map(s => html`<circle key=${"c" + s.name} cx=${x(hi)} cy=${y(s.values[hi])} r="4" fill=${s.color} stroke="#F5F2EB" strokeWidth="2"/>`)}
      </svg>
      ${hi !== null && html`<div className="tip" style=${{ left: Math.min(Math.max(x(hi) + 10, 0), w - 180) }}><b>${xTitle ? xTitle + " " : ""}${labels[hi]}</b>${all.map(s => html`<div key=${s.name}><span>${s.name}</span><span>${fmt(s.values[hi])}</span></div>`)}</div>`}
    </figure>`;
  }

  function HBars({ data, total, empty = "No values to show." }) {
    if (!data.length) return html`<p className="note">${empty}</p>`;
    const max = Math.max(...data.map(d => d.value));
    return html`<div className="hbars">${data.map(d => html`<div key=${d.label} className="hbar" title=${d.label + ": " + d.value}>
      <div className="hbar-label">${d.label}</div>
      <div className="hbar-track"><div style=${{ width: (100 * d.value / max) + "%" }}></div></div>
      <div className="hbar-val">${fmt(d.value)}${total ? html` <small>${fmt(100 * d.value / total, 1)}%</small>` : ""}</div>
    </div>`)}</div>`;
  }

  window.UI = { html, fmt, money, short, Tag, Head, Panel, Stat, Num, Select, Table, Chart, HBars, INK, FOREST, BURG, GOLD, SAGE, STONE, MUTE };
})();
