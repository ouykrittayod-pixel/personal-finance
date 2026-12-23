import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { reviewCash, payoffOptions, history12, outlook12, balance, overlayBills, markBill, undoBill, portfolioAt, simulatePayoff, fresh, position, forecast, validate, accrue, repeat, derive, seal, decrypt, transmit, read, salt, disk, id, reconcile } from '../public/money/ledger.js'
const d=fresh()
d.accounts=[{id:'a',title:'bank',open:100000},{id:'b',open:0,title:'card',type:'บัตรเครดิต'}]
d.tx=[{id:'1',title:'transfer',kind:'move',date:'2024-01-01',n:30000,from:'a',to:'b'}]
assert.equal(position(d).cash,100000)
d.rules=[{enabled:true,title:'monthly',id:'rec',next:'2024-01-31',day:31,kind:'in',to:'b',n:1000}]
assert.equal(repeat(d,'2024-03-31'),3)
assert.equal(repeat(d,'2024-03-31'),0)
assert.equal(d.tx[2].date,'2024-02-29')
const l={id:'home',title:'Home',n:3650000,rate:10,start:'2024-01-01',steps:[{date:'2024-01-11',rate:5}],payment:20000,day:21}
d.debts.push(l)
d.tx.push({id:'2',title:'payment',kind:'pay',loan:l.id,from:'a',n:20000,date:'2024-01-21'})
assert.equal(accrue(d,l,'2024-01-21').n,3645000)
const before=JSON.stringify(d)
assert.equal(forecast(d,0,0,0,'2024-01-21').length,13)
assert.equal(JSON.stringify(d),before)
const s=salt(),K=await derive(id(),s)
const packet=await seal(validate(d),K,s)
assert.deepEqual(await decrypt(packet,K),JSON.parse(before))
await assert.rejects(decrypt(packet,await derive(id(),s)))
await disk({packet,stamp:'one'},null)
await assert.rejects(disk({packet,stamp:'stale'},null))
assert.equal((await disk()).stamp,'one')
const docs={}
globalThis.fetch=async(_url,options)=>{
 const q=JSON.parse(options.body)
 if(q.op==='sync')return Response.json({docs})
 assert.ok(q.list.every(x=>x.path.startsWith('fin/privateLedgerV1')))
 if(q.list.some(x=>x.base!==(docs[x.path]?.data._w||null)))return Response.json({conflict:true})
 for(const x of q.list)docs[x.path]={data:x.data}
 return Response.json({ok:true})
}
await transmit({},packet,null)
await transmit({},packet,null)
assert.deepEqual((await read({})).packet,packet)
const next=await seal({...d,extra:'a'.repeat(900000)},K,s)
await transmit({},next,packet._w)
await assert.rejects(transmit({},packet,null))
assert.deepEqual((await read({})).packet,next)
delete docs['fin/privateLedgerV1_1']
await assert.rejects(read({}))


const archived=fresh()
archived.accounts.push({id:'a',title:'Cash',open:12000})
archived.tx.push({id:'x',history:true,title:'Lunch',date:'2024-01-03',kind:'out',n:3000})
const old={'fin/accounts':{data:{items:[{name:'cash',amount:120}]}},'fin/debts':{data:{items:[{id:'old',name:'Home',model:'monthly_interest'}]}},'cycles/2024-01':{data:{spend:[{date:'2024-01-03',note:'Lunch',amount:30},{date:'2024-01-03',note:'Lunch',amount:30},{date:'2024-02-31',amount:40}]}}}
const previous=JSON.stringify(archived)
const report=reconcile(archived,old)
assert.equal(report.balances[0].match.open,report.balances[0].open)
assert.deepEqual([report.matched,report.missing,report.skipped],[1,1,1])
assert.equal(report.contracts[0].linked,undefined)
assert.equal(report.contracts[0].original.principal,null)
const auditSample=reconcile(archived,{...old,'fin/bills':{data:{items:[{id:'b',debtId:'old'}]}},'cycles/2024-02':{data:{bills:{b:{paid:true,date:'2024-02-02',amount:50}},loans:[{date:'2024-02-03',amount:-2.55,debtId:'old'}]}}})
assert.equal(auditSample.negativeLoans,1)
assert.deepEqual(auditSample.contracts[0].payments.map(x=>x.n),[255,5000])
assert.equal(JSON.stringify(archived),previous)
const patched={...old,'fin/config':{data:{debtPatch:{old:{principal:102.43,payment:0,rate:0.0345,asOfCycle:'2024-01'}}}}}
assert.deepEqual(reconcile(archived,patched).contracts[0].original,{principal:10243,payment:0,annualRate:3.45,cycle:'2024-01'})
assert.equal(JSON.stringify(archived),previous)
assert.equal(position(archived).cash,12000)
archived.debts.push({...l,title:'Loan',sourceDebt:'old'})
assert.equal(reconcile(archived,old).contracts[0].linked.title,'Loan')
assert.throws(()=>validate({...d,debts:[]}))
assert.throws(()=>validate({...d,tx:[...d.tx,d.tx[0]]}))
assert.throws(()=>validate({...d,tx:[{...d.tx[0],date:'2024-02-31'}]}))
assert.throws(()=>validate({...d,debts:[{...l,rate:-10}]}))
// Devices with independent keys derived from the same passphrase, re-opening after a lost write response.
for(const k of Object.keys(docs))delete docs[k]
const pass=id(),salt2=salt(),keyA=await derive(pass,salt2),a=await seal(archived,keyA,salt2)
await transmit({},a,null)
const keyB=await derive(pass,(await read({})).packet.salt)
const copy=validate(await decrypt((await read({})).packet,keyB))
copy.accounts[0].open+=100
const b=await seal(copy,keyB,salt2)
await transmit({},b,a._w)
await transmit({},b,a._w)
const restored=validate(await decrypt((await read({})).packet,keyA))
assert.equal(restored.accounts[0].open,12100)
await assert.rejects(transmit({},await seal(archived,keyA,salt2),a._w))
assert.equal((await read({})).packet._w,b._w)

