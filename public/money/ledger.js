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
 if(d.checks!=null){
  check(Array.isArray(d.checks)&&new Set(d.checks.map(x=>x.cycle+'|'+x.bill)).size===d.checks.length,'พบบิลซ้ำ')
  for(const x of d.checks)check(validDate(x.cycle+'-01')&&validDate(x.date)&&typeof x.bill==='string'&&Number.isSafeInteger(x.amount)&&x.amount>=0&&(!x.tx||d.tx.some(t=>t.id===x.tx&&t.n===x.amount&&t.date===x.date)),'รายการบิลไม่ตรงกับสมุด')
 }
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
 for(const k of ['salary','saving','boost','payDay','assets','otherDebt','otherPay','extraIncome','spending'])if(d.plan?.[k]!=null)check(Number.isSafeInteger(d.plan[k])&&d.plan[k]>=0,'ตรวจตัวเลขในแผน')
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

// Legacy calculation rules from legacy.html, scoped to one read-only sync response.
export function portfolioAt(docs,now=today(),period){
 const get=k=>docs['fin/'+k]?.data||{},cfg=()=>get('config'),billsDef=()=>get('bills').items||[]
 const st={cycles:Object.fromEntries(Object.entries(docs).filter(([k])=>/^cycles\/\d{4}-\d\d$/.test(k)).map(([k,v])=>[k.slice(7),v.data]))}
 const cyc=m=>st.cycles[m]||{},todayStr=()=>now
 let steps=0
 const ymAdd=(m,n)=>{if(++steps>50000)throw Error('range');return ymAdd0(m,n)},dim=m=>dim0(m)
const p2 = (n) => String(n).padStart(2, "0");
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const rd2 = (n) => Math.floor(n * 100 + 1e-7) / 100;   // ROUNDDOWN to 2 places (EasyBuy statements)
const D = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const S = (dt) => dt.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return S(d); };
const diffDays = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const ymOf = (s) => s.slice(0, 7);
const ymAdd0 = (ym, n) => { let [y, m] = ym.split("-").map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return `${y}-${p2(m)}`; };
const ymDiff = (a, b) => { const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const yearDays = (y) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
const dim0 = (ym) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const num = (v) => { const x = parseFloat(String(v).replace(/,/g, "")); return isNaN(x) ? null : x; };
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + (f(x) || 0), 0);
function holidayMap() { const m = {}; (cfg().payday?.holidays || []).forEach((h) => { m[h.date] = h.name || "วันหยุด"; }); return m; }
const hDays = (ym) => { const p = ymAdd(ym, -1); return { n: dim(p), y: yearDays(+p.slice(0, 4)) }; };
function cardSpends(id) { const out = []; Object.keys(st.cycles).forEach((ym) => (st.cycles[ym].spend || []).forEach((x) => { if (x.via === id) out.push({ date: x.date, type: "draw", amount: x.amount, src: "spend", name: x.note || "รูดบัตร" }); })); return out; }
const recurSum = (d) => sum(d.recurring || [], (x) => x.amount);
function payday(ym) {
  const ov = cfg().payday?.overrides?.[ym];
  const base = `${ym}-${p2(cfg().payday?.day || 25)}`;
  if (ov) return { date: ov, base, why: ["กำหนดเอง"], manual: true };
  const hol = holidayMap(); let d = base; const why = [];
  for (let i = 0; i < 10; i++) {
    const dow = D(d).getUTCDay();
    if (dow === 0 || dow === 6) { if (d === base) why.push(`${d} ตรงวันหยุด`); d = addDays(d, -1); continue; }
    if (hol[d]) { why.push(`${d} ${hol[d]}`); d = addDays(d, -1); continue; }
    break;
  }
  return { date: d, base, why };
}
function currentCycle() {
  const t = todayStr(); let ym = ymOf(t);
  if (payday(ym).date > t) ym = ymAdd(ym, -1);
  const start = cfg().startCycle || ym;
  return ym < start ? start : ym;
}
function billPayments(billId, beforeYm) {
  const out = [];
  Object.keys(st.cycles).sort().forEach((ym) => {
    if (beforeYm && ym >= beforeYm) return;
    if (cfg().startCycle && ym < cfg().startCycle) return;
    const e = st.cycles[ym].bills?.[billId];
    if (e && e.paid && (e.date||payday(ym).date)<=now && num(e.amount)) out.push({ ym, date: e.date || payday(ym).date, amount: num(e.amount) });
  });
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
const billForDebt = (debtId) => billsDef().find((b) => b.debtId === debtId);

function engHouse(d, pays) {
  let bal = d.principal; const rows = []; pays = pays.filter((p) => !d.asOfCycle || p.ym > d.asOfCycle);
  for (const p of pays) { const ym = p.ym; const hd = hDays(ym); const int = r2(bal * d.rate * hd.n / hd.y); const pr = r2(p.amount - int); bal = r2(bal - pr); rows.push({ ...p, int, pr, bal }); }
  const lastYm = rows.length ? rows[rows.length - 1].ym : ymAdd(d.asOfCycle, 0);
  const nxYm = ymAdd(lastYm, 1);
  const nxInt = r2(bal * d.rate * hDays(nxYm).n / hDays(nxYm).y);
  let b = bal, m = 0, ym = nxYm;
  while (b > 0 && m !== null) { const i = b * d.rate * hDays(ym).n / hDays(ym).y; if (d.payment <= i || m > 1200) { m = null; break; } b -= d.payment - i; m++; ym = ymAdd(ym, 1); }
  return { kind: "house", balance: bal, rows, next: { ym: nxYm, amount: d.payment, int: nxInt, pr: r2(d.payment - nxInt) }, payoffYm: m == null ? null : ymAdd(nxYm, m - 1), months: m,
    monthlyInt: nxInt, intPaid: sum(rows, (r) => r.int), prPaid: sum(rows, (r) => r.pr) };
}


function engSam(d, pays) {
  let bal = d.principal, prev = d.asOf, k = 0; const rows = []; pays = pays.filter((p) => !d.asOf || p.date > d.asOf);
  for (const p of pays) {
    const due = d.schedule[k] || p.date; const days = diffDays(prev, p.date);
    const int = r2(bal * d.rate * days / (d.dayBasis || yearDays(D(due).getUTCFullYear()))); const pr = r2(p.amount - int); bal = r2(bal - pr);
    rows.push({ no: d.startNo + k, due, date: p.date, amount: p.amount, int, pr, bal, days }); prev = p.date; k++;
  }
  const proj = []; let b = bal, pv = prev;
  for (let j = k; j < d.schedule.length && b > 0.004; j++) {

    const due = d.schedule[j]; let pdt = due; try { const pd = payday(ymOf(due)).date; if (pd <= due) pdt = pd; } catch { pdt = due; }
    const days = diffDays(pv, pdt); const int = r2(b * d.rate * days / (d.dayBasis || yearDays(D(due).getUTCFullYear())));
    const amt = Math.min(d.payment, r2(b + int)); const pr = r2(amt - int); b = r2(b - pr);

    const fee = b <= 0.004 && d.finalFee ? d.finalFee : 0; proj.push({ no: d.startNo + j, due, payOn: pdt, amount: r2(amt + fee), int, pr, fee, bal: b, days }); pv = pdt;
  }
  return { kind: "sam", balance: bal, rows, proj, next: proj[0] || null, payoffYm: proj.length ? ymOf(proj[proj.length - 1].due) : null, monthlyInt: proj[0] ? proj[0].int : 0,
    intPaid: sum(rows, (r) => r.int), prPaid: sum(rows, (r) => r.pr) };
}


function nextClose(s, day) { let ym = ymOf(s); let c = `${ym}-${p2(day)}`; if (c <= s) c = `${ymAdd(ym, 1)}-${p2(day)}`; return c; }
function engEasy(d, pays, until) {
  if(!Number.isInteger(d.closeDay)||d.closeDay<1||d.closeDay>31||!/^\d{4}-\d\d-\d\d$/.test(d.opening.date))throw Error("date"); const end = until || todayStr();
  const ev = pays.map((p) => ({ date: p.date, type: "pay", amount: p.amount, src: p.sim ? "sim" : "bill", ym: p.ym }))
    .concat((d.events || []).map((e, i) => ({ ...e, src: "manual", idx: i }))).concat(cardSpends(d.id))
    .filter((e) => e.date > d.opening.date && e.date <= end);

  (d.recurring || []).forEach((x) => { for (let m = ymOf(d.opening.date); m <= ymOf(end); m = ymAdd(m, 1)) { const dt = `${m}-${p2(Math.min(x.day, dim(m)))}`; if (dt > d.opening.date && dt <= end && (!x.from || dt >= x.from)) ev.push({ date: dt, type: "draw", amount: x.amount, src: "recurring", name: x.name }); } });
  for (let c = nextClose(d.opening.date, d.closeDay); c <= end; c = nextClose(c, d.closeDay)) ev.push({ date: c, type: "close" });
  ev.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === "close") - (b.type === "close"));
  let P = d.opening.principal, billed = d.opening.billed, aI = 0, aF = 0, last = d.opening.date; const rows = [{ date: d.opening.date, type: "open", P, billed }];
  const rate = d.rate - (d.rebate || 0), feeRate = d.feeRate || 0; const minOf = (P, billed) => r2((d.minOnTotal ? P + billed : P) * d.minPct);
  const stmts = [];
  for (const e of ev) {
    const days = diffDays(last, e.date); const i = rd2(P * rate * days / 365), f = rd2(P * feeRate * days / 365);
    aI = r2(aI + i); aF = r2(aF + f); last = e.date;
    const row = { ...e, days, i, f };
    if (e.type === "close") { billed = r2(billed + aI + aF); const s = { date: e.date, principal: P, interest: aI, fee: aF, billed, min: minOf(P, billed) }; const ck = (d.checks || []).find((c) => c.date === e.date); if (ck) s.check = ck; stmts.push(s); Object.assign(row, s); aI = 0; aF = 0; }
    else if (e.type === "pay") { const toCharge = Math.min(e.amount, billed); billed = r2(billed - toCharge); P = r2(P - (e.amount - toCharge)); row.toCharge = toCharge; row.toP = r2(e.amount - toCharge); }
    else if (e.type === "draw") { P = r2(P + e.amount); }
    row.P = P; row.billed = billed; rows.push(row);
  }
  const days = diffDays(last, end); const accI = r2(aI + rd2(P * rate * days / 365)), accF = r2(aF + rd2(P * feeRate * days / 365));
  const payoff = r2(P + billed + accI + accF);

  let b = P + billed, m = 0; const mr = (rate + feeRate) * 30.42 / 365, rec = recurSum(d);
  while (b > 0.5 && m < 240) { const i = b * mr; if (d.payment <= i + rec) { m = null; break; } b = b + i + rec - d.payment; m++; }
  const lastSt = stmts[stmts.length - 1] || { date: d.opening.date, principal: d.opening.principal, min: d.opening.min ?? minOf(d.opening.principal, d.opening.billed), billed: d.opening.billed };
  const checks = stmts.filter((s) => s.check).map((s) => {
    const c = s.check; const bad = [];
    if (c.principal != null && Math.abs(c.principal - s.principal) > 0.01) bad.push("เงินต้น");
    if (c.interest != null && Math.abs(c.interest - s.interest) > 0.01) bad.push("ดอกเบี้ย");
    if (c.fee != null && Math.abs(c.fee - s.fee) > 0.01) bad.push("ค่าธรรมเนียม");
    if (c.min != null && Math.abs(c.min - s.min) > 0.01) bad.push("ยอดขั้นต่ำ");
    return { date: s.date, ok: !bad.length, bad, c, s };
  });
  return { kind: "easy", balance: r2(P + billed), principal: P, billed, accI, accF, payoff, rows, stmts, lastSt, checks, months: m,
    payoffYm: m == null ? null : ymAdd(currentCycle(), m - 1), monthlyInt: r2(P * (rate + feeRate) * 30.42 / 365), available: r2(d.limit - P - (d.minOnTotal ? billed : 0)) };
}

