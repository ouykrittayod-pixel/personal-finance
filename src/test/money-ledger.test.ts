/// <reference types="node" />
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { it, expect } from 'vitest'

it('preserves the encrypted ledger and its calculations', () => {
  expect(execFileSync(process.execPath,['money-backend/ledger-check.mjs'],{encoding:'utf8'})).toContain('LEDGER_OK')
},20000)

const chrome='/usr/bin/google-chrome'
it.skipIf(!existsSync(chrome))('fits all finance views on phones and desktop',()=>{
 const dir=mkdtempSync(join(tmpdir(),'money45-'))
 try{
  const file=(name:string)=>readFileSync('public/money/'+name,'utf8')
  const code=['ledger.js','reports.js','money.js'].map(file).join('\n').replace(/^import .*$/gm,'').replaceAll('export ','').split('boot().catch')[0]
  const checks=[
   "try{gate(); d=fresh(); stored={packet:{_w:'12345678-local'}};gate();{const p=main.querySelector('[name=pass]');p.value='0123456789';if(p.inputMode!=='numeric'||!p.checkValidity())throw Error('numeric');p.value='abc1234567';p.dispatchEvent(new Event('input'));if(p.value)throw Error('digits');main.querySelector('#keyboardMode').click();p.value='abc1234567';if(p.inputMode!=='text'||!p.checkValidity())throw Error('text')}",
   "d.accounts.push({id:'a',title:'KBank บัญชีเงินเดือนและค่าใช้จ่ายประจำ',open:54139});",
   "d.tx.push({id:'x',title:'Sample',kind:'out',n:2000,date:today(),from:'a'});",
   "for(view of Object.keys(nav)){render();if(document.body.scrollWidth>innerWidth+1||!main.querySelector('.columns'))throw Error(view)}",
   "for(const act of ['out','settings','plan','limits','loan','connect']){route(act);if(!pop.open)throw Error(act);pop.close()}",
   "if(!main.innerText.includes('12345678'))throw Error('version');if(!main.querySelector('[data-act=audit]'))throw Error('missing offline audit');conn={};render();if(!main.innerText.includes('ตรวจข้อมูลเดิมและสัญญาหนี้')||document.body.scrollWidth>innerWidth+1)throw Error('missing linked audit');comparison=reconcile(d,{'fin/debts':{data:{items:[{id:'q',name:'Test',model:'frozen'}]}}});reviewDebt(comparison.contracts[0]);if(!pop.open)throw Error('debt audit');pop.close();",
   "readSource({'fin/bills':{data:{items:[{id:'demo',name:'ค่าไฟทดสอบ',amount:50,kind:'fixed'}]}},'fin/debts':{data:{items:[]}}});view='bills';render();if(!main.querySelector('.billbox')||document.body.scrollWidth>innerWidth+1)throw Error('checklist');route('bill:0');if(!pop.querySelector('[name=amount]'))throw Error('bill dialog');pop.close();route('out');pop.querySelector('.fast button').click();if(pop.querySelector('[name=title]').value!=='Sample')throw Error('expense shortcut');pop.close();",
   "view='chart';render();if(main.querySelectorAll('.bars12 button').length!==12||document.body.scrollWidth>innerWidth+1)throw Error('history chart');route('past:11');if(!pop.open)throw Error('month detail');pop.close();route('future:2');if(!pop.open||report().length<9)throw Error('projection detail');pop.close();",
   "view='home';render();if(!main.querySelector('.helper8')||document.body.scrollWidth>innerWidth+1)throw Error('assistant');for(const action of ['coach','trial','priorities']){route(action);if(!pop.open||!pop.querySelector('h2')||pop.innerText.includes('NaN')||pop.scrollWidth>pop.clientWidth+1)throw Error(action);pop.close()}",
   "const parsed=parseSlip('ค่าอาหาร 1,234.50 บาท 23 ธ.ค. 2569');if(parsed.when!=='2026-12-23'||parsed.amount!=='1234.50'||parseSlip('ใบแจ้งหนี้').kind!=='due')throw Error('parser');route('inbox');if(!pop.querySelector('input[multiple]'))throw Error('inbox');pop.close();d.inbox=[{...parsed,id:'demo9',title:'ค่าอาหาร'}];route('inspect:demo9');if(pop.querySelector('[name=amount]').value!=='1234.50')throw Error('review');pop.close();",
   "document.title='PASS'}catch(err){document.title='FAIL '+err.message}"
  ].join('\n')
  const html=file('index.html').replace(/<link[^>]*>/gi,'').replace('</head>',()=>'<style>'+file('money.css')+'</style></head>').replace(/<script type="module"[^>]*><\/script>/,()=>'<script type="module">'+code+'\n'+checks+'</script>')
  const f=join(dir,'screen.html')
  const frame=html.replaceAll('&','&amp;').replaceAll('"','&quot;')
  writeFileSync(f,'<title>WAIT</title>'+[360,390,1180].map(w=>'<iframe width="'+w+'" height="830" srcdoc="'+frame+'"></iframe>').join('')+'<script>setTimeout(()=>document.title=Array.from(document.querySelectorAll("iframe"),x=>x.contentDocument.title).join(","),1600)</script>')
  const dom=execFileSync(chrome,['--headless','--disable-gpu','--disable-background-networking','--virtual-time-budget=2200','--user-data-dir='+dir,'--dump-dom',pathToFileURL(f).href],{encoding:'utf8',maxBuffer:5000000,timeout:40000})
  expect(dom.match(/<title>(.*?)<\/title>/)?.[1]).toBe('PASS,PASS,PASS')
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:3})}
},50000)
