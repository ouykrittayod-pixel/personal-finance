import {today,day,shift,sum,fresh,check,balance,accrue,repeat,validate,position,forecast,id,b64,un64,salt,derive,seal,decrypt,credentials,read,transmit,disk,reconcile,portfolioAt,simulatePayoff,overlayBills,markBill,undoBill,history12,outlook12,reviewCash,payoffOptions} from './ledger.js'
import {download,excel,printTables} from './reports.js'
const $=s=>document.querySelector(s),pop=$('dialog'),main=$('main'),fmt=(n)=> (n<0?'−':'')+'฿'+(Math.abs(n)/100).toLocaleString('en-US',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2})
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const ym=()=>today().slice(0,7),thai=(d,month=false)=>new Date(month?d+'-01':d).toLocaleDateString('th-TH',{timeZone:'UTC',day:month?undefined:'numeric',month:month?'long':'short',year:'numeric'})
const cats=['อาหาร','เดินทาง','บ้านและบิล','สุขภาพ','ช้อปปิ้ง','พักผ่อน','อื่น ๆ'],kinds={in:'รายรับ',out:'รายจ่าย',move:'โอนเงิน',pay:'ชำระหนี้',legacy:'รายการเดิม',rule:'รายการประจำ'}
const nav={home:'ภาพรวม',list:'รายการ',bills:'บิล',bank:'บัญชี',debt:'หนี้สิน',chart:'วิเคราะห์',cloud:'ซิงก์'}
const paths={more20:'M4 12h2m5 0h2m5 0h2',bills:'M5 4h14v17l-3-2-4 2-4-2-3 2z M8 11l3 3 5-6',
 home:'M3 11 12 3l9 8v9H15v-6H9v6H3Z',list:'M5 3h14v18l-4-2-3 2-3-2-4 2z M9 8h6M9 13h5',
 bank:'M2 9 12 3l10 6H2M5 12v6M12 12v6M19 12v6M2 21h20',debt:'M3 5h18v14H3z M3 10h18M6 15h4',
 chart:'M11 3a9 9 0 1 0 10 10H11z M15 2v7h7a9 9 0 0 0-7-7Z',cloud:'M7 18H6a4.5 4.5 0 1 1 0-9A7 7 0 0 1 19 10a4 4 0 0 1-1 8h-1M12 21V11m-4 4 4-4 4 4',
 in:'M19 5 5 19M5 7v12h12',out:'M5 19 19 5M7 5h12v12',move:'M3 8h17l-4-4M21 16H4l4 4',rule:'M20 9a8 8 0 0 0-14-3L3 9m0-5v5h5M4 15a8 8 0 0 0 14 3l3-3m0 5v-5h-5',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',settings:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',
 plus:'M12 4v16M4 12h16',close:'M6 6l12 12M18 6 6 18',eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',pay:'M4 12l5 5L20 6',next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',save:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5'}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]||paths.list}"/></svg>`
const btn=(text,act,cls='soft',ic='')=>`<button type="button" data-act="${esc(act)}" class="${cls}">${ic?icon(ic):''}<span>${esc(text)}</span></button>`
const head=(name,action='')=>`<div class="between"><h2>${esc(name)}</h2>${action}</div>`
const card=(name,content,action='')=>`<section class="panel">${head(name,action)}${content}</section>`
const row=(name,value,sub='',act='',badge='',tone='')=>`<${act?'button':'div'} class="row ${tone}" ${act?'type="button" data-act="'+esc(act)+'"':''}>${badge}<span class="grow">${esc(name)}<small>${esc(sub)}</small></span><b>${esc(value)}</b></${act?'button':'div'}>`
const input=(key,label,type='text',value='',attrs='required maxlength="90"')=>`<label>${esc(label)}<input type="${type}" name="${key}" value="${esc(value)}" ${attrs}></label>`
const money=(key,label='จำนวนเงิน (บาท)',v='',min=0.01)=>input(key,label,'number',v,`required min="${min}" max="999999999" step="0.01" inputmode="decimal"`)
const select=(key,title,options,val)=>`<label>${title}<select name="${key}" required>${options.map(([k,t])=>`<option value="${esc(k)}" ${k===val?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`
const tick=(key,title,on=false)=>`<label class="tick"><input type="checkbox" name="${key}" ${on?'checked':''}>${title}</label>`
const pass=(create=false)=>input('pass','รหัสผ่านสมุดบัญชี','password','','required minlength="10" autocomplete="'+(create?'new':'current')+'-password"')+(create?input('again','ยืนยันรหัสผ่าน','password','','required minlength="10" autocomplete="new-password"'):'')+btn('แสดง / ซ่อนรหัสผ่าน','show','link','eye')
const fileField=input('proof','หลักฐาน · JPG, PNG, WebP หรือ PDF สูงสุด 2 MB','file','','accept="image/png,image/jpeg,image/webp,application/pdf"')
const cents=v=>Math.round(+v*100)
const legacy='<a class="link" href="legacy.html">เปิดแอปเดิมเพื่อคัดลอกลิงก์เชื่อมเครื่อง ↗</a>'
const entryView=()=>{const v=new URLSearchParams(location.search).get('view');return v==='sync'?'cloud':v==='bills'?'bills':'home'}
let d=null,stored,key,conn=null,view=entryView(),m=ym(),filter='all',busy=false,hidden=false,noticeTimer,alarm,lastUse=Date.now(),installEvent,offline=false
let pref={}
try{pref=JSON.parse(localStorage.getItem('money45')||'{}')||{}}catch{}
const hue=[164,198,266,339,18,230],scheme=matchMedia('(prefers-color-scheme: dark)')
function theme(){
 document.documentElement.style.setProperty('--h',hue[pref.color]||164)
 document.documentElement.classList.toggle('dark',pref.mode==='dark'||(!pref.mode&&scheme.matches))
 document.documentElement.classList.toggle('large',!!pref.large)
}
scheme.onchange=theme
function toast(s){$('#notice').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',5200)}
function resetTimer(){lastUse=Date.now();clearTimeout(alarm);alarm=setTimeout(()=>location.reload(),300000)}
function form(body,label){return '<form>'+body+'<p class="error" role="alert"></p>'+(label?'<button class="solid full" type="submit">'+label+'</button>':'')+'</form>'}
function modal(title,body,submit,label='บันทึก'){
 pop.innerHTML=head(title,btn('ปิด','close','icon','close'))+form(body,submit?label:'')
 if(!pop.open)pop.showModal()
 pop.scrollTop=0
 $('dialog form').onsubmit=e=>{e.preventDefault();if(submit&&!busy){const values=Object.fromEntries(new FormData(e.target));run(async()=>{await submit(values);pop.close();render()})}}
}
async function run(job){
 if(busy)return
 busy=true;document.body.setAttribute('aria-busy','true')
 const submit=$('dialog[open] [type=submit]')||$('main [type=submit]')
 if(submit)submit.disabled=true
 try{await job()}catch(e){
  const el=$('dialog[open] .error')||$('main .error')
  const message=e instanceof SyntaxError?'ข้อมูลไม่ครบหรือรูปแบบไม่ถูกต้อง':e.message
  if(el)el.textContent=message;else toast(message)
 }finally{busy=false;document.body.removeAttribute('aria-busy');if(submit)submit.disabled=false}
}
async function accept(packet,data,base,connection=conn,K=key){
 validate(data)
 const auth=connection?await seal(connection,K,packet.salt):null
 const next={stamp:id(),packet,auth,base}
 await disk(next,stored?.stamp||null)
 if(connection!==conn){calendarMode=false;billFilter="all";sourceBook=null;comparison=null;sourceDocs=null;billPeriod="";lastSync=""}
 stored=next;d=data;conn=connection;key=K
 if(conn&&sourceDocs)readSource(sourceDocs)
}
async function change(fn){
 const draft=structuredClone(d)
 await fn(draft);validate(draft)
 await accept(await seal(draft,key,stored.packet.salt),draft,stored.base)
 toast(conn?'เก็บในเครื่องแล้ว · รอซิงก์':'บันทึกแล้ว')
 if(conn)setTimeout(refresh,100)
}
const dirty=()=>stored.packet._w!==stored.base
async function sync(){
 syncIssue=true
 if(dirty()){
  await transmit(conn,stored.packet,stored.base)
  await accept(stored.packet,d,stored.packet._w)
  if(!sourceBook){const copy=await read(conn);if(copy.packet?._w===stored.base)readSource(copy.docs)}
 }else{
  const {packet,docs}=await read(conn)
  check(packet,'ไม่พบสมุดบนชีต ข้อมูลในเครื่องยังอยู่')
  if(packet._w!==stored.base)await accept(packet,await decrypt(packet,key),packet._w)
  readSource(docs)
 }
 lastSync=new Date().toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'})
 syncIssue=false
}
async function refresh(){
 if(!d||busy||pop.open||document.hidden)return
 await run(async()=>{
  let issue
  if(conn&&navigator.onLine)try{await sync()}catch(e){issue=e}
  const copy=structuredClone(d)
  if(repeat(copy))await change(x=>Object.assign(x,copy))
  render();if(issue)toast(issue.message)
 })
}
function importOld(draft,docs){
 check(!draft.imported&&![draft.accounts,draft.tx,draft.debts,draft.rules].some(x=>x.length),'นำเข้าได้เฉพาะสมุดว่างเท่านั้น')
 for(const x of docs['fin/accounts']?.data?.items||[])draft.accounts.push({id:id(),title:String(x.name),type:'ธนาคาร',open:cents(x.amount)})
 for(const [path,entry] of Object.entries(docs)){
  if(!path.startsWith('cycles/'))continue
  for(const [group,kind] of Object.entries({spend:'out',extra:'in',transfers:'move',loans:'legacy',moves:'legacy'})){
   for(const x of entry.data[group]||[]){
    if(!/^\d{4}-\d\d-\d\d$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||!(cents(x.amount)>0))continue
    draft.tx.push({id:id(),title:String(x.name||x.note||x.what||x.cat||kind),srcCategory:String(x.cat||''),history:true,ref:String(x.acct||x.from||''),kind,date:x.date,n:cents(x.amount)})
   }
  }
 }
 check(draft.tx.length||draft.accounts.length,'ไม่มีรายการเดิมที่รองรับ');draft.imported=true
}
function connect(pull=false){
 const link=input('link','ลิงก์เชื่อมเครื่องจากแอปเดิม','password','','required autocomplete="off"')
 modal(pull?'ตรวจเวอร์ชันบนชีต':'เปิดสมุดจาก Google Sheets',(pull?'':legacy+link)+pass()+
 (d&&!pull?tick('create','อนุญาตให้สร้างบนชีตเฉพาะเมื่อยังไม่มีสมุด')+tick('old','นำเข้ายอดและประวัติเดิมเมื่อสร้างครั้งแรก')+'<small>ไม่รวมไฟล์และสัญญาเดิม ประวัติที่นำเข้าไม่หักยอดซ้ำ</small>':'')+
 '<p>ใช้รหัสที่ตั้งบนเครื่องแรก ลิงก์เชื่อมเครื่องเป็นข้อมูลส่วนตัว การอ่านอาจประมวลผลรายการรอเข้าในชีตเดิม</p>',async f=>{
  const c=pull?conn:credentials(f.link),{packet,docs}=await read(c)
  if(packet){
   const K=await derive(f.pass,packet.salt),data=validate(await decrypt(packet,K))
   if(stored&&stored.packet._w!==packet._w)check(confirm('ใช้ข้อมูลบนชีต '+data.tx.length+' รายการ แทน '+d.tx.length+' รายการในเครื่องนี้? หากมีงานค้างให้ยกเลิกและสำรองก่อน'),'ยังไม่ได้แทนที่')
   await accept(packet,data,packet._w,c,K)
   readSource(docs)
  }else{
   check(d&&f.create&&!pull,'ไม่พบสมุดเข้ารหัสบนชีต ไม่มีการเปลี่ยนข้อมูล')
   const K=await derive(f.pass,stored.packet.salt),draft=await decrypt(stored.packet,K)
   if(f.old)importOld(draft,docs)
   check(confirm('สร้างสมุดใหม่จาก '+draft.accounts.length+' บัญชี '+draft.tx.length+' รายการ?'),'ยกเลิกแล้ว')
   const p=f.old?await seal(draft,K,stored.packet.salt):stored.packet
   await accept(p,draft,null,c,K)
  }
  view=entryView();resetTimer();setTimeout(refresh,150)
 },'ตรวจและเชื่อมสมุด')
}
function restore(){
 modal('กู้คืนสมุดเข้ารหัส',input('backup','ไฟล์ JSON','file','','required accept=".json"')+pass()+'<p>กู้คืนเฉพาะเครื่องนี้และหยุดซิงก์ชั่วคราว</p>',async f=>{
  check(f.backup.size<17000000)
  const p=JSON.parse(await f.backup.text()),K=await derive(f.pass,p.salt),data=validate(await decrypt(p,K))
  check(!stored||confirm('แทนที่ข้อมูลเครื่องนี้ด้วย '+data.tx.length+' รายการ?'),'ยกเลิกแล้ว')
  await accept(p,data,null,null,K);view=entryView();resetTimer()
 },'เปิดไฟล์')
}
function gate(create=false){
 const title=stored?'ปลดล็อกสมุดบัญชี':create?'สร้างสมุดใหม่':'เปิดสมุดของคุณ'
 const body=stored||create?form(pass(create)+(stored?'<button type="button" class="soft full" id="keyboardMode"></button>':''),create?'สร้างสมุดเข้ารหัส':'ปลดล็อก')+(create?'<small>อย่างน้อย 10 ตัวอักษร หากลืมจะกู้คืนไม่ได้</small>'+btn('ย้อนกลับ','gate','link'):''):btn('เชื่อมสมุดเดิมจากชีต','connect','solid full','cloud')+btn('เริ่มสมุดว่าง','create','soft full','plus')
 main.innerHTML=`<section class="welcome"><div class="poster">${landscape()}<img src="wallet.png" alt=""><h1>เงินของฉัน</h1><p>รายรับ รายจ่าย และแผนปลดหนี้<br>ในสมุดบัญชีส่วนตัวของคุณ</p></div><div class="entry">${entryView()==='cloud'?'<p class="entry-hint">ซิงก์ · ตรวจข้อมูลเดิมและสัญญาหนี้</p>':''}<h2>${title}</h2><p>${stored?'ข้อมูลถูกเข้ารหัสในเบราว์เซอร์นี้':create?'ใช้เฉพาะเมื่อยังไม่มีสมุด':'เคยใช้บนเครื่องอื่นหรือ ChatGPT Sites เลือกเชื่อมสมุดเดิมเพื่อดึงข้อมูลจากชีต'}</p>${body}${btn('เปิดไฟล์สำรอง','restore','link','save')}<hr>${legacy}</div></section>`
 if(stored){
  const field=main.querySelector('[name=pass]'),toggle=main.querySelector('#keyboardMode')
  let numeric=true
  try{numeric=localStorage.getItem('moneyUnlockKeyboard')!=='text'}catch{}
  function applyMode(){
   field.inputMode=numeric?'numeric':'text'
   if(numeric)field.pattern='[0-9]*'
   else field.removeAttribute('pattern')
   field.placeholder=numeric?'รหัสเดิมที่เป็นตัวเลข 0–9':'รหัสผ่านเดิม'
   toggle.textContent=numeric?'ใช้รหัสที่มีตัวอักษร':'ใช้แป้นตัวเลข'
  }
  applyMode()
  toggle.onclick=()=>{
   field.blur()
   numeric=!numeric
   field.value=''
   field.type='password'
   applyMode()
   field.focus()
  }
  field.oninput=()=>{
   if(numeric&&/[^0-9]/.test(field.value)){
    field.value=''
    main.querySelector('.error').textContent='กรอกเฉพาะ 0–9 หรือเลือกใช้รหัสที่มีตัวอักษร'
   }else main.querySelector('.error').textContent=''
  }
 }
 if($('main form'))$('main form').onsubmit=e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(e.target))
  run(async()=>{
   if(stored){
    const K=await derive(f.pass,stored.packet.salt),data=validate(await decrypt(stored.packet,K))
    conn=stored.auth?await decrypt(stored.auth,K):null;d=data;key=K
    try{localStorage.setItem('moneyUnlockKeyboard',e.target.elements.pass.inputMode)}catch{}
   }else{
    check(f.pass===f.again&&!f.pass.includes('#connect='),'ตรวจรหัสทั้งสองช่องอีกครั้ง')
    const s=salt(),K=await derive(f.pass,s),data=fresh()
    await accept(await seal(data,K,s),data,null,null,K)
   }
   resetTimer();render();setTimeout(refresh,150)
  })
 }
}

function category(t){
 if(cats.includes(t.category))return t.category
 const s=t.title+' '+(t.srcCategory||'')
 const i=[/อาหาร|ข้าว|กาแฟ|กิน|เครื่องดื่ม/,/เดินทาง|รถ|น้ำมัน|ทางด่วน/,/บ้าน|ค่าไฟ|ค่าน้ำ|เช่า|เน็ต/,/หมอ|สุขภาพ|โรงพยาบาล/,/ช้อป|เสื้อผ้า|ซื้อของ/,/เที่ยว|กีฬา|แบดมินตัน|หนัง/].findIndex(rx=>rx.test(s))
 return cats[i]||cats[6]
}
const accountName=k=>d.accounts.find(x=>x.id===k)?.title||''
const typeOf=t=>t.sourcePayment?'pay':t.kind
const monthly=(period,k)=>sum(d.tx.filter(x=>x.date.startsWith(period)&&typeOf(x)===k),t=>t.n)
const monthList=()=>d.tx.filter(x=>x.date.startsWith(m)).reverse().sort((a,b)=>b.date.localeCompare(a.date))
const marker=k=>'<i class="mark '+k+'">'+icon(k)+'</i>'
function records(items){
 return items.map(t=>row(t.title,(t.kind==='in'?'+':t.kind==='out'||t.kind==='pay'?'−':'')+fmt(t.n),[thai(t.date),typeOf(t)==='out'?category(t):kinds[typeOf(t)],t.file?'มีไฟล์':'',t.auto?'ประจำ':'',t.history?'เดิม':''].filter(Boolean).join(' · '),'txn:'+t.id,marker(kinds[t.kind]?t.kind:'list'),t.kind==='in'?'positive':'')).join('')||'<p class="empty">ยังไม่มีรายการในช่วงนี้</p>'
}
function institution(a){
 const tags=[[/kbank|กสิกร/i,'K','#16854a'],[/scb|ไทยพาณิชย์/i,'S','#6c4094'],[/krungthai|ktb|กรุงไทย/i,'KT','#047eb8'],[/true.?money/i,'T','#c05212'],[/ttb/i,'tt','#165db0'],[/bbl|กรุงเทพ/i,'B','#234ba1'],[/กรุงศรี|bay/i,'K','#a17500'],[/ธอส|ghb/i,'G','#bd5814']]
 const tag=tags.find(x=>x[0].test(a.title))
 return tag?`<i class="mark monogram" style="background:${tag[2]}">${tag[1]}</i>`:marker(a.type==='บัตรเครดิต'?'debt':'bank')
}
function bankReview(a){
 const rows=d.tx.filter(t=>!t.history&&(t.from===a.id||t.to===a.id)).reverse().sort((x,y)=>y.date.localeCompare(x.date))
 const old=oldData('accounts').items?.filter(x=>x.name===a.title)
 const n=balance(d,a.id)
 modal(a.title,row('ยอดตั้งต้น',fmt(a.open))+row('เงินเข้า',fmt(sum(rows.filter(t=>t.to===a.id),t=>t.n)))+row('เงินออก',fmt(-sum(rows.filter(t=>t.from===a.id),t=>t.n)))+row('คงเหลือในสมุด',fmt(n))+
 (old?.length===1&&Number.isFinite(old[0].amount)?row('Legacy',fmt(cents(old[0].amount)),'ส่วนต่างสมุด − Legacy '+fmt(n-cents(old[0].amount))):'')+
 '<p>แตะเงินออกเพื่อแก้บัญชีต้นทาง ตรวจเงินเข้าและรายการซ้ำก่อนแก้ ประวัติที่นำเข้าอย่างเดียวไม่มีผลต่อยอด</p>'+
 rows.map(t=>row(t.title,fmt(t.from===a.id?-t.n:t.n),thai(t.date)+(t.from===a.id?' · ตรวจต้นทาง':''),t.from===a.id?'origin:'+t.id:'')).join(''))
}
function originReview(t){
 check(t&&!t.history&&t.from)
 const m=d.checks?.find(x=>x.tx===t.id)
 const hits=Object.entries(sourceDocs||{}).filter(([k])=>k.startsWith('cycles/')).flatMap(([k,v])=>Object.entries(v.data?.bills||{}).filter(([b,x])=>x?.paid&&x.acct&&x.date===t.date&&Math.round(x.amount*100)===t.n&&(!m||(k==='cycles/'+m.cycle&&m.bill===b))).map(([,x])=>x.acct))
 const targets=d.accounts.filter(a=>a.id!==t.from&&a.id!==t.to&&a.type!=='บัตรเครดิต')
 const before=JSON.stringify(d)
 modal('ตรวจบัญชีต้นทาง',row(t.title,fmt(t.n),thai(t.date))+
 row('คืนยอดให้ '+accountName(t.from),fmt(balance(d,t.from)+t.n),'ยอดหลังแก้')+
 (hits.length===1?row('บิล Legacy วันและยอดเดียวกัน','',hits[0]):'')+
 '<p>เลือกบัญชีตามสลิป ยอดด้านล่างคือยอดหลังหักแล้ว การแก้จะคงบิลและหลักฐานเดิม</p>'+
 select('source','บัญชีที่จ่ายจริง',[['','เลือกบัญชี'],...targets.map(a=>[a.id,a.title+' · '+fmt(balance(d,a.id)-t.n)])]),async f=>{
 check(before===JSON.stringify(d)&&targets.some(a=>a.id===f.source),'ข้อมูลเปลี่ยน กรุณาตรวจใหม่')
 check(!d.tx.some(x=>!x.history&&x.from===f.source&&x.date===t.date&&x.n===t.n&&x.title===t.title),'พบรายการซ้ำในบัญชีปลายทาง')
 await change(copy=>{copy.tx.find(x=>x.id===t.id).from=f.source})
 },'แก้บัญชีต้นทาง')
}
function accounts(short=false){
 const items=short?d.accounts.slice(0,4):d.accounts
 return (short?'':snapshotPanel(d.snapshots?.at(-1),'bank'))+card('บัญชีของฉัน','<div class="wallet20">'+items.map(a=>{
 const credit=a.type==='บัตรเครดิต',n=balance(d,a.id)
 return row(a.title,hidden?'••••':fmt(credit?Math.abs(n):n),credit?(n>0?'บัตรเครดิต · จ่ายเกิน':'บัตรเครดิต · ยอดหนี้'):a.type+' · '+(a.id===dailyAccount()?.id?'กินใช้':a.purpose||'ทั่วไป'),'account:'+a.id,institution(a),credit?'credit20':'')+(!credit&&!hidden&&(!short||n<0)?btn(n<0?'ยอดติดลบ · ตรวจเงินเข้าออก':'ตรวจเงินเข้าออก','bankreview:'+a.id,n<0?'soft full red':'link full'):'')
 }).join('')+'</div>'+(d.accounts.length>items.length?btn('ดูทั้งหมด '+d.accounts.length+' บัญชี','bank','link'):'')+(!items.length?'<p>เพิ่มบัญชีแรกเพื่อเริ่มบันทึกรายการ</p>':''),btn('เพิ่ม','account','link','plus'))
}
function actions(){
 return '<div class="actions">'+['in','out','move','rule'].map(k=>btn(k==='rule'?'ประจำ':kinds[k],k,'quick '+k,k)).join('')+'</div>'
}
function stats(){
 const a=monthly(m,'in'),b=monthly(m,'out'),c=monthly(m,'pay')
 return card('สรุป'+thai(m,true),`<div class="stats">${[['รับ',a,'in'],['จ่าย',b,'out'],['ชำระหนี้',c,'pay']].map(([t,v,k])=>`<button data-act="filter:${k}"><small>${icon(k)}${t}</small><b>${fmt(v)}</b></button>`).join('')}</div><div class="between divider"><small>สุทธิ · ไม่รวมโอน</small><strong>${fmt(a-b-c)}</strong></div>`)
}
const columns=(l,r)=>'<div class="columns"><div class="stack">'+l+'</div><div class="stack">'+r+'</div></div>'
let syncIssue=false,comparison
const status=()=>!conn?'เก็บในเครื่อง':dirty()?'รอซิงก์':syncIssue?'ตรวจซิงก์อีกครั้ง':navigator.onLine?(lastSync?'ซิงก์แล้ว '+lastSync:'รอตรวจชีต'):'ออฟไลน์'
let billPeriod='',sourceDocs,lastSync=''
let calendarMode=false,billFilter='all',activeCycle=''
function docRef(name){
 return [/SAM/i,/KTC.*PROUD/i,/Pay\s*Next/i,/KBank.*Platinum/i,/SEasyCash/i,/SPayLater/i,/UMAY/i].map((r,i)=>r.test(name)?['sam','ktc','paynext','kbank','seasy','shopee','easybuy'][i]:'').find(Boolean)
}
function cycleBook(cycle){
 const base=cycle===sourceBook.current?sourceBook:portfolioAt(overlayBills(sourceDocs,d),today(),cycle)
 const snap=d.snapshots?.at(-1)
 const bills=base.bills.map((b,index)=>{
  const x={...b,index,origin:cycle}
  const hits=b.ref?snap?.bills?.filter(([i,date])=>date>=base.start&&date<base.next&&docRef(snap.debts[i]?.[0])===b.ref)||[]:[]
  if(hits.length===1&&base.bills.filter(v=>v.ref===b.ref).length===1){
   const [,due,n]=hits[0]
   x.due=due;x.document=n
   if(!x.paid&&Number.isSafeInteger(n)){
    x.gross=n;x.cash=x.card?0:Math.round(n*(x.split??1));x.estimated=false
   }
  }
  const edit=d.billDates?.[cycle+'|'+x.id]
  if(edit)x.due=edit
  const parts=d.tx.filter(t=>t.partBill===x.id&&t.partCycle===cycle&&!t.history)
  if(parts.length){
   x.partial=sum(parts,t=>t.n)
   if(!x.paid&&x.cash!=null)x.cash=Math.max(0,x.cash-x.partial)
  }
  return x
 })
 return {...base,bills}
}
function billBook(){
 if(!conn||!sourceBook)return null
 if(!calendarMode)return cycleBook(billPeriod||sourceBook.current)
 const month=billPeriod||ym(),start=month+'-01',next=shift(month,1)+'-01'
 const bills=[shift(month,-1),month].filter(c=>c>=sourceBook.minimum).flatMap(c=>cycleBook(c).bills.filter(x=>{
  const date=x.due||x.date
  return date?date>=start&&date<next:c===month
 }))
 return {...sourceBook,bills,start,next,cycle:month,calendar:true}
}
function soonBills(){
 const end=new Date(Date.parse(today())+7*86400000).toISOString().slice(0,10)
 const list=[sourceBook.current,shift(sourceBook.current,1)].flatMap(c=>cycleBook(c).bills).filter(x=>!x.paid&&x.due>=today()&&x.due<end).sort((a,b)=>a.due.localeCompare(b.due))
 return list.length?card('ครบกำหนดใน 7 วัน',list.map(x=>row(x.title,hidden?'••••':(x.card?x.gross:x.cash)==null?'รอยอด':fmt(x.card?x.gross:x.cash),thai(x.due)+(x.card?' · ผ่านบัตร':'')+(x.estimated?' · ประมาณ':''),'openbill:'+x.origin+':'+x.index)).join('')):''
}

function billSummary(book,compact=false){
 const paid=book.bills.filter(x=>x.paid),pending=book.bills.filter(x=>!x.paid)
 const left=sum(pending,x=>x.cash||0),done=sum(paid,x=>x.cash||0)
 const cards=book.bills.filter(x=>x.card)
 const show=n=>hidden?'••••':fmt(n)
 return card('เช็กลิสต์จ่ายบิล', '<small>'+thai(book.start)+' – '+thai(new Date(Date.parse(book.next)-86400000).toISOString().slice(0,10))+'</small>'+
 '<div class="between billcount"><strong>จ่ายแล้ว '+paid.length+' / '+book.bills.length+'</strong><small>เหลือ '+pending.length+' รายการ</small></div><progress aria-label="บิลที่จ่ายแล้ว" value="'+paid.length+'" max="'+(book.bills.length||1)+'"></progress>'+
 row('ยังต้องกันเงินสด',show(left),pending.some(x=>x.cash==null)?'ยังมียอดไม่ทราบ · รวมเฉพาะที่ทราบ':'รวมยอดประมาณ · แยกบิลผ่านบัตร')+
 (compact?'':row('ยอดเงินสดทั้งรอบ',show(done+left),'จ่ายแล้ว '+show(done))+row('ผ่านบัตร',show(sum(cards,x=>x.gross||0)),'รวมทั้งรอบ · ไม่หักเงินสดที่นี่')+
 (!book.calendar&&book.cycle===book.current?row('เงินวันนี้หลังกันบิล',show(position(d).cash-left),'เฉพาะบิลรอบนี้ ไม่รวมงบอื่น'):'')+
 '<small>รายการที่ติ๊กที่นี่ซิงก์ผ่านสมุดเข้ารหัส ไม่เปลี่ยนเช็กลิสต์ในแอปเก่า</small>'),compact?btn('เปิดบิล','bills','soft','next'):'')
}
function legacyPay(docs,cycle){
 const get=k=>docs['fin/'+k]?.data||{}
 const cfg=get('config'),c=docs['cycles/'+cycle]?.data||{}
 const slips=[...(get('slips').months||[])].sort((a,b)=>b.ym.localeCompare(a.ym))
 const slip=slips.find(x=>x.ym===cycle)
 const step=(cfg.salarySteps||[]).filter(x=>x.from<=cycle).sort((a,b)=>b.from.localeCompare(a.from))[0]
 const net=c.income?.salary??c.slip?.net??slip?.net??step?.net
 const source=c.income?.salary!=null?'ยอดบันทึกในรอบ':c.slip?.net!=null||slip?.net!=null?'สลิปในรอบ':step?'ประมาณจากอัตราตั้งแต่ '+step.from:'ไม่มีข้อมูล'
 const extras=(cfg.forecast||[]).filter(x=>x.ym===cycle).map(x=>({name:x.name,amount:c.income?.[x.id]??x.amount,recorded:c.income?.[x.id]!=null}))
 return {net,source,extras,slips,leases:(get('rental').items||[]).filter(x=>x.lease)}
}
function legacyPanel(book){
 if(!sourceDocs||hidden||book.calendar)return ''
 const {net,source,extras,slips,leases}=legacyPay(sourceDocs,book.cycle)
 const amount=v=>v==null||v===''||!Number.isFinite(+v)?'รอตรวจ':fmt(cents(v))
 const pay=slips.map(x=>'<details><summary>'+esc(x.ym)+' · '+amount(x.net)+'</summary>'+
 [['ฐานเงินเดือน',x.salary],['เดินทาง',x.travel],['เบี้ยเลี้ยง',x.allowance],['โบนัสในสลิป',x.bonus],['รายรับรวม',x.total_income],['ภาษี',x.tax],['ประกันสังคม',x.sso],['กองทุนสำรองเลี้ยงชีพ',x.pvd],['หักรวม',x.total_expense],['รับสุทธิ',x.net]].map(([label,v])=>row(label,amount(v))).join('')+'</details>').join('')
 const rent=leases.map(({name,lease:l})=>'<details><summary>'+esc(name||'บ้านเช่า')+'</summary>'+row('ค่าเช่าต่อเดือน',amount(l.rent),'ตรวจการรับเงินจริงแยกตามรอบ')+row('เงินประกันตามสัญญา',amount(l.deposit))+row('ค่าเช่าล่วงหน้า',amount(l.advance),l.advanceUsed?'ระบุว่าใช้แล้ว':'ตรวจสถานะ')+'</details>').join('')
 if(net==null&&!pay&&!rent&&!extras.length)return ''
 return card('รายได้จากแอปเดิม · '+thai(book.cycle,true),row('เงินเดือนสุทธิ',amount(net),source)+
 extras.map(x=>row(x.name,amount(x.amount),x.recorded?'บันทึกในรอบแล้ว':'ประมาณการเดิม · ตรวจยอดก่อนใช้')).join('')+
 '<small>ข้อมูลอ้างอิง ไม่เพิ่มยอดบัญชีหรือเปลี่ยนแผนที่บันทึกไว้</small>'+pay+rent)
}
function bills(){
 const pending=(d.inbox||[]).filter(x=>x.due)
 const incoming=inboxButton()+snapshotPanel(d.snapshots?.at(-1),'bills')+(pending.length?card('ใบแจ้งหนี้รอจ่าย',pending.map(x=>row(x.title,fmt(cents(x.amount)),thai(x.when),'inspect:'+x.id)).join('')+'<small>แยกจากงบและบิลเดิม เลือกประเภทชำระเมื่อจ่ายจริง</small>'):'')
 const book=billBook()
 if(!book)return columns(incoming+card('เช็กลิสต์จ่ายบิล','<p>เชื่อมและซิงก์ชีตเพื่อโหลดรายการเดิม</p>'+btn(conn?'โหลดบิล':'เชื่อมชีต',conn?'sync':'cloud','solid full')),'')
 const controls='<div class="between">'+btn('ก่อนหน้า','billprev','soft','prev')+btn('รอบปัจจุบัน','billnow','link')+btn('ถัดไป','billnext','soft','next')+'</div>'
 const tabs=(items)=>'<div style="display:flex;flex-wrap:wrap;gap:6px">'+items.map(([label,act,on])=>btn(label,act,on?'solid':'soft')).join('')+'</div>'
 const modes=tabs([['รอบเงินเดือน','mode:salary',!calendarMode],['เดือนปฏิทิน','mode:calendar',calendarMode]])
 const filters=tabs([['ทั้งหมด','all'],['รอจ่าย','wait'],['เกินกำหนด','late'],['ผ่านบัตร','card'],['จ่ายแล้ว','paid']].map(([label,v])=>[label,'billfilter:'+v,billFilter===v]))
 const late=x=>!x.paid&&x.due&&x.due<today()
 const list=book.bills.filter(x=>({all:true,wait:!x.paid,late:late(x),card:x.card,paid:x.paid})[billFilter]).sort((a,b)=>String(a.due||'z').localeCompare(b.due||'z'))
 const group=(title,test)=>{
  const rows=list.filter(test).map(x=>{
   const label=[x.due?(late(x)?'เกินกำหนด ':'ครบ ')+thai(x.due):'ยังไม่มีวันครบกำหนด',x.card?'ผ่านบัตร':'',x.paid?'จ่ายแล้ว '+(x.date?thai(x.date):''):x.document!=null?'ตามเอกสาร':x.estimated?'ประมาณ':'ตามชีต',calendarMode?'รอบ '+thai(x.origin,true):''].filter(Boolean).join(' · ')
   const n=x.card?x.gross:x.cash
   return row(x.title,hidden?'••••':n==null?'ระบุยอด':fmt(n),label,'openbill:'+x.origin+':'+x.index,'<i class="billbox '+(x.paid?'checked':'')+'">'+(x.paid?'✓':'')+'</i>')
  }).join('')
  return rows?card(title,rows):''
 }
 return columns(modes+controls+(calendarMode?'<p>อิงวันครบกำหนด หากไม่มี ใช้วันจ่ายหรือเดือนเริ่มรอบ</p>':'')+billSummary(book)+filters+
 group('รอจ่าย',x=>!x.paid&&!x.card&&x.due)+group('รอตรวจวันจ่าย',x=>!x.paid&&!x.card&&!x.due)+group('รอตรวจยอดบัตร',x=>!x.paid&&x.card)+group('จ่ายแล้ว',x=>x.paid)+(!list.length?'<p>ไม่มีรายการตามตัวกรอง</p>':''),
 legacyPanel(book)+btn('แผนเงินเดือน','budget','soft full')+(syncIssue?btn('ซิงก์ไม่สำเร็จ · ตรวจสถานะ','cloud','warn full'):'')+incoming)
}
function billDialog(i,cycle=billPeriod||sourceBook.current){
 activeCycle=cycle
 const book=cycleBook(cycle),b=book.bills[i]
 const mark=d.checks?.find(x=>x.bill===b.id&&x.cycle===book.cycle)
 if(b.paid){
  const t=mark&&d.tx.find(x=>x.id===mark.tx)
  const conflict=mark&&sourceDocs['cycles/'+book.cycle]?.data?.bills?.[b.id]?.paid
  return modal(b.title,(t?.file?btn('ดาวน์โหลดหลักฐาน','file:'+t.id,'link'):mark?.file?btn('ดาวน์โหลดหลักฐาน','markproof:'+mark.bill,'link'):'')+row('ยอดที่บันทึก',b.gross==null?'ไม่ระบุ':fmt(b.gross),b.date?thai(b.date):'')+
   (conflict?'<p class="risk">พบการติ๊กทั้งสองระบบ แสดงยอดเดิมจากชีต ตรวจรายการในสมุดก่อนยกเลิก</p>':'')+
   (mark?(t?row(accountName(t.from),fmt(t.n),mark.created?'สร้างจากบิล':'ใช้รายการเดิม'):'<p>ติ๊กสถานะเท่านั้น</p>')+btn('ยกเลิกการติ๊ก','unbill:'+i,'soft full'):'<p>จ่ายแล้วในแอปเดิม ไม่หักเงินซ้ำ</p>'))
 }
 const schedule=(b.partial?row('จ่ายบางส่วนแล้ว',fmt(b.partial),'ยอดด้านล่างคือส่วนที่เหลือ'):'')+btn(b.due?'แก้วันครบกำหนด · '+thai(b.due):'เพิ่มวันครบกำหนด','billdate:'+i,'soft full')
 if(book.start>today())return modal(b.title,row('ยอดตามแผน',b.gross==null?'รอยอด':fmt(b.gross),'เริ่มบันทึกได้ '+thai(book.start))+schedule)
 const options=b.card?[]:d.accounts.map(a=>[a.id,a.title+' · '+fmt(balance(d,a.id))])
 if(!b.ref&&!b.card)for(const t of d.tx.filter(t=>!t.history&&!t.partBill&&t.kind==='out'&&t.date>=book.start&&t.date<book.next&&!d.checks?.some(x=>x.tx===t.id)))options.push(['reuse:'+t.id,'ใช้รายการเดิม · '+thai(t.date)+' '+t.title+' '+fmt(t.n)])
 if(b.card||!b.ref)options.push(['tracked','ติ๊กอย่างเดียว · ไม่หักเงิน'])
 if(!options.length)return editAccount()
 if(!b.card&&b.cash!==0)options.unshift(['','เลือกบัญชีที่จ่ายจริง'])
 const dt=today()<book.next?today():new Date(Date.parse(book.next)-86400000).toISOString().slice(0,10)
 modal(b.title,schedule+fileField+'<small>'+esc(b.cat||'บิล')+' · '+thai(book.start)+'</small>'+
 (b.card?'<p>ตัดผ่านบัตร บันทึกสถานะเท่านั้นเพื่อไม่หักเงินสดซ้ำ</p>':'<p>เลือกบัญชีเพื่อหักเงินจริงในสมุด หรือใช้รายการเดิมที่ตรงกันถ้ามี</p>')+
 (b.split!=null?row('เต็มบิล',b.gross==null?'ไม่ระบุ':fmt(b.gross),'ใส่เฉพาะยอดที่คุณจ่ายจริง'):'')+
 money('amount','จ่ายจริง (บาท)',(b.card?b.gross:b.cash)==null?'':(b.card?b.gross:b.cash)/100,0)+
 (!b.card&&b.cash>0?select('finish','สถานะหลังจ่าย',[['full','ปิดบิล'],['part','จ่ายบางส่วน · คงยอดที่เหลือ']],'full'):'')+select('acct','บันทึกด้วย',options,b.card||b.cash===0?'tracked':'')+
 input('date','วันที่จ่าย','date',dt,'required min="'+book.start+'" max="'+dt+'"'),async f=>{
  check(!syncIssue,'ตรวจการซิงก์ก่อนบันทึกบิล')
  if(!f.acct.startsWith('reuse:')&&f.acct!=='tracked'&&d.tx.some(x=>x.from===f.acct&&x.date===f.date&&x.n===cents(f.amount)))check(confirm('มีรายการยอดเดียวกันในวันนี้ ตรวจแล้วว่าเป็นคนละรายการหรือไม่?'),'ยกเลิกแล้ว')
  const proof=await attachment(f.proof)
  await change(copy=>{
   markBill(copy,book,b,f,id())
   const mark=copy.checks.at(-1)
   if(f.finish==='part'){
    check(mark.created&&mark.amount>0&&mark.amount<b.cash,'เลือกบัญชีและระบุยอดน้อยกว่ายอดคงเหลือ')
    const t=copy.tx.find(x=>x.id===mark.tx)
    Object.assign(t,{partBill:b.id,partCycle:book.cycle})
    if(proof)t.file=proof
    copy.checks.pop()
   }else if(proof)mark.file=proof
  })
 },'ยืนยันว่าจ่ายแล้ว')
 const chooser=pop.querySelector('[name=acct]')
 chooser.onchange=()=>{
  if(!chooser.value.startsWith('reuse:'))return
  const t=d.tx.find(x=>x.id===chooser.value.slice(6))
  pop.querySelector('[name=amount]').value=t.n/100
  pop.querySelector('[name=date]').value=t.date
 }
}
function undoEntry(i){
 const cycle=activeCycle
 const book=cycleBook(cycle),b=book.bills[i]
 if(confirm('ยกเลิกการติ๊กและคืนยอดเฉพาะรายการที่สร้างจากบิลนี้? รายการที่นำมาจับคู่จะยังอยู่'))return run(async()=>{
  await change(copy=>undoBill(copy,book.cycle,b.id));pop.close();render()
 })
}

let sourceBook
function readSource(docs){
 sourceBook=null
 if(!docs['fin/debts']?.data?.items&&!docs['fin/bills']?.data?.items)return
 try{
  sourceDocs=docs
  const result=portfolioAt(overlayBills(docs,d))
  comparison=reconcile(d,overlayBills(docs,d))
  sourceBook=result
 }catch{sourceBook=null}
}
function overview(){
 const p=position(d),plan=d.plan||{},now=today()
 const rows=conn&&sourceBook?sourceBook.rows.filter(x=>![...d.accounts,...d.debts].some(y=>y.sourceDebt===x.ref)):[]
 const debt=sum(rows,x=>x.n||0)
 const salaryDay=plan.payDay||25
 const payday=!plan.payDay&&conn&&sourceBook?sourceBook.payday:day(day(ym(),salaryDay)>now?ym():shift(ym(),1),salaryDay)
 const days=Math.max(1,Math.round((Date.parse(payday)-Date.parse(now))/86400000))
 const own=d.debts.map(l=>{
  const a=accrue(d,l),paid=sum(d.tx.filter(t=>t.loan===l.id&&t.date.startsWith(ym())&&!t.extra&&!t.title.endsWith('โปะ')),t=>t.n)
  const n=a.n+a.owed
  return {title:l.title,n,pay:Math.min(l.payment,n),left:Math.min(n,Math.max(0,l.payment-paid)),due:day(ym(),l.day),rate:a.r/100}
 }).filter(x=>x.n)
 const calendar=[...own.map(x=>x.left?{...x,pay:x.left}:{...x,due:day(shift(ym(),1),+x.due.slice(-2))})].filter(x=>x.pay>0&&x.due).sort((a,b)=>a.due.localeCompare(b.due))
 const rules=d.rules.filter(r=>r.enabled&&r.kind!=='in').map(r=>{
  const due=day(ym(),r.day)
  return {title:r.title,due:due>=now&&due>=r.next&&!d.tx.some(t=>t.id===r.id+'-'+ym())?due:day(shift(ym(),1),r.day),pay:r.n,next:r.next}
 }).filter(x=>x.due>=x.next)
 const currentBills=conn&&sourceBook?cycleBook(sourceBook.current).bills:[]
 const cashBills=currentBills.filter(b=>!b.ref&&!b.card&&!b.paid&&b.cash>0&&!d.rules.some(r=>r.enabled&&r.kind==='out'&&r.title===b.title))
 for(const debt of rows){
  const matched=currentBills.filter(b=>b.ref===debt.ref)
  if(!matched.length&&debt.pay>0&&debt.due)calendar.push(debt)
  for(const bill of matched)if(!bill.paid&&!bill.card&&bill.cash>0)calendar.push({title:bill.title,due:bill.due||today(),pay:bill.cash,estimated:bill.estimated||!bill.due})
 }
 calendar.push(...rules,...cashBills.map(b=>({title:b.title,due:b.due||today(),pay:b.cash,estimated:!b.due})));calendar.sort((a,b)=>a.due.localeCompare(b.due))
 const pendingBills=currentBills.filter(b=>!b.paid&&!b.card)
 const reserve=sum(pendingBills,b=>b.cash||0)
 const uncovered=sum(cashBills,b=>b.cash||0)+sum(pendingBills.filter(b=>b.ref&&![...d.debts,...d.accounts].some(a=>a.sourceDebt===b.ref)),b=>b.cash||0)
 const buffer=(plan.otherPay||0)+(plan.spending||0)+(plan.saving||0)
 const before=sum(calendar.filter(x=>x.due<payday),x=>x.pay)
 const daily=Math.floor((p.cash-before-buffer)/days)
 const due=sum(rows,x=>x.pay||0)+p.dues
 const warning=conn&&(!sourceBook||syncIssue)?'รอซิงก์ · ยอดอาจไม่ครบ':rows.some(x=>x.n==null)?'ยังมียอดรอตรวจ · รวมเฉพาะที่ทราบ':'ประมาณจากข้อมูลที่บันทึก'
 return {pendingBills,uncovered,cashBills,rows,own,calendar,payday,days,before,buffer,daily,reserve,warning,...p,worth:p.worth-debt+assetDelta(d.assets17),debt:p.debt+debt+(d.assets17?.deposit||0),dues:due}
}
function debtPanel(full=false){
 const p=overview(),show=n=>hidden?'••••':fmt(n)
 const alerts=p.calendar.filter(x=>x.due<=new Date(Date.parse(today())+7*86400000).toISOString().slice(0,10))
 const lines=p.rows.map(x=>{
  const i=comparison?.contracts.findIndex(c=>c.ref===x.ref)
  const sub=[x.due?(x.estimated?'วางแผน ':'ครบ ')+thai(x.due):'',x.pay?show(x.pay):'',x.periods&&x.periods<=600?'≈ '+x.periods+' งวด':'',x.remark].filter(Boolean).join(' · ')
  return row(x.title,x.n==null?'รอตรวจ':show(x.n),sub,'source:'+i)+(x.progress!=null?'<progress aria-label="สัดส่วนที่ชำระตั้งแต่ยอดอ้างอิง" max="100" value="'+x.progress+'"></progress>':'')
 }).join('')
 return card('หนี้และเงินคงเหลือ',row('หนี้ที่ทราบ',show(p.debt),p.warning)+row('ทรัพย์สินสุทธิประมาณ',show(p.worth),'รวมสินทรัพย์อื่น หักหนี้ที่ทราบครั้งเดียว')+
 row(p.daily<0?'ขาดก่อนเงินออก':'เฉลี่ยทุกบัญชีต่อวัน',show(p.daily<0?p.before+p.buffer-p.cash:p.daily),'ถึงก่อน '+thai(p.payday)+' · กันตามแผนที่ทราบ')+
 (alerts.length?row('เลยกำหนดหรือภายใน 7 วัน',alerts.length+' รายการ','รวมวันที่วางแผน · แตะดูปฏิทิน','budget'):'')+
 '<small>ไม่รวมยอดค้างแยกและค่าปรับที่ยังไม่ยืนยัน ตรวจรายการประจำที่ซ้ำกับบิล</small>'+btn('วางแผนเงินเดือนและโปะหนี้','budget','soft full'),full?'':btn('ดูหนี้','debt','link'))+
 (full&&lines?card('สัญญาจากชีต · '+p.rows.length,lines+'<small>แถบแสดงสัดส่วนชำระเทียบยอดอ้างอิง ยอดประมาณตามรอบล่าสุด ไม่ใช่ยอดปิดบัญชี</small>'):'')
}
function budget(){
 const p=overview(),v=d.plan||{}
 const payroll=conn&&sourceBook?legacyPay(sourceDocs,sourceBook.current):null
 const bills=p.calendar.map(x=>row(x.title,fmt(x.pay),(x.due<today()?'ตรวจงวดที่ผ่านมา · ':'')+(x.estimated?'วางแผน ':'')+thai(x.due))).join('')
 const inputs=money('salary','เงินเดือนสุทธิ', (v.salary??cents(payroll?.net??0))/100,0)+input('payDay','วันที่เงินออก · 0 ใช้รอบชีตหรือวันที่ 25','number',v.payDay||0,'required min="0" max="31" step="1"')+money('saving','เงินที่ต้องการกันออมต่อเดือน',(v.saving||0)/100,0)+money('boost','ลองโปะเพิ่มต่อเดือน',(v.boost||0)/100,0)
 modal('แผนเงินเดือน',(payroll?.net!=null&&!hidden?row('เงินเดือนจากแอปเดิม',fmt(cents(payroll.net)),payroll.source+' · ตรวจสอบก่อนบันทึก'):'')+row('วันเงินออกถัดไป',thai(p.payday))+row('บิลก่อนเงินออก',fmt(p.before))+row('งบอื่น ค่างวดอื่น และเงินออม',fmt(p.buffer))+
 head('ปฏิทินบิลและงวดถัดไป')+(bills||'<p>ยังไม่มีวันที่ชำระ</p>')+
 head('จัดสรรทุกเดือน')+inputs+'<small>ใช้คำนวณแผนเท่านั้น ไม่มีการโอนเงินหรือบันทึกรายการอัตโนมัติ</small>',async f=>{
  await change(copy=>{copy.plan||={};Object.assign(copy.plan,{salary:cents(f.salary),payDay:+f.payDay,saving:cents(f.saving),boost:cents(f.boost)})})
  setTimeout(strategy,0)
 },'บันทึกและเปรียบเทียบแผน')
}
function strategy(){
 const p=overview(),v=d.plan||{},items=[...p.rows,...p.own].filter(x=>x.n>0&&x.pay>0)
 const spend=(v.spending||0)+sum((sourceBook?.bills||[]).filter(b=>!b.ref&&!b.card&&!d.rules.some(r=>r.enabled&&r.kind==='out'&&r.title===b.title)),b=>b.cash||0)+sum(d.rules.filter(x=>x.enabled&&x.kind!=='in'),x=>x.n)
 const free=(v.salary||0)+(v.extraIncome||0)-p.dues-spend-(v.saving||0)-(v.boost||0)
 const result=(name,extra,highest)=>{
  const a=simulatePayoff(items,extra,highest)
  return a?row(name,thai(shift(ym(),a.months-1),true),a.months+' งวด · ดอก/ค่าธรรมเนียม ≈ '+fmt(a.interest)+(a.first?' · โปะ '+a.first:'')):row(name,'ประเมินไม่ได้','ไม่มีงวดหรือเกิน 50 ปี')
 }
 modal('แผนปลดหนี้',row('รายได้ต่อเดือน',fmt((v.salary||0)+(v.extraIncome||0)))+row('กันจ่ายหนี้',fmt(p.dues))+row('รายจ่ายประจำและงบอื่น',fmt(spend))+row('ออมและโปะเพิ่ม',fmt((v.saving||0)+(v.boost||0)))+row(free<0?'งบขาด':'เงินเหลือ',fmt(free),p.warning)+head('จำลอง '+items.length+' สัญญา')+
 result('ไม่โปะเพิ่ม · ดอกสูงก่อน',0,true)+result('Snowball · ยอดน้อยก่อน',v.boost||0,false)+result('Avalanche · ดอกสูงก่อน',v.boost||0,true)+
 '<p>ประมาณด้วยอัตราปัจจุบันหาร 12 งบผ่อนคงที่ โอนงบงวดที่จบไปหนี้ถัดไป ไม่กู้เพิ่ม เริ่มเดือนนี้ เฉพาะสัญญาที่ทราบยอดและค่างวด ไม่รวมบัตรในสมุด ค่าปรับและยอดค้างแยก</p>'+btn('แก้แผน','budget','soft full'))
}

function dailyAccount(){
 const choices=d.accounts.filter(a=>a.type!=='บัตรเครดิต'&&(!a.purpose||a.purpose==='ทั่วไป'))
 if(d.dailyAccountId)return choices.find(a=>a.id===d.dailyAccountId)
 const first=d.snapshots?.at(-1)?.accounts?.[0]
 const matches=first?.match?choices.filter(a=>a.title.toLowerCase().includes(first.match.toLowerCase())):[]
 return matches.length===1?matches[0]:choices[0]
}
function allocation(){
 const p=overview(),a=dailyAccount(),n=a?balance(d,a.id):0
 const special=d.trip?.until===p.payday?d.trip.amount:0
 const left=n-special-p.before-p.buffer
 const show=x=>hidden?'••••':fmt(x)
 modal('เงินกินใช้ถึงก่อน '+thai(p.payday),
 row(a?.title||'ยังไม่มีบัญชีกินใช้',a?show(n):'—','เปลี่ยนบัญชีได้ที่หน้าภาพรวม')+
 row('บิลก่อนเงินออก',show(p.before),'สมมติจ่ายจากบัญชีนี้ทั้งหมด')+
 p.calendar.filter(x=>x.due<p.payday).map(x=>row(x.title,show(x.pay),thai(x.due))).join('')+
 row('งบอื่นและออม',show(p.buffer))+row('กันเดินทางและปีใหม่',show(special))+
 (a?row(left<0?'ขาดตามแผน':'เหลือหลังกันเงิน',show(Math.abs(left)),p.warning)+row('ต่อวัน · '+p.days+' วัน',show(Math.max(0,Math.floor(left/p.days)))):'')+
 head('แยกยอดทุกบัญชี')+d.accounts.map(x=>row(x.title,show(balance(d,x.id)),x.type==='บัตรเครดิต'?'บัตรเครดิต':x.id===a?.id?'กินใช้':x.purpose||'ทั่วไป')).join('')+
 row('สุทธิหลังหักหนี้ที่ทราบ',show(p.worth))+
 money('trip','งบพิเศษที่ยังต้องกันจนถึงวันเงินออก (บาท)',special/100,0)+'<small>ใส่เฉพาะส่วนที่ยังไม่ได้รวมในบิลหรืองบอื่น ปรับลดเมื่อใช้ไปแล้ว</small>',
 f=>change(copy=>{copy.trip={until:p.payday,amount:cents(f.trip)}}),'บันทึกงบรอบนี้')
}
function profileDetails(ref,calc){
 const raw=sourceDocs?.['fin/debts']?.data?.items?.find(x=>String(x.id)===ref)
 if(!raw)return ''
 const o={...raw,...sourceDocs['fin/config']?.data?.debtPatch?.[ref]}
 const baht=v=>v!=null&&v!==''&&Number.isFinite(+v)?fmt(Math.round(+v*100)):'—'
 const list=x=>Array.isArray(x)?x:[]
 const limit=Number(o.limit)
 return (o.lender?row('ผู้ให้สินเชื่อ',String(o.lender)):'')+
 (limit>0?row('วงเงิน',baht(limit))+(calc?.n!=null?row('วงเงินเหลือโดยประมาณ',fmt(Math.round(limit*100)-calc.n),'วงเงินลบยอดตามรอบ ไม่รวมรายการรอตัด'):''):'')+
 (Number.isFinite(o.rate)&&o.model!=='monthly_interest'?row('อัตราดอกเบี้ยตามสัญญา',Number((o.rate*100).toFixed(5))+'%'):'')+
 (Number.isFinite(o.minPct)?row('อัตราชำระขั้นต่ำ',Number((o.minPct*100).toFixed(5))+'%'):'')+
 (o.closeDay?row('วันตัดรอบ',String(o.closeDay)):'')+(o.dueDay?row('วันครบกำหนด',String(o.dueDay)):'')+
 (o.feeRate!=null?row('อัตราค่าธรรมเนียม',Number((o.feeRate*100).toFixed(5))+'%'):'')+
 list(o.rules).filter(x=>typeof x==='string').map(x=>'<p>'+esc(x)+'</p>').join('')+
 [...list(o.statements||o.stmts),o.stmt].filter((x,i,all)=>x&&all.findIndex(y=>y?.due===x.due&&y?.date===x.date)===i).map(x=>row('ใบแจ้งยอด '+(x.date||''),baht(x.balance??x.amount),'ขั้นต่ำ '+baht(x.min)+' · ดอกเบี้ย '+baht(x.interest)+' · กำหนด '+(x.due||'—'))).join('')+
 list(o.events).filter(Boolean).map(x=>row(x.type||'ประวัติ',baht(x.amount),x.date||'')).join('')
}
function hero(){
 const a=dailyAccount(),show=n=>hidden?'••••':fmt(n)
 return `<section class="hero">${landscape()}<div class="between"><span>เงินกินใช้วันนี้</span>${btn(hidden?'แสดงยอด':'ซ่อนยอด','hide','icon','eye')}</div><div class="big">${a?show(balance(d,a.id)):'—'}</div><button class="why" data-act="dailybank"><span style="overflow-wrap:anywhere">${a?esc(a.title):'เลือกบัญชี'} · เปลี่ยนบัญชี</span> ${icon('next')}</button><small>เฉพาะยอดบัญชีนี้ ก่อนหักบิล</small>
 <div class="split"><div><small>รวมทุกบัญชีและบัตร</small>${show(position(d).cash)}</div><div><small>บิลเงินสดค้างรอบนี้</small>${conn&&sourceBook?show(overview().reserve):'รอซิงก์'}</div></div><button class="why" data-act="why">ดูยอดแยกบัญชีและบิล ${icon('next')}</button></section>`
}
function parseSlip(raw){
 const s=raw.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-3664)).replace(/(\d),(?=\d{3}\b)/g,'$1')
 const date=s.match(/\b(0?[1-9]|[12]\d|3[01])[ /.-]+(0?[1-9]|1[012]|ม\.?ค|ก\.?พ|มี\.?ค|เม\.?ย|พ\.?ค|มิ\.?ย|ก\.?ค|ส\.?ค|ก\.?ย|ต\.?ค|พ\.?ย|ธ\.?ค)[ /.-]+(\d{4}|\d{2})\b/)
 let when=s.match(/\b\d{4}-\d\d-\d\d\b/)?.[0]||''
 if(date&&!when){
  const mth=+date[2]||'มค กพ มีค เมย พค มิย กค สค กย ตค พย ธค'.split(' ').indexOf(date[2].replaceAll('.',''))+1
  let year=+date[3];if(year<100)year+=year>50?2500:2000
  if(year>2400)year-=543
  if(mth)when=[year,mth,date[1]].map(x=>String(x).padStart(2,'0')).join('-')
 }
 const amount=s.match(/(?:จำนวนเงิน|ยอดสุทธิ|ยอดชำระ|ยอดรวม|amount|฿)\s*[:฿]?\s*(\d+(?:\.\d{1,2})?)/i)?.[1]||s.match(/(\d+(?:\.\d{1,2})?)\s*(?:บาท|THB|฿)/i)?.[1]||s.match(/\b\d+\.\d{2}\b/)?.[0]
 const ref=s.match(/(?:เลขที่รายการ|รหัสอ้างอิง|เลขอ้างอิง|transaction id|ref\.?)\s*[:#]?\s*([a-z0-9-]{6,})/i)?.[1]||''
 const kind=/ใบแจ้ง|กำหนดชำระ|invoice/i.test(s)?'due':/เงินเข้า|รับเงิน|รายรับ/.test(s)?'in':/โอนระหว่าง/.test(s)?'move':'out'
 return {when,amount,ref,kind}
}
async function recognizeSlip(file){
 const base=new URL('./ocr5/',location.href).href
 if(!window.Tesseract)await new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=base+'tesseract.min.js';script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
 const worker=await window.Tesseract.createWorker('tha+eng',1,{workerPath:base+'worker.min.js',workerBlobURL:false,corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),cacheMethod:'none'})
 try{return (await worker.recognize(file)).data.text}finally{await worker.terminate()}
}
function statementPlan(book,data,map){
 check(data?.format==='money-history-1'&&Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=5000,'เลือกไฟล์ประวัติ JSON ที่รองรับ')
 const add=[],possible=[],seen=new Set(book.tx.map(t=>t.id))
 let skipped=0
 for(const r of data.rows){
  check(/^stmt_[a-f0-9]{28}_\d+$/.test(r.id)&&typeof r.title==='string'&&r.title.length<=250&&typeof r.date==='string'&&['in','out','move'].includes(r.kind),'รูปแบบประวัติผิดพลาด')
  const from=map.get(r.src),to=map.get(r.dst)
  check((r.kind==='in'?r.src==='':from)&&(r.kind==='out'?r.dst==='':to),'ตรวจบัญชีที่จับคู่')
  if(seen.has(r.id)){skipped++;continue}
  seen.add(r.id)
  const t={id:r.id,date:r.date,title:r.title,n:r.n,kind:r.kind,from:from||'',to:to||'',history:true}
  if(book.tx.some(x=>x.date===t.date&&x.n===t.n&&((from&&x.from===from)||(to&&x.to===to)||(!x.from&&!x.to))))possible.push(t)
  else add.push(t)
 }
 validate({...book,tx:book.tx.concat(add,possible)})
 return {add,possible,skipped}
}
function reviewSnapshot(s){
 check(s&&/^\d{4}-\d\d-\d\d$/.test(s.date)&&typeof s.note==='string'&&Array.isArray(s.accounts)&&s.accounts.length<=100&&Array.isArray(s.debts)&&s.debts.length<=100&&Array.isArray(s.bills)&&s.bills.length<=500,'ข้อมูลชุดรวมไม่ครบ')
 for(const a of s.accounts)check(typeof a.title==='string'&&typeof a.match==='string'&&(a.n===null||Number.isSafeInteger(a.n)))
 for(const pair of s.debts)check(Array.isArray(pair)&&pair.length===2&&pair.every(x=>typeof x==='string'))
 for(const [i,date,n] of s.bills)check(Number.isInteger(i)&&!!s.debts[i]&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isSafeInteger(n)&&n>0)
 return {date:s.date,accounts:s.accounts,debts:s.debts,bills:s.bills,note:s.note}
}
function snapshotPanel(s,part){
 if(!s||hidden)return ''
 const money=n=>hidden?'••••':fmt(n)
 const rows=part==='bank'?s.accounts.map(a=>row(a.title,a.n===null?'รอตรวจ':money(a.n),'')).join('')+'<p>'+esc(s.note)+'</p>':part==='debt'?s.debts.map(([name,info])=>'<details><summary>'+esc(name)+'</summary><p>'+esc(info)+'</p></details>').join(''):s.bills.map(([i,date,n])=>row(s.debts[i][0],money(n),thai(date))).join('')
 return card(({bank:'ยอดที่แจ้ง',debt:'รายละเอียดหนี้จากเอกสาร',bills:'กำหนดชำระจากเอกสาร'})[part]+' · '+thai(s.date),'<small>ข้อมูลอ้างอิง ณ วันนำมารวม แยกจากยอดสดและเช็กลิสต์เดิม ยังไม่ได้ตรวจการชำระภายหลัง</small>'+rows)
}
function snapshotControls(s){
 return '<p>'+s.accounts.length+' บัญชี · '+s.debts.length+' รายการหนี้ · '+s.bills.length+' งวด</p><small>บันทึกข้อมูลอ้างอิงในบัญชี หนี้สิน และบิล โดยไม่เพิ่มสัญญาซ้ำ เลือกเฉพาะบัญชีที่ต้องการปรับยอดตั้งต้นตามวันที่ระบุ</small>'+s.accounts.map((a,i)=>{
 const hits=d.accounts.filter(x=>a.match&&x.type!=='บัตรเครดิต'&&x.title.toLowerCase().replace(/\s/g,'').includes(a.match.toLowerCase()))
 const target=hits.length===1?hits[0]:null
 if(a.n===null||!target)return '<p>'+esc(a.title)+' · '+(a.n===null?'รอยืนยัน':fmt(a.n)+' · เก็บอ้างอิง')+'</p>'
 const diff=a.n-balance(d,target.id)
 return '<label>'+(!diff?'':('<input style="width:auto" type="checkbox" name="adjust'+i+'" value="'+esc(target.id)+'"> '))+esc(target.title)+' '+fmt(balance(d,target.id))+' → '+fmt(a.n)+'</label>'
 }).join('')+'<p>'+esc(s.note)+'</p><details><summary>ตรวจหนี้และงวดชำระ</summary>'+snapshotPanel(s,'debt')+snapshotPanel(s,'bills')+'</details>'
}
function applySnapshot(book,s,values){
 book.snapshots=book.snapshots||[]
 check(!book.snapshots.some(x=>x.date===s.date),'นำเข้าชุดวันที่นี้แล้ว')
 const used=new Set()
 s.accounts.forEach((a,i)=>{
  const key=values['adjust'+i]
  if(!key)return
  const target=book.accounts.find(x=>x.id===key)
  check(target&&!used.has(key)&&a.n!==null&&target.type!=='บัตรเครดิต','ตรวจบัญชีอีกครั้ง')
  used.add(key)
  target.open+=a.n-balance(book,key)
 })
 book.snapshots.push(s)
}
function statementImport(){
 const version=stored.packet._w
 let plan=null,snapshot=null
 modal('นำเข้าข้อมูลจาก ChatGPT',input('batch','ไฟล์จาก ChatGPT (.json)','file','','required accept=".json,application/json"')+'<div id="stmtReview"></div>',async values=>{
  check(plan&&(plan.add.length||snapshot)&&version===stored.packet._w,'เปิดไฟล์อีกครั้งเพื่อตรวจข้อมูลล่าสุด')
  await change(book=>{book.tx.push(...plan.add);if(snapshot)applySnapshot(book,snapshot,values)})
 },'ยืนยันนำเข้า')
 const field=pop.querySelector('[name=batch]'),review=$('#stmtReview'),submit=pop.querySelector('[type=submit]')
 submit.disabled=true
 field.onchange=async()=>{
  plan=null;submit.disabled=true;review.textContent=''
  const file=field.files[0]
  if(!file)return
  try{
   check(file.size<4000000,'ไฟล์ใหญ่เกินไป')
   const data=JSON.parse(await file.text())
   if(field.files[0]!==file)return
   snapshot=null
   let previous=false
   if(data.format==='money-bundle-1'){
    snapshot=reviewSnapshot(data.snapshot);data.format='money-history-1'
    if(d.snapshots?.some(x=>x.date===snapshot.date)){previous=true;snapshot=null}
   }
   if(field.files[0]!==file)return
   check(Array.isArray(data.rows),'ไฟล์ไม่ถูกต้อง')
   const codes=[...new Set(data.rows.flatMap(r=>[r.src,r.dst]).filter(Boolean))]
   check(codes.length>0&&codes.length<=20&&codes.every(c=>typeof c==='string'&&/^\d{4}$/.test(c)),'ตรวจเลขบัญชี')
   review.innerHTML=codes.map(c=>'<label>บัญชี x'+c+'<select required><option value="">เลือกบัญชี</option>'+d.accounts.map(a=>'<option value="'+esc(a.id)+'" '+(a.title.includes(c)?'selected':'')+'>'+esc(a.title)+'</option>').join('')+'</select></label>').join('')+'<div class="summaryImport"></div>'
   const summary=review.lastElementChild
   review.onchange=e=>{
    if(e?.target?.type==='checkbox')return
    plan=null;submit.disabled=true
    try{
     const ids=Array.from(review.querySelectorAll('select'),e=>e.value)
     check(ids.every(Boolean)&&new Set(ids).size===codes.length,'เลือกบัญชีให้ครบและไม่ซ้ำกัน')
     plan=statementPlan(d,data,new Map(codes.map((c,i)=>[c,ids[i]])))
     summary.innerHTML=(snapshot?snapshotControls(snapshot):previous?'<p>มีข้อมูลอ้างอิงชุดนี้แล้ว</p>':'')+'<p>เพิ่ม '+plan.add.length+' รายการ · มีแล้ว '+plan.skipped+' · ข้ามที่อาจซ้ำ '+plan.possible.length+'</p><small>ประวัติมีผลกับรายงาน ปรับยอดเฉพาะบัญชีที่ติ๊กไว้ โปรดตรวจบัญชีก่อนยืนยัน</small>'+[[plan.possible,'ข้ามเพราะวันและยอดตรงกัน'],[plan.add,'รายการที่จะเพิ่ม']].map(([rows,label])=>'<details><summary>'+label+'</summary>'+rows.map(t=>'<p>'+esc(t.date+' '+t.title)+' · '+fmt(t.n)+'</p>').join('')+'</details>').join('')
     submit.disabled=!plan.add.length&&!snapshot
    }catch(e){summary.textContent=e.message}
   }
   review.onchange()
  }catch(e){review.textContent='ตรวจไฟล์อีกครั้ง · '+e.message}
 }
}
function inboxButton(){
 const q=d.inbox||[],due=q.filter(x=>x.due)
 return btn('รับสลิปและบิล · รอตรวจ '+(q.length-due.length)+' · รอจ่าย '+due.length,'inbox','soft full','bills')+btn('นำเข้าข้อมูลจาก ChatGPT','statement','soft full','save')
}
function inbox(){
 const q=d.inbox||[]
 modal('รับสลิปและใบแจ้งหนี้',input('docs','รูปหรือ PDF หลายไฟล์ · ไม่เกิน 2 MB ต่อไฟล์','file','','multiple accept="image/jpeg,image/png,image/webp,application/pdf"')+
 '<label>ข้อความจากแชต · หนึ่งรายการต่อบรรทัด<textarea name="note" rows="3" style="width:100%;font:inherit;border-radius:12px;padding:10px" placeholder="ค่าอาหาร 65 บาท"></textarea></label><small>รูปอ่านในเครื่อง PDF แนบอย่างเดียว ตรวจยอดก่อนลงบัญชี</small>'+
 q.map(x=>row(x.title,x.amount?fmt(cents(x.amount)):'ตรวจยอด',x.due?'รอจ่าย · '+thai(x.when):'รอตรวจ','inspect:'+x.id)).join(''),async f=>{
  const files=[...pop.querySelector('[name=docs]').files],lines=f.note.split(/\n/).map(x=>x.trim()).filter(Boolean)
  check(files.length+lines.length>0,'เลือกรูปหรือกรอกข้อความ')
  const batch=[]
  for(const file of files){
   const proof=await attachment(file)
   check(proof,'ไฟล์ว่าง')
   check(![...(d.inbox||[]),...d.tx,...batch,...(d.checks||[])].some(x=>x.file?.data===proof.data),'พบไฟล์ซ้ำ · ยังไม่ได้เพิ่มชุดนี้')
   batch.push({id:id(),file:proof,title:file.name,raw:''})
  }
  for(const line of lines)batch.push({id:id(),title:line.slice(0,90),raw:line,...parseSlip(line)})
  await change(copy=>{copy.inbox=[...(copy.inbox||[]),...batch]})
  setTimeout(inbox,0)
 },'เพิ่มเข้าคิว')
}
function inspectSlip(i){
 const x=d.inbox.find(v=>v.id===i)
 const accounts=[['','เลือกบัญชี'],...d.accounts.map(a=>[a.id,a.title])]
 const b=conn&&sourceBook,opts=[['out','รายจ่าย'],['in','รายรับ'],['move','โอนระหว่างบัญชี'],['due','ใบแจ้งหนี้ · รอจ่าย']]
 for(const loan of d.debts)opts.push(['loan_'+loan.id,'ชำระ '+loan.title])
 for(const [j,item] of (b?.bills||[]).entries())if(!item.paid)opts.push(['bill_'+j,'ติ๊กบิล · '+item.title+' '+(item.cash==null?'':fmt(item.cash))])
 const img=x.file?.type?.startsWith('image/')
 const preview=img?'<img alt="หลักฐาน" style="width:100%;max-height:260px;object-fit:contain" src="data:'+(['image/png','image/jpeg','image/webp'].includes(x.file.type)?x.file.type:'image/png')+';base64,'+esc(x.file.data)+'">'+btn('อ่านภาพในเครื่อง','ocr:'+i,'soft full'):''
 modal('ตรวจรายการ',preview+(x.file?btn('ดาวน์โหลดหลักฐาน','proof:'+i,'link'):'')+
 (x.raw?'<details><summary>ข้อความต้นฉบับ</summary><p>'+esc(x.raw)+'</p></details>':'')+
 select('kind','ประเภทหรือบิลที่ตรงกัน',opts,x.kind)+input('title','รายละเอียด', 'text',x.title)+money('amount','ยอดบาท',x.amount||'')+
 input('date','วันที่ทำรายการ หรือวันครบกำหนดสำหรับบิลรอจ่าย','date',x.when||'')+
 input('ref','เลขอ้างอิง (ถ้ามี)','text',x.ref||'','maxlength="120"')+
 select('acct','บัญชี',accounts).replace(' required','')+select('to','ปลายทางสำหรับโอน',accounts).replace(' required','')+
 groupSelect(category({title:x.raw||x.title}))+btn('นำออกจากคิว','discard:'+i,'link red'),async f=>{
  const n=cents(f.amount),ref=f.ref.trim().toUpperCase(),title=f.title.trim()
  check(title,'กรอกรายละเอียด')
  if(f.kind==='due'){
   await change(copy=>Object.assign(copy.inbox.find(y=>y.id===i),{title,when:f.date,amount:f.amount,ref,due:true,kind:'due'}));return
  }
  check(f.date<=today(),'วันที่จ่ายอยู่ในอนาคต')
  check(!ref||![...d.tx,...(d.checks||[])].some(t=>t.receiptRef===ref),'เลขอ้างอิงนี้เคยบันทึกแล้ว')
  if(d.tx.some(t=>t.n===n&&t.date===f.date))check(confirm('พบยอดเดียวกันในวันเดียวกัน ยืนยันว่าเป็นคนละรายการ?'),'ยังไม่ได้บันทึก')
  await change(copy=>{
   const key=id()
   if(f.kind.startsWith('bill_')){
    const bill=b.bills[+f.kind.slice(5)]
    check(!syncIssue&&bill&&!bill.paid,'ตรวจบิลและสถานะซิงก์')
    check(confirm('ยืนยันจับคู่ '+bill.title+' '+fmt(n)+(bill.card?' · ตัดบัตรแล้ว ไม่หักเงินสด':'')),'ยกเลิกแล้ว')
    markBill(copy,b,bill,{...f,acct:bill.card?'tracked':f.acct},key)
    const mark=copy.checks.at(-1)
    Object.assign(copy.tx.find(t=>t.id===key)||mark,{file:x.file,receiptRef:ref})
   }else{
    const loan=f.kind.startsWith('loan_')?f.kind.slice(5):null
    copy.tx.push({id:key,kind:loan?'pay':f.kind,loan,title,n,date:f.date,receiptRef:ref,file:x.file,category:f.category,from:f.kind==='in'?null:f.acct,to:f.kind==='in'?f.acct:f.kind==='move'?f.to:null})
   }
   copy.inbox=copy.inbox.filter(y=>y.id!==i)
  })
 },'ยืนยันตามประเภทที่เลือก')
 const form=pop.querySelector('form')
 form.elements.kind.onchange=()=>{
  const k=form.elements.kind.value
  form.elements.acct.closest('label').hidden=k==='due'||!!(k.startsWith('bill_')&&b.bills[+k.slice(5)].card)
  form.elements.to.closest('label').hidden=k!=='move'
  form.elements.category.closest('label').hidden=k!=='out'
  form.querySelector('[type=submit]').textContent=k==='due'?'เก็บเป็นบิลรอจ่าย':'ยืนยันลงบัญชี'
 }
 form.elements.kind.onchange()
}

function home(){
 const feed=card('รายการล่าสุด',records(monthList().slice(0,5)),btn('ดูทั้งหมด','list','link','next'))
 const first=forecast(d)[0]
 const shortcut=conn&&!sourceBook?btn('ตรวจสัญญาหนี้จากแอปเดิม','audit','soft full','list'):''
 return columns(hero()+actions()+btn('งบต่อวันและเงินกันเดินทาง','allocation','soft full')+inboxButton()+assistantCard()+(sourceBook&&conn?soonBills()+billSummary(cycleBook(sourceBook.current),true):btn("เช็กลิสต์จ่ายบิล","bills","soft full","bills"))+debtPanel()+shortcut+(first.min<0?btn('ยอดอาจติดลบเดือนนี้ · ดูแผน','chart','warn full'):'')+(pref.noAccounts?'':accounts(true)),(pref.noSummary?'':stats())+(pref.position?snapshot():'')+(pref.noRecent?'':feed)+(pref.forecast?projection():'')+(pref.categories?categories():''))
}
function list(){
 const tabs=[['all','ทั้งหมด'],...Object.entries(kinds).slice(0,4)]
 const items=monthList().filter(x=>filter==='all'||typeOf(x)===filter)
 return columns(stats()+actions()+inboxButton(),card('สมุดรายการ','<div class="tabs">'+tabs.map(([k,t])=>btn(t,'filter:'+k,filter===k?'soft':'link')).join('')+'</div>'+records(items),btn('เพิ่ม','new','link','plus')))
}
function bank(){
 const rules=d.rules.map(r=>row(r.title,fmt(r.n),r.enabled?'ครั้งถัดไป '+thai(r.next):'หยุดแล้ว','toggle:'+r.id,marker('rule'))).join('')
 return columns(accounts()+actions(),card('รายการประจำ',rules+'<p>เปิดสมุดแล้วระบบจะบันทึกงวดที่ถึงกำหนดให้ เดือนสั้นใช้วันสุดท้าย แตะรายการเพื่อหยุดหรือเปิดใหม่</p>',btn('เพิ่ม','rule','link','plus'))+card('เงินรวมทุกบัญชี',row('ยอดวันนี้',fmt(position(d).cash),'รวมบัตรเครดิตที่มียอดติดลบ')))
}
function debts(){
 const totals=position(d)
 const loans=d.debts.map(l=>{
  const x=accrue(d,l),pct=Math.floor(100*(l.n-x.n)/l.n)
  return `<button class="loan" data-act="detail:${l.id}"><span class="between"><strong>${esc(l.title)}</strong><b>${fmt(x.n+x.owed)}</b></span><progress max="100" value="${pct}"></progress><small>คืนเงินต้น ${pct}% · ${x.r}% ต่อปี · ทุกวันที่ ${l.day}</small></button>`
 }).join('')
 return columns(snapshotPanel(d.snapshots?.at(-1),'debt')+debtPanel(true)+btn('ดูสัญญาเดิมจากชีต','portfolio','soft full','list')+card('ยอดหนี้ในสมุดนี้',(!d.debts.length?'<p class="risk">ยังไม่มีสัญญาในสมุดนี้ ยอดรวมอาจไม่ครบ</p>':'')+'<div class="figure">'+fmt(totals.debt)+'</div>'+row('ยอดบัตรเครดิต',fmt(totals.card))+row('ค่างวดต่อเดือน',fmt(totals.dues),'ตามสัญญาและค่าที่ระบุในแผน'))+card('สัญญาของฉัน',loans||'<p>เพิ่มเฉพาะสินเชื่อที่ไม่ซ้ำกับบัญชีบัตร</p>',btn('เพิ่มหนี้','loan','link','plus')),card('ประวัติการจ่าย',records(d.tx.filter(t=>t.loan).sort((a,b)=>b.date.localeCompare(a.date)))))
}
function detail(l){
 const x=accrue(d,l),pct=Math.round(100*(l.n-x.n)/l.n)
 let next=day(ym(),l.day)
 if(next<today())next=day(shift(ym(),1),l.day)
 modal(l.title,'<div class="figure">'+fmt(x.n+x.owed)+'</div><progress max="100" value="'+pct+'"></progress><small>คืนเงินต้น '+pct+'% · วันครบกำหนดตามปฏิทิน '+thai(next)+'</small>'+row('เงินต้นเริ่มต้น',fmt(l.n),thai(l.start))+row('เงินต้นเหลือ',fmt(x.n))+row('ดอกค้างถึงวันนี้',fmt(x.owed),x.r+'% ต่อปี')+row('ค่างวด',fmt(l.payment))+l.steps.map(r=>row(thai(r.date),r.rate+'%')).join('')+'<div class="pair">'+btn('แก้สัญญา','loan:'+l.id)+(x.n+x.owed?btn('จ่าย / โปะ','pay:'+l.id,'solid'):'จ่ายครบแล้ว')+'</div>'+x.rows.reverse().map(r=>row(thai(r.date),fmt(r.n),'ต้น '+fmt(r.principal)+' · ดอก '+fmt(r.fee),'txn:'+r.id)).join(''))
}
function snapshot(){
 const p=overview(),inc=monthly(ym(),'in')
 return card('ฐานะวันนี้',row('ทรัพย์สินสุทธิ',fmt(p.worth),p.warning)+row('หนี้รวม',fmt(p.debt),'รวมบัตร '+fmt(p.card))+row('ภาระหนี้ต่อรายได้',inc?(p.dues*100/inc).toFixed(1)+'%':'ไม่มีรายรับ','ค่างวด '+fmt(p.dues)+' ÷ รายรับเดือนนี้ '+fmt(inc)),btn('ปรับแผน','plan','link'))
}
function breakdown(){
 return cats.map((g,i)=>({g,i,n:sum(monthList().filter(t=>typeOf(t)==='out'&&category(t)===g),t=>t.n),cap:d.plan?.limits?.[g]||0})).sort((a,b)=>b.n-a.n)
}
function categories(){
 const groups=breakdown(),total=monthly(m,'out'),last=monthly(shift(m,-1),'out')
 let offset=0
 const stops=groups.filter(c=>c.n).map(c=>{const start=offset;offset+=c.n/total*100;return 'var(--c'+c.i+') '+start+'% '+offset+'%'}).join(',')
 const ring=total?`<button class="ring" data-act="filter:out" style="background:conic-gradient(${stops})"><span>รายจ่าย<b>${fmt(total)}</b></span></button><p>มากสุด · ${groups[0].g} ${Math.round(groups[0].n/total*100)}% ${last?' · เทียบเดือนก่อน '+(total>=last?'+':'')+fmt(total-last):''}</p>`:'<p>ยังไม่มีรายจ่ายในเดือนนี้</p>'
 return card('การใช้เงิน',ring+groups.filter(c=>c.n||c.cap).map(c=>row(c.g,fmt(c.n),c.cap?'งบ '+fmt(c.cap)+' · '+(c.n>c.cap?'เกิน ':'เหลือ ')+fmt(Math.abs(c.cap-c.n)):'ดูรายการ','cat:'+c.i,'<i class="dot" style="background:var(--c'+c.i+')"></i>')).join('')+'<small>หมวดเดิมประเมินจากชื่อ แตะรายการเพื่อเปลี่ยนหมวด</small>',btn('ตั้งงบ','limits','link'))
}
function warning(rows){
 const bad=rows.find(x=>x.min<0)
 return bad?'<p class="risk">อาจติดลบใน'+thai(bad.m,true)+' · ต่ำสุด '+fmt(bad.min)+'</p>':'<p>ไม่พบยอดติดลบตามข้อมูลที่บันทึก</p>'
}
function projection(){
 const rows=forecast(d),max=Math.max(1,...rows.map(x=>x.cash)),min=Math.min(0,...rows.map(x=>x.cash)),y=n=>12+(max-n)/(max-min)*102
 const points=rows.map((x,i)=>i*30+','+y(x.cash)).join(' ')
 return card('คาดการณ์ 12 เดือน',`<small>เฉพาะสมุดและแผนเดิม ไม่รวมสัญญาจากชีตหรือแผนโปะ</small><div id="point">${row(thai(rows[12].m,true),fmt(rows[12].cash),'เงินปลายเดือน')}</div><svg class="trend" viewBox="-7 0 374 125" role="img" aria-label="แนวโน้มเงินคงเหลือ"><polygon points="0,120 ${points} 360,120" fill="currentColor" opacity=".10"/><path d="M0 ${y(0)}H360" stroke="currentColor" opacity=".4" stroke-dasharray="3 4"/><polyline fill="none" points="${points}" stroke="currentColor" stroke-width="3"/>${rows.map((x,i)=>`<g data-act="point:${i}"><circle cx="${i*30}" cy="${y(x.cash)}" r="4" fill="${x.cash<0?'var(--red)':'currentColor'}"/><circle cx="${i*30}" cy="${y(x.cash)}" r="13" fill="transparent"/></g>`).join('')}</svg><input type="range" aria-label="เลือกเดือนคาดการณ์" min="0" max="12" value="12" id="slider">${warning(rows)}<div class="pair">${btn('ปรับแผน','plan')+btn('ลองซื้อ / ผ่อน','trial','solid')}</div><details><summary>ยอดรายเดือนและวิธีคำนวณ</summary><p>นับรายการประจำและค่างวดค้างของเดือนนี้ ตั้งแต่เดือนหน้าหักรายจ่ายเสริมต้นเดือนและบวกรายได้เสริมสิ้นเดือน วันเดียวกันหักรายจ่ายก่อน</p>${rows.map(x=>row(thai(x.m,true),fmt(x.cash),'รับ '+fmt(x.income)+' · จ่าย '+fmt(x.spent)+' · หนี้ '+fmt(x.paid))).join('')}</details>`)
}
let highestFirst=true
const monthLabel=x=>new Date(x+'-01').toLocaleDateString('th-TH',{month:'short',timeZone:'UTC'})
function outlook(){
 return outlook12(d,overview(),conn&&sourceBook?cycleBook(sourceBook.current).bills:[],highestFirst)
}
function bars12(rows,projected=false){
 const max=Math.max(1,...rows.map(x=>projected?x.debt:Math.max(x.income,x.out+x.paid)))
 return '<div class="bars12">'+rows.map((x,i)=>{
  const available=projected||x.count
  const bar=(n,c)=>'<i class="'+c+'" style="height:'+Math.max(n?1:0,n/max*100)+'%"></i>'
  const title=thai(x.m,true)+' '+(!available?'ไม่มีข้อมูล':projected?fmt(x.debt):'สุทธิ '+fmt(x.net))
  return '<button type="button" title="'+esc(title)+'" aria-label="'+esc(title)+'" data-act="'+(projected?'future':'past')+':'+i+'"><span>'+(available?projected?bar(x.debt,'principal'):bar(x.income,'earn')+bar(x.out+x.paid,'expense'):'–')+'</span><small>'+monthLabel(x.m)+'</small></button>'
 }).join('')+'</div>'
}
function paymentsByMonth(){
 const payments=conn&&sourceBook&&comparison?comparison.contracts.flatMap(x=>x.payments||[]):[]
 return history12(d,m).map(x=>{
  const hits=payments.filter(p=>p.date.startsWith(x.m))
  return {m:x.m,count:hits.length,n:sum(hits,p=>p.n)}
 }).filter(x=>x.count)
}
function historyPanel(){
 const rows=history12(d,m),known=rows.filter(x=>x.count),net=sum(known,x=>x.net)
 const income=sum(known,x=>x.income),out=sum(known,x=>x.out),paid=sum(known,x=>x.paid)
 const previous=rows.slice(-4,-1).filter(x=>x.count),avg=previous.length?Math.round(sum(previous,x=>x.out)/previous.length):0
 const cur=rows[11]
 return card('เงินเข้าและออกย้อนหลัง', '<small>'+thai(rows[0].m,true)+' – '+thai(m,true)+' · มีข้อมูล '+known.length+'/12 เดือน</small>'+
 '<div class="flow-total"><small>สุทธิในสมุด</small><b>'+fmt(net)+'</b></div>'+
 '<div class="legend7"><span>รับ</span><span>จ่ายรวมชำระหนี้</span></div>'+bars12(rows)+
 '<small>แตะแท่งเพื่อดูเดือนนั้น · ขีดหมายถึงไม่มีรายการ</small>'+
 row('รับรวม',fmt(income))+row('จ่ายทั่วไป',fmt(out))+row('ชำระหนี้ในสมุด',fmt(paid))+
 '<small>ไม่รวมเงินโอนและบิลที่ติ๊กสถานะอย่างเดียว ประวัติเดิมอาจไม่ครบ โดยเฉพาะบิลก่อนย้ายระบบ</small>')+
 (paymentsByMonth().length?card('ประวัติชำระตามสัญญาชีต','<small>รวมจ่ายนอกรอบ ใช้ตรวจเทียบแยกจากกราฟ เพื่อไม่บวกซ้ำกับสมุด</small>'+paymentsByMonth().map(x=>row(thai(x.m,true),fmt(x.n),x.count+' รายการ')).join('')):'')+
 card('พฤติกรรมเดือนที่เลือก',cur.count?row('รายจ่ายทั่วไป',fmt(cur.out),avg?'เทียบค่าเฉลี่ย '+previous.length+' เดือนก่อนที่มีข้อมูล '+(cur.out>=avg?'+':'')+fmt(cur.out-avg):'ยังไม่มีฐานเปรียบเทียบ')+
 row('เงินเหลือจากรายรับ',cur.income?(cur.net*100/cur.income).toFixed(1)+'%':'ไม่มีรายรับ',thai(m,true)+(m===ym()?' · เดือนยังไม่สิ้นสุด':''))+
 (breakdown().filter(x=>x.cap&&x.n>x.cap).map(x=>row(x.g,fmt(x.n-x.cap),'เกินงบที่ตั้งไว้','cat:'+x.i)).join('')||''):'<p>ยังไม่มีข้อมูลในเดือนนี้</p>')
}
function futurePanel(){
 const p=overview(),f=outlook(),last=f.periods[11],risk=f.periods.find(x=>x.free<0)
 const status=p.daily<0?'เงินก่อนวันเงินออกไม่พอ':!f.income?'ยังไม่ได้ระบุรายได้':risk?'มีรอบที่เงินอาจติดลบ':'เงินไม่ติดลบตามแผน'
 return card('สุขภาพการเงินวันนี้',row(status,fmt(p.cash-p.before-p.buffer),'คงเหลือก่อน '+thai(p.payday))+
 row('ภาระหนี้ต่อรายได้ตามแผน',f.income?(p.dues*100/f.income).toFixed(1)+'%':'รอรายได้',p.warning)+
 row('เงินหลังกันออมใน 12 รอบ',f.income?fmt(last.free):'รอรายได้',!f.income?'จำลองด้วยรายได้ศูนย์จนกว่าจะกรอกแผน':risk?'ติดลบครั้งแรกในแผน '+thai(risk.m,true):'ตามงบที่ระบุ')+btn('ปรับเงินเดือนและงบโปะ','budget','soft full'))+
 card('หนี้คงเหลือจำลอง', '<div class="pair">'+btn('ดอกสูงก่อน','avalanche',highestFirst?'solid':'soft')+btn('ยอดน้อยก่อน','snowball',highestFirst?'soft':'solid')+'</div>'+
 (f.count?row('หลัง 12 รอบ',fmt(last.debt),'จาก '+fmt(f.initial)+' · '+f.count+' สัญญาที่ทราบยอดและค่างวด')+bars12(f.periods,true):'<p>ยังไม่มีสัญญาที่ทราบทั้งยอดและค่างวด</p>')+
 '<small>เริ่มรอบเงินเดือนถัดไป คิดอัตราปัจจุบันหาร 12 ไม่กู้เพิ่ม ทบงบผ่อนที่จบแล้วไปหนี้ถัดไป ไม่รวมยอดรอตรวจและค่าปรับแยก</small>'+btn('เปรียบเทียบแผนปลดหนี้','strategy','link'))+
 card('กระแสเงินสด 12 รอบ', (!f.income?'<p class="risk">ยังไม่ตั้งรายได้ ตัวเลขด้านล่างสมมติว่ารับ 0 บาท</p>':'')+'<small>แตะดูรายรับ รายจ่าย หนี้ และเงินออมของแต่ละรอบ</small>'+
 f.periods.map((x,i)=>row(thai(x.m,true),fmt(x.free),'สุทธิรอบนี้ '+(x.net>0?'+':'')+fmt(x.net),'future:'+i)).join('')+
 '<small>ใช้เงินเดือนแทนรายรับประจำเมื่อกรอกไว้ บวกรายได้เพิ่ม ใช้บิลเงินสดรอบนี้และรายการประจำคงที่ทุกเดือน ตัดชื่อบิลที่ตรงกับรายจ่ายประจำ ไม่นับยอดบัตรซ้ำ ตรวจงบอื่นไม่ให้ซ้ำกับบิล</small>')
}
function analyticDetail(i,projected){
 const x=projected?outlook().periods[i]:history12(d,m)[i]
 modal(thai(x.m,true),!projected&&!x.count?'<p>ไม่มีรายการรับ จ่าย หรือชำระหนี้ในสมุด</p>':
 row('รับ',fmt(x.income))+row('จ่ายทั่วไป',fmt(projected?x.cost:x.out))+row('ชำระหนี้',fmt(x.paid))+
 (projected?row('กันออม',fmt(x.saving))+row('คงเหลือสะสม',fmt(x.free)):'')+row('สุทธิ',fmt(x.net))+
 (projected?'':btn('ดูรายการเดือนนี้','jumpmonth:'+x.m,'soft full')))
}


const wages={salary:'ฐานเงินเดือน',travel:'ค่าเดินทาง / ค่าเสื่อมรถ',allowance:'เบี้ยเลี้ยง',emoluments:'เงินเพิ่ม',ot:'OT',bonus:'โบนัส',other:'รายได้อื่น',tax:'ภาษีหัก ณ ที่จ่าย',sso:'ประกันสังคม',pvd:'กองทุนสำรองเลี้ยงชีพ',loan:'หักเงินกู้',deduct:'หักอื่น'}
const oldData=k=>conn&&sourceBook?sourceDocs?.['fin/'+k]?.data||{}:{}
const knownAmount=v=>v==null||v===''||!Number.isFinite(+v)?'รอตรวจ':fmt(cents(v))
function payRecords(){
 const months=new Map()
 const add=(x,src)=>{if(/^\d{4}-(0[1-9]|1[0-2])$/.test(x?.ym))months.set(x.ym,{...x,src})}
 for(const x of oldData('history').months||[])add({...x,total_income:x.gross,total_expense:x.ded},'ประวัติเดิม')
 if(conn&&sourceBook)for(const [key,doc] of Object.entries(sourceDocs))if(key.startsWith('cycles/')&&doc.data?.slip)add({...doc.data.slip,ym:key.slice(7)},'สลิปในรอบ')
 for(const x of oldData('slips').months||[])add(x,'สลิปเดิม')
 for(const x of Object.values(d.wages||{}))add(x,'สมุดนี้')
 return [...months.values()].sort((a,b)=>b.ym.localeCompare(a.ym))
}
function payrollHistory(){
 const xs=payRecords()
 const years=[...new Set(xs.map(x=>x.ym.slice(0,4)))]
 const details=x=>Object.entries({...wages,allow:'รายได้เสริมรวมตามประวัติ',total_income:'รายได้รวม',total_expense:'หักรวม',net:'รับสุทธิ'}).filter(([k])=>x[k]!=null).map(([k,t])=>row(t,knownAmount(x[k]))).join('')
 modal('เงินเดือนและสวัสดิการ',btn('อ่านสลิปจากข้อความ / เพิ่มเดือน','wage','solid full')+
 '<p>เดือนเดียวกันใช้ข้อมูลในสมุดก่อนสลิปเดิมและประวัติ ไม่ลงเงินเข้าบัญชีซ้ำ</p>'+
 (years.map(y=>{
 const list=xs.filter(x=>x.ym.startsWith(y))
 return head('ปี '+(+y+543)+' · '+list.length+' เดือน')+['net','bonus','tax','sso','pvd'].map(k=>{
 const matches=list.filter(x=>x[k]!=null&&x[k]!==''&&Number.isFinite(+x[k]))
 return row(wages[k]||'สุทธิรวม',matches.length?fmt(sum(matches,x=>cents(x[k]))):'รอตรวจ',matches.length+' เดือนที่มีข้อมูล')
 }).join('')+list.map(x=>'<details><summary>'+thai(x.ym,true)+' · '+knownAmount(x.net)+' · '+x.src+'</summary>'+details(x)+(x.src==='สมุดนี้'?btn('แก้สลิป','wage:'+x.ym):'')+'</details>').join('')
 }).join('')||'<p>ยังไม่มีสลิปในสมุด ลองซิงก์ข้อมูลเดิม</p>')+
 head('อัตราสุทธิจาก Legacy')+(oldData('config').salarySteps||[]).map(x=>row(x.from,knownAmount(x.net),x.est?'ประมาณการ':'')).join('')+btn('ตั้งเงินเดือนในแผน','budget','soft full'))
}
function wageForm(month){
 const old=d.wages?.[month]||{}
 modal('ตรวจสลิปเงินเดือน','<label>วางข้อความจากสลิป<textarea name="raw" rows="4" maxlength="20000" style="width:100%"></textarea></label>'+btn('อ่านตัวเลขจากข้อความ','readwage','soft full')+
 '<small>ตรวจเดือนและตัวเลขทุกครั้ง ช่องว่างใช้ศูนย์ ไม่เก็บข้อความต้นฉบับ</small>'+
 input('month','เดือนที่รับ','month',month||ym(),'required max="'+ym()+'"')+
 Object.entries(wages).map(([k,t])=>money(k,t,old[k]??0,0)).join('')+
 money('net','ยอดสุทธิเพื่อตรวจสอบ',old.net??'',0),async f=>{
 const x={ym:f.month}
 for(const k in wages)x[k]=+f[k]
 const total=keys=>sum(keys,k=>cents(x[k]))
 x.total_income=total(Object.keys(wages).slice(0,7))/100
 x.total_expense=total(Object.keys(wages).slice(7))/100
 x.net=+f.net
 check(x.total_income>0&&cents(x.total_income)-cents(x.total_expense)===cents(x.net),'ยอดสุทธิไม่ตรง ตรวจรายได้และรายการหัก')
 if(payRecords().some(v=>v.ym===x.ym))check(confirm('มีข้อมูลเดือนนี้แล้ว ใช้สลิปนี้แทนในสมุดหรือไม่?'),'ยกเลิกแล้ว')
 await change(copy=>{copy.wages||={};copy.wages[x.ym]=x})
 setTimeout(payrollHistory,0)
 },'บันทึกประวัติ')
 if(month)pop.querySelector('[name=month]').readOnly=true
}
function readWage(){
 const fields=pop.querySelector('form').elements
 const raw=fields.namedItem('raw').value
 const labels={salary:'ฐานเงินเดือน|เงินเดือน|(?:basic )?salary',travel:'ค่าเดินทาง|ค่าเสื่อมรถ|travel(?:ing|ling)?',allowance:'เบี้ยเลี้ยง|allowance',emoluments:'emoluments|เงินเพิ่ม',ot:'ค่าล่วงเวลา|OT|overtime',bonus:'โบนัส|bonus',other:'รายได้อื่น|other income',tax:'ภาษี(?:หัก ณ ที่จ่าย)?|(?:withholding )?tax',sso:'ประกันสังคม|social security|SSO',pvd:'กองทุนสำรองเลี้ยงชีพ|PVD|provident fund',loan:'หักเงินกู้|student loan',deduct:'หักอื่น|other deductions',net:'รับสุทธิ|เงินสุทธิ|net (?:pay|income(?: balance)?)'}
 let found=0
 for(const [k,label] of Object.entries(labels)){
 const hit=raw.match(new RegExp('(?:^|\\s)(?:'+label+')[ \\t:฿]+([0-9,]+(?:\\.\\d{1,2})?)(?=\\s|$)','i'))
 fields.namedItem(k).value=hit?hit[1].replaceAll(',',''):k==='net'?'':0
 if(hit)found++
 }
 pop.querySelector('.error').textContent='พบ '+found+' ช่อง · ตรวจเดือนและช่องที่อ่านไม่ได้ก่อนบันทึก'
}

const assets17={house:'มูลค่าบ้าน',fund:'กองทุนและหุ้นที่ยังถืออยู่',pvd:'PVD ที่มีสิทธิ์',owed:'ลูกหนี้รอรับคืน',advance:'เงินทดรองรอเบิก',deposit:'มัดจำที่ยังต้องคืน'}
function assetDelta(a={}){
 return sum(Object.keys(assets17),k=>(k==='deposit'?-1:1)*(a[k]||0))
}
function assetBook(){
 const inv=oldData('invest'),a=d.assets17||{},p=overview()
 const sts=[...(inv.statements||[])].sort((a,b)=>String(b.ym).localeCompare(String(a.ym)))
 const leases=(oldData('rental').items||[]).filter(x=>x.lease)
 const pv=[...(oldData('pvd').statements||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0]
 const total=xs=>sum(xs||[],x=>cents(x.amount||0))
 const due=(oldData('owed').people||[]).map(x=>row(x.name||'ลูกหนี้',fmt(total(x.items)-total(x.receipts)),'ยอดยืมลบยอดคืนตามชีต')).join('')
 const additions=assetDelta(a)
 modal('ทรัพย์สินและบ้านเช่า',row('สุทธิก่อนรวมยอดยืนยัน',fmt(p.worth-additions),'รวมทรัพย์สินอื่นในแผนแล้ว · '+p.warning)+row('สุทธิรวมยอดยืนยัน',fmt(p.worth),'รวมรายการด้านล่างที่บันทึกแล้ว')+
 head('อ้างอิงจาก Legacy')+'<small>ยังไม่นำไปบวกอัตโนมัติ ตรวจรายการที่ขายแล้วและยอดที่รวมไว้ในบัญชี</small>'+
 row('มูลค่าบ้าน',knownAmount(inv.houseValue))+
 leases.map(h=>row(h.name||'บ้านเช่า',knownAmount(h.lease.rent),'ค่าเช่าต่อเดือน')+row('เงินประกันตามสัญญา',knownAmount(h.lease.deposit),'ตามแผนถึงวันนี้ '+(h.depositPlan?.length?fmt(total(h.depositPlan.filter(x=>x.date<=today()))):'รอตรวจ'))+row('ค่าเช่าล่วงหน้า',knownAmount(h.lease.advance),h.lease.advanceUsed?'ใช้แล้ว':'ตรวจการรับจริง')).join('')+
 (pv?row('PVD ส่วนตัวรวมผลตอบแทน',fmt(cents(pv.my||0)+cents(pv.my_gain||0)),pv.date)+row('ส่วนบริษัทก่อนตรวจสิทธิ์',fmt(cents(pv.co||0)+cents(pv.co_gain||0))):'')+
 due+'<details><summary>Dime · '+sts.length+' รอบ</summary>'+sts.map(x=>row(x.ym,knownAmount(x.total),'ต้นทุนตามเอกสาร '+(x.fundCost==null&&x.stockCostTHB==null?'รอตรวจ':fmt(cents(x.fundCost||0)+cents(x.stockCostTHB||0))))).join('')+'</details>'+
 head('ยืนยันยอดเพิ่มเติม')+'<p>กรอกเฉพาะส่วนที่ยังไม่นับในสมุดหรือแผน เงินมัดจำหักออกจากสุทธิ ช่องศูนย์ไม่มีผลต่อยอด</p>'+
 Object.entries(assets17).map(([k,t])=>money(k,t,(a[k]||0)/100,0)).join('')+
 money('dca','DCA เพิ่มต่อเดือนสำหรับจำลองเท่านั้น',(a.dca||0)/100,0),
 async f=>{await change(copy=>{copy.assets17=Object.fromEntries(Object.keys({...assets17,dca:0}).map(k=>[k,cents(f[k])]))});setTimeout(assetBook,0)},'บันทึกและคำนวณใหม่')
}
function simulate17(base,o){
 let delta=0
 return base.map((x,i)=>{
 const cut=Math.round(o.salary*o.drop/100)+(i<o.vacant?o.rent:0)
 const extra=(i===o.when?o.bonus:0)-(i===0?o.trip:0)-o.dca
 delta+=extra-cut
 return {...x,change:extra-cut,after:x.free+delta}
 })
}
function scenarios(){
 const p=overview(),base=outlook().periods
 const salary=d.plan?.salary||0
 const trip=d.trip?.until===p.payday?d.trip.amount:0
 modal('จำลอง 12 รอบเงินเดือน',row('รายรับต่อรอบในแผน',fmt(base[0].income),'เงินเดือนที่ตั้งไว้ '+fmt(salary))+
 row('ฐานก่อนรอบแรก',fmt(base[0].free-base[0].net),'รวมทุกบัญชีและบัตร หักภาระก่อนเงินออกและงบกันไว้')+
 '<p>เริ่มจากแผนเดิม ใช้เฉพาะส่วนต่างที่ยังไม่รวมไว้ ผลจำลองไม่เปลี่ยนยอดจริง</p>'+
 input('drop','เงินเดือนลดลง (%)','number',0,'required min="0" max="100" step="0.01"')+
 money('rent','ค่าเช่าที่รวมในรายรับต่อเดือนแล้ว',0,0)+
 input('vacant','ไม่มีผู้เช่ากี่รอบตั้งแต่รอบแรก','number',0,'required min="0" max="12" step="1"')+
 money('bonus','โบนัสสุทธิที่ยังไม่รวม',0,0)+select('when','รอบที่รับโบนัส',base.map((x,i)=>[String(i),thai(x.m,true)]),'0')+
 money('trip','เดินทางและค่าใช้จ่ายพิเศษรอบแรก',trip/100,0)+money('dca','DCA เพิ่มต่อรอบ',(d.assets17?.dca||0)/100,0)+
 btn('คำนวณเปรียบเทียบ','run17','solid full')+'<div id="result17" aria-live="polite"></div>'+
 btn('ลองซื้อสดหรือผ่อน','trial','soft full')+btn('เปรียบเทียบวิธีโปะหนี้','strategy','soft full'))
 pop.querySelector('form').oninput=()=>{pop.querySelector('#result17').textContent=''}
}
function run17(){
 const form=pop.querySelector('form')
 if(!form.reportValidity())return
 const f=Object.fromEntries(new FormData(form)),base=outlook().periods,salary=d.plan?.salary||0
 const out=pop.querySelector('#result17')
 if(+f.drop&&!salary){out.textContent='ตั้งเงินเดือนในแผนก่อนจำลองรายได้ลดลง';return}
 if(+f.vacant&&(!+f.rent||cents(f.rent)>base[0].income-salary)){out.textContent='ตรวจค่าเช่าที่รวมในรายได้เพิ่มเติมก่อนจำลอง';return}
 const xs=simulate17(base,{salary,drop:+f.drop,rent:cents(f.rent),vacant:+f.vacant,bonus:cents(f.bonus),when:+f.when,trip:cents(f.trip),dca:cents(f.dca)})
 const first=xs.find(x=>x.after<0)
 out.innerHTML=head('เงินคงเหลือปลายรอบ')+row('รอบแรกที่ติดลบ',first?thai(first.m,true):'ไม่พบใน 12 รอบ',overview().warning)+row('ต่ำสุดปลายรอบ',fmt(Math.min(...xs.map(x=>x.after))),'ยังไม่ตรวจเงินขาดระหว่างเดือน')+
 xs.map(x=>row(thai(x.m,true),fmt(x.after),'เดิม '+fmt(x.free)+' · เปลี่ยนในรอบ '+fmt(x.change))).join('')
 out.scrollIntoView({block:'start'})
}
function planning17(){
 return card('วางแผนการเงิน',btn('รายได้ ภาษี และสวัสดิการ','payroll17','soft full')+btn('ทรัพย์สินและบ้านเช่า','assets17','soft full')+btn('จำลอง 12 รอบเงินเดือน','scenarios17','solid full'))
}

function chart(){
 return columns(planning17()+assistantCard()+historyPanel()+categories()+snapshot()+card('รายงาน '+thai(m,true),'<div class="pair">'+btn('Excel','excel','soft','save')+btn('พิมพ์ / PDF','pdf','soft','save')+'</div><small>รายงานไม่เข้ารหัส เก็บในที่ส่วนตัว</small>'),futurePanel())
}
const models={monthly_interest:'สินเชื่อดอกเบี้ยรายเดือน',schedule:'ตารางผ่อนเฉพาะสัญญา',revolving:'วงเงินหมุนเวียน',installment:'ผ่อนสินค้า',statement:'ใบแจ้งยอด',frozen:'หนี้หยุดดอก',limit:'วงเงิน'}
async function audit(onlyDebts=false){
 check(conn&&navigator.onLine,'เชื่อมชีตและเปิดอินเทอร์เน็ตก่อน')
 check(!dirty(),'กรุณาซิงก์รายการที่ค้างก่อนตรวจ')
 const {packet,docs}=await read(conn)
 check(packet?._w===stored.packet._w,'ข้อมูลคนละรุ่น กดซิงก์ก่อนตรวจ')
 readSource(docs)
 comparison=reconcile(d,docs)
 const {contracts,balances,hasAccounts,hasDebts,matched,missing,skipped,unmatched}=comparison
 const accountRows=balances.map(x=>row(x.title,Number.isSafeInteger(x.open)?fmt(x.open):'ตรวจยอดเดิม',!x.match?'ไม่พบชื่อในสมุด':!Number.isSafeInteger(x.open)?'ตรวจยอดเดิม':x.open===balance(d,x.match.id)?'ยอดคงเหลือตรงกัน':'ในสมุด '+fmt(balance(d,x.match.id))+' · ส่วนต่าง '+fmt(balance(d,x.match.id)-x.open))).join('')
 const debtRows=contracts.map((x,i)=>row(x.title,x.linked?'จับคู่แล้ว':x.same?'ชื่อใกล้เคียง':'ตรวจสอบ',models[x.model]||'สัญญาเดิม','review:'+i)).join('')
 if(onlyDebts)return portfolio()
 const duplicateCount=xs=>xs.length-new Set(xs).size
 modal('ตรวจเทียบข้อมูลเดิม',row('บัญชีที่ยังจับคู่ไม่ได้',String(balances.filter(x=>!x.match).length))+row('สัญญาที่ยังไม่เชื่อม',String(contracts.filter(x=>!x.linked).length))+row('ชื่อบัญชีเดิมซ้ำ',String(duplicateCount(balances.map(x=>String(x.title).trim().toLowerCase()))))+row('รหัสสัญญาเดิมซ้ำ',String(duplicateCount(contracts.map(x=>x.ref).filter(Boolean))))+'<p>เทียบกับข้อมูลแอปเดิมล่าสุด ไม่เปลี่ยนยอดอัตโนมัติ</p>'+head('หนี้เดิม · '+(hasDebts?contracts.length:'ไม่พบข้อมูล'))+debtRows+
 '<p>แตะสัญญาเพื่อดูประวัติชำระจากชีตหรือจับคู่</p>'+head('ประวัติที่นำเข้า')+row('ตรงกัน',matched+' รายการ')+row('พบเฉพาะฝั่งเดิม',missing+' รายการ')+row('พบเฉพาะประวัติในสมุด',unmatched+' รายการ')+row('ข้ามตอนนำเข้า',skipped+' รายการ')+
 (comparison.negativeLoans?row('รายการสินเชื่อติดลบ',comparison.negativeLoans+' รายการ','ดูรายการที่ผูกกับสัญญาได้ด้านบน'):'')+
 (comparison.negativeMoves?row('รายการเคลื่อนไหวติดลบ',comparison.negativeMoves+' รายการ'):'')+
 (comparison.badDates?row('วันที่ไม่ครบหรือไม่ถูกต้อง',comparison.badDates+' รายการ'):'')+
 '<small>ตรวจวันที่ ประเภท ชื่อ และยอด รวมรายการซ้ำ ไม่รวมบิลและไฟล์แนบ</small>'+head('บัญชีเดิม · '+(hasAccounts?balances.length:'ไม่พบข้อมูล'))+'<p>ตัวเลขขวาคือยอดแอปเดิม เทียบกับยอดตั้งต้นของชื่อเดียวกัน ยอดอาจต่างหากมีการแก้ไขภายหลัง</p>'+accountRows)
}
function portfolio(){
 const list=comparison.contracts
 modal('สัญญาเดิมจากชีต · '+list.length,'<p>แตะเพื่อดูรายละเอียด ยอดจากชีตเดิมไม่ถูกบวกซ้ำในสมุด</p>'+ (list.map((x,i)=>row(x.title,'›',(models[x.model]||'สัญญาเดิม')+(x.linked?' · จับคู่แล้ว':'')+(x.payments?.length?' · ชำระ '+x.payments.length+' ครั้ง':''),'review:'+i)).join('')||'<p>ไม่พบสัญญาในข้อมูลที่ได้รับ</p>')+btn('ตรวจข้อมูลเดิมและสัญญาหนี้','audit','soft full'))
}
function reviewDebt(source){
 check(source?.ref,'สัญญานี้ไม่มีรหัสอ้างอิง')
 const existing=[...d.debts,...d.accounts.filter(a=>a.type==='บัตรเครดิต')]
 const candidates=existing.filter(a=>!a.sourceDebt||a.sourceDebt===source.ref)
 const o=source.original||{}
 const calc=sourceBook?.rows.find(x=>x.ref===source.ref)
 const body=profileDetails(source.ref,calc)+'<p>'+esc(models[source.model]||'สัญญาเดิม')+'</p>'+
 (calc?row('ยอดประมาณตามรอบล่าสุด',calc.n==null?'รอตรวจ':fmt(calc.n),calc.remark)+
 (calc.interest!=null?row('ดอกและค่าธรรมเนียมประมาณต่องวด',fmt(calc.interest)):'')+
 (calc.arrears?row('ยอดค้างแยกตามข้อมูลเดิม',fmt(calc.arrears),'ยังไม่บวกซ้ำในยอดรวม'):'')+
 (calc.due?row(calc.estimated?'วันวางแผนจ่าย':'วันครบกำหนด',thai(calc.due),calc.pay?fmt(calc.pay):''):''):'')+
 (Number.isSafeInteger(o.principal)?row('เงินต้นที่บันทึกไว้',fmt(o.principal),o.cycle?'รอบ '+o.cycle:'ไม่ระบุรอบ'):'')+
 (Number.isSafeInteger(o.payment)?row('ค่างวดที่บันทึกไว้',fmt(o.payment)):'')+
 (Number.isFinite(o.annualRate)?row('ดอกเบี้ยต่อปี',o.annualRate+'%'):'')+
 (source.split?head('ใบเสร็จ '+thai(source.split.date))+row('ตัดเงินต้น',fmt(source.split.principal))+row('ดอกเบี้ย',fmt(source.split.interest)):'')+
 head('ประวัติจากรอบบัญชีเดิม')+
 (source.payments?.map(p=>row(thai(p.date),fmt(p.n),p.extra?'จ่ายนอกรอบ':'ชำระตามบิล')).join('')||'<small>ไม่พบรายการชำระที่มีวันที่และยอดในรอบที่อ่านได้</small>')+
 '<small>แสดงเพื่อเทียบเท่านั้น ไม่หักเงินซ้ำ ไม่รวมใบเสร็จเป็นรายการเพิ่ม</small>'+
 '<p>ยอดประมาณจากชีตเดิม ตรวจใบแจ้งก่อนชำระ</p>'+
 (source.model==='monthly_interest'?'<p class="risk">สัญญารายเดือนใช้วิธีคิดดอกเบี้ยต่างจากแบบรายวัน 365 วัน จึงไม่แปลงอัตโนมัติ</p>':'')+
 (candidates.length?'<small>จับคู่เฉพาะหนี้เดียวกันที่มีในสมุดแล้ว การจับคู่ไม่เปลี่ยนยอดหรือประวัติชำระ</small>':'')
 const add=btn('กลับไปดูสัญญาทั้งหมด','backcontracts','soft full')
 const opts=[['', 'เลือกสัญญาหรือบัตร'],...candidates.map(a=>[a.id,a.title])]
 if(source.linked)opts.push(['unlink','ยกเลิกการจับคู่'])
 modal(source.title,body+add+(candidates.length?select('target','รายการในสมุด',opts,source.linked?.id||''):'<small>ยังไม่มีสัญญาหรือบัญชีบัตรในสมุดให้จับคู่ ดูรายละเอียดได้โดยไม่ต้องเพิ่มหนี้</small>'),candidates.length?f=>change(copy=>{
  const list=[...copy.debts,...copy.accounts]
  for(const x of list)if(x.sourceDebt===source.ref)delete x.sourceDebt
  if(f.target!=='unlink'){
   const target=list.find(x=>x.id===f.target)
   check(target&&!target.sourceDebt,'รายการนี้จับคู่แล้ว')
   target.sourceDebt=source.ref
  }
 }):null,'ยืนยันการจับคู่')
}
function cloud(){
 const version=String(stored.packet._w||'').slice(0,8)||'ไม่พบรหัส'
 const linked=conn&&!dirty()&&!syncIssue&&navigator.onLine
 const stateText=!conn?'สมุดในเครื่องนี้':!navigator.onLine?'ออฟไลน์':dirty()?'มีรายการรอส่ง':syncIssue?'ต้องตรวจการเชื่อมต่อ':'เชื่อมกับชีตแล้ว'
 const banner=`<section class="sheet-status"><div class="sync-symbol">${icon('cloud')}</div><div class="grow"><small>Google Sheets</small><h2>${stateText}</h2></div>${btn(conn?'ซิงก์ตอนนี้':'เชื่อมต่อ',conn?'sync':'connect','sync-now')}</section>`
 const inspect=`<button class="audit" data-act="audit"><i>${icon('list')}</i><span class="grow">ตรวจข้อมูลเดิมและสัญญาหนี้<small>${!conn?'เชื่อมสมุดเดิมก่อนตรวจ':!linked?'ตรวจการซิงก์ก่อนเทียบข้อมูล':'เทียบยอดตั้งต้น ประวัติ และหนี้ที่ยังไม่จับคู่'}</small></span>${icon('next')}</button>`
 const info=card('ข้อมูลบนเครื่องนี้',row('รหัสรุ่นข้อมูล',version,'ใช้เทียบกับอีกเครื่องหลังซิงก์')+row('บัญชีและรายการ',d.accounts.length+' บัญชี',d.tx.length+' รายการ · '+d.debts.length+' สัญญาหนี้')+(conn?row('ตรวจเวอร์ชันบนชีต','›','ตรวจจำนวนรายการก่อนเลือกรับข้อมูล','pull',marker('cloud')):'')+'<small>รหัสรุ่นข้อมูลเปลี่ยนทุกครั้งที่บันทึก รหัสนี้ใช้ตรวจว่าสองเครื่องมีข้อมูลรุ่นเดียวกัน</small>')
 const tools=card('สำรองและกู้คืน',row('ดาวน์โหลดไฟล์เข้ารหัส','›','รวมรายการและไฟล์แนบ ไม่รวมลิงก์เชื่อมเครื่อง','backup',marker('save'))+row('เปิดไฟล์สำรอง','›','ตรวจไฟล์ก่อนแทนที่ข้อมูลในเครื่อง','restore',marker('rule')))
 const device=card('แอปบนอุปกรณ์',row('เพิ่มไปยังหน้าจอโฮม','›','ติดตั้งจาก Safari หรือดูสถานะออฟไลน์','install',marker('home'))+legacy+(conn?'<details><summary>จัดการการเชื่อมต่อ</summary>'+btn('หยุดซิงก์เครื่องนี้','disconnect','link red')+'</details>':''))
 return columns(banner+inspect+btn('เทียบและนำเข้าประวัติที่ขาด','fill20','soft full')+info,tools+device)
}
function landscape(){
 return `<svg class="hills" viewBox="0 0 380 165" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff1ae"/><stop offset="1" stop-color="#f2bb69"/></linearGradient></defs><circle cx="302" cy="74" r="58" fill="#fff4b7" opacity=".07"/><circle cx="302" cy="74" r="45" fill="#fff4b7" opacity=".13"/><circle cx="302" cy="74" r="31" fill="url(#sun)"/><path fill="hsl(var(--h) 42% 54%)" d="M140 119Q200 90 222 94T291 82Q335 59 380 70V165H140Z"/><path fill="hsl(var(--h) 47% 38%)" d="M125 132Q201 57 271 100Q300 119 380 83V165H125Z"/><path fill="hsl(var(--h) 64% 25%)" d="M0 129Q151 76 240 122T380 94V165H0Z"/><path fill="hsl(var(--h) 68% 19%)" d="M0 142Q67 98 186 131T380 115V165H0Z"/><path stroke="#fffde2" stroke-width="1.6" fill="none" d="M242 41q5-2 9 3 1-6 7-6m-25 14q4-2 7 2 1-4 5-5"/></svg>`
}
function render(){
 if(!d)return
 $('nav').innerHTML=Object.entries(nav).map(([k,t])=>btn(t,k,k===view?'active':'',k)).join('')+btn('เพิ่มเติม','more20',['chart','debt','cloud'].includes(view)?'active':'','more20')
 $('#tools').innerHTML=btn('ตั้งค่า','settings','icon','settings')+btn('ล็อก','lock','icon','lock')
 const picker=`<div class="picker">${btn('ก่อนหน้า','prev','icon','prev')}<label>${thai(m,true)}<input type="month" min="1900-01" max="${ym()}" value="${m}" aria-label="เดือนและปี"></label>${btn('ถัดไป','next','icon','next')}${m!==ym()?btn('เดือนนี้','now'):''}</div>`
 main.innerHTML=`<div class="title"><div><h1>${nav[view]}</h1><button class="status" data-act="cloud">${thai(today())} · ${status()}</button></div>${['home','list','chart'].includes(view)?picker:''}</div>${({home,list,bills,bank,debt:debts,chart,cloud})[view]()}${view!=='home'&&view!=='cloud'&&view!=='bills'?btn('เพิ่มรายการ','new','icon floating','plus'):''}`
 const month=$('input[type=month]')
 if(month)month.onchange=()=>{if(month.value>='1900-01'&&month.value<=ym())m=month.value;render()}
 if($('#slider'))$('#slider').oninput=e=>point(+e.target.value)
 document.body.classList.toggle('masked',hidden)
}
function point(i){
 const x=forecast(d)[i]
 $('#point').innerHTML=row(thai(x.m,true),fmt(x.cash),'ต่ำสุด '+fmt(x.min))
 $('#slider').value=i
}

const groupSelect=g=>select('category','หมวดรายจ่าย',cats.map(x=>[x,x]),g||'อื่น ๆ')
function editAccount(a){
 modal(a?'แก้บัญชี':'เพิ่มบัญชี',input('title','ชื่อบัญชี','text',a?.title)+select('type','ประเภท',['ธนาคาร','เงินสด','กระเป๋าเงิน','บัตรเครดิต'].map(x=>[x,x]),a?.type)+select('purpose','การใช้เงิน (ยกเว้นบัตรเครดิต)',['ทั่วไป','กันไว้จ่าย','ออม','รอคืนมัดจำ','เงินงาน'].map(v=>[v,v]),a?.purpose)+money('open','ยอดตั้งต้น',a?a.open*(a.type==='บัตรเครดิต'?-1:1)/100:0,-999999999)+'<small>บัตรเครดิตใส่ยอดหนี้เป็นบวก จ่ายบัตรด้วยการโอนเข้าบัตร</small>',f=>change(copy=>{
  const item={id:a?.id||id(),title:f.title.trim(),type:f.type,purpose:f.type==='บัตรเครดิต'?'ทั่วไป':f.purpose,open:cents(f.open)*(f.type==='บัตรเครดิต'?-1:1)}
  check(item.title&&!copy.accounts.some(x=>x.id!==item.id&&x.title===item.title),'ระบุชื่อบัญชีที่ไม่ซ้ำ')
  if(a)Object.assign(copy.accounts.find(x=>x.id===a.id),item);else copy.accounts.push(item)
 }))
}
async function attachment(f){
 if(!f?.size)return null
 check(f.size<=2000000&&['image/jpeg','image/png','image/webp','application/pdf'].includes(f.type),'ตรวจขนาดและประเภทไฟล์')
 return {name:f.name,type:f.type,data:b64(await f.arrayBuffer())}
}
function transaction(k,l){
 if(!d.accounts.length){toast('เพิ่มบัญชีแรกก่อน');return editAccount()}
 if(k==='move')check(d.accounts.length>1,'เพิ่มบัญชีที่สองก่อนโอนเงิน')
 const rule=k==='rule',date=rule||l||m===ym()?today():m+'-01',opts=d.accounts.map(a=>[a.id,a.title+' · '+fmt(balance(d,a.id))])
 const recent=k==='out'?[...new Map(d.tx.slice().reverse().filter(t=>t.kind==='out'&&!t.history&&!t.sourcePayment&&!d.checks?.some(x=>x.tx===t.id)).map(t=>[t.title,t])).keys()].slice(0,4):[]
 const chips=recent.length?'<div class="fast">'+recent.map((t,i)=>btn(t,'quickfill:'+i,'soft')).join('')+'</div>':''
 modal(kinds[k],chips+money('n','จำนวนเงิน (บาท)',l?l.payment/100:'')+(rule?select('kind','ทำซ้ำทุกเดือน',[['in','รายรับ'],['out','รายจ่าย']]):'')+(l?select('reason',l.title,[['ค่างวด','ค่างวด'],['โปะ','โปะเพิ่ม']]):input('title','รายละเอียด'))+select('acct',k==='move'?'จากบัญชี':'บัญชี',[['','เลือกบัญชี'],...opts])+(k==='move'?select('to','เข้าบัญชี',[['','เลือกบัญชี'],...opts]):'')+(rule||k==='out'?groupSelect():'')+input('date',rule?'เริ่มวันที่':'วันที่','date',date,`required min="${l?.start||'1900-01-01'}" max="${rule?'2100-12-31':today()}"`)+(rule?'':fileField),async f=>{
  const kind=rule?f.kind:k,item={id:id(),title:l?l.title+' · '+f.reason:f.title.trim(),n:cents(f.n),kind,date:f.date,from:kind==='in'?null:f.acct,to:kind==='in'?f.acct:f.to||null}
  check(item.title&&(!item.from||item.from!==item.to),'ตรวจชื่อรายการและบัญชี')
  if(l){item.loan=l.id;item.extra=f.reason==='โปะ'}
  if(kind==='out')item.category=f.category
  if(!rule)item.file=await attachment(f.proof)
  if(d[rule?'rules':'tx'].some(t=>['title','n','date','from','to','kind'].every(p=>t[p]===item[p])))check(confirm('มีรายการเหมือนกัน บันทึกซ้ำหรือไม่?'),'ยกเลิกแล้ว')
  await change(copy=>{if(rule){copy.rules.push({...item,day:+f.date.slice(-2),next:f.date,enabled:true});repeat(copy)}else copy.tx.push(item)})
  if(!rule){m=f.date.slice(0,7);filter='all'}
 })
 if(k==='out'){
  pop.querySelector('[name=n]').focus()
  pop.querySelectorAll('.fast button').forEach((button,i)=>button.onclick=e=>{
   e.stopPropagation()
   const t=d.tx.findLast(x=>x.title===recent[i]&&x.kind==='out'&&!x.history&&!x.sourcePayment)
   const form=pop.querySelector('form').elements
   form.namedItem("title").value=t.title;form.category.value=category(t);form.acct.value=t.from
   form.n.focus()
  })
 }
}
function editLoan(l,source){
 modal(l?'แก้สัญญา':'เพิ่มสินเชื่อ',input('title','ชื่อสัญญา','text',l?.title||source?.title)+(l?row('เงินต้นตั้งต้น',fmt(l.n),thai(l.start)):money('n','ต้นคงเหลือ')+input('start','วันที่ตั้งต้น','date',today(),'required min="1900-01-01" max="'+today()+'"'))+money('payment','ค่างวด',l?l.payment/100:'')+input('day','ครบกำหนดวันที่','number',l?.day||1,'required min="1" max="31"')+input('rate','ดอกเบี้ยแรกต่อปี (%)','number',l?.rate||0,'required min="0" max="100" step=".0001"')+'<label>วันที่เปลี่ยนอัตราและ % ต่อปี<textarea name="steps" rows="3" placeholder="2027-01-01 3.25">'+esc(l?.steps.map(x=>x.date+' '+x.rate).join('\n'))+'</textarea></label><small>ปี ค.ศ. หนึ่งช่วงต่อบรรทัด ดอกลดต้นลดดอกรายวันฐาน 365 ตัดดอกค้างก่อน ไม่มีค่าธรรมเนียม</small>',f=>change(copy=>{
  const start=l?.start||f.start
  let prev=start
  const steps=f.steps.trim()?f.steps.trim().split(/\n/).map(s=>{
   const [date,r,...other]=s.trim().split(/\s+/)
   check(!other.length&&date>prev&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&+r>=0&&+r<=100,'ตรวจวันที่และเรียงช่วงดอกเบี้ย')
   prev=date;return {date,rate:+r}
  }):[]
  const item={id:l?.id||id(),title:f.title.trim(),start,n:l?.n||cents(f.n),payment:cents(f.payment),day:+f.day,rate:+f.rate,steps}
  check(item.title,'ใส่ชื่อสัญญา')
  if(source){
   check(![...copy.accounts,...copy.debts].some(x=>x.sourceDebt===source.ref||x.title===item.title),'มีชื่อนี้แล้ว ให้จับคู่กับรายการที่มีอยู่')
   item.sourceDebt=source.ref
  }
  if(l)Object.assign(copy.debts.find(x=>x.id===l.id),item);else copy.debts.push(item)
 }))
}
function editTransaction(t){
 const part=t.loan?accrue(d,d.debts.find(x=>x.id===t.loan)).rows.find(x=>x.id===t.id):null
 modal(t.title,row(thai(t.date),fmt(t.n),[kinds[t.kind],accountName(t.from),accountName(t.to),t.ref].filter(Boolean).join(' · '))+(part?row('เงินต้น',fmt(part.principal))+row('ดอกเบี้ย',fmt(part.fee)):'')+(t.kind==='out'?groupSelect(category(t)):'')+(t.file?btn('ดาวน์โหลดหลักฐาน','file:'+t.id):'')+fileField+btn('ลบรายการ','delete:'+t.id,'link red'),async f=>{
  const file=await attachment(f.proof)
  await change(copy=>{const item=copy.tx.find(x=>x.id===t.id);if(file)item.file=file;if(f.category)item.category=f.category})
 })
}
function settings(){
 const themes=['หยก','ทะเล','ม่วง','กุหลาบ','อิฐ','คราม']
 const colors=themes.map((t,i)=>`<label style="--t:${hue[i]}"><input type="radio" name="color" value="${i}" ${(pref.color||0)===i?'checked':''}><span>${t}</span></label>`).join('')
 modal('ตั้งค่า','<p>โทนสี</p><div class="colors">'+colors+'</div>'+select('mode','หน้าจอ',[['','ตามเครื่อง'],['light','สว่าง'],['dark','มืด']],pref.mode)+tick('large','ตัวอักษรใหญ่',pref.large)+head('หน้าภาพรวม')+tick('accounts','บัญชี',!pref.noAccounts)+tick('summary','สรุปเดือน',!pref.noSummary)+tick('recent','รายการล่าสุด',!pref.noRecent)+tick('position','ฐานะและภาระหนี้',pref.position)+tick('forecast','แนวโน้ม 12 เดือน',pref.forecast)+tick('categories','งบรายหมวด',pref.categories)+btn('ติดตั้งบนหน้าจอโฮม','install','link','plus')+'<p>ล็อกเมื่อพัก 5 นาที · การตั้งค่าจำเฉพาะเครื่องนี้</p>',f=>{
  pref={color:+f.color,mode:f.mode,large:!!f.large,noAccounts:!f.accounts,noSummary:!f.summary,noRecent:!f.recent,position:!!f.position,forecast:!!f.forecast,categories:!!f.categories}
  localStorage.setItem('money45',JSON.stringify(pref));theme()
 })
}
function plan(limits){
 const fields=limits?cats.map((g,i)=>money('c'+i,g,(d.plan?.limits?.[g]||0)/100,0)).join('')+'<small>0 คือไม่จำกัดงบ</small>':'<p>ระบุเฉพาะส่วนที่ยังไม่ได้บันทึก ไม่ซ้ำกับรายการประจำหรือสัญญาหนี้</p>'+Object.entries({extraIncome:'รายได้เพิ่มต่อเดือน',spending:'รายจ่ายอื่นต่อเดือน',otherPay:'ค่างวดอื่นและบัตรต่อเดือน',assets:'ทรัพย์สินอื่น',otherDebt:'หนี้อื่น'}).map(([k,t])=>money(k,t,(d.plan?.[k]||0)/100,0)).join('')
 modal(limits?'งบต่อเดือน':'ปรับแผน',fields,f=>change(copy=>{
  copy.plan||={}
  if(limits)copy.plan.limits=Object.fromEntries(cats.map((g,i)=>[g,cents(f['c'+i])]))
  else for(const [k,v] of Object.entries(f))copy.plan[k]=cents(v)
 }))
}
function assistantState(){
 const p=overview(),bills=conn&&sourceBook?cycleBook(sourceBook.current).bills:[]
 const uncertain=!!(conn&&(!sourceBook||syncIssue||dirty()||!navigator.onLine))||p.rows.some(x=>x.n==null||x.arrears>0||x.remark?.includes('ตรวจใบแจ้ง'))||bills.some(x=>!x.paid&&x.cash==null)
 const projection=outlook12(d,p,bills,highestFirst)
 const cash=reviewCash(p,projection)
 return {p,projection,cash,uncertain}
}
function assistantCard(){
 const {p,projection,cash,uncertain}=assistantState()
 const title=cash.left<0?'ขาดก่อนเงินออก':uncertain?'มีภาระรอตรวจ':cash.first&&projection.income?'เสี่ยงติดลบในแผน':'เหลือก่อนเงินออก'
 return '<section class="panel helper8">'+head('ผู้ช่วยการเงิน',btn('ดูคำแนะนำ','coach','soft','next'))+
 btn('ถามจากสมุดของฉัน','ask20','solid full')+row(title,hidden?'••••':fmt(cash.left),'ก่อน '+thai(p.payday)+' · ตามยอดที่ทราบ','coach')+
 '<div class="pair">'+btn('ลองซื้อ / ผ่อน','trial','soft')+btn('โปะหนี้ตัวไหน','priorities','soft')+'</div></section>'
}
function caution8(uncertain){
 return uncertain?'<p class="risk">ยอดยังไม่ครบหรือมีรายการต้องตรวจ เช็กยอดค้าง ใบแจ้ง และการซิงก์ก่อนตัดสินใจ</p>':''
}
function coach(){
 const {p,projection,cash,uncertain}=assistantState()
 const bills=p.calendar.filter(x=>x.due<p.payday)
 const over=breakdown().filter(x=>x.cap&&x.n>x.cap)
 const next=!projection.income?'ยังไม่ได้ตั้งรายได้':cash.first?'คาดว่าเหลือติดลบรอบ '+thai(cash.first.m,true):cash.short?'รายจ่ายเกินรายรับรอบ '+thai(cash.short.m,true):'ยอดสะสมไม่ติดลบใน 12 รอบที่จำลอง'
 modal('เงินพอถึงวันเงินออกไหม',head(cash.left<0?'ขาด '+fmt(-cash.left):'เหลือ '+fmt(cash.left))+
 '<small>ก่อน '+thai(p.payday)+' · อีก '+p.days+' วัน · ไม่บวกรายได้ล่วงหน้า</small>'+
 row('ยอดบัญชีสุทธิ',fmt(p.cash))+row('บิลและงวดก่อนเงินออก',fmt(-p.before))+row('งบอื่น ค่างวดอื่น และออม',fmt(-p.buffer))+
 (cash.left>=0?row('เฉลี่ยทุกบัญชีต่อวันที่เหลือ',fmt(p.daily),'ก่อนค่าใช้จ่ายที่ยังไม่ได้ใส่ในแผน'):'<p class="risk">กันเงินไม่ครบตามแผน ชะลอซื้อของและโปะเพิ่ม ตรวจบิลที่จ่ายแล้วก่อน</p>')+
 caution8(uncertain)+head('รายการก่อนเงินออก',btn('เช็กบิล','bills','link'))+
 (bills.map(x=>row(x.title,fmt(x.pay),(x.estimated?'วันที่วางแผน ':'')+thai(x.due))).join('')||'<p>ไม่มีรายการที่ทราบกำหนดในช่วงนี้</p>')+
 (over.length?head('เกินงบ · '+thai(m,true))+over.map(x=>row(x.g,fmt(x.n-x.cap),'ส่วนเกินงบ','cat:'+x.i)).join(''):'')+
 head('มองล่วงหน้า')+'<p>'+esc(next)+'</p>'+btn('ปรับแผนเงินเดือน','budget','soft full')+
 '<div class="pair">'+btn('ลองซื้อ / ผ่อน','trial','soft')+btn('เทียบการโปะ','priorities','soft')+'</div><small>วิเคราะห์ตามกฎในเครื่องจากข้อมูลในสมุดและชีต</small>')
}
function priorities(){
 const {p,projection,cash,uncertain}=assistantState()
 modal('โปะหนี้ตัวไหนก่อน',money('extra','ลองโปะเพิ่มต่อรอบ (บาท)',(d.plan?.boost||0)/100,0)+
 '<div id="ranking8" aria-live="polite"></div><small>เฉพาะ '+projection.count+' สัญญาที่ทราบยอดและงวด เริ่มรอบหน้า คิดอัตราปัจจุบันหาร 12 และทบงบที่ผ่อนจบ ไม่รวมยอดค้างแยกหรือค่าปิดก่อนกำหนด</small>'+btn('ตั้งงบโปะในแผน','budget','soft full'))
 const el=$('dialog form')
 el.oninput=()=>{
  const box=$('#ranking8')
  if(!el.checkValidity()){box.textContent='ตรวจงบโปะ';return}
  const extra=cents(el.elements.extra.value)
  const [a,b]=payoffOptions(projection,extra)
  const compare=opt=>head(opt.high?'ดอกสูงก่อน':'ยอดน้อยก่อน')+
   row('ลำดับแรก',opt.first||'ไม่มีงวดให้โปะ')+
   (opt.months?row('เวลาปิดโดยประมาณ',opt.months+' รอบ','ดอกและค่าธรรมเนียม '+fmt(opt.interest)):'<p>ยังจำลองวันปิดไม่ได้ใน 50 ปี</p>')+
   (opt.saved!=null?row('ประหยัดเทียบไม่โปะ',fmt(opt.saved),'ฐานเปรียบเทียบใช้ดอกสูงก่อน'):'')
  const plan=outlook12({...d,plan:{...d.plan,boost:extra}},p,conn&&sourceBook?cycleBook(sourceBook.current).bills:[],true)
  const risk=plan.periods.find(x=>x.net<0||x.free<0)
  const msg=!projection.count?'ยังไม่มีสัญญาที่ใช้เปรียบเทียบได้':cash.left<0?'เงินก่อนวันเงินออกขาดอยู่ ควรชะลอการโปะ':!projection.income?'ตั้งรายได้ก่อนประเมินงบโปะ':risk?'งบไม่พอในรอบ '+thai(risk.m,true)+' เมื่อใช้แผนดอกสูงก่อน ลองลดงบโปะ':uncertain?'ตรวจภาระที่ยังไม่รวมก่อนเพิ่มงบ':!extra?'ระบุงบโปะเพื่อเปรียบเทียบ':a.interest==null||b.interest==null?'ยังเทียบดอกเบี้ยรวมไม่ได้':a.interest===b.interest?'ดอกเบี้ยรวมเท่ากันในแบบจำลอง':(a.interest<b.interest?'ดอกสูงก่อน':'ยอดน้อยก่อน')+' ประหยัดกว่า '+fmt(Math.abs(a.interest-b.interest))
  box.innerHTML='<p class="hint8">'+esc(msg)+'</p>'+caution8(uncertain)+(projection.count?compare(a)+compare(b):'')
 }
 el.oninput()
}
function trial(){
 const {p,projection,uncertain}=assistantState()
 modal('ลองซื้อหรือผ่อน',money('price','ราคาสินค้า',1000)+
 '<div class="pair">'+input('count','งวด · 0 ซื้อสด','number',0,'required min="0" max="120" step="1"')+money('down','ดาวน์',0,0)+'</div>'+
 money('fee','ดอกเบี้ยและค่าธรรมเนียมรวม',0,0)+tick('firstNow','จ่ายงวดแรกวันนี้',false)+
 money('floor','เงินสำรองที่ห้ามใช้',0,0)+money('daily','ค่าใช้จ่ายต่อวันที่ยังไม่ได้กันไว้ก่อนเงินออก',0,0)+
 '<div id="trial" aria-live="polite"></div><small>จำลองเท่านั้น ไม่บันทึกหรือสั่งซื้อ งวดแรกเริ่มรอบเงินเดือนถัดไปหากไม่เลือกวันนี้</small>')
 const el=$('dialog form')
 el.oninput=()=>{
  const f=Object.fromEntries(new FormData(el)),count=+f.count,price=cents(f.price),down=cents(f.down)
  if(!el.checkValidity()||count&&down>price){$('#trial').textContent='ตรวจราคากับเงินดาวน์';return}
  const x=reviewCash(p,projection,{price,count,down,fee:cents(f.fee),floor:cents(f.floor),daily:cents(f.daily),firstNow:!!f.firstNow})
  const msg=x.left<0?'ขาด '+fmt(-x.left)+' ก่อนเงินออก':!projection.income?'ตั้งรายได้เพื่อดูความเสี่ยงล่วงหน้า':x.first?'เงินต่ำกว่าเงินสำรองในรอบ '+thai(x.first.m,true):x.short?'รายจ่ายเกินรายได้รอบ '+thai(x.short.m,true):'ยังไม่ติดลบตามแผนที่ทราบ'
  $('#trial').innerHTML='<p class="hint8">'+esc(msg)+'</p>'+caution8(uncertain)+row('ยอดจ่ายวันนี้',fmt(x.upfront))+row('ก่อนซื้อ → หลังซื้อ',fmt(x.left),'ก่อนซื้อ '+fmt(x.available)+' หลังกันบิลและเงินสำรอง')+
   (count?row('งวดละประมาณ',fmt(x.payment),count+' งวด · รวมค่าธรรมเนียม'):'')+row('รวมตลอดสัญญา',fmt(x.total))+
   (projection.income?row('ต่ำสุดหลังกันสำรอง',fmt(x.low),'วันนี้และสิ้นรอบ 12 รอบข้างหน้า'):'')+
   (x.beyond?row('ยังต้องจ่ายหลังช่วงจำลอง',fmt(x.beyond)):'')
 }
 el.oninput()
}
function report(){
 const p=overview(),inc=monthly(m,'in'),out=monthly(m,'out'),paid=monthly(m,'pay')
 return [
  ['สรุป '+thai(m,true),[['รายการ','บาท'],['รายรับ',inc/100],['รายจ่าย',out/100],['ชำระหนี้',paid/100],['สุทธิ ไม่รวมโอน',(inc-out-paid)/100],['ทรัพย์สินสุทธิ '+thai(today()),p.worth/100],['หนี้ที่ทราบวันนี้',p.debt/100],['สถานะ',p.warning]]],
  ['รายการ',[['วัน','ประเภท','รายละเอียด','หมวด','บัญชี','บาท'],...monthList().map(t=>[t.date,kinds[typeOf(t)],t.title,typeOf(t)==='out'?category(t):'',[accountName(t.from),accountName(t.to),t.ref].filter(Boolean).join(' → '),t.n/100])]],
  ['หมวด',[['หมวด','งบ','จ่าย'],...breakdown().map(c=>[c.g,c.cap?c.cap/100:'ไม่กำหนด',c.n/100])]],
  ['บัญชีวันนี้',[['ชื่อ','ประเภท','บาท'],...d.accounts.map(a=>[a.title,a.type,balance(d,a.id)/100])]],
  ['หนี้วันนี้',[['สัญญา','ต้น','ดอก','อัตรา %','ค่างวด'],...d.debts.map(l=>{const x=accrue(d,l);return [l.title,x.n/100,x.owed/100,x.r,l.payment/100]})]],
  ['ย้อนหลัง 12 เดือน',[['เดือน','รับ','จ่าย','ชำระหนี้','สุทธิ'],...history12(d,m).map(x=>x.count?[x.m,x.income/100,x.out/100,x.paid/100,x.net/100]:[x.m,'ไม่มีรายการ','','',''])]],
  ['ชำระจากชีตแยก',[['เดือน','ครั้ง','บาท · ไม่บวกซ้ำ'],...paymentsByMonth().map(x=>[x.m,x.count,x.n/100])]],
  ['แผน 12 รอบ',[[highestFirst?'ดอกสูงก่อน':'ยอดน้อยก่อน','รับ','จ่าย','ชำระ','ออม','สุทธิ','เหลือสะสม','หนี้จำลอง'],...outlook().periods.map(x=>[x.m,x.income/100,x.cost/100,x.paid/100,x.saving/100,x.net/100,x.free/100,x.debt/100])]],
  ['สัญญาจากชีต',[['ชื่อ','ยอดประมาณ','งวดถัดไป','หมายเหตุ'],...p.rows.map(x=>[x.title,x.n==null?'รอตรวจ':x.n/100,x.pay==null?'':x.pay/100,x.remark||''])]],
  ['ประมาณการเฉพาะสมุด',[['เดือน','รับ','จ่าย','ค่างวด','ต่ำสุด','คงเหลือ'],...forecast(d).map(x=>[x.m,x.income/100,x.spent/100,x.paid/100,x.min/100,x.cash/100])]]
 ]
}

function more20(){
 modal('เพิ่มเติม',['debt','chart','cloud'].map(k=>row(nav[k],'›',({debt:'สัญญาและบัตร',chart:'รายได้ ทรัพย์สิน และแผน 12 รอบ',cloud:'ตรวจข้อมูลเดิมและสำรอง'})[k],k,marker(k))).join('')+btn('ถามผู้ช่วยการเงิน','ask20','solid full')+btn('ตั้งค่าธีมและการแสดงผล','settings','soft full'))
}
function ask20(){
 if(hidden)return toast('เปิดแสดงยอดก่อนถามข้อมูลการเงิน')
 modal('ถามจากสมุดของฉัน','<small>วิเคราะห์ด้วยกฎในเครื่อง · '+thai(m,true)+' · '+esc(status())+'</small>'+
 input('question','คำถามเกี่ยวกับเงิน','text','','maxlength="160" placeholder="เช่น เดือนนี้จ่ายอะไรเยอะสุด"')+
 money('bonus20','โบนัสสุทธิที่ต้องการลองจัดสรร (บาท)',0,0)+
 btn('ดูคำตอบ','answer20','solid full')+
 '<div class="pair">'+['รายจ่าย','เงินพอไหม','บิล','จัดโบนัส'].map((t,i)=>btn(t,'answer20:'+i)).join('')+'</div><div id="answer20" aria-live="polite"></div>'+
 btn('อ่านสลิป / รับบิล','inbox','soft full')+btn('นำเข้า Statement จาก ChatGPT','statement','soft full'))
 pop.querySelector('form').onsubmit=e=>{e.preventDefault();answer20()}
}
function answer20(choice){
 const form=pop.querySelector('form')
 if(!form.reportValidity())return
 const q=form.elements.question.value.trim(),p=overview(),a=dailyAccount()
 const trip=d.trip?.until===p.payday?d.trip.amount:0
 const n=a?balance(d,a.id):0,need=p.before+p.buffer+trip,left=n-need
 const bills=p.calendar.filter(x=>x.due<p.payday)
 const why=row('บัญชีกินใช้',a?fmt(n):'ยังไม่เลือก',a?.title||'','dailybank')+row('ภาระก่อนเงินออก',fmt(p.before),'ก่อน '+thai(p.payday),'bills')+row('งบอื่นและออม',fmt(p.buffer))+row('กันเดินทาง',fmt(trip),'ตามงบรอบนี้','allocation')
 const k=choice??(/โบนัส/.test(q)?'3':/บิล|ครบกำหนด|ค่างวด/.test(q)?'2':/พอ|เหลือ|ขาด|ต่อวัน/.test(q)?'1':/รายจ่าย|ใช้จ่าย|จ่าย|หมวด/.test(q)?'0':'')
 let body=''
 if(k==='0'){
 const prev=shift(m,-1),rows=breakdown().filter(x=>x.n>0)
 const past=d.tx.filter(x=>x.date.startsWith(prev)&&typeOf(x)==='out')
 body=head('รายจ่าย '+thai(m,true))+(rows.map(x=>{
 const before=sum(past.filter(t=>category(t)===x.g),t=>t.n)
 return row(x.g,fmt(x.n),'เดือนก่อน '+fmt(before)+(x.cap&&x.n>x.cap?' · เกินงบ '+fmt(x.n-x.cap):''),'list')
 }).join('')||'<p>ยังไม่มีรายจ่ายในเดือนที่เลือก</p>')+'<small>จากสมุดรายการ รวมประวัติที่นำเข้า เทียบทั้งเดือนก่อนกับข้อมูลเดือนที่เลือกเท่าที่มี</small>'
 }else if(k==='2'){
 body=head('ก่อน '+thai(p.payday))+(bills.map(x=>row(x.title,fmt(x.pay),thai(x.due)+(x.estimated?' · ประมาณการ':''),'bills')).join('')||'<p>ไม่พบยอดที่มีกำหนดในแผน</p>')+row('รวมจากปฏิทินในแผน',fmt(p.before))
 }else if(k==='1'||k==='3'){
 if(!a)body=btn('เลือกบัญชีกินใช้','dailybank')
 else if(k==='1')body=head(left<0?'อาจขาด '+fmt(-left):'เหลือ '+fmt(left))+row('เฉลี่ยต่อวัน',fmt(Math.max(0,Math.floor(left/p.days))),p.days+' วัน')+why
 else{
 const bonus=cents(form.elements.bonus20.value),cover=Math.min(bonus,Math.max(0,-left))
 body=bonus?head('จำลองเฉพาะโบนัสที่ยังไม่รวมในบัญชี')+row('เติมส่วนขาดก่อน',fmt(cover))+row('เก็บสำรองเพื่อพิจารณาโปะ',fmt(bonus-cover),'ดูแผนหนี้ก่อนตัดสินใจ','strategy')+row('ยังขาดหลังจัดสรร',fmt(Math.max(0,-left-cover)))+why:'<p>ใส่โบนัสสุทธิที่ยังไม่รวมในยอดก่อน</p>'
 }
 body+='<small>สมมติจ่ายทั้งหมดจากบัญชีกินใช้ งบพิเศษต้องไม่ซ้ำกับบิล ไม่มีการโอนเงินจริง</small>'
 }else body='<p>เลือกหัวข้อด้านบน หรือถามเรื่องเงินเหลือ บิล รายจ่าย หรือโบนัส</p>'
 pop.querySelector('#answer20').innerHTML=body+'<p>'+esc(p.warning)+'</p>'
}
function historyDelta(book,docs){
 const rows=[],counts=new Map(),ambiguous=[],add=[],seen=new Set()
 const norm=v=>String(v).trim().toLowerCase().replace(/\s+/g,' ')
 const key=t=>JSON.stringify([t.date,t.kind,t.n,norm(t.title)])
 for(const t of book.tx){
 const k=key(t);counts.set(k,(counts.get(k)||0)+1)
 seen.add(JSON.stringify([t.date,t.n]))
 seen.add(JSON.stringify([t.date,norm(t.title)]))
 }
 let skipped=0,matched=0
 for(const [path,entry] of Object.entries(docs)){
 if(!path.startsWith('cycles/'))continue
 for(const [field,kind] of Object.entries({spend:'out',extra:'in',transfers:'move',loans:'legacy',moves:'legacy'})){
 for(const x of entry.data[field]||[]){
 const n=cents(x.amount),date=x.date
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Number.isSafeInteger(n)||n<=0){skipped++;continue}
 const t={title:String(x.name||x.note||x.what||x.cat||kind),date,n,kind,history:true,srcCategory:String(x.cat||''),ref:String(x.acct||x.from||'')}
 const k=key(t)
 if(counts.get(k)){matched++;counts.set(k,counts.get(k)-1);continue}
 rows.push(t)
 }
 }
 }
 const keys=new Set()
 for(const t of rows){
 const k=key(t)
 if(keys.has(k)||seen.has(JSON.stringify([t.date,t.n]))||seen.has(JSON.stringify([t.date,norm(t.title)])))ambiguous.push(t)
 else add.push(t)
 keys.add(k)
 }
 return {matched,skipped,ambiguous,add}
}
async function fillHistory(){
 check(conn&&navigator.onLine&&!dirty(),'ซิงก์ให้เรียบร้อยก่อนเทียบ')
 const version=stored.packet._w
 const {packet,docs}=await read(conn)
 check(version===packet?._w,'ข้อมูลเปลี่ยนแล้ว กรุณาซิงก์')
 const plan=historyDelta(d,docs)
 const show=t=>row(t.title,fmt(t.n),thai(t.date)+' · '+(kinds[t.kind]||'เดิม'))
 modal('นำเข้าประวัติที่ขาด',row('ตรงกับสมุด',plan.matched+' รายการ')+row('ข้ามวันที่หรือยอดไม่รองรับ',plan.skipped+' รายการ')+
 '<details><summary>อาจซ้ำ · ข้ามไว้ '+plan.ambiguous.length+'</summary>'+plan.ambiguous.map(show).join('')+'</details>'+
 '<p>เพิ่มเฉพาะประวัติ ไม่มีผลต่อยอดบัญชี ไม่แก้หรือลบรายการเดิม ตรวจรายชื่อก่อนยืนยัน ระบบจะดาวน์โหลดสำเนาเข้ารหัสก่อนบันทึก</p>'+
 head('เพิ่ม '+plan.add.length+' รายการ')+plan.add.map(show).join(''),plan.add.length?async()=>{
 check(!dirty()&&version===stored.packet._w,'ข้อมูลเปลี่ยน กรุณาตรวจอีกครั้ง')
 const latest=await read(conn)
 check(latest.packet?._w===version&&JSON.stringify(historyDelta(d,latest.docs).add)===JSON.stringify(plan.add),'ชีตเปลี่ยน กรุณาตรวจอีกครั้ง')
 route('backup')
 await change(copy=>{copy.tx.push(...plan.add.map(t=>({...t,id:id()})))})
 }:null,'สำรองและเพิ่มประวัติ')
}