function cycleOfDate(dt) { let ym = ymOf(dt); if (payday(ym).date > dt) ym = ymAdd(ym, -1); return ym; }

function planItems(d) {
  const out = []; const m0 = ymOf(d.firstDue), day = d.firstDue.slice(8);
  (d.plans || []).forEach((p, pi) => { if(!Number.isInteger(p.noAt)||!Number.isInteger(p.months)||p.months>1200)throw Error("periods"); for (let k = p.noAt; k <= p.months; k++) { const ym = ymAdd(p.startDue ? ymOf(p.startDue) : m0, k - p.noAt); out.push({ plan: pi, no: k, due: `${ym}-${day}`, amount: k === p.months ? p.final : p.per }); } });
  return out;
}
function schedOf(d) {
  if (d.schedule) return d.schedule;
  const by = {}, rec = {}; planItems(d).concat(d.oneOff || []).forEach((x) => { by[x.due] = r2((by[x.due] || 0) + x.amount); });

  const dues = Object.keys(by).sort(), day = d.firstDue ? d.firstDue.slice(8) : "05";
  (d.recurring || []).forEach((r) => { if (!dues.length) return; for (let ym = ymOf(r.fromDue || dues[0]); ym <= ymOf(dues[dues.length - 1]); ym = ymAdd(ym, 1)) { const due = `${ym}-${day}`; by[due] = r2((by[due] || 0) + r.amount); rec[due] = r2((rec[due] || 0) + r.amount); } });
  return Object.keys(by).sort().map((due) => ({ due, amount: by[due], rec: rec[due] || 0 }));
}
function engSched(d, pays) {
  const ps = pays.filter((p) => !d.asOf || (p.date || "") >= d.asOf); const paid = r2(sum(ps, (p) => p.amount));
  const S = schedOf(d); const total = r2(sum(S, (x) => x.amount - (x.rec || 0))); let cum = 0, t = todayStr();
  const sched = S.map((x, i) => { cum = r2(cum + x.amount); const covered = cum <= paid + 0.01; return { ...x, no: i + 1, cycle: cycleOfDate(x.due), paid: covered, late: !covered && x.due < t }; });
  const next = sched.find((x) => !x.paid); const left = sched.filter((x) => !x.paid);
  const recPaid = r2(sum(sched.filter((x) => x.paid), (x) => x.rec || 0));
  return { kind: "inst", sched: true, items: sched, next, total, balance: Math.max(0, r2(total - paid + recPaid)), paid, periods: left.length, arrears: sched.filter((x) => x.late).length || 0, rows: ps,
    payoffYm: left.length ? left[left.length - 1].cycle : null, monthlyInt: 0 };
}
function engInst(d, pays) {
  if (d.schedule || d.plans) return engSched(d, pays);
  const paid = sum(pays, (p) => p.amount); const remaining = Math.max(0, r2(d.remaining - paid));
  const periods = remaining > 0 ? Math.ceil(remaining / d.payment - 1e-9) : 0;
  let arrears = null;
  if (d.arrearsAtStart != null) {
    const cur = currentCycle(); const start = cfg().startCycle; const curPaid = !!cyc(cur).bills?.[billForDebt(d.id)?.id]?.paid;
    const due = ymDiff(start, cur) + 1 - (curPaid ? 0 : 1);
    arrears = Math.max(0, d.arrearsAtStart + due - Math.floor(paid / d.payment + 1e-6));
  }
  return { kind: "inst", balance: remaining, paid, periods, arrears, rows: pays, payoffYm: periods ? ymAdd(currentCycle(), periods - (cyc(currentCycle()).bills?.[billForDebt(d.id)?.id]?.paid ? 0 : 1)) : null, monthlyInt: 0 };
}

