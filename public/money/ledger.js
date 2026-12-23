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
export function validate(d){
 check(d?.v===1&&['accounts','debts','rules','tx'].every(k=>Array.isArray(d[k])),'ไม่ใช่สมุดบัญชีรุ่นที่รองรับ')
 for(const list of [d.accounts,d.debts,d.rules,d.tx])check(list.every(x=>/^[\w-]+$/.test(x.id))&&new Set(list.map(x=>x.id)).size===list.length,'พบรายการซ้ำหรือรหัสผิดรูปแบบ')
 for(const a of d.accounts)check(Number.isSafeInteger(a.open))
 for(const x of [...d.rules,...d.tx])check(Number.isSafeInteger(x.n)&&x.n>0&&(!x.from||x.from!==x.to)&&[x.from,x.to].every(k=>!k||d.accounts.some(a=>a.id===k)),'ตรวจจำนวนเงินและบัญชีอีกครั้ง')
 for(const l of d.debts)accrue(d,l)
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