// Two isolated clients share only the mock transport, not a live sheet.
const billSource={'fin/bills':{data:{items:[
 {id:'power',name:'Power',kind:'variable',amount:80,split:{myPct:0.5,payer:'reserve'}},
 {id:'mobile',name:'Card charge',amount:30,viaCard:'card'},
 {id:'oldbill',name:'Existing',amount:11}
]}},'fin/config':{data:{payday:{day:25,holidays:[{date:'2026-12-25'}]}}},
 'cycles/2026-11':{data:{bills:{oldbill:{paid:true,date:'2026-11-26',amount:11}}}}}
const baseline=JSON.stringify(billSource)
const day65='2026-12-23',book65=portfolioAt(billSource,day65)
assert.equal(book65.start,'2026-11-25')
assert.equal(book65.next,'2026-12-24')
assert.equal(book65.bills[0].cash,4000)
const payment65={date:day65,acct:'a',amount:'39.50'}
assert.throws(()=>markBill(restored,book65,book65.bills[2],payment65,'dup',day65))
markBill(restored,book65,book65.bills[0],payment65,'electric',day65)
assert.throws(()=>markBill(restored,book65,book65.bills[0],payment65,'dup',day65))
markBill(restored,book65,book65.bills[1],{...payment65,acct:'tracked',amount:30},'card',day65)
const p65=await seal(restored,keyA,salt2)
await transmit({},p65,b._w)
await transmit({},p65,b._w)
const second65=validate(await decrypt((await read({})).packet,keyB))
assert.equal(balance(second65,'a'),8150)
const checked65=portfolioAt(overlayBills(billSource,second65),day65)
assert.equal(checked65.bills.filter(x=>x.paid).length,3)
assert.equal(checked65.bills[0].cash,3950)
assert.equal(checked65.bills[1].cash,0)
undoBill(second65,book65.cycle,'power')
const undo65=await seal(second65,keyB,salt2)
await transmit({},undo65,p65._w)
const first65=validate(await decrypt((await read({})).packet,keyA))
assert.equal(balance(first65,'a'),12100)
assert.equal(first65.checks.length,1)
first65.tx.push({id:'existing',kind:'out',from:'a',date:day65,n:3950,title:'Power'})
markBill(first65,book65,book65.bills[0],{...payment65,acct:'reuse:existing'},'unused',day65)
undoBill(first65,book65.cycle,'power')
assert.equal(balance(first65,'a'),8150)
assert.equal(JSON.stringify(billSource),baseline)
const scope='https://example.org/personal-finance/money/'
const listeners={},assets=new Set(),cache={addAll:requests=>requests.forEach(req=>assets.add(req.url)),match:r=>assets.has(r.url)?{ok:true}:null}
globalThis.self={registration:{scope},addEventListener:(k,cb)=>listeners[k]=cb,skipWaiting:()=>{}}
globalThis.caches={open:()=>cache}
globalThis.fetch=async()=>{throw Error('offline')}
await import('../public/money/sw.js')
let pending
listeners.install({waitUntil:p=>pending=p})
await pending
for(const path of ['','legacy.html','money.js','ledger.js','money.css','wallet.png']){
 let response
 listeners.fetch({request:new Request(scope+path),respondWith:p=>response=p})
 assert.equal((await response).ok,true)
}
for(const url of ['https://script.google.com/macros/s/example/exec',scope+'?secret=example']){
 listeners.fetch({request:new Request(url),respondWith:()=>assert.fail('unexpected cache intercept')})
}
const source54={'fin/debts':{data:{items:[
 {id:'h',model:'monthly_interest',principal:10000,rate:0.0365,payment:500,asOfCycle:'2024-11'},
 {id:'f',model:'frozen',amount:100},
 {id:'unknown',model:'statement'}
]}},'fin/bills':{data:{items:[{id:'bill',debtId:'h'}]}},
 'cycles/2024-11':{data:{bills:{bill:{date:'2024-11-25',paid:true,amount:500}}}},
 'cycles/2024-12':{data:{bills:{bill:{date:'2024-12-25',paid:true,amount:500}}}}}