function route(act){
 const [k,i]=act.split(':'),l=d?.debts.find(x=>x.id===i),t=d?.tx.find(x=>x.id===i)
 if(Object.hasOwn(nav,k)){if(d){pop.close();view=k;filter='all';scrollTo(0,0);render()}return}
 switch(k){
 case 'bankreview':return bankReview(d.accounts.find(a=>a.id===i))
 case 'origin':return originReview(t)
 case 'statement':return statementImport()
 case 'snowball':case 'avalanche':highestFirst=k==='avalanche';break
 case 'past':case 'future':return analyticDetail(+i,k==='future')
 case 'jumpmonth':m=i;filter='all';return route('list')
 case 'mode':calendarMode=i==='calendar';billPeriod='';billFilter='all';break
 case 'billfilter':billFilter=i;break
 case 'openbill':return billDialog(+act.split(':')[2],i)
 case 'billdate':{
  const book=cycleBook(activeCycle),b=book.bills[+i]
  const last=new Date(Date.parse(book.next)-86400000).toISOString().slice(0,10)
  return modal(b.title,input('due','วันครบกำหนด · ล้างเพื่อใช้ค่าเดิม','date',b.due||'','min="'+book.start+'" max="'+last+'"'),async f=>change(copy=>{
   copy.billDates||={}
   const key=book.cycle+'|'+b.id
   if(f.due)copy.billDates[key]=f.due
   else delete copy.billDates[key]
  }))
 }
 case 'bill':return billDialog(+i)
 case 'unbill':return undoEntry(+i)
 case 'billprev':case 'billnext':case 'billnow':{
  const b=billBook(),next=k==='billnow'?(calendarMode?ym():b.current):shift(b.cycle,k==='billprev'?-1:1)
  if(next>shift(b.current,calendarMode?2:1)||next<b.minimum)return toast('อยู่นอกช่วงรอบที่เปิดแล้ว')
  billPeriod=next;break
 }
 case 'close':pop.close();return
 case 'lock':location.reload();return
 case 'show':for(const x of (pop.open?pop:main).querySelectorAll('input[name=pass],input[name=again]'))x.type=x.type==='password'?'text':'password';return
 case 'create':return gate(true)
 case 'gate':return gate()
 case 'restore':return restore()
 case 'backup':return download(new Blob([JSON.stringify(stored.packet)],{type:'application/json'}),'money-'+today()+'.json')
 case 'pull':case 'connect':return connect(k==='pull')
 case 'sync':return run(async()=>{try{await sync();toast('ซิงก์แล้ว')}finally{render()}})
 case 'disconnect':if(confirm('หยุดซิงก์โดยเก็บสมุดในเครื่องและบนชีตไว้?'))return run(async()=>{await accept(stored.packet,d,null,null);render()});return
 case 'more20':return more20()
 case 'ask20':return ask20()
 case 'answer20':return answer20(i)
 case 'fill20':if(!conn)return connect();return run(fillHistory)
 case 'audit':if(!conn)return connect();return run(audit)
 case 'portfolio':if(!conn)return connect();return run(()=>audit(true))
 case 'backcontracts':return portfolio()
 case 'settings':return settings()
 case 'prev':if(m>'1900-01')m=shift(m,-1);break
 case 'next':if(m<ym())m=shift(m,1);break
 case 'now':m=ym();break
 case 'hide':hidden=!hidden;break
 case 'allocation':return allocation()
 case 'budget':return budget()
 case 'payroll17':case 'assets17':case 'scenarios17':case 'wage':
  if(hidden)return toast('เปิดแสดงยอดก่อนดูข้อมูลส่วนตัว')
  return k==='payroll17'?payrollHistory():k==='assets17'?assetBook():k==='wage'?wageForm(i):scenarios()
 case 'readwage':return readWage()
 case 'run17':return run17()
 case 'strategy':return strategy()
 case 'source':case 'review':return reviewDebt(comparison.contracts[+i])
 case 'dailybank':{
  const choices=d.accounts.filter(a=>a.type!=='บัตรเครดิต'&&(!a.purpose||a.purpose==='ทั่วไป'))
  if(!choices.length)return editAccount()
  return modal('บัญชีสำหรับกินใช้',select('daily','เลือกบัญชีที่ใช้ประจำ',choices.map(a=>[a.id,a.title]),dailyAccount()?.id)+'<small>เปลี่ยนเฉพาะยอดหลักบนหน้าภาพรวม ไม่มีการโอนเงินหรือปรับยอด</small>',f=>change(book=>{book.dailyAccountId=f.daily}))
 }
 case 'why':{
  const x=forecast(d)[0],p=overview(),a=dailyAccount()
  const show=n=>hidden?'••••':fmt(n)
  const parts=p.pendingBills.map(b=>row(b.title,b.cash==null?'รอยอด':show(b.cash),[b.due?thai(b.due):'ยังไม่ระบุวัน',b.estimated?'ประมาณ':''].filter(Boolean).join(' · '))).join('')
  return modal('ที่มาของยอดวันนี้',(a?row(a.title,show(balance(d,a.id)),'บัญชีกินใช้ · ก่อนหักบิล'):'')+
  '<details open><summary>ทุกบัญชีรวมบัตร</summary>'+d.accounts.map(b=>row(b.title,show(balance(d,b.id)),b.type)).join('')+row('ยอดรวม',show(p.cash))+'</details><h3>ภาระจากชีต</h3>'+parts+
  row('บิลเงินสดค้างรอบนี้',conn&&sourceBook?show(p.reserve):'รอซิงก์',p.warning)+row('บิลที่ยังไม่ผูกกับสมุด',show(p.uncovered),'ใช้ส่วนนี้หักจากยอดรวมเพื่อกันซ้ำ')+row('รายจ่ายประจำที่เหลือ',show(x.spent))+row('ค่างวดในสมุด',show(x.paid))+row('งบอื่นและออม',show(p.buffer))+row('ยอดรวมทุกบัญชีหลังกันงบ',show(p.cash-x.paid-x.spent-p.uncovered-p.buffer),'รวมบัญชีที่กันเงินไว้เพื่อวัตถุประสงค์อื่นด้วย')+'<p>ยอดนี้แยกจากบัญชีกินใช้ ไม่รวมรายรับในอนาคตและบิลอ้างอิงที่ยังไม่ได้ผูกกับรายการจริง</p>')
 }
 case 'new':return modal('บันทึกรายการ',actions())
 case 'account':return editAccount(d.accounts.find(x=>x.id===i))
 case 'in':case 'out':case 'move':case 'rule':case 'pay':return transaction(k,l)
 case 'loan':return editLoan(l)
 case 'detail':return detail(l)
 case 'txn':{
  const mark=d.checks?.find(x=>x.tx===t.id)
  if(mark&&sourceBook){calendarMode=false;billPeriod=mark.cycle;const idx=billBook().bills.findIndex(x=>x.id===mark.bill);if(idx>=0)return billDialog(idx)}
  return editTransaction(t)
 }
 case 'file':return download(new Blob([un64(t.file.data)],{type:t.file.type}),t.file.name)
 case 'delete':{const t=d.tx.find(x=>x.id===i);if(t?.partBill&&d.checks?.some(m=>m.cycle===t.partCycle&&m.bill===t.partBill))return modal('ปิดบิลแล้ว','ยกเลิกการติ๊กบิลก่อนลบยอดจ่ายบางส่วน')}if(confirm('ลบรายการและคืนยอดที่เกี่ยวข้อง?'))return run(async()=>{await change(copy=>copy.tx=copy.tx.filter(x=>x.id!==i));pop.close();render()});return
 case 'toggle':if(confirm('สลับการบันทึกรายการนี้? เมื่อเปิดใหม่จะเริ่มตั้งแต่วันนี้'))return run(async()=>{await change(copy=>{
  const r=copy.rules.find(x=>x.id===i);r.enabled=!r.enabled
  if(r.enabled){r.next=day(day(ym(),r.day)<today()?shift(ym(),1):ym(),r.day);repeat(copy)}
 });render()});return
 case 'filter':view='list';filter=i;break
 case 'cat':return modal(cats[i],records(monthList().filter(x=>x.kind==='out'&&category(x)===cats[i])))
 case 'point':return point(+i)
 case 'markproof':{
  const file=d.checks.find(x=>x.cycle===activeCycle&&x.bill===i).file
  return download(new Blob([un64(file.data)],{type:file.type}),file.name)
 }
 case 'inbox':return inbox()
 case 'inspect':return inspectSlip(i)
 case 'proof':{
  const file=d.inbox.find(x=>x.id===i).file
  return download(new Blob([un64(file.data)],{type:file.type}),file.name)
 }
 case 'discard':if(confirm('นำเอกสารออกจากคิว?'))return run(async()=>{await change(copy=>copy.inbox=copy.inbox.filter(x=>x.id!==i));render();inbox()});return
 case 'ocr':return run(async()=>{
  const x=d.inbox.find(y=>y.id===i)
  toast('กำลังอ่านภาพ · ครั้งแรกต้องโหลดภาษา')
  let raw
  try{raw=await recognizeSlip(new Blob([un64(x.file.data)],{type:x.file.type}))}catch{throw Error('อ่านภาพไม่ได้ ตรวจอินเทอร์เน็ตหรือกรอกเอง')}
  check(raw.trim(),'ไม่พบข้อความ กรอกเองได้')
  await change(copy=>Object.assign(copy.inbox.find(y=>y.id===i),{raw,...parseSlip(raw)}))
  inspectSlip(i)
 })
 case 'coach':return coach()
 case 'priorities':return priorities()
 case 'trial':return trial()
 case 'limits':case 'plan':return plan(k==='limits')
 case 'excel':return excel(report(),m)
 case 'pdf':return printTables(report())
 case 'install':
  if(installEvent){installEvent.prompt();installEvent=null;return}
  return modal('เพิ่มไปยังหน้าจอโฮม','<p>iPhone · เปิดใน Safari แตะแชร์ แล้วเลือกเพิ่มไปยังหน้าจอโฮม</p><p>Android และคอมพิวเตอร์ · เปิดเมนูเบราว์เซอร์แล้วเลือกติดตั้งแอป</p><p>'+(offline?'เก็บไฟล์พร้อมเปิดออฟไลน์แล้ว':'ยังไม่ยืนยันการเก็บไฟล์ออฟไลน์')+'</p><small>สำรองก่อนติดตั้ง หากไม่พบข้อมูล ให้ใช้เชื่อมสมุดเดิมจากชีต</small>')
 }
 render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(!b)return
 e.preventDefault()
 if(busy&&b.dataset.act!=='lock'){toast('กำลังประมวลผล กรุณารอสักครู่');return}
 try{route(b.dataset.act)}catch(error){toast(error.message)}
})
for(const k of ['pointerdown','keydown','scroll'])document.addEventListener(k,()=>{if(d)resetTimer()},{passive:true})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){document.body.style.visibility='hidden';return}
 if(d&&Date.now()-lastUse>=300000){location.reload();return}
 document.body.style.visibility='';refresh()
})
window.addEventListener('online',refresh)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
setInterval(refresh,120000)
async function boot(){
 if(location.hash.startsWith('#connect=')){location.replace('legacy.html'+location.hash);return}
 theme()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>offline=true).catch(()=>{offline=false})
 stored=await disk()
 gate()
}
boot().catch(e=>toast(e.message))