function engDebt0(d, beforeYm) {
  const b = billForDebt(d.id); const pays = b ? billPayments(b.id, beforeYm) : [];
  if (d.model === "monthly_interest") return engHouse(d, pays);
  if (d.model === "schedule") return engSam(d, pays);
  if (d.model === "revolving") return engEasy(d, pays, beforeYm ? addDays(payday(beforeYm).date, -1) : null);
  if (d.model === "installment") return engInst(d, pays);
  if (d.model === "statement") { const items = (d.items || []).map((it) => ({ ...it })); return { kind: "statement", balance: d.limit ? null : null, rows: pays, items, monthlyInt: 0, payoffYm: null }; }
  if (d.model === "limit") return { kind: "limit", balance: null, rows: pays, paidSum: sum(pays, (p) => p.amount), monthlyInt: 0 };
  if (d.model === "frozen") { const paid = sum(pays, (p) => p.amount); return { kind: "frozen", balance: Math.max(0, r2(d.amount - paid)), rows: pays, paidSum: paid, monthlyInt: 0 }; }
  return { kind: "other", balance: null, rows: pays };
}


 const cents=v=>Number.isFinite(v)?Math.round(v*100):null
 const cur=currentCycle()
 const rows=(get('debts').items||[]).map(raw=>{
  const d={...raw,...cfg().debtPatch?.[raw.id]},ref=String(raw.id),title=String(d.name||d.lender||'สัญญาเดิม')
  try{
   steps=0
   const e=engDebt0(d),b=billForDebt(ref),entry=cyc(cur).bills?.[b?.id]
   const paid=entry?.paid&&(!entry.date||entry.date<=now)
   const cycle=paid?ymAdd(cur,1):cur
   const payDate=payday(cycle).date
   let due=e.next?.due,amount=e.next?.amount??d.payment,balance=e.payoff??e.balance
   let estimated=!due,remark='',base=d.principal??d.remaining
   if(e.kind==='easy'){
    amount=Math.max(d.payment||0,e.lastSt.min||0)
    if(d.dueDay){due=day(ymAdd(ymOf(e.lastSt.date),1),d.dueDay);if(paid&&due<payDate)due=day(ymAdd(ymOf(due),1),d.dueDay)}
    remark='รวมดอกและค่าธรรมเนียมสะสม'+(e.checks.some(x=>!x.ok)?' · ตรวจใบแจ้งอีกครั้ง':'')
    base=null
   }
   if(e.kind==='statement'){
    const last=[...(d.stmts||[]),d.stmt].filter(x=>x?.due&&(!x.date||x.date<=now)).sort((a,b)=>b.due.localeCompare(a.due))[0]
    const settled=last&&e.rows.some(x=>x.date>=(last.date||last.due))
    balance=settled?null:last?.amount
    due=settled?null:last?.due;amount=balance;estimated=false
    remark=settled?'มีการชำระหลังใบแจ้งล่าสุด รอใบแจ้งใหม่':'เฉพาะยอดใบแจ้งล่าสุด'
   }else if(e.kind!=='frozen'&&balance>0){
    if(!due)due=payDate
    if(!paid&&entry?.amount!=null&&entry.amount!=='')amount=num(entry.amount)
    if(e.kind==='inst'&&!e.sched)amount=Math.min(balance,amount)
   }
   if(e.kind==='house'&&e.months>600)remark='เกิน 50 ปีตามสมมติฐานเดิม · ตรวจค่างวดและดอกเบี้ย'
   if(e.kind==='frozen')remark='หยุดดอก · ไม่มีตารางชำระ'
   if(e.kind==='inst'&&e.sched)base=e.total
   const progress=base>0&&balance!=null?Math.min(100,Math.max(0,100*(1-balance/base))):null
   return {ref,title,model:d.model,n:cents(balance),pay:balance===0?0:cents(amount),due,estimated,remark,
    interest:cents(e.monthlyInt),periods:e.periods??e.months??e.proj?.length,progress,rate:(d.rate||0)-(d.rebate||0)+(d.feeRate||0),
    arrears:cents(sum(Object.values(d.arrears||{}),v=>Number.isFinite(v)?v:0)),asOf:d.asOf}
  }catch{return {ref,title,n:null,remark:'ข้อมูลสัญญาไม่ครบ'}}
 })
 const cycle=period||cur,start=payday(cycle).date,next=payday(ymAdd(cycle,1)).date
 const bills=billsDef().filter(b=>b.active!==false).sort((a,b)=>a.order-b.order).map(b=>{
  const entry=cyc(cycle).bills?.[b.id],debt=rows.find(x=>x.ref===b.debtId)
  const past=Object.keys(st.cycles).sort().filter(k=>k<cycle).map(k=>cyc(k).bills?.[b.id]).filter(x=>x?.paid&&num(x.amount)!=null).slice(-3)
  const est=b.kind==='variable'||debt?.model==='statement'
  const average=past.length&&est?sum(past,x=>num(x.amount))/past.length:null
  const fixed=num(entry?.amount)
  const gross=fixed!=null?cents(fixed):debt?.pay??cents(average??num(b.amount))
  const fraction=['reserve','other','tenant'].includes(b.split?.payer)?b.split.myPct:1
  const cash=b.viaCard?0:gross==null?null:entry?.fromBook?gross:Math.round(gross*fraction)
  return {id:b.id,title:String(b.name),cat:b.cat,ref:b.debtId,card:!!b.viaCard,split:b.split?.myPct,gross,cash,
   estimated:fixed==null&&(est||!!debt),paid:!!entry?.paid,date:entry?.date,due:debt?.due>=start&&debt.due<next?debt.due:null}
 })
 return {rows,payday:payday(ymAdd(cur,1)).date,bills,cycle,start,next,current:cur,minimum:cfg().startCycle||cur}

}