const original54=JSON.stringify(source54)
const result54=portfolioAt(source54,'2024-12-23')
assert.equal(result54.rows[0].n,1000000)
assert.equal(result54.rows[1].n,10000)
assert.equal(result54.rows[2].n,null)
assert.equal(portfolioAt(source54,'2024-12-26').rows[0].n,952992)
assert.equal(JSON.stringify(source54),original54)
const loans54=[{title:'small',n:30000,rate:0,pay:5000},{title:'large',n:50000,rate:0.24,pay:5000}]
assert.equal(simulatePayoff(loans54,1000,true).first,'large')
assert.equal(simulatePayoff(loans54,1000,false).first,'small')
assert.ok(simulatePayoff(loans54,1000,true).interest<simulatePayoff(loans54,0,true).interest)
assert.equal(loans54[0].n,30000)
const seven=fresh()
seven.tx=['in','out','pay','out','move','legacy'].map((kind,i)=>({kind,date:'2026-01-02',n:[10000,2000,3000,100,8000,900][i],sourcePayment:i===3?'bill':null}))
const timeline=history12(seven,'2026-01')
assert.equal(timeline.length,12)
assert.equal(timeline[0].m,'2025-02')
assert.equal(timeline[10].count,0)
assert.deepEqual(timeline[11],{m:'2026-01',income:10000,out:2000,paid:3100,net:4900,count:4})
seven.plan={salary:10000,saving:1000}
seven.rules=[{enabled:true,kind:'in',n:10000},{enabled:true,kind:'out',title:'water',n:1000}]
const budget7={rows:[{n:2200,pay:1100,rate:0}],own:[],cash:500,before:200,buffer:100,payday:'2026-12-25'}
const run7=outlook12(seven,budget7,[{title:'water',cash:1000},{card:true,cash:400},{ref:'loan',cash:1100}])
assert.equal(run7.periods[0].free,7100)
assert.equal(run7.periods[1].m,'2027-01')
assert.equal(run7.periods[1].debt,0)
assert.equal(run7.periods[2].paid,0)
assert.equal(budget7.rows[0].n,2200)
const cash8={cash:10000,before:2000,buffer:1000,days:5}
const plan8={periods:Array.from({length:12},(_,i)=>({free:8500,net:2000,m:String(i)})),items:loans54}
const before8=JSON.stringify(plan8)
const trial8=reviewCash(cash8,plan8,{price:9001,down:1000,fee:300,count:3,firstNow:true,floor:1000,daily:100})
assert.equal(trial8.available,5500)
assert.equal(trial8.upfront,3767)
assert.equal(trial8.left,1733)
assert.equal(trial8.first.m,'1')
assert.equal(trial8.rows[2].pay,0)
assert.equal(trial8.rows[11].left,7000-9301)
assert.equal(trial8.beyond,0)
assert.equal(reviewCash(cash8,plan8,{price:8000,fee:100}).left,-1100)
assert.equal(reviewCash(cash8,plan8,{price:14000,count:14}).beyond,2000)
assert.throws(()=>reviewCash(cash8,plan8,{price:100,count:2,down:101}))
assert.deepEqual(payoffOptions(plan8,1000).map(x=>x.first),['large','small'])
assert.equal(JSON.stringify(plan8),before8)
console.log('LEDGER_OK')
