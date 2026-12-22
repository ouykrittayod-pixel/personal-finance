/// <reference types="node" />
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { it, expect } from 'vitest'

it('checks money calculations and restore guards', () => {
  expect(execFileSync(process.execPath, ['money-backend/reliability.mjs'], {encoding:'utf8'})).toContain('Debt and spending comparisons passed')
})

const chrome = '/usr/bin/google-chrome'
it.skipIf(!existsSync(chrome) && !process.env.GITHUB_ACTIONS)('renders the money app at phone width with an isolated data source', () => {
  const dir = mkdtempSync(join(tmpdir(), 'money-mobile-'))
  try {
    const html = readFileSync('public/money/index.html','utf8')
    const fixture = `<script>
    window.alert = msg => { throw Error(msg) }
    window.addEventListener('error',e=>{if(!document.title.startsWith('FAIL'))document.title='FAIL '+e.message+' line '+e.lineno})
    console.error = e=>{document.title='FAIL '+String(e)}
    
localStorage.setItem('money.conn',JSON.stringify({url:'http://localhost:8716/exec',key:'fixture'}));
const sampleDocs={'fin/config':{startCycle:'2026-01',payday:{day:25},family:[],holidays:[]},'fin/accounts':{items:[{name:'Demo',amount:12400}]},'fin/bills':{items:[]},'fin/debts':{items:[]}};
window.fetch=async (u,o)=>{const q=JSON.parse(o.body);return {ok:true,json:async()=>q.op==='commit'?{vers:Object.fromEntries(q.list.map(x=>[x.path,2]))}:q.op==='snapshots'?{files:[]}:{rev:'1',docs:q.rev?{}:Object.fromEntries(Object.entries(sampleDocs).map(([k,v])=>[k,{data:{...v,_w:'mock'},ver:1}]))}}}

    </script>`
    const checks = `<script>
      setTimeout(()=>{
        const check=(ok,msg)=>{if(!ok)throw Error(msg)}
        const click=s=>{const b=document.querySelector(s);check(b,s);b.click()}
        check(innerWidth<=420,'width '+innerWidth)
        check(document.querySelectorAll('#bottomnav button').length===5,'tabs')
        check(document.querySelector('.projection'),'payday')
        check(document.documentElement.scrollWidth<=innerWidth+2,'horizontal overflow')
        click('#bottomnav [data-go="spend"]')
        check(document.querySelector('#spAmt'),'spend')
        click('#bottomnav [data-go="debts"]')
        check(document.body.innerText.includes('เปรียบเทียบแผนโปะรายเดือน'),'debts')
        for (const [page,marker] of [['income','เงินทดรองบริษัท'],['overview','พฤติกรรมใช้จ่าย'],['setup','ข้อมูลสำรองและการซิงก์']]) {
          click('#moreBtn')
          check(document.querySelector('#phoneMenu').open,'menu')
          click('#phoneMenu [data-go="'+page+'"]')
          check(document.body.innerText.includes(marker),page)
        }
        if(!document.title.startsWith('FAIL'))document.title='MOBILE_PASS'
      },1800)
    </script>`
    const path = join(dir,'fixture.html')
    const page = html.replace(/<link[^>]+>/gi,'').replace('<script>',()=>fixture+'<script>').replace('</body>',()=>checks+'</body>')
    const frame = page.replaceAll('&','&amp;').replaceAll('"','&quot;')
    writeFileSync(path,'<title>WAIT</title><iframe width="390" height="844" srcdoc="'+frame+'"></iframe><script>setTimeout(()=>document.title=document.querySelector("iframe").contentDocument.title,2700)</script>')
    const dom = execFileSync(chrome,['--headless','--disable-gpu','--disable-background-networking','--window-size=640,844','--virtual-time-budget=3000','--user-data-dir='+dir,'--dump-dom',pathToFileURL(path).href],{encoding:'utf8',maxBuffer:5000000,timeout:22000})
    expect(dom.match(/<title>(.*?)<\/title>/)?.[1]).toBe('MOBILE_PASS')
  } finally {
    rmSync(dir,{recursive:true,force:true,maxRetries:3})
  }
},30000)