export function simulatePayoff(items,extra,highest,trace){
 const loans=items.filter(x=>x.n>0&&x.pay>0).map(x=>({...x}))
 if(!loans.length)return null
 const budget=sum(loans,x=>x.pay)+extra
 let interest=0,first
 for(let months=1;months<=600;months++){
  let left=budget
  for(const x of loans){
   const cost=Math.round(x.n*x.rate/12)
   interest+=cost;x.n+=cost
   const pay=Math.min(x.pay,x.n);x.n-=pay;left-=pay
  }
  loans.sort((a,b)=>(highest?b.rate-a.rate:0)||a.n-b.n)
  for(const x of loans){
   if(x.n&&left>0)first??=x.title
   const pay=Math.min(x.n,left);x.n-=pay;left-=pay
  }
  if(trace&&months<=12)trace.push({debt:sum(loans,x=>x.n),payment:budget-left,interest})
  if(loans.every(x=>!x.n))return {months,interest,first}
 }
 return null
}

export function overlayBills(source,d){
 const docs={...source}
 for(const mark of d.checks||[]){
  const path='cycles/'+mark.cycle,old=docs[path]?.data||{}
  if(old.bills?.[mark.bill]?.paid)continue
  docs[path]={data:{...old,bills:{...old.bills,[mark.bill]:{paid:true,fromBook:true,date:mark.date,amount:mark.amount/100}}}}
 }
 return docs
}
export function markBill(d,book,b,f,txid,now=today()){
 check(b&&!b.paid&&!(d.checks||[]).some(x=>x.bill===b.id&&x.cycle===book.cycle),'บิลนี้จ่ายแล้ว')
 check(validDate(f.date)&&f.date<=now&&f.date>=book.start&&f.date<book.next,'เลือกวันที่ในรอบและไม่เกินวันนี้')
 const amount=Math.round(Number(f.amount)*100)
 check(Number.isSafeInteger(amount)&&amount>=0,'ตรวจยอดชำระ')
 const mark={bill:b.id,cycle:book.cycle,date:f.date,amount}
 if(f.acct==='tracked'){
  check(b.card||!b.ref,'หนี้ต้องมีรายการชำระ')
 }else if(f.acct.startsWith('reuse:')){
  const t=d.tx.find(t=>t.id===f.acct.slice(6))
  check(t&&!t.history&&t.kind==='out'&&!b.ref&&t.date===f.date&&t.n===amount&&!(d.checks||[]).some(x=>x.tx===t.id),'วันที่หรือยอดไม่ตรงกับรายการเดิม')
  mark.tx=t.id
 }else{
  const loan=b.ref&&d.debts.find(x=>x.sourceDebt===b.ref)
  const card=b.ref&&d.accounts.find(x=>x.sourceDebt===b.ref&&x.type==='บัตรเครดิต')
  check(amount>0&&d.accounts.some(a=>a.id===f.acct)&&!b.card,'ตรวจบัญชีและยอดชำระ')
  const t={id:txid,date:f.date,title:b.title,from:f.acct,n:amount,kind:loan?'pay':card?'move':'out',category:'บ้านและบิล'}
  if(loan)t.loan=loan.id
  if(card)t.to=card.id
  if(b.ref&&!loan&&!card)t.sourcePayment=b.ref
  check(!d.tx.some(x=>!x.history&&x.date===t.date&&x.from===t.from&&x.n===amount&&(x.title===t.title||(loan&&x.loan===loan.id)||(card&&x.to===card.id))),'มีรายการนี้แล้ว ตรวจประวัติก่อน')
  mark.tx=t.id;mark.created=true
  d.tx.push(t)
 }
 d.checks||=[];d.checks.push(mark)
 validate(d)
}
export function undoBill(d,cycle,bill){
 const mark=d.checks?.find(x=>x.cycle===cycle&&x.bill===bill)
 check(mark,'แก้ไขได้เฉพาะบิลที่ติ๊กในสมุดนี้')
 if(mark.created)d.tx=d.tx.filter(x=>x.id!==mark.tx)
 d.checks=d.checks.filter(x=>x!==mark)
 validate(d)
}

