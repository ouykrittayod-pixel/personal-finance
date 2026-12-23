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

const page=fs.readFileSync(new URL('../public/money/legacy.html',import.meta.url),'utf8')
for (const [,script] of page.matchAll(/<script>([^]*?)<\/script>/g)) new vm.Script(script)
const calc=vm.createContext({})
vm.runInContext(page.slice(page.indexOf('function scenarioPath('),page.indexOf('function moneyTools(')),calc)
const result=calc.scenarioPath(10000,100,10001,3,90,{30:{net:3000,payday:true},60:{net:3000,payday:true}})
assert.equal(result.rows.reduce((s,x)=>s+x.payment,0),10001)
assert.equal(result.balance,-3001)
assert.equal(calc.scenarioPath(100,100,0,1,3,{}).first,1)
assert.equal(calc.workTotals([{kind:'advance',cents:50000},{kind:'cost',cents:55000}]),-5000)
assert.equal(calc.workTotals([{kind:'refund',cents:5000},{kind:'cost',cents:5000}]),0)
const saved={'fin/config':{_w:'x'},'fin/accounts':{items:[{name:'A',amount:50}]}}
const stored=JSON.stringify({docs:saved})
const file={getId:()=>'a',getName:()=>'สำรอง 2026-12-01.json',getBlob:()=>({getDataAsString:()=>stored})}
let backup='',applied=false
ctx.sub_=()=>({getFiles(){let once=true;return {hasNext:()=>once,next:()=>{once=false;return file}}},createFile(name,data){backup=data;return {getBlob:()=>({getDataAsString:()=>backup})}}})
ctx.locked_=fn=>fn()
ctx.book_=()=>({getSheetByName:()=>({})})
ctx.hash_=s=>s
ctx.Utilities={getUuid:()=>'new'}
const current={'fin/config':{json:JSON.stringify(saved['fin/config'])},'fin/accounts':{json:'{"items":[]}' }}
ctx.read_=()=>current
ctx.save_=(_,all,list)=>{assert.ok(backup);assert.equal(list[0][1].items[0].amount,50);applied=true}
const preview=ctx.API.recovery({id:'a'})
assert.equal(applied,false)
current['fin/accounts'].json='{"items":[],"_w":"edited"}'
assert.throws(()=>ctx.API.recovery({id:'a',apply:preview.token}))
assert.equal(applied,false)
ctx.API.recovery({id:'a',apply:ctx.API.recovery({id:'a'}).token})
assert.equal(applied,true)
assert.equal(JSON.parse(backup).docs['fin/accounts']._w,'edited')
console.log('Scenario, work ledger and recovery checks passed')

const scenarios=vm.createContext({diffDays:(a,b)=>b-a})
vm.runInContext(page.slice(page.indexOf('function weeklyChange('),page.indexOf('function insightCard(')),scenarios)
const changes=scenarios.weeklyChange([{date:19,amount:12.34},{date:13,amount:1},{date:12,amount:3},{date:6,amount:4},{date:20,amount:90},{date:9,trip:true,amount:50},{date:11,adj:true,amount:100}],20)
assert.deepEqual([...changes.totals],[1334,700])
const loans=[{name:'A',balance:100000,rate:0,pay:1000},{name:'B',balance:300000,rate:.24,pay:8000}]
const high=scenarios.payoffOrder(loans,10000,true)
const small=scenarios.payoffOrder(loans,10000,false)
assert.equal(high.first,'B')
assert.equal(small.first,'A')
assert.ok(high.interest<small.interest)
assert.equal(loans[0].balance,100000)
assert.equal(scenarios.payoffOrder([{balance:10000,rate:0,pay:3333}],0,true).months,4)
assert.equal(scenarios.payoffOrder([{balance:100000,rate:.24,pay:1000}],0,true),null)
console.log('Debt and spending comparisons passed')

// Independent clients, production commit/sync/restore code, in-memory Sheet and Drive.
const dbRows=[['path','ver','w','at','json']]
const grid={
  getLastRow:()=>dbRows.length,getLastColumn:()=>5,
  getDataRange:()=>({getValues:()=>structuredClone(dbRows)}),
  getRange:(start,col,count)=>({
    getValues:()=>structuredClone(dbRows.slice(start-1,start-1+count)),
    setNumberFormat(){return this},
    setValues(rows){rows.forEach((row,i)=>{dbRows[start-1+i]=Array.from(row)})}
  })
}
const props={}, copies=[]
const fakeDrive={
  createFile(name,value){
    const id=String(copies.length+1)
    const f={getId:()=>id,getName:()=>name,getDateCreated:()=>new Date(Number(id)),getBlob:()=>({getDataAsString:()=>value})}
    copies.push(f);return f
  },
  getFiles(){let i=0;return {hasNext:()=>i<copies.length,next:()=>copies[i++]}}
}
const srv=vm.createContext({SpreadsheetApp:{flush(){}},Utilities:{getUuid:()=> 'restore-1'}})
vm.runInContext(fs.readFileSync(new URL('Code.gs',import.meta.url),'utf8'),srv)
Object.assign(srv,{book_:()=>({getSheetByName:n=>n===srv.S_DATA?grid:null}),locked_:fn=>fn(),
  now_:()=> '2026-12-22 12:00',sub_:()=>fakeDrive,hash_:s=>s,prop_:(k,v)=>v===undefined?props[k]:props[k]=v})
