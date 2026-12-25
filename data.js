/* Synthetic demonstration data. Every name, number and share here is invented. */
(function (root) {
  "use strict";
  const sup = (id, name, share, capacity, api, extra) => Object.assign({ id, name, share, capacity, api, leadAdd: 0, price: 0, readyMonth: 1 }, extra || {});
  const APIS = [{ id: "api1", name: "API Source X (fictional)" }, { id: "api2", name: "API Source Y (fictional)" }, { id: "api3", name: "API Source Z (fictional)" }];

  const COMMON = { base: 10000, growth: 0.5, cv: 15, variation: "none", seed: 7, seasonAmp: 0, seasonPeak: 1, manual: [], shocks: [], startInv: 18000, lead: 2, review: 1, fill: 97, service: 95, unitCost: 4.5, holdRate: 22, penalty: 12, convention: "lost", ssMode: "auto", ssManual: 4000, apis: APIS, disruptions: [] };
  const scen = o => Object.assign({}, COMMON, o);
  const interruption = (target, start, duration) => ({ type: "interruption", target, start, duration, severity: 100 });

  const threeWay = (a, b, c) => [sup("s1", a, 70, 85, "api1"), sup("s2", b, 30, 40, "api1"), sup("s3", c, 0, 40, "api2", { leadAdd: 0, price: 8, readyMonth: 4 })];

  const rec = (i, generic, company, status, reason, initial, updated, presentation, availability, form) =>
    ({ generic_name: generic, company_name: company, status, shortage_reason: reason, initial_posting_date: initial, update_date: updated, presentation, availability, dosage_form: form, package_ndc: "DEMO-" + String(i).padStart(4, "0") });

  const RECORDS = [
    rec(1, "Demoxalin Injection", "Northbridge Labs (fictional)", "Current", "Manufacturing or quality problem", "03/14/2025", "11/02/2026", "10 mL vial, 25-count carton", "Limited availability; recovery estimate Q2 2027 (invented)", "Injection"),
    rec(2, "Fictavir Sodium Injection", "Harbor Sterile Co. (fictional)", "Current", "Demand increase for the drug", "08/01/2025", "10/20/2026", "5 mL single-dose vial", "Allocation (invented)", "Injection"),
    rec(3, "Samplecillin for Injection", "Meridian Generics (fictional)", "Current", "Shortage of an active ingredient", "01/09/2026", "12/01/2026", "1 g vial", "Backordered (invented)", "Powder for injection"),
    rec(4, "Illustratine Tablets", "Cedar Point Pharma (fictional)", "Resolved", "Delay in shipping of the drug", "05/22/2024", "02/17/2025", "50 mg, bottle of 100", "Available (invented)", "Tablet"),
    rec(5, "Exemplol Oral Solution", "Meridian Generics (fictional)", "To Be Discontinued", "Discontinuation of the manufacture of the drug", "10/03/2025", "09/30/2026", "473 mL bottle", "Supply until exhausted (invented)", "Solution"),
    rec(6, "Placeholdine Injection", "Northbridge Labs (fictional)", "Resolved", "Regulatory delay", "11/11/2023", "06/04/2024", "2 mL ampule", "Available (invented)", "Injection"),
    rec(7, "Mockazepam Injection", "Harbor Sterile Co. (fictional)", "Current", "", "02/27/2026", "11/15/2026", "1 mL syringe", "", "Injection"),
    rec(8, "Testosol Ophthalmic", "", "Current", "Manufacturing or quality problem", "", "12/10/2026", "15 mL dropper bottle", "Limited availability (invented)", "Solution/drops")
  ];

  /* keyed by generic name; loaded when a demo profile is chosen */
  const PROFILES = {
    "Demoxalin Injection": { note: "Lead supplier stops production for three months while demand rises.", scenario: scen({ suppliers: [sup("s1", "Northbridge Labs (fictional)", 70, 90, "api1"), sup("s2", "Harbor Sterile Co. (fictional)", 30, 45, "api1")], shocks: [{ type: "increase", magnitude: 15, start: 5, duration: 5 }], disruptions: [interruption("s1", 3, 3)] }) },
    "Fictavir Sodium Injection": { note: "Demand surge against tight capacity.", scenario: scen({ base: 6000, startInv: 10000, unitCost: 7, suppliers: [sup("s1", "Harbor Sterile Co. (fictional)", 60, 70, "api1"), sup("s2", "Cedar Point Pharma (fictional)", 40, 48, "api2")], shocks: [{ type: "extended", magnitude: 45, start: 3, duration: 9 }] }) },
    "Samplecillin for Injection": { note: "A shared ingredient source is cut for four months. Two finished-dose suppliers do not help.", scenario: scen({ base: 14000, startInv: 24000, unitCost: 2.2, penalty: 8, suppliers: [sup("s1", "Meridian Generics (fictional)", 55, 75, "api1"), sup("s2", "Northbridge Labs (fictional)", 45, 65, "api1")], disruptions: [{ type: "capacity", target: "api1", start: 2, duration: 4, severity: 75 }] }) },
    "Illustratine Tablets": { note: "Shipping delays stretch lead time.", scenario: scen({ base: 30000, startInv: 45000, unitCost: 0.6, lead: 1, penalty: 2, suppliers: [sup("s1", "Cedar Point Pharma (fictional)", 100, 140, "api2")], disruptions: [{ type: "lead", target: "all", start: 3, duration: 3, severity: 2 }] }) },
    "Exemplol Oral Solution": { note: "One of two suppliers exits the market.", scenario: scen({ base: 4000, startInv: 7000, unitCost: 9, suppliers: [sup("s1", "Meridian Generics (fictional)", 50, 65, "api2"), sup("s2", "Cedar Point Pharma (fictional)", 50, 65, "api3")], disruptions: [{ type: "exit", target: "s1", start: 4, duration: 12, severity: 100 }] }) },
    "Placeholdine Injection": { note: "Fill rate falls after a regulatory delay.", scenario: scen({ base: 2500, startInv: 4200, unitCost: 14, penalty: 40, suppliers: [sup("s1", "Northbridge Labs (fictional)", 100, 120, "api1")], disruptions: [{ type: "fill", target: "all", start: 2, duration: 6, severity: 40 }] }) },
    "Mockazepam Injection": { note: "Seasonal demand with a short spike.", scenario: scen({ base: 5000, startInv: 8500, seasonAmp: 20, seasonPeak: 7, suppliers: [sup("s1", "Harbor Sterile Co. (fictional)", 80, 105, "api3"), sup("s2", "Meridian Generics (fictional)", 20, 30, "api1")], shocks: [{ type: "spike", magnitude: 70, start: 6, duration: 3 }] }) },
    "Testosol Ophthalmic": { note: "Stable conditions: the model shows no stockout.", scenario: scen({ base: 3000, startInv: 6500, suppliers: [sup("s1", "Fictional supplier A", 60, 90, "api2"), sup("s2", "Fictional supplier B", 40, 70, "api3")] }) }
  };

  function policiesFor(s) {
    const names = Object.fromEntries(s.suppliers.map(x => [x.id, x.name]));
    const n = s.suppliers.length;
    const dualSups = n >= 2
      ? [sup("s1", names.s1, 55, s.suppliers[0].capacity, s.suppliers[0].api), sup("s2", names.s2, 25, s.suppliers[1].capacity, s.suppliers[1].api), sup("s3", "New qualified source (hypothetical)", 20, 50, "api2", { price: 8, readyMonth: 4 })]
      : [sup("s1", names.s1, 70, s.suppliers[0].capacity, s.suppliers[0].api), sup("s3", "New qualified source (hypothetical)", 30, 60, "api3", { price: 8, readyMonth: 4 })];
    return {
      buffer: { months: 1.5, freq: 2, holdRate: 22, loss: 8, threshold: 1, lead: 3, prefilled: true },
      dual: { qualCost: 25000, complexity: 1500, suppliers: dualSups },
      contract: { duration: 12, uplift: 2, incentivePct: 2, commit: 110, qualityCost: 2000, premium: 5, severityCut: 30, stability: 50 }
    };
  }

  root.MSLDEMO = { RECORDS, PROFILES, policiesFor, APIS, sup };
  if (typeof module !== "undefined") module.exports = root.MSLDEMO;
})(typeof window !== "undefined" ? window : globalThis);
