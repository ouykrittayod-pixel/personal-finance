// Money amounts in satang. Dates are Thai civil days formatted as YYYY-MM-DD.
export const today=()=>new Date(Date.now()+25200000).toISOString().slice(0,10)
export const shift=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7)
export const day=(m,n)=>m+'-'+String(Math.min(n,new Date(Date.parse(shift(m,1)+'-01')-86400000).getUTCDate())).padStart(2,'0')
export const sum=(a,f)=>a.reduce((v,x)=>v+f(x),0)
export const fresh=()=>({v:1,accounts:[],tx:[],rules:[],debts:[],imported:false})
export function check(x,message='ข้อมูลไม่ถูกต้อง'){if(!x)throw Error(message)}
export function balance(d,k){
 return d.accounts.find(a=>a.id===k).open+sum(d.tx.filter(t=>!t.history),t=>t.to===k?t.n:t.from===k?-t.n:0)
}
export function accrue(d,l,end=today()){
 let n=l.n,owed=0,r=l.rate,last=l.start,unrounded=0
 const rows=[],events=[...l.steps.map(s=>({...s,step:true})),...d.tx.filter(t=>t.loan===l.id)].filter(x=>x.date<=end)
 events.sort((a,b)=>a.date.localeCompare(b.date)||Number(!!b.step)-Number(!!a.step))
 for(const e of [...events,{date:end,stop:true}]){
  unrounded+=n*r*Math.max(0,(Date.parse(e.date)-Date.parse(last))/86400000)/36500
  last=e.date
  if(e.step){r=e.rate;continue}
  owed+=Math.round(unrounded);unrounded=0
  if(e.stop)break
  const fee=Math.min(owed,e.n),principal=e.n-fee
  check(principal<=n&&e.date>=l.start,'ยอดชำระเกินเงินต้นหรือวันชำระก่อนเริ่มสัญญา')
  owed-=fee;n-=principal;rows.push({...e,fee,principal,left:n})
 }
 return {n,owed,r,rows}
}
function validDate(s){
 return typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s>='1900-01-01'&&s<='9998-12-31'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
}
export function validate(d){
 check(d?.v===1&&['accounts','debts','rules','tx'].every(k=>Array.isArray(d[k])),'ไม่ใช่สมุดบัญชีรุ่นที่รองรับ')
 for(const list of [d.accounts,d.debts,d.rules,d.tx])check(list.every(x=>/^[\w-]+$/.test(x.id))&&new Set(list.map(x=>x.id)).size===list.length,'พบรายการซ้ำหรือรหัสผิดรูปแบบ')
 for(const a of d.accounts)check(Number.isSafeInteger(a.open))
 for(const x of [...d.rules,...d.tx])check(Number.isSafeInteger(x.n)&&x.n>0&&(!x.from||x.from!==x.to)&&[x.from,x.to].every(k=>!k||d.accounts.some(a=>a.id===k)),'ตรวจจำนวนเงินและบัญชีอีกครั้ง')
 const hasDay=n=>Number.isInteger(n)&&n>=1&&n<=31
 const validRate=n=>Number.isFinite(n)&&n>=0&&n<=100
 for(const l of d.debts){
  check(typeof l.title==='string'&&validDate(l.start)&&hasDay(l.day)&&validRate(l.rate)&&Number.isSafeInteger(l.n)&&l.n>0&&Number.isSafeInteger(l.payment)&&l.payment>0&&Array.isArray(l.steps),'รายละเอียดหนี้ไม่ครบ')
  let prev=l.start
  for(const step of l.steps){
   check(validDate(step.date)&&step.date>prev&&validRate(step.rate),'ตรวจช่วงอัตราดอกเบี้ย')
   prev=step.date
  }
  accrue(d,l)
 }
 for(const t of d.tx){
  check(typeof t.title==='string'&&validDate(t.date)&&['in','out','move','pay','legacy'].includes(t.kind),'พบวันที่หรือประเภทรายการไม่ถูกต้อง')
  if(t.history){check(!t.loan,'ตรวจประวัติหนี้');continue}
  check(t.kind==='in'?t.to&&!t.from:t.kind==='move'?t.from&&t.to:t.from&&!t.to,'ตรวจบัญชีต้นทางและปลายทาง')
  check(t.kind==='pay'?d.debts.some(l=>l.id===t.loan):!t.loan,'รายการชำระไม่มีสัญญาที่ตรงกัน')
 }
 for(const r of d.rules)check(hasDay(r.day)&&validDate(r.next)&&['in','out'].includes(r.kind),'ตรวจรายการประจำ')
 for(const k of ['assets','otherDebt','otherPay','extraIncome','spending'])if(d.plan?.[k]!=null)check(Number.isSafeInteger(d.plan[k])&&d.plan[k]>=0,'ตรวจตัวเลขในแผน')
 return d
}
export function repeat(d,end=today()){
 let added=0
 for(const r of d.rules){
  if(!r.enabled)continue
  check(Number.isInteger(r.day)&&r.day>0&&r.day<=31&&/^\d{4}-\d\d-\d\d$/.test(r.next))
  for(let m=r.next.slice(0,7);day(m,r.day)<=end;m=shift(m,1)){
   const id=r.id+'-'+m
   if(!d.tx.some(t=>t.id===id)){
    d.tx.push({id,date:day(m,r.day),kind:r.kind,title:r.title,n:r.n,from:r.from,to:r.to,category:r.category,auto:true});added++
   }
   r.next=day(shift(m,1),r.day)
  }
 }
 return added
}
export function position(d){
 const plan=d.plan||{},cash=sum(d.accounts,a=>balance(d,a.id)),card=sum(d.accounts.filter(a=>a.type==='บัตรเครดิต'),a=>Math.max(0,-balance(d,a.id)))
 const loans=d.debts.map(l=>({...l,...accrue(d,l)})).filter(l=>l.n+l.owed)
 const owed=sum(loans,l=>l.n+l.owed)+(plan.otherDebt||0)
 return {cash,card,worth:cash+(plan.assets||0)-owed,debt:owed+card,dues:sum(loans,l=>l.payment)+(plan.otherPay||0)}
}
export function forecast(d,price=0,monthly=0,months=0,now=today()){
 const model={...d,tx:d.tx.slice()},p=d.plan||{},out=[]
 let cash=position(d).cash-price
 for(let i=0;i<=12;i++){
  const m=shift(now.slice(0,7),i),moves=[]
  let income=0,spent=0,paid=0,min=cash
  for(const r of d.rules){
   const date=day(m,r.day)
   if(!r.enabled||date<now||date<r.next||d.tx.some(t=>t.id===r.id+'-'+m))continue
   if(r.kind==='in')income+=r.n;else spent+=r.n
   moves.push([date,r.kind==='in'?r.n:-r.n])
  }
  for(const l of d.debts){
   const due=day(m,l.day),date=due<now?now:due,x=accrue(model,l,date)
   const done=sum(d.tx.filter(t=>t.loan===l.id&&t.date.startsWith(m)&&!t.extra&&!t.title.endsWith('โปะ')),t=>t.n)
   const pay=Math.min(Math.max(0,l.payment-done),x.n+x.owed)
   if(pay){model.tx.push({date,n:pay,loan:l.id});paid+=pay;moves.push([date,-pay])}
  }
  if(i){
   const plus=p.extraIncome||0,expense=p.spending||0,loan=(p.otherPay||0)+(i<=months?monthly:0)
   paid+=loan;spent+=expense;income+=plus
   moves.push([m+'-01',-expense-loan],[day(m,31),plus])
  }
  for(const [,amount] of moves.sort((a,b)=>a[0].localeCompare(b[0])||a[1]-b[1])){cash+=amount;min=Math.min(min,cash)}
  out.push({m,income,spent,paid,min,cash})
 }
 return out
}