const account='fin/accounts', cycle='cycles/2026-12'
srv.save_(grid,{},[[account,{items:[{name:'Demo',amount:1000}],_w:'original'}],['fin/config',{_w:'config'}],[cycle,{spend:[],_w:'empty'}]])
const api=srv.API, phone=api.sync({}), desktop=api.sync({})
function purchase(snapshot,amount,id){
  return {list:[{path:account,base:snapshot.docs[account].data._w,data:{items:[{name:'Demo',amount:1000-amount}],_w:id+'a'}},
    {path:cycle,base:snapshot.docs[cycle].data._w,data:{spend:[{id,amount}],_w:id+'b'}}]}
}
const message=purchase(phone,10.25,'phone')
const response=api.commit(message)
assert.equal(response.ok,true)
assert.equal(api.commit(message).vers[account],response.vers[account])
assert.equal(api.commit(purchase(desktop,99,'pc')).conflict,true)
const delta=api.sync({rev:desktop.rev,have:{[account]:1,[cycle]:1,'fin/config':1}})
assert.equal(delta.docs[account].data.items[0].amount,989.75)
assert.equal(delta.docs[cycle].data.spend.length,1)
assert.equal(delta.docs['fin/config'],undefined)
const snapshot=api.snapshots().files[0].id
const check=api.recovery({id:snapshot})
assert.equal(check.compatible,true)
assert.equal(api.recovery({id:snapshot,apply:check.token}).ok,true)
const restored=api.sync({})
assert.equal(restored.docs[account].data.items[0].amount,1000)
assert.equal(restored.docs[cycle].data.spend.length,0)
assert.equal(api.commit(message).conflict,true)
const undo=api.snapshots().files[0].id
assert.notEqual(undo,snapshot)
api.recovery({id:undo,apply:api.recovery({id:undo}).token})
assert.equal(api.sync({}).docs[account].data.items[0].amount,989.75)
assert.equal(api.sync({}).docs[cycle].data.spend.length,1)
console.log('Two clients, duplicate retry, stale edit, restore and undo passed')

const checker=vm.createContext({})
vm.runInContext(page.slice(page.indexOf('function expenseFingerprint('),page.indexOf('function confirmExpense(')),checker)
const expense={date:'2026-12-22',amount:12.35,note:' Café  ',acct:'A'}
const matches=checker.expenseMatches({a:{spend:[expense,{...expense,acct:'B'},{...expense,amount:12.36}]},b:{spend:[{...expense,note:'café'},{...expense,trip:'holiday'},{...expense,adj:true}]}})
assert.equal(matches.length,1)
assert.equal(matches[0].length,2)
console.log('Expense checks passed')

// Hold a read response until a later local write has already been confirmed.
let releaseRead
const browserState=vm.createContext({
  localStorage:{getItem:k=>k==='money.conn'?'{"url":"mock"}':null,setItem(){},removeItem(){}},
  location:{hostname:'localhost',hash:''},window:{addEventListener(){}},
  document:{addEventListener(){}},navigator:{},setTimeout,clearTimeout,setInterval(){},
  fetch:async(_,request)=>{
    const body=JSON.parse(request.body)
    if(body.op==='sync')return new Promise(resolve=>{releaseRead=()=>resolve({ok:true,json:async()=>({rev:'old',docs:{[account]:{ver:1,data:{_w:'before'}}}})})})
    return {ok:true,json:async()=>({ok:true,vers:{[account]:2}})}
  }
})
const adapter=page.match(/<script>([^]*?)<\/script>/)[1]
vm.runInContext(adapter.slice(0,adapter.indexOf('  const link = parseLink(location.hash)'))+
  'Object.assign(window,{sync,put,flush,snap,drained:()=>!pend && !Q.length && !flushing});})();',browserState)
const client=browserState.window
const read=client.sync()
await client.put(account,{_w:'after'})
for(let i=0;i<50&&!client.drained();i++)await new Promise(resolve=>setTimeout(resolve,2))
assert.ok(client.drained())
releaseRead()
await read
assert.equal(client.snap(account).data()._w,'after')
console.log('Out-of-order read cannot overwrite confirmed data')