// A missing month remains a gap, not an observed zero.
export function history12(d,end){
 const months=Array.from({length:12},(_,i)=>({m:shift(end,i-11),income:0,out:0,paid:0,net:0,count:0}))
 const byMonth=new Map(months.map(x=>[x.m,x]))
 for(const t of d.tx){
  const x=byMonth.get(t.date.slice(0,7))
  if(!x||!['in','out','pay'].includes(t.kind))continue
  x.count++
  if(t.kind==='in')x.income+=t.n
  else if(t.kind==='pay'||t.sourcePayment)x.paid+=t.n
  else x.out+=t.n
  x.net=x.income-x.out-x.paid
 }
 return months
}

// Twelve full payday cycles with fixed recurring amounts. Cash excludes earmarked savings.
export function outlook12(d,p,bills,highest=true){
 const v=d.plan||{},rules=d.rules.filter(r=>r.enabled)
 const income=(v.salary||sum(rules.filter(r=>r.kind==='in'),r=>r.n))+(v.extraIncome||0)
 const cost=(v.spending||0)+sum(rules.filter(r=>r.kind==='out'),r=>r.n)+
  sum(bills.filter(b=>!b.ref&&!b.card&&!rules.some(r=>r.kind==='out'&&r.title===b.title)),b=>b.cash||0)
 const items=[...p.rows,...p.own].map(x=>({...x,n:x.n==null?null:Math.max(0,x.n-(x.due&&x.due<p.payday?Math.max(0,(x.left??x.pay??0)-(x.interest??Math.round(x.n*x.rate/12))):0))})).filter(x=>x.n>0&&x.pay>0)
 const trace=[]
 simulatePayoff(items,v.boost||0,highest,trace)
 const initial=sum(items,x=>x.n)
 let free=p.cash-p.before-p.buffer
 const periods=Array.from({length:12},(_,i)=>{
  const paid=(trace[i]?.payment||0)+(v.otherPay||0)
  const net=income-cost-paid-(v.saving||0)
  free+=net
  return {m:shift(p.payday.slice(0,7),i),income,cost,paid,saving:v.saving||0,net,free,debt:trace[i]?.debt||0}
 })
 return {periods,initial,count:items.length,income,cost,items}
}

