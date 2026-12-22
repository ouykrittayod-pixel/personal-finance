// Run with node money-backend/reliability.mjs
import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const ctx = vm.createContext({SpreadsheetApp:{flush(){} }})
vm.runInContext(fs.readFileSync(new URL('Code.gs',import.meta.url),'utf8'),ctx)
ctx.now_=()=> '2026-12-22 12:00'
ctx.bump_=()=>{}
const {cycleOf_,inboxRow_,waiting_,save_}=ctx
assert.equal(cycleOf_('2026-01-01'),'2025-12')
assert.equal(cycleOf_('2026-10-23'),'2026-10')
assert.equal(cycleOf_('2026-12-24',{holidays:[{date:'2026-12-25'}]}),'2026-12')
assert.equal(cycleOf_('2026-12-24',{overrides:{'2026-12':'2026-12-28'}}),'2026-11')
const docs={'fin/accounts':{items:[{name:'A',amount:100},{name:'B',amount:0}]},'fin/config':{payday:{day:20}}}
const enter=(date,amt,ym='')=>inboxRow_([date,'โอน',amt,'','A','B','',ym],p=>docs[p]??={},'1')
for(const args of [['2026-02-29','1'],['2026-12-22','0.001'],['2026-12-22','1','2026-13'],['2026-12-22','1,2']]) assert.throws(()=>enter(...args))
enter('2026-12-22','10.25')
assert.equal(docs['cycles/2026-12'].transfers.length,1)
assert.deepEqual(docs['fin/accounts'].items.map(a=>a.amount),[89.75,10.25])
assert.equal(waiting_(['x','x','x','','','','','','⏸ ตรวจยอด']),false)
let calls=0
const sheet={getLastRow:()=>3,getLastColumn:()=>5,getRange:()=>({
getValues:()=>[[],['keep','1','w','time','~{}']],setNumberFormat(){return this},
setValues(rows){calls++;assert.equal(rows[1][0],'keep');assert.equal(rows[2][0],'cycles/2026-12')}
})}
const all={'fin/accounts':{row:2,ver:1}}
save_(sheet,all,Object.entries(docs).filter(([p])=>p!=='fin/config'))
assert.equal(calls,1)
assert.equal(all['fin/accounts'].ver,2)
console.log('Money reliability checks passed')
