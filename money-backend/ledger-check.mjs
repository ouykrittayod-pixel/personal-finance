import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { fresh, position, forecast, validate, accrue, repeat, derive, seal, decrypt, transmit, read, salt, disk, id } from '../public/money/ledger.js'
const d=fresh()
d.accounts=[{id:'a',title:'bank',open:100000},{id:'b',open:0,title:'card',type:'บัตรเครดิต'}]
d.tx=[{id:'1',kind:'move',date:'2024-01-01',n:30000,from:'a',to:'b'}]
assert.equal(position(d).cash,100000)
d.rules=[{enabled:true,id:'rec',next:'2024-01-31',day:31,kind:'in',to:'b',n:1000}]
assert.equal(repeat(d,'2024-03-31'),3)
assert.equal(repeat(d,'2024-03-31'),0)
assert.equal(d.tx[2].date,'2024-02-29')
const l={id:'home',n:3650000,rate:10,start:'2024-01-01',steps:[{date:'2024-01-11',rate:5}],payment:20000,day:21}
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
console.log('LEDGER_OK')