// Decisions are derived locally. No mutation, payment or network calls.
export function reviewCash(p,projection,{floor=0,daily=0,price=0,down=0,fee=0,count=0,firstNow=false}={}){
 check([floor,daily,price,down,fee,count].every(x=>Number.isSafeInteger(x)&&x>=0)&&count<=120&&(!count||down<=price),'ตรวจราคา เงินดาวน์ และจำนวนงวด')
 const total=price+fee,principal=count?total-down:0
 const part=count?Math.floor(principal/count):0,remainder=count?principal%count:0
 const installment=i=>i>=count?0:part+(i<remainder?1:0)
 const offset=count&&firstNow?1:0
 const upfront=count?down+(offset?installment(0):0):total
 const reserved=floor+daily*p.days,available=p.cash-p.before-p.buffer-reserved
 const left=available-upfront
 let committed=upfront
 const rows=projection.periods.map((x,i)=>{
  const pay=installment(i+offset)
  committed+=pay
  return {m:x.m,pay,left:x.free-reserved-committed,margin:x.net-pay}
 })
 return {total,upfront,available,left,rows,low:Math.min(left,...rows.map(x=>x.left)),
  first:rows.find(x=>x.left<0),short:rows.find(x=>x.margin<0),
  payment:installment(0),beyond:total-committed}
}
export function payoffOptions(projection,extra){
 const eligible=projection.items.filter(x=>x.rate>=0&&Number.isFinite(x.rate))
 const base=simulatePayoff(eligible,0,true)
 return [true,false].map(high=>{
  const result=simulatePayoff(eligible,extra,high)
  const first=eligible.filter(x=>x.n+Math.round(x.n*x.rate/12)>x.pay)
   .sort((a,b)=>(high?b.rate-a.rate:0)||(a.n+Math.round(a.n*a.rate/12)-a.pay)-(b.n+Math.round(b.n*b.rate/12)-b.pay))[0]
  return {high,first:first?.title,months:result?.months,interest:result?.interest,
   saved:base&&result?base.interest-result.interest:null}
 })
}