// Same encrypted JSON format and commit path as the private Sites edition.
export const id=()=>crypto.randomUUID()
const bytes=s=>new TextEncoder().encode(s)
export const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export function b64(b){const a=new Uint8Array(b);let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
export const salt=()=>b64(crypto.getRandomValues(new Uint8Array(16)))
export async function derive(pass,s){
 const material=await crypto.subtle.importKey('raw',bytes(pass),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:un64(s)},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(value,key,s){
 const iv=crypto.getRandomValues(new Uint8Array(12)),box=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes(JSON.stringify(value))))
 check(box.length<16000000,'สมุดมีขนาดเกิน 16 MB กรุณาลดขนาดไฟล์แนบ')
 return {v:1,salt:s,iv:b64(iv),box,_w:id()}
}
export async function decrypt(packet,key){
 try{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(packet.iv)},key,un64(packet.box))))}
 catch{throw Error('เปิดสมุดไม่ได้ ตรวจรหัสผ่านของสมุดเดิมและความครบถ้วนของไฟล์')}
}
const path='fin/privateLedgerV1'
export function credentials(s){
 const m=/#connect=([\w-]+)/.exec(s)
 check(m,'วางลิงก์จากปุ่มคัดลอกลิงก์เชื่อมเครื่องอื่น')
 const [url,key]=JSON.parse(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')))
 check(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)&&typeof key==='string'&&key.length,'ตรวจลิงก์เชื่อมเครื่อง')
 return {url,key}
}
async function api(c,op,body){
 const res=await fetch(c.url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,op,key:c.key}),signal:AbortSignal.timeout(45000)})
 const result=await res.json()
 check(!result.error,result.error==='auth'?'รหัสเชื่อมเครื่องไม่ถูกต้อง':'Apps Script ไม่รับคำขอ')
 return result
}
export async function read(c){
 const {docs}=await api(c,'sync',{have:{}})
 check(docs&&typeof docs==='object')
 const head=docs[path]?.data
 if(!head?.parts)return {packet:head||null,docs}
 check(Number.isInteger(head.parts)&&head.parts>=1&&head.parts<=32)
 const pieces=[]
 for(let i=0;i<head.parts;i++){
  const part=docs[path+'_'+i]?.data
  check(part?._w===head._w&&typeof part.chunk==='string','ข้อมูลบนชีตไม่ครบ ไม่เปลี่ยนสมุดในเครื่อง')
  pieces.push(part.chunk)
 }
 const packet={...head,box:pieces.join('')};delete packet.parts
 return {packet,docs}
}
export async function transmit(c,p,base){
 const {packet,docs}=await read(c)
 if(packet?._w===p._w)return
 check((packet?._w||null)===base,'พบการเปลี่ยนแปลงอีกเครื่อง โปรดสำรองแล้วตรวจเวอร์ชันในหน้าซิงก์')
 const head={...p,box:'',parts:Math.ceil(p.box.length/560000)},list=[{path,base,data:head}]
 for(let i=0;i<head.parts;i++){
  const k=path+'_'+i
  list.push({path:k,base:docs[k]?.data?._w||null,data:{_w:p._w,chunk:p.box.slice(i*560000,(i+1)*560000)}})
 }
 check((await api(c,'commit',{list})).ok,'ซิงก์ไม่สำเร็จ อาจมีเครื่องอื่นแก้ไข ข้อมูลในเครื่องยังอยู่')
}
export function disk(next,stamp){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('thaiBook1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('vault')
  req.onerror=()=>reject(Error('ไม่สามารถเปิดที่เก็บข้อมูลบนเครื่อง'))
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('vault',next?'readwrite':'readonly'),store=tx.objectStore('vault'),request=store.get('book')
   let result
   request.onsuccess=()=>{
    result=request.result
    if(next){
     if((result?.stamp||null)!==stamp){tx.abort();return}
     store.put(next,'book');result=next
    }
   }
   tx.oncomplete=()=>{db.close();resolve(result)}
   tx.onabort=()=>{db.close();reject(Error('พื้นที่เต็มหรือมีแท็บอื่นแก้ไข กรุณาเปิดสมุดใหม่'))}
  }
 })
}


