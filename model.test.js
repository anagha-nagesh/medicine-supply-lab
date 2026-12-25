const M=require('../js/model.js'),D=require('../js/data.js'),assert=require('assert');
for(const [n,p] of Object.entries(D.PROFILES)){const s=p.scenario,P=D.policiesFor(s);
 const out=[['A',{}],['buf',{buffer:1}],['dual',{dual:1}],['con',{contract:1}],['all',{buffer:1,dual:1,contract:1}]].map(([k,a])=>{const r=M.simulate(s,P,a);
  for(const x of r.rows){assert(Math.abs(x.begin+x.cycleReceived+x.released-x.fulfilled-x.servedBack-x.end)<1e-6,'recon');assert(x.end>=-1e-6&&x.cycleReceived>=-1e-6&&x.reserve>=-1e-6,'neg '+n+k+JSON.stringify(x))}
  const c=r.costs;assert(Math.abs(c.total-(c.procurement+c.holding+c.sourcing+c.disruption+c.rotation+c.incentive))<1e-6);
  return `${k}: first ${r.firstStockout} mo ${r.stockoutMonths} unmet ${Math.round(r.unmet)} tot ${Math.round(c.total)} hhi ${Math.round(r.hhiFinished)}/${Math.round(r.hhiApi)}`});
 console.log(n,'\n  '+out.join('\n  '));}
assert.equal(M.hhi([60,30,10]).value,4600);
assert(Math.abs(M.zFor(.95)-1.644854)<1e-4&&Math.abs(M.zFor(.99)-2.326348)<1e-4);
const s=D.PROFILES['Demoxalin Injection'].scenario;
assert(Math.abs(M.reorderPoint(s).rop-(20000+M.zFor(.95)*1500*Math.sqrt(2)))<1e-6);
assert(M.reorderPoint({...s,lead:3}).rop>M.reorderPoint(s).rop);
const P=D.policiesFor(s);const bo=M.simulate({...s,convention:'backorder'},P,{});
for(const x of bo.rows)assert(Math.abs(x.begin+x.cycleReceived-x.fulfilled-x.servedBack-x.end)<1e-6);
const csv='generic_name,company_name,status,initial_posting_date,shortage_reason\n"A, b",Co,Current,01/02/2024,"x ""y"""\n"A, b",Co,Current,01/02/2024,"x ""y"""\n,Co,Current,,\nZ,,weird,13/45/2024,';
const r=M.normalize(M.parseImport(csv,'a.csv').raw);assert.equal(r.records.length,2);assert.equal(r.duplicates,1);assert.equal(r.skipped,1);assert.equal(r.records[0].generic,'A, b');assert(r.records[1].flags.length>=3);
assert.throws(()=>M.parseImport('{bad','x.json'));assert.throws(()=>M.parseImport('{"error":{"code":"NOT_FOUND"}}','x.json'));assert.throws(()=>M.parseImport('','x.csv'));
const j=M.parseImport(JSON.stringify({meta:{last_updated:'2026-12-20',results:{total:1}},results:[{generic_name:'Q',status:'Resolved',openfda:{brand_name:['B1'],manufacturer_name:['M1']},therapeutic_category:['Oncology']}]}),'f.json');
const q=M.normalize(j.raw).records[0];assert.equal(q.brand,'B1');assert.equal(q.company,'M1');assert.equal(q.status,'Resolved');assert.equal(j.lastUpdated,'2026-12-20');
console.log('ALL TESTS PASSED');