// Compare like-for-like values; imported history never changes an opening balance.
export function reconcile(d,docs){
 const data=key=>docs['fin/'+key]?.data
 const accounts=data('accounts')?.items,debts=data('debts')?.items,patch=data('config')?.debtPatch||{}
 const norm=v=>String(v||'').trim().toLowerCase().replace(/\s+/g,' ')
 const used=new Set()
 const balances=(accounts||[]).map(a=>{
  const candidates=d.accounts.filter(b=>norm(b.title)===norm(a.name)&&!used.has(b.id))
  const open=Math.round(Number(a.amount)*100),match=candidates.find(b=>b.open===open)||candidates[0]
  if(match)used.add(match.id)
  return {title:a.name,open,match}
 })
 const contracts=(debts||[]).map(raw=>{
  const l={...raw,...patch[raw.id]},ref=String(raw.id||'')
  const linked=ref&&[...d.debts,...d.accounts].find(x=>x.sourceDebt===ref)
  const same=[...d.debts,...d.accounts].find(x=>norm(x.title)===norm(l.name))
  const payments=[]
  const bills=(data('bills')?.items||[]).filter(b=>ref&&b.debtId===ref)
  for(const [path,doc] of Object.entries(docs)){
   if(!path.startsWith('cycles/'))continue
   const c=doc.data
   function add(x,extra){
    const n=Math.round(Math.abs(x.amount)*100)
    if(!validDate(x.date)||!Number.isSafeInteger(n)||!n)return
    payments.push({date:x.date,n,extra})
   }
   for(const b of bills){
    const x=c.bills?.[b.id]
    if(x?.paid&&x.amount>0)add(x,false)
   }
   for(const x of c.loans||[])if(ref&&x.debtId===ref&&x.amount<0)add(x,true)
  }
  payments.sort((a,b)=>b.date.localeCompare(a.date))
  const receipt=l.model==='monthly_interest'&&Array.isArray(l.receipts)&&l.receipts.find(x=>x.date===l.asOf&&x.bal===l.principal&&validDate(x.date)&&[x.pr,x.int,x.amount].every(Number.isFinite)&&Math.round((x.pr+x.int)*100)===Math.round(x.amount*100))
  const split=receipt?{date:receipt.date,principal:Math.round(receipt.pr*100),interest:Math.round(receipt.int*100)}:null
  return {payments,split,ref,title:String(l.name||l.lender||'สัญญาเดิม'),model:l.model,linked,same,
   original:{
    principal:Number.isFinite(l.principal)?Math.round(l.principal*100):null,
    payment:Number.isFinite(l.payment)?Math.round(l.payment*100):null,
    annualRate:l.model==='monthly_interest'&&Number.isFinite(l.rate)?Number((l.rate*100).toFixed(6)):null,
    cycle:/^\d{4}-(0[1-9]|1[012])$/.test(String(l.asOfCycle))?String(l.asOfCycle):''
   }}
 })
 const signature=x=>JSON.stringify([x.date,x.kind,x.n,norm(x.title)])
 const counts=new Map()
 for(const t of d.tx.filter(x=>x.history)){
  const key=signature(t);counts.set(key,(counts.get(key)||0)+1)
 }
 let matched=0,missing=0,skipped=0,negativeLoans=0,negativeMoves=0,badDates=0
 for(const [path,doc] of Object.entries(docs)){
  if(!path.startsWith('cycles/'))continue
  for(const [field,kind] of Object.entries({spend:'out',extra:'in',transfers:'move',loans:'legacy',moves:'legacy'})){
   for(const x of doc.data[field]||[]){
    const n=Math.round(Number(x.amount)*100)
    if(!validDate(x.date)||!Number.isSafeInteger(n)||n<=0){skipped++;if(!validDate(x.date))badDates++;else if(field==="loans"&&n<0)negativeLoans++;else if(field==="moves"&&n<0)negativeMoves++;continue}
    const key=signature({date:x.date,kind,n,title:x.name||x.note||x.what||x.cat||kind})
    if(counts.get(key)){matched++;counts.set(key,counts.get(key)-1)}else missing++
   }
  }
 }
 return {negativeLoans,negativeMoves,badDates,balances,contracts,hasAccounts:Array.isArray(accounts),hasDebts:Array.isArray(debts),matched,missing,skipped,unmatched:sum([...counts.values()],n=>n)}
}
